package com.civicpulse.spark.analytics

import org.apache.spark.sql.DataFrame
import org.apache.spark.sql.functions._

object GeospatialAnalytics {

  /**
   * Computes neighborhood + category hotspots, spatial grid densities,
   * and compares recent 7-day volume against historical 12-week baseline.
   */
  def computeHotspots(cleanDf: DataFrame): DataFrame = {
    val withWindow = cleanDf
      .withColumn(
        "is_recent_7d",
        col("submitted_at") >= date_sub(current_timestamp(), 7)
      )
      .withColumn(
        "is_hist_12w",
        col("submitted_at") < date_sub(current_timestamp(), 7) &&
          col("submitted_at") >= date_sub(current_timestamp(), 91)
      )

    val byRegionCat = withWindow
      .groupBy(col("neighborhood_norm").as("region"), col("category_norm").as("category"))
      .agg(
        avg("latitude").as("avg_lat"),
        avg("longitude").as("avg_lng"),
        sum(when(col("is_recent_7d"), 1).otherwise(0)).cast("double").as("recent_7d"),
        sum(when(col("is_hist_12w"), 1).otherwise(0)).cast("double").as("hist_12w"),
        count(lit(1)).cast("double").as("total_count")
      )

    byRegionCat
      .withColumn("baseline_weekly_avg", round(col("hist_12w") / lit(12.0), 2))
      .withColumn(
        "growth_percent",
        when(col("baseline_weekly_avg") > 0.0,
          round(((col("recent_7d") - col("baseline_weekly_avg")) / col("baseline_weekly_avg")) * 100.0, 1)
        ).otherwise(lit(0.0))
      )
      .orderBy(col("recent_7d").desc, col("total_count").desc)
  }

  def computeGridDensity(cleanDf: DataFrame): DataFrame =
    cleanDf
      .groupBy(col("grid_cell"), col("grid_lat"), col("grid_lng"), col("neighborhood_norm"))
      .agg(
        count(lit(1)).cast("double").as("complaint_count"),
        sum(when(col("status") =!= "Resolved", 1).otherwise(0)).cast("double").as("open_count")
      )
      .orderBy(col("complaint_count").desc)
}
