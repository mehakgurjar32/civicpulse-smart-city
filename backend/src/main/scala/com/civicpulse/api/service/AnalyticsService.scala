package com.civicpulse.api.service

import cats.effect.IO
import cats.implicits._
import com.civicpulse.api.model.Models._
import doobie._
import doobie.implicits._
import doobie.postgres.implicits._
import org.http4s.client.Client
import org.http4s.{Method, Request, Uri}

import java.time.Instant

class AnalyticsService(xa: Transactor[IO], httpClient: Client[IO], sparkTriggerUrl: Option[String]) {

  def getOverview(category: Option[String], days: Option[Int]): IO[AnalyticsOverviewResponse] = {
    val catF = category.filter(_.nonEmpty).map(c => fr"c.category = $c").getOrElse(fr"TRUE")
    val dayFilter = days.filter(d => d > 0 && d <= 365).map(d => fr"c.submitted_at >= NOW() - ($d || ' days')::interval").getOrElse(fr"TRUE")
    val whereClause = fr"WHERE " ++ catF ++ fr" AND " ++ dayFilter

    val kpiQuery =
      (fr"""
        SELECT
          COUNT(*)::bigint,
          COUNT(*) FILTER (WHERE c.status = 'Pending')::bigint,
          COUNT(*) FILTER (WHERE c.status IN ('Under Review', 'Assigned', 'In Progress'))::bigint,
          COUNT(*) FILTER (WHERE c.status = 'Resolved')::bigint,
          COUNT(*) FILTER (WHERE c.status <> 'Resolved')::bigint,
          COUNT(*) FILTER (WHERE c.priority IN ('High', 'Critical') AND c.status <> 'Resolved')::bigint,
          COALESCE(AVG(EXTRACT(EPOCH FROM (c.resolved_at - c.submitted_at)) / 3600.0) FILTER (WHERE c.resolved_at IS NOT NULL), 0.0)::double precision,
          BOOL_OR(c.is_demo_data)
        FROM complaints c
      """ ++ whereClause).query[(Long, Long, Long, Long, Long, Long, Double, Option[Boolean])].unique

    val sparkLastRunQuery =
      sql"SELECT MAX(computed_at) FROM analytics_results".query[Option[Instant]].unique

    val dailyQuery =
      (fr"""
        SELECT to_char(date_trunc('day', c.submitted_at), 'YYYY-MM-DD') AS period,
               COUNT(*)::bigint,
               COUNT(*) FILTER (WHERE c.status = 'Resolved')::bigint,
               COALESCE(AVG(EXTRACT(EPOCH FROM (c.resolved_at - c.submitted_at)) / 3600.0) FILTER (WHERE c.resolved_at IS NOT NULL), 0.0)::double precision
        FROM complaints c
      """ ++ whereClause ++ fr"""
        GROUP BY date_trunc('day', c.submitted_at)
        ORDER BY date_trunc('day', c.submitted_at) ASC
        LIMIT 60
      """).query[TrendPoint].to[List]

    val monthlyQuery =
      (fr"""
        SELECT to_char(date_trunc('month', c.submitted_at), 'YYYY-MM') AS period,
               COUNT(*)::bigint,
               COUNT(*) FILTER (WHERE c.status = 'Resolved')::bigint,
               COALESCE(AVG(EXTRACT(EPOCH FROM (c.resolved_at - c.submitted_at)) / 3600.0) FILTER (WHERE c.resolved_at IS NOT NULL), 0.0)::double precision
        FROM complaints c
      """ ++ whereClause ++ fr"""
        GROUP BY date_trunc('month', c.submitted_at)
        ORDER BY date_trunc('month', c.submitted_at) ASC
      """).query[TrendPoint].to[List]

    val categoryQuery =
      (fr"""
        SELECT c.category,
               COUNT(*)::bigint,
               COUNT(*) FILTER (WHERE c.status = 'Resolved')::bigint,
               COALESCE(AVG(EXTRACT(EPOCH FROM (c.resolved_at - c.submitted_at)) / 3600.0) FILTER (WHERE c.resolved_at IS NOT NULL), 0.0)::double precision
        FROM complaints c
      """ ++ whereClause ++ fr"""
        GROUP BY c.category
        ORDER BY COUNT(*) DESC
      """).query[CategoryBreakdown].to[List]

    val statusQuery =
      (fr"""
        SELECT c.status, COUNT(*)::bigint
        FROM complaints c
      """ ++ whereClause ++ fr"""
        GROUP BY c.status
      """).query[StatusBreakdown].to[List]

    val deptPerfQuery =
      (fr"""
        SELECT COALESCE(d.name, 'Unassigned') AS dept,
               COUNT(*)::bigint,
               COUNT(*) FILTER (WHERE c.status = 'Resolved')::bigint,
               COALESCE(AVG(EXTRACT(EPOCH FROM (c.resolved_at - c.submitted_at)) / 3600.0) FILTER (WHERE c.resolved_at IS NOT NULL), 0.0)::double precision
        FROM complaints c
        LEFT JOIN departments d ON d.id = c.department_id
      """ ++ whereClause ++ fr"""
        GROUP BY COALESCE(d.name, 'Unassigned')
        ORDER BY COUNT(*) DESC
      """).query[(String, Long, Long, Double)].to[List]

    val tx = for {
      kpiRow <- kpiQuery
      sparkRun <- sparkLastRunQuery
      daily <- dailyQuery
      monthly <- monthlyQuery
      cats <- categoryQuery
      statuses <- statusQuery
      deptsRaw <- deptPerfQuery
    } yield {
      val (total, pending, inProg, resolved, active, highPrio, avgHrs, hasDemo) = kpiRow
      val resPct = if (total == 0) 0.0 else math.round((resolved.toDouble / total.toDouble) * 1000.0) / 10.0
      val kpis = OverviewKpis(
        totalComplaints = total,
        pendingComplaints = pending,
        inProgressComplaints = inProg,
        resolvedComplaints = resolved,
        activeComplaints = active,
        highPriorityComplaints = highPrio,
        avgResolutionHours = math.round(avgHrs * 10.0) / 10.0,
        resolutionRatePercent = resPct,
        sparkLastRunAt = sparkRun,
        containsDemoData = hasDemo.getOrElse(false)
      )
      val depts = deptsRaw.map { case (name, tot, res, hrs) =>
        val pct = if (tot == 0) 0.0 else math.round((res.toDouble / tot.toDouble) * 1000.0) / 10.0
        DepartmentPerf(name, tot, res, math.round(hrs * 10.0) / 10.0, pct)
      }
      AnalyticsOverviewResponse(kpis, daily, monthly, cats, statuses, depts)
    }

    tx.transact(xa)
  }

  /**
   * Returns Spark-computed geospatial hotspots & anomaly alerts when present in analytics_results,
   * and enriches/falls back with live PostgreSQL window stats so real-time complaints appear immediately.
   */
  def getHotspots(category: Option[String]): IO[List[HotspotDto]] = {
    val catF = category.filter(_.nonEmpty).map(c => fr"secondary_key = $c").getOrElse(fr"TRUE")
    val sparkQuery =
      (fr"""
        SELECT dimension_key,
               COALESCE(secondary_key, 'All Categories'),
               COALESCE((metadata_json->>'latitude')::double precision, 28.4675),
               COALESCE((metadata_json->>'longitude')::double precision, 77.0620),
               metric_value::bigint,
               COALESCE(baseline_value, 0.0)::double precision,
               COALESCE(z_score, 0.0)::double precision,
               is_anomaly,
               COALESCE((metadata_json->>'historicalCount')::bigint, 0),
               COALESCE((metadata_json->>'growthPercent')::double precision, 0.0)
        FROM analytics_results
        WHERE metric_type = 'geo_hotspot_anomaly' AND """ ++ catF ++ fr"""
        ORDER BY is_anomaly DESC, z_score DESC, metric_value DESC
        LIMIT 30
      """).query[HotspotDto].to[List]

    val liveCatF = category.filter(_.nonEmpty).map(c => fr"c.category = $c").getOrElse(fr"TRUE")
    val liveFallbackQuery =
      (fr"""
        WITH stats AS (
          SELECT COALESCE(c.neighborhood, 'Urban Area') AS region,
                 c.category,
                 AVG(c.latitude) AS lat,
                 AVG(c.longitude) AS lng,
                 COUNT(*) FILTER (WHERE c.submitted_at >= NOW() - INTERVAL '7 days') AS recent_7d,
                 COUNT(*) FILTER (WHERE c.submitted_at < NOW() - INTERVAL '7 days' AND c.submitted_at >= NOW() - INTERVAL '91 days') AS hist_12w
          FROM complaints c
          WHERE """ ++ liveCatF ++ fr"""
          GROUP BY COALESCE(c.neighborhood, 'Urban Area'), c.category
        )
        SELECT region, category, lat, lng, recent_7d,
               ROUND((hist_12w / 12.0)::numeric, 2)::double precision AS baseline_wk,
               CASE WHEN hist_12w > 0 THEN ROUND(((recent_7d - (hist_12w / 12.0)) / GREATEST(SQRT(hist_12w / 12.0), 1.0))::numeric, 2)::double precision ELSE 0.0 END AS z_score,
               (recent_7d >= 12 AND recent_7d > (hist_12w / 12.0) * 2.2) AS is_anomaly,
               hist_12w,
               CASE WHEN (hist_12w / 12.0) > 0 THEN ROUND((((recent_7d - (hist_12w / 12.0)) / (hist_12w / 12.0)) * 100.0)::numeric, 1)::double precision ELSE 0.0 END AS growth_pct
        FROM stats
        WHERE recent_7d > 0 OR hist_12w > 0
        ORDER BY is_anomaly DESC, recent_7d DESC
        LIMIT 25
      """).query[HotspotDto].to[List]

    val tx = for {
      sparkRows <- sparkQuery
      rows <- if (sparkRows.nonEmpty) sparkRows.pure[ConnectionIO] else liveFallbackQuery
    } yield rows

    tx.transact(xa)
  }

  def getPredictions(category: Option[String]): IO[List[PredictionDto]] = {
    val catF = category.filter(_.nonEmpty).map(c => fr"target_category = $c").getOrElse(fr"TRUE")
    (fr"""
      SELECT target_region, target_category, forecast_period, predicted_volume, actual_volume,
             confidence_lower, confidence_upper, risk_level, model_name, eval_rmse, eval_r2
      FROM prediction_results
      WHERE """ ++ catF ++ fr"""
      ORDER BY computed_at DESC, predicted_volume DESC
      LIMIT 40
    """).query[PredictionDto].to[List].transact(xa)
  }

  def triggerSparkRun(): IO[Either[(Int, ApiError), MessageResponse]] =
    sparkTriggerUrl match {
      case None =>
        IO.pure(Left(503 -> ApiError("Spark engine service URL is not configured.", "SPARK_UNAVAILABLE")))
      case Some(baseUrl) =>
        Uri.fromString(s"$baseUrl/jobs/batch") match {
          case Left(_) =>
            IO.pure(Left(500 -> ApiError("Invalid Spark service URL configuration.", "CONFIG_ERROR")))
          case Right(uri) =>
            val req = Request[IO](Method.POST, uri)
            httpClient.expect[String](req)
              .map(_ => Right(MessageResponse("Apache Spark batch analytics & prediction pipeline completed.")))
              .handleError(_ => Left(503 -> ApiError("Spark engine is currently unreachable. Ensure spark-engine is running.", "SPARK_UNREACHABLE")))
        }
    }
}
