package com.civicpulse.spark.analytics

import org.apache.spark.sql.DataFrame
import org.apache.spark.sql.functions._

object ResolutionAnalytics {

  def computeDepartmentPerformance(cleanDf: DataFrame): DataFrame =
    cleanDf
      .groupBy(col("department_name"))
      .agg(
        count(lit(1)).cast("double").as("total_complaints"),
        sum(when(col("status") === "Resolved", 1).otherwise(0)).cast("double").as("resolved_count"),
        round(coalesce(avg("resolution_hours"), lit(0.0)), 2).as("avg_resolution_hours"),
        round(coalesce(avg(when(col("status") =!= "Resolved", col("pending_hours"))), lit(0.0)), 2).as("avg_pending_hours"),
        sum(when(col("pending_hours") > 72.0 && col("status") =!= "Resolved", 1).otherwise(0)).cast("double").as("long_pending_count")
      )
      .withColumn(
        "resolution_rate_pct",
        when(col("total_complaints") > 0, round((col("resolved_count") / col("total_complaints")) * 100.0, 1))
          .otherwise(lit(0.0))
      )
      .orderBy(col("total_complaints").desc)

  def computeCategoryPerformance(cleanDf: DataFrame): DataFrame =
    cleanDf
      .groupBy(col("category_norm"))
      .agg(
        count(lit(1)).cast("double").as("total_complaints"),
        sum(when(col("status") === "Resolved", 1).otherwise(0)).cast("double").as("resolved_count"),
        round(coalesce(avg("resolution_hours"), lit(0.0)), 2).as("avg_resolution_hours")
      )
      .withColumn(
        "resolution_rate_pct",
        when(col("total_complaints") > 0, round((col("resolved_count") / col("total_complaints")) * 100.0, 1))
          .otherwise(lit(0.0))
      )
      .orderBy(col("total_complaints").desc)
}
