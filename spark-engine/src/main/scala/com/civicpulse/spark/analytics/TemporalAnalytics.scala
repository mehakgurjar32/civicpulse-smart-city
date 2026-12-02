package com.civicpulse.spark.analytics

import org.apache.spark.sql.DataFrame
import org.apache.spark.sql.functions._

object TemporalAnalytics {

  case class TemporalSummary(
    monthlyTrends: DataFrame,
    peakHours: DataFrame,
    recurringCategories: DataFrame
  )

  def compute(cleanDf: DataFrame): TemporalSummary = {
    val monthly = cleanDf
      .groupBy(col("submitted_month").as("time_bucket"))
      .agg(
        count(lit(1)).cast("double").as("metric_value"),
        sum(when(col("status") === "Resolved", 1).otherwise(0)).cast("double").as("resolved_count"),
        round(coalesce(avg("resolution_hours"), lit(0.0)), 2).as("avg_res_hours")
      )
      .orderBy("time_bucket")

    val peakHours = cleanDf
      .groupBy(col("day_of_week"), col("hour_of_day"))
      .agg(count(lit(1)).cast("double").as("metric_value"))
      .orderBy(col("metric_value").desc)

    val recurring = cleanDf
      .filter(col("same_day_cell_count") >= 2)
      .groupBy(col("neighborhood_norm").as("dimension_key"), col("category_norm").as("secondary_key"))
      .agg(count(lit(1)).cast("double").as("metric_value"))
      .orderBy(col("metric_value").desc)

    TemporalSummary(monthly, peakHours, recurring)
  }
}
