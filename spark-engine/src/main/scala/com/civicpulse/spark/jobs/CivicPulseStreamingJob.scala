package com.civicpulse.spark.jobs

import com.civicpulse.spark.config.SparkConfig
import com.civicpulse.spark.streaming.StreamingEventProcessor

object CivicPulseStreamingJob {
  def main(args: Array[String]): Unit = {
    val cfg = SparkConfig.fromEnv()
    val spark = SparkConfig.buildSession(cfg, "CivicPulse-Structured-Streaming")
    println(s"[CivicPulse Spark Streaming] Watching ${if (cfg.kafkaEnabled) s"Kafka topic ${cfg.kafkaTopic}" else s"event spool ${cfg.eventSpoolDir}"}...")
    StreamingEventProcessor.startStream(spark, cfg)
  }
}
