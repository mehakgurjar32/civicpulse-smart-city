package com.civicpulse.spark.streaming

import com.civicpulse.spark.config.SparkJobConfig
import org.apache.spark.sql.{DataFrame, SparkSession}
import org.apache.spark.sql.functions._
import org.apache.spark.sql.streaming.Trigger
import org.apache.spark.sql.types._

/**
 * Spark Structured Streaming processor for real-time complaint lifecycle events.
 * Supports:
 * 1. File-based JSON event spool (EVENT_SPOOL_DIR) for zero-broker local dev.
 * 2. Apache Kafka source when KAFKA_ENABLED=true.
 */
object StreamingEventProcessor {

  val eventSchema: StructType = StructType(Seq(
    StructField("eventId", StringType, nullable = false),
    StructField("eventType", StringType, nullable = false),
    StructField("eventTimestamp", StringType, nullable = false),
    StructField("complaintId", StringType, nullable = false),
    StructField("trackingCode", StringType, nullable = false),
    StructField("category", StringType, nullable = false),
    StructField("status", StringType, nullable = false),
    StructField("priority", StringType, nullable = false),
    StructField("neighborhood", StringType, nullable = true),
    StructField("latitude", DoubleType, nullable = false),
    StructField("longitude", DoubleType, nullable = false),
    StructField("departmentId", IntegerType, nullable = true),
    StructField("submittedAt", StringType, nullable = false),
    StructField("resolvedAt", StringType, nullable = true)
  ))

  def startStream(spark: SparkSession, cfg: SparkJobConfig): Unit = {
    val rawStream: DataFrame = if (cfg.kafkaEnabled) {
      spark.readStream
        .format("kafka")
        .option("kafka.bootstrap.servers", cfg.kafkaBootstrapServers)
        .option("subscribe", cfg.kafkaTopic)
        .option("startingOffsets", "latest")
        .load()
        .select(from_json(col("value").cast("string"), eventSchema).as("data"))
        .select("data.*")
    } else {
      spark.readStream
        .schema(eventSchema)
        .option("maxFilesPerTrigger", 50)
        .json(cfg.eventSpoolDir.toString)
    }

    val parsed = rawStream
      .withColumn("event_time", to_timestamp(col("eventTimestamp")))
      .withColumn("neighborhood_norm", coalesce(col("neighborhood"), lit("Urban Area")))
      .withWatermark("event_time", "10 minutes")

    val windowedCounts = parsed
      .groupBy(
        window(col("event_time"), "15 minutes"),
        col("neighborhood_norm"),
        col("category")
      )
      .agg(count(lit(1)).as("event_count"))
      .select(
        col("window.start").cast("string").as("window_start"),
        col("window.end").cast("string").as("window_end"),
        col("neighborhood_norm").as("region"),
        col("category"),
        col("event_count")
      )

    val query = windowedCounts.writeStream
      .outputMode("append")
      .format("parquet")
      .option("path", cfg.parquetOutputDir.resolve("streaming_windows").toString)
      .option("checkpointLocation", cfg.checkpointDir.resolve("streaming_windows").toString)
      .trigger(Trigger.ProcessingTime("15 seconds"))
      .start()

    query.awaitTermination()
  }
}
