package com.civicpulse.spark.config

import org.apache.spark.sql.SparkSession
import java.nio.file.{Files, Path, Paths}
import java.util.Properties

final case class SparkJobConfig(
  databaseUrl: String,
  dbUser: String,
  dbPassword: String,
  sparkMaster: String,
  eventSpoolDir: Path,
  parquetOutputDir: Path,
  checkpointDir: Path,
  kafkaEnabled: Boolean,
  kafkaBootstrapServers: String,
  kafkaTopic: String,
  serverPort: Int
) {
  def jdbcProperties: Properties = {
    val props = new Properties()
    props.setProperty("user", dbUser)
    props.setProperty("password", dbPassword)
    props.setProperty("driver", "org.postgresql.Driver")
    props
  }
}

object SparkConfig {
  def fromEnv(): SparkJobConfig = {
    def env(k: String, d: String): String =
      sys.env.get(k).map(_.trim).filter(_.nonEmpty).getOrElse(d)

    val dbPassword = sys.env.get("POSTGRES_PASSWORD").map(_.trim).filter(_.nonEmpty).getOrElse {
      throw new IllegalStateException("POSTGRES_PASSWORD environment variable must be set for Spark.")
    }

    SparkJobConfig(
      databaseUrl = env("DATABASE_URL", "jdbc:postgresql://localhost:5432/civicpulse"),
      dbUser = env("POSTGRES_USER", "civicpulse_app"),
      dbPassword = dbPassword,
      sparkMaster = env("SPARK_MASTER", "local[*]"),
      eventSpoolDir = Paths.get(env("EVENT_SPOOL_DIR", "./events/incoming")).toAbsolutePath.normalize(),
      parquetOutputDir = Paths.get(env("PARQUET_OUTPUT_DIR", "./data/analytical")).toAbsolutePath.normalize(),
      checkpointDir = Paths.get(env("SPARK_CHECKPOINT_DIR", "./.spark-checkpoints")).toAbsolutePath.normalize(),
      kafkaEnabled = env("KAFKA_ENABLED", "false").toBooleanOption.getOrElse(false),
      kafkaBootstrapServers = env("KAFKA_BOOTSTRAP_SERVERS", "localhost:9092"),
      kafkaTopic = env("KAFKA_TOPIC", "civicpulse.complaints"),
      serverPort = env("SPARK_PORT", "8090").toInt
    )
  }

  def buildSession(cfg: SparkJobConfig, appName: String): SparkSession = {
    Files.createDirectories(cfg.parquetOutputDir)
    Files.createDirectories(cfg.eventSpoolDir)
    Files.createDirectories(cfg.checkpointDir)

    SparkSession.builder()
      .appName(appName)
      .master(cfg.sparkMaster)
      .config("spark.sql.shuffle.partitions", "4")
      .config("spark.ui.enabled", "false")
      .config("spark.sql.session.timeZone", "UTC")
      .getOrCreate()
  }
}
