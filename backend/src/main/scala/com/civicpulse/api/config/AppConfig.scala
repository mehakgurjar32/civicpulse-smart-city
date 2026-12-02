package com.civicpulse.api.config

import java.nio.file.{Path, Paths}

final case class AppConfig(
  host: String,
  port: Int,
  databaseUrl: String,
  dbUser: String,
  dbPassword: String,
  jwtSecret: String,
  cookieSecure: Boolean,
  corsAllowedOrigin: String,
  uploadDir: Path,
  maxUploadBytes: Int,
  eventSpoolDir: Path,
  sparkTriggerUrl: Option[String],
  rateLimitAuthMax: Int,
  rateLimitAuthWindowSeconds: Long,
  rateLimitApiMax: Int,
  rateLimitApiWindowSeconds: Long
)

object AppConfig {
  def fromEnv(): AppConfig = {
    def env(key: String, default: String): String =
      sys.env.get(key).map(_.trim).filter(_.nonEmpty).getOrElse(default)

    val jwtSecret = sys.env.get("JWT_SECRET").map(_.trim).filter(_.length >= 32).getOrElse {
      throw new IllegalStateException("JWT_SECRET environment variable must be set and at least 32 characters long.")
    }

    val dbPassword = sys.env.get("POSTGRES_PASSWORD").map(_.trim).filter(_.nonEmpty).getOrElse {
      throw new IllegalStateException("POSTGRES_PASSWORD environment variable must be set.")
    }

    AppConfig(
      host = env("BACKEND_HOST", "0.0.0.0"),
      port = env("BACKEND_PORT", "8080").toInt,
      databaseUrl = env("DATABASE_URL", "jdbc:postgresql://localhost:5432/civicpulse"),
      dbUser = env("POSTGRES_USER", "civicpulse_app"),
      dbPassword = dbPassword,
      jwtSecret = jwtSecret,
      cookieSecure = env("COOKIE_SECURE", "false").toBooleanOption.getOrElse(false),
      corsAllowedOrigin = env("CORS_ALLOWED_ORIGIN", "http://localhost:3000"),
      uploadDir = Paths.get(env("UPLOAD_DIR", "./uploads")).toAbsolutePath.normalize(),
      maxUploadBytes = env("MAX_UPLOAD_BYTES", "5242880").toInt,
      eventSpoolDir = Paths.get(env("EVENT_SPOOL_DIR", "./events/incoming")).toAbsolutePath.normalize(),
      sparkTriggerUrl = sys.env.get("SPARK_TRIGGER_URL").map(_.trim).filter(_.nonEmpty),
      rateLimitAuthMax = env("RATE_LIMIT_AUTH_MAX", "15").toInt,
      rateLimitAuthWindowSeconds = env("RATE_LIMIT_AUTH_WINDOW_SECONDS", "60").toLong,
      rateLimitApiMax = env("RATE_LIMIT_API_MAX", "200").toInt,
      rateLimitApiWindowSeconds = env("RATE_LIMIT_API_WINDOW_SECONDS", "60").toLong
    )
  }
}
