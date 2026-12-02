package com.civicpulse.spark.analytics

import org.apache.spark.sql.DataFrame
import org.apache.spark.sql.functions._

/**
 * Statistical anomaly detection using weekly rolling baseline mean (mu) and standard deviation (sigma).
 * Computes Z-score = (recent_7d - mu) / max(sigma, sqrt(mu), 1.0).
 * Flags emerging problem areas when recent_7d >= 10 AND (z_score >= 2.5 OR recent_7d >= mu * 2.2).
 */
object AnomalyDetector {

  def detectWeeklySpikes(cleanDf: DataFrame): DataFrame = {
    val withPeriods = cleanDf
      .withColumn("week_bucket", date_trunc("week", col("submitted_at")))
      .withColumn("is_recent_7d", col("submitted_at") >= date_sub(current_timestamp(), 7))
      .withColumn(
        "is_baseline_window",
        col("submitted_at") < date_sub(current_timestamp(), 7) &&
          col("submitted_at") >= date_sub(current_timestamp(), 91)
      )

    // Weekly counts during the 12-week historical baseline
    val weeklyBaselineCounts = withPeriods
      .filter(col("is_baseline_window"))
      .groupBy(col("neighborhood_norm").as("region"), col("category_norm").as("category"), col("week_bucket"))
      .agg(count(lit(1)).cast("double").as("wk_count"))

    val baselineStats = weeklyBaselineCounts
      .groupBy("region", "category")
      .agg(
        avg("wk_count").as("baseline_mean"),
        coalesce(stddev_pop("wk_count"), lit(0.0)).as("baseline_stddev"),
        sum("wk_count").as("historical_count")
      )

    val recentCounts = withPeriods
      .filter(col("is_recent_7d"))
      .groupBy(col("neighborhood_norm").as("region"), col("category_norm").as("category"))
      .agg(
        count(lit(1)).cast("double").as("recent_7d"),
        avg("latitude").as("avg_lat"),
        avg("longitude").as("avg_lng")
      )

    recentCounts
      .join(baselineStats, Seq("region", "category"), "left")
      .withColumn("baseline_mean", round(coalesce(col("baseline_mean"), lit(1.0)), 2))
      .withColumn("baseline_stddev", round(coalesce(col("baseline_stddev"), lit(1.0)), 2))
      .withColumn("historical_count", coalesce(col("historical_count"), lit(0.0)).cast("long"))
      .withColumn(
        "effective_sigma",
        greatest(col("baseline_stddev"), sqrt(greatest(col("baseline_mean"), lit(1.0))), lit(1.0))
      )
      .withColumn(
        "z_score",
        round((col("recent_7d") - col("baseline_mean")) / col("effective_sigma"), 2)
      )
      .withColumn(
        "growth_percent",
        when(col("baseline_mean") > 0.0,
          round(((col("recent_7d") - col("baseline_mean")) / col("baseline_mean")) * 100.0, 1)
        ).otherwise(lit(0.0))
      )
      .withColumn(
        "is_anomaly",
        col("recent_7d") >= 10.0 && (col("z_score") >= 2.5 || col("recent_7d") >= col("baseline_mean") * 2.2)
      )
      .orderBy(col("is_anomaly").desc, col("z_score").desc, col("recent_7d").desc)
  }
}
