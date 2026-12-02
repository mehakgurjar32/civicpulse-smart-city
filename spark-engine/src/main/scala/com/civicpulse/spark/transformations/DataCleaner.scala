package com.civicpulse.spark.transformations

import org.apache.spark.sql.DataFrame
import org.apache.spark.sql.expressions.Window
import org.apache.spark.sql.functions._

object DataCleaner {

  private val validCategories = Seq(
    "Roads and potholes",
    "Garbage and sanitation",
    "Water leakage",
    "Drainage",
    "Streetlights",
    "Public infrastructure",
    "Other"
  )

  /**
   * Cleans raw complaint records:
   * - Filters invalid coordinates
   * - Normalizes categories and missing text fields
   * - Deduplicates by tracking_code & detects near-duplicate same-day spatial reports
   * - Derives temporal buckets, spatial grid cells (0.01 deg), and resolution hours
   */
  def cleanAndEnrich(rawDf: DataFrame): DataFrame = {
    val filtered = rawDf
      .filter(col("complaint_id").isNotNull && col("submitted_at").isNotNull)
      .filter(col("latitude").between(-90.0, 90.0) && col("longitude").between(-180.0, 180.0))

    val normalized = filtered
      .withColumn("category_norm", when(col("category").isin(validCategories: _*), col("category")).otherwise(lit("Other")))
      .withColumn("neighborhood_norm", coalesce(nullif(trim(col("neighborhood")), lit("")), lit("Urban Area")))
      .withColumn("priority_norm", coalesce(nullif(trim(col("priority")), lit("")), lit("Medium")))
      .withColumn("submitted_date", to_date(col("submitted_at")))
      .withColumn("submitted_month", date_format(col("submitted_at"), "yyyy-MM"))
      .withColumn("submitted_week", date_trunc("week", col("submitted_at")))
      .withColumn("day_of_week", date_format(col("submitted_at"), "EEEE"))
      .withColumn("hour_of_day", hour(col("submitted_at")))
      .withColumn(
        "resolution_hours",
        when(
          col("resolved_at").isNotNull && col("resolved_at") >= col("submitted_at"),
          (unix_timestamp(col("resolved_at")) - unix_timestamp(col("submitted_at"))) / 3600.0
        ).otherwise(lit(null).cast("double"))
      )
      .withColumn(
        "pending_hours",
        when(
          col("status") =!= "Resolved",
          (unix_timestamp(current_timestamp()) - unix_timestamp(col("submitted_at"))) / 3600.0
        ).otherwise(lit(0.0))
      )
      .withColumn("grid_lat", round(col("latitude"), 2))
      .withColumn("grid_lng", round(col("longitude"), 2))
      .withColumn("grid_cell", concat(lit("G_"), col("grid_lat"), lit("_"), col("grid_lng")))

    // Deduplicate exact tracking codes & flag potential near-duplicates on same grid+category+day
    val dedupWin = Window.partitionBy("tracking_code").orderBy(col("submitted_at").desc)
    val dupClusterWin = Window.partitionBy("grid_cell", "category_norm", "submitted_date")

    normalized
      .withColumn("rn", row_number().over(dedupWin))
      .filter(col("rn") === 1)
      .drop("rn")
      .withColumn("same_day_cell_count", count(lit(1)).over(dupClusterWin))
  }
}
