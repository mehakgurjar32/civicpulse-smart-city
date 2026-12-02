package com.civicpulse.spark.jobs

import com.civicpulse.spark.analytics._
import com.civicpulse.spark.config.{SparkConfig, SparkJobConfig}
import com.civicpulse.spark.ingestion.ComplaintIngestion
import com.civicpulse.spark.prediction.{ForecastRow, VolumePredictor}
import com.civicpulse.spark.transformations.DataCleaner
import com.sun.net.httpserver.{HttpExchange, HttpHandler, HttpServer}
import org.apache.spark.sql.{DataFrame, SparkSession}

import java.net.InetSocketAddress
import java.nio.charset.StandardCharsets
import java.sql.{Connection, DriverManager, PreparedStatement}
import java.util.UUID
import java.util.concurrent.Executors
import scala.util.Try

object CivicPulseBatchJob {

  def main(args: Array[String]): Unit = {
    val cfg = SparkConfig.fromEnv()
    val mode = args.headOption.getOrElse("once")

    if (mode == "server") {
      // Run an initial batch computation on startup, then listen for HTTP /jobs/batch triggers
      val spark = SparkConfig.buildSession(cfg, "CivicPulse-Analytics-Engine")
      Try(runBatch(spark, cfg)).failed.foreach(e => println(s"[Spark Startup Batch Warning] ${e.getMessage}"))
      startHttpServer(spark, cfg)
    } else {
      val spark = SparkConfig.buildSession(cfg, "CivicPulse-Batch-Job")
      try {
        runBatch(spark, cfg)
      } finally {
        spark.stop()
      }
    }
  }

  def runBatch(spark: SparkSession, cfg: SparkJobConfig): Map[String, Any] = {
    println("[CivicPulse Spark] Loading transactional complaints from PostgreSQL...")
    val rawDf = ComplaintIngestion.loadComplaints(spark, cfg)
    val cleanDf = DataCleaner.cleanAndEnrich(rawDf).cache()
    val totalRecords = cleanDf.count()
    println(s"[CivicPulse Spark] Cleaned & enriched $totalRecords complaint records.")

    val temporal = TemporalAnalytics.compute(cleanDf)
    val deptPerf = ResolutionAnalytics.computeDepartmentPerformance(cleanDf)
    val catPerf = ResolutionAnalytics.computeCategoryPerformance(cleanDf)
    val anomalies = AnomalyDetector.detectWeeklySpikes(cleanDf)
    val predictions = VolumePredictor.trainAndForecast(spark, cleanDf)

    // Persist analytical Parquet snapshots (best-effort on host OS without Hadoop winutils)
    writeParquetSafe(cleanDf, cfg.parquetOutputDir.resolve("complaints_cleaned").toString)
    writeParquetSafe(anomalies, cfg.parquetOutputDir.resolve("geo_hotspot_anomalies").toString)
    writeParquetSafe(deptPerf, cfg.parquetOutputDir.resolve("department_performance").toString)

    // Persist computed analytics & predictions into PostgreSQL
    persistResultsToPostgres(cfg, temporal, deptPerf, catPerf, anomalies, predictions)

    val anomalyCount = anomalies.filter("is_anomaly = true").count()
    cleanDf.unpersist()

    println(s"[CivicPulse Spark] Batch complete: $totalRecords complaints processed, $anomalyCount anomalies flagged, ${predictions.size} predictions stored.")
    Map(
      "status" -> "completed",
      "recordsProcessed" -> totalRecords,
      "anomaliesFlagged" -> anomalyCount,
      "predictionsStored" -> predictions.size
    )
  }

  private def writeParquetSafe(df: DataFrame, path: String): Unit = {
    Try {
      df.write.mode("overwrite").parquet(path)
    }.failed.foreach { err =>
      println(s"[CivicPulse Spark] Parquet snapshot skipped ($path): ${err.getMessage}")
    }
  }

  private def persistResultsToPostgres(
    cfg: SparkJobConfig,
    temporal: TemporalAnalytics.TemporalSummary,
    deptPerf: DataFrame,
    catPerf: DataFrame,
    anomalies: DataFrame,
    predictions: Seq[ForecastRow]
  ): Unit = {
    val conn: Connection = DriverManager.getConnection(cfg.databaseUrl, cfg.dbUser, cfg.dbPassword)
    conn.setAutoCommit(false)
    try {
      // Clear previous batch snapshots before inserting fresh Spark outputs
      val delAnalytics = conn.prepareStatement("DELETE FROM analytics_results WHERE metric_type IN ('monthly_volume', 'department_resolution', 'category_resolution', 'geo_hotspot_anomaly', 'recurring_issue')")
      delAnalytics.executeUpdate()
      delAnalytics.close()

      val delPreds = conn.prepareStatement("DELETE FROM prediction_results")
      delPreds.executeUpdate()
      delPreds.close()

      val insAnalytics: PreparedStatement = conn.prepareStatement(
        """INSERT INTO analytics_results (
          |  id, metric_type, dimension_key, secondary_key, time_bucket,
          |  metric_value, baseline_value, z_score, is_anomaly, metadata_json
          |) VALUES (?::uuid, ?, ?, ?, ?, ?, ?, ?, ?, ?::jsonb)""".stripMargin
      )

      // 1. Monthly volume
      temporal.monthlyTrends.collect().foreach { r =>
        insAnalytics.setObject(1, UUID.randomUUID().toString)
        insAnalytics.setString(2, "monthly_volume")
        insAnalytics.setString(3, r.getString(0))
        insAnalytics.setString(4, "Citywide")
        insAnalytics.setString(5, r.getString(0))
        insAnalytics.setDouble(6, r.getDouble(1))
        insAnalytics.setNull(7, java.sql.Types.DOUBLE)
        insAnalytics.setNull(8, java.sql.Types.DOUBLE)
        insAnalytics.setBoolean(9, false)
        insAnalytics.setString(10, s"""{"resolvedCount":${r.getDouble(2)},"avgResolutionHours":${r.getDouble(3)}}""")
        insAnalytics.addBatch()
      }

      // 2. Department performance
      deptPerf.collect().foreach { r =>
        insAnalytics.setObject(1, UUID.randomUUID().toString)
        insAnalytics.setString(2, "department_resolution")
        insAnalytics.setString(3, r.getString(0))
        insAnalytics.setNull(4, java.sql.Types.VARCHAR)
        insAnalytics.setNull(5, java.sql.Types.VARCHAR)
        insAnalytics.setDouble(6, r.getDouble(3)) // avg_resolution_hours
        insAnalytics.setDouble(7, r.getDouble(5)) // long_pending_count
        insAnalytics.setNull(8, java.sql.Types.DOUBLE)
        insAnalytics.setBoolean(9, r.getDouble(5) >= 5.0)
        insAnalytics.setString(10, s"""{"total":${r.getDouble(1)},"resolved":${r.getDouble(2)},"resolutionRatePct":${r.getDouble(6)}}""")
        insAnalytics.addBatch()
      }

      // 3. Category performance
      catPerf.collect().foreach { r =>
        insAnalytics.setObject(1, UUID.randomUUID().toString)
        insAnalytics.setString(2, "category_resolution")
        insAnalytics.setString(3, r.getString(0))
        insAnalytics.setNull(4, java.sql.Types.VARCHAR)
        insAnalytics.setNull(5, java.sql.Types.VARCHAR)
        insAnalytics.setDouble(6, r.getDouble(1))
        insAnalytics.setDouble(7, r.getDouble(3))
        insAnalytics.setNull(8, java.sql.Types.DOUBLE)
        insAnalytics.setBoolean(9, false)
        insAnalytics.setString(10, s"""{"resolved":${r.getDouble(2)},"resolutionRatePct":${r.getDouble(4)}}""")
        insAnalytics.addBatch()
      }

      // 4. Geospatial hotspots & statistical anomalies
      val flaggedAnomalies = scala.collection.mutable.ListBuffer[(String, String, Double, Double, Double)]()
      anomalies.collect().foreach { r =>
        val region = r.getAs[String]("region")
        val cat = r.getAs[String]("category")
        val recent7d = r.getAs[Double]("recent_7d")
        val lat = r.getAs[Double]("avg_lat")
        val lng = r.getAs[Double]("avg_lng")
        val baseMean = r.getAs[Double]("baseline_mean")
        val histCount = r.getAs[Long]("historical_count")
        val zScore = r.getAs[Double]("z_score")
        val growthPct = r.getAs[Double]("growth_percent")
        val isAnomaly = r.getAs[Boolean]("is_anomaly")

        if (isAnomaly) {
          flaggedAnomalies += ((region, cat, recent7d, baseMean, zScore))
        }

        insAnalytics.setObject(1, UUID.randomUUID().toString)
        insAnalytics.setString(2, "geo_hotspot_anomaly")
        insAnalytics.setString(3, region)
        insAnalytics.setString(4, cat)
        insAnalytics.setString(5, "7d_vs_12w")
        insAnalytics.setDouble(6, recent7d)
        insAnalytics.setDouble(7, baseMean)
        insAnalytics.setDouble(8, zScore)
        insAnalytics.setBoolean(9, isAnomaly)
        insAnalytics.setString(
          10,
          s"""{"latitude":$lat,"longitude":$lng,"historicalCount":$histCount,"growthPercent":$growthPct}"""
        )
        insAnalytics.addBatch()
      }

      insAnalytics.executeBatch()
      insAnalytics.close()

      // 5. Predictions
      val insPred: PreparedStatement = conn.prepareStatement(
        """INSERT INTO prediction_results (
          |  id, prediction_type, target_region, target_category, forecast_period,
          |  predicted_volume, actual_volume, confidence_lower, confidence_upper,
          |  risk_level, model_name, eval_rmse, eval_r2
          |) VALUES (?::uuid, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""".stripMargin
      )

      predictions.foreach { p =>
        insPred.setObject(1, UUID.randomUUID().toString)
        insPred.setString(2, p.predictionType)
        insPred.setString(3, p.targetRegion)
        insPred.setString(4, p.targetCategory)
        insPred.setString(5, p.forecastPeriod)
        insPred.setDouble(6, p.predictedVolume)
        p.actualVolume match {
          case Some(v) => insPred.setDouble(7, v)
          case None    => insPred.setNull(7, java.sql.Types.DOUBLE)
        }
        insPred.setDouble(8, p.confidenceLower)
        insPred.setDouble(9, p.confidenceUpper)
        insPred.setString(10, p.riskLevel)
        insPred.setString(11, p.modelName)
        insPred.setDouble(12, p.evalRmse)
        insPred.setDouble(13, p.evalR2)
        insPred.addBatch()
      }
      insPred.executeBatch()
      insPred.close()

      // 6. Officer notifications for newly detected Spark anomalies (deduplicated within 12 hours)
      if (flaggedAnomalies.nonEmpty) {
        val insNotif = conn.prepareStatement(
          """INSERT INTO notifications (user_id, notification_type, title, message)
            |SELECT u.id, 'unusual_spike', ?, ?
            |FROM users u
            |JOIN roles r ON u.role_id = r.id
            |WHERE r.name IN ('officer', 'admin') AND u.is_active = TRUE
            |  AND NOT EXISTS (
            |    SELECT 1 FROM notifications n
            |    WHERE n.user_id = u.id AND n.title = ? AND n.created_at > NOW() - INTERVAL '12 hours'
            |  )""".stripMargin
        )
        flaggedAnomalies.foreach { case (region, cat, recent, base, z) =>
          val title = s"Spark Anomaly: $cat spike in $region"
          val msg = f"Apache Spark detected $recent%.0f $cat complaints in $region over 7 days vs $base%.1f/wk baseline (Z-score: $z%.2f)."
          insNotif.setString(1, title)
          insNotif.setString(2, msg)
          insNotif.setString(3, title)
          insNotif.addBatch()
        }
        insNotif.executeBatch()
        insNotif.close()
      }

      conn.commit()
    } catch {
      case ex: Throwable =>
        conn.rollback()
        throw ex
    } finally {
      conn.close()
    }
  }

  private def startHttpServer(spark: SparkSession, cfg: SparkJobConfig): Unit = {
    val server = HttpServer.create(new InetSocketAddress("0.0.0.0", cfg.serverPort), 0)
    server.setExecutor(Executors.newFixedThreadPool(2))

    server.createContext("/health", new HttpHandler {
      override def handle(ex: HttpExchange): Unit = {
        val body = """{"status":"ok","engine":"apache-spark-scala"}""".getBytes(StandardCharsets.UTF_8)
        ex.getResponseHeaders.add("Content-Type", "application/json")
        ex.sendResponseHeaders(200, body.length)
        val os = ex.getResponseBody
        os.write(body)
        os.close()
      }
    })

    server.createContext("/jobs/batch", new HttpHandler {
      override def handle(ex: HttpExchange): Unit = {
        if (ex.getRequestMethod.equalsIgnoreCase("POST")) {
          try {
            val stats = synchronized { runBatch(spark, cfg) }
            val json = s"""{"status":"completed","recordsProcessed":${stats("recordsProcessed")},"anomaliesFlagged":${stats("anomaliesFlagged")},"predictionsStored":${stats("predictionsStored")}}"""
            val body = json.getBytes(StandardCharsets.UTF_8)
            ex.getResponseHeaders.add("Content-Type", "application/json")
            ex.sendResponseHeaders(200, body.length)
            val os = ex.getResponseBody
            os.write(body)
            os.close()
          } catch {
            case err: Throwable =>
              val body = s"""{"error":"${err.getMessage.replace("\"", "'")}"}""".getBytes(StandardCharsets.UTF_8)
              ex.getResponseHeaders.add("Content-Type", "application/json")
              ex.sendResponseHeaders(500, body.length)
              val os = ex.getResponseBody
              os.write(body)
              os.close()
          }
        } else {
          ex.sendResponseHeaders(405, -1)
        }
      }
    })

    server.start()
    println(s"[CivicPulse Spark] Engine HTTP trigger server listening on port ${cfg.serverPort}")
  }
}
