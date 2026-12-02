package com.civicpulse.spark

import com.civicpulse.spark.analytics.{AnomalyDetector, GeospatialAnalytics, ResolutionAnalytics}
import com.civicpulse.spark.prediction.VolumePredictor
import com.civicpulse.spark.transformations.DataCleaner
import org.apache.spark.sql.SparkSession
import org.scalatest.BeforeAndAfterAll
import org.scalatest.funsuite.AnyFunSuite
import org.scalatest.matchers.should.Matchers

import java.sql.Timestamp
import java.time.Instant
import java.time.temporal.ChronoUnit

class SparkAnalyticsSpec extends AnyFunSuite with Matchers with BeforeAndAfterAll {

  private var spark: SparkSession = _

  override def beforeAll(): Unit = {
    spark = SparkSession.builder()
      .appName("CivicPulse-Spark-Test")
      .master("local[2]")
      .config("spark.ui.enabled", "false")
      .config("spark.sql.shuffle.partitions", "2")
      .getOrCreate()
  }

  override def afterAll(): Unit = {
    if (spark != null) spark.stop()
  }

  test("DataCleaner normalizes categories, filters invalid coords, and deduplicates tracking codes") {
    val sp = spark
    import sp.implicits._
    val now = Timestamp.from(Instant.now())
    val rows = Seq(
      ("id-1", "CP-1", "Pothole", "Roads and potholes", "Pending", "High", "Maple Commons", 37.77, -122.41, Option(1), "Road Maintenance", now, null.asInstanceOf[Timestamp], true),
      ("id-1b", "CP-1", "Pothole dup", "Roads and potholes", "Pending", "High", "Maple Commons", 37.77, -122.41, Option(1), "Road Maintenance", now, null.asInstanceOf[Timestamp], true),
      ("id-2", "CP-2", "Bad coords", "Drainage", "Pending", "Low", "Riverfront", 195.0, -122.41, Option.empty[Int], "Unassigned", now, null.asInstanceOf[Timestamp], true)
    ).toDF("complaint_id", "tracking_code", "title", "category", "status", "priority", "neighborhood", "latitude", "longitude", "department_id", "department_name", "submitted_at", "resolved_at", "is_demo_data")

    val cleaned = DataCleaner.cleanAndEnrich(rows)
    cleaned.count() shouldBe 1L
    cleaned.select("grid_cell").first().getString(0) should startWith("G_")
  }

  test("AnomalyDetector flags sudden 35/wk spike over 5/wk baseline") {
    val sp = spark
    import sp.implicits._
    val now = Instant.now()

    val baseline = for {
      wk <- 2 to 10
      i <- 1 to 5
    } yield {
      val ts = Timestamp.from(now.minus(wk * 7L + i % 3, ChronoUnit.DAYS))
      (s"b-$wk-$i", s"CP-B-$wk-$i", "Pipe leak", "Water leakage", "Resolved", "Medium", "Riverfront Ward", 37.781, -122.395, Option(3), "Water Supply", ts, Timestamp.from(now.minus(wk * 7L, ChronoUnit.DAYS)), true)
    }

    val spike = (1 to 35).map { i =>
      val ts = Timestamp.from(now.minus(i % 5, ChronoUnit.DAYS))
      (s"s-$i", s"CP-S-$i", "Burst main", "Water leakage", "Pending", "High", "Riverfront Ward", 37.781, -122.395, Option(3), "Water Supply", ts, null.asInstanceOf[Timestamp], true)
    }

    val df = (baseline ++ spike).toDF("complaint_id", "tracking_code", "title", "category", "status", "priority", "neighborhood", "latitude", "longitude", "department_id", "department_name", "submitted_at", "resolved_at", "is_demo_data")
    val cleaned = DataCleaner.cleanAndEnrich(df)
    val anomalies = AnomalyDetector.detectWeeklySpikes(cleaned).collect()

    anomalies should not be empty
    anomalies.head.getAs[Boolean]("is_anomaly") shouldBe true
    anomalies.head.getAs[Double]("recent_7d") shouldBe 35.0
    anomalies.head.getAs[Double]("z_score") should be > 2.5
  }

  test("VolumePredictor trains RandomForestRegressor and produces evaluated forecasts") {
    val sp = spark
    import sp.implicits._
    val now = Instant.now()
    val records = for {
      wk <- 1 to 14
      region <- Seq("Maple Commons", "Riverfront Ward")
      i <- 1 to (4 + (wk % 3))
    } yield {
      val ts = Timestamp.from(now.minus(wk * 7L + (i % 4), ChronoUnit.DAYS))
      (s"p-$region-$wk-$i", s"CP-P-$region-$wk-$i", "Streetlight out", "Streetlights", "Pending", "Medium", region, 37.77, -122.41, Option(5), "Electricity", ts, null.asInstanceOf[Timestamp], true)
    }

    val df = records.toDF("complaint_id", "tracking_code", "title", "category", "status", "priority", "neighborhood", "latitude", "longitude", "department_id", "department_name", "submitted_at", "resolved_at", "is_demo_data")
    val cleaned = DataCleaner.cleanAndEnrich(df)
    val forecasts = VolumePredictor.trainAndForecast(spark, cleaned)

    forecasts should not be empty
    forecasts.exists(_.predictionType == "next_week_hotspot_forecast") shouldBe true
    forecasts.exists(_.predictionType == "predicted_vs_actual") shouldBe true
  }
}
