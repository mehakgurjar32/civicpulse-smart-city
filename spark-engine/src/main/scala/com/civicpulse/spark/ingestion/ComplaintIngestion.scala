package com.civicpulse.spark.ingestion

import com.civicpulse.spark.config.SparkJobConfig
import org.apache.spark.sql.{DataFrame, SparkSession}

object ComplaintIngestion {
  def loadComplaints(spark: SparkSession, cfg: SparkJobConfig): DataFrame = {
    spark.read.jdbc(
      cfg.databaseUrl,
      """(
        SELECT c.id::text AS complaint_id,
               c.tracking_code,
               c.title,
               c.category,
               c.status,
               c.priority,
               COALESCE(c.neighborhood, 'Urban Area') AS neighborhood,
               c.latitude,
               c.longitude,
               c.department_id,
               COALESCE(d.name, 'Unassigned') AS department_name,
               c.submitted_at,
               c.resolved_at,
               c.is_demo_data
        FROM complaints c
        LEFT JOIN departments d ON d.id = c.department_id
      ) AS complaints_src""",
      cfg.jdbcProperties
    )
  }
}
