package com.civicpulse.api

import cats.effect.{ExitCode, IO, IOApp}
import cats.implicits._
import com.civicpulse.api.config.AppConfig
import com.civicpulse.api.db.Database
import com.civicpulse.api.routes._
import com.civicpulse.api.security.{JwtService, RateLimiter, SecurityMiddleware}
import com.civicpulse.api.service.{AdminService, AnalyticsService, AuthService, ComplaintService, EventEmitter}
import com.comcast.ip4s.{Host, Port}
import doobie.implicits._
import io.circe.Json
import io.circe.syntax._
import org.http4s.HttpRoutes
import org.http4s.circe.CirceEntityCodec._
import org.http4s.dsl.io._
import org.http4s.ember.client.EmberClientBuilder
import org.http4s.ember.server.EmberServerBuilder
import org.http4s.server.Router
import org.slf4j.LoggerFactory

object Main extends IOApp {
  private val log = LoggerFactory.getLogger(getClass)

  override def run(args: List[String]): IO[ExitCode] = {
    val cfg = AppConfig.fromEnv()

    val resources = for {
      xa <- Database.transactor(cfg)
      client <- EmberClientBuilder.default[IO].build
    } yield (xa, client)

    resources.use { case (xa, httpClient) =>
      val jwt = new JwtService(cfg.jwtSecret)
      val uploadTokens = new UploadTokenService(cfg.jwtSecret)
      val authLimiter = new RateLimiter(cfg.rateLimitAuthMax, cfg.rateLimitAuthWindowSeconds)
      val apiLimiter = new RateLimiter(cfg.rateLimitApiMax, cfg.rateLimitApiWindowSeconds)
      val uploadLimiter = new RateLimiter(30, 60L)

      val emitter = new EventEmitter(cfg.eventSpoolDir)
      val authService = new AuthService(xa, jwt)
      val complaintService = new ComplaintService(xa, emitter)
      val adminService = new AdminService(xa)
      val analyticsService = new AnalyticsService(xa, httpClient, cfg.sparkTriggerUrl)

      val healthRoutes = HttpRoutes.of[IO] {
        case GET -> Root / "api" / "health" =>
          sql"SELECT 1".query[Int].unique.transact(xa).attempt.flatMap {
            case Right(_) =>
              Ok(Json.obj("status" -> "ok".asJson, "database" -> "connected".asJson, "service" -> "civicpulse-scala-api".asJson))
            case Left(_) =>
              ServiceUnavailable(Json.obj("status" -> "degraded".asJson, "database" -> "unreachable".asJson))
          }
      }

      val combinedRoutes =
        healthRoutes <+>
        AuthRoutes.routes(authService, jwt, authLimiter, cfg) <+>
        UploadRoutes.routes(cfg, jwt, uploadLimiter, uploadTokens) <+>
        ComplaintRoutes.routes(complaintService, jwt, apiLimiter, uploadTokens) <+>
        AdminRoutes.routes(adminService, jwt) <+>
        AnalyticsRoutes.routes(analyticsService, jwt, apiLimiter)

      val securedRoutes = SecurityMiddleware.errorHandler(SecurityMiddleware.securityHeaders(combinedRoutes))
      val httpApp = SecurityMiddleware.corsPolicy(cfg)(Router("/" -> securedRoutes).orNotFound)

      val host = Host.fromString(cfg.host).getOrElse(Host.fromString("0.0.0.0").get)
      val port = Port.fromInt(cfg.port).getOrElse(Port.fromInt(8080).get)

      log.info(s"Starting CivicPulse Scala http4s server on ${host}:${port}")

      EmberServerBuilder
        .default[IO]
        .withHost(host)
        .withPort(port)
        .withHttpApp(httpApp)
        .build
        .useForever
        .as(ExitCode.Success)
    }
  }
}
