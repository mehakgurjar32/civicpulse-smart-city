package com.civicpulse.api.routes

import cats.effect.IO
import com.civicpulse.api.model.Models.ApiError
import com.civicpulse.api.security.{JwtService, RateLimiter, SecurityMiddleware}
import com.civicpulse.api.service.AnalyticsService
import io.circe.syntax._
import org.http4s._
import org.http4s.circe.CirceEntityCodec._
import org.http4s.dsl.io._

object AnalyticsRoutes {
  object CategoryParam extends OptionalQueryParamDecoderMatcher[String]("category")
  object DaysParam extends OptionalQueryParamDecoderMatcher[Int]("days")

  def routes(
    analyticsService: AnalyticsService,
    jwt: JwtService,
    apiLimiter: RateLimiter
  ): HttpRoutes[IO] = HttpRoutes.of[IO] {

    case req @ GET -> Root / "api" / "analytics" / "overview" :? CategoryParam(cat) +& DaysParam(days) =>
      val ip = SecurityMiddleware.clientIp(req)
      apiLimiter.check(s"analytics:ov:$ip").flatMap { rl =>
        if (!rl.allowed) TooManyRequests(ApiError("Rate limit exceeded.", "RATE_LIMITED").asJson)
        else analyticsService.getOverview(cat, days).flatMap(res => Ok(res.asJson))
      }

    case req @ GET -> Root / "api" / "analytics" / "hotspots" :? CategoryParam(cat) =>
      val ip = SecurityMiddleware.clientIp(req)
      apiLimiter.check(s"analytics:hot:$ip").flatMap { rl =>
        if (!rl.allowed) TooManyRequests(ApiError("Rate limit exceeded.", "RATE_LIMITED").asJson)
        else analyticsService.getHotspots(cat).flatMap(res => Ok(res.asJson))
      }

    case req @ GET -> Root / "api" / "analytics" / "predictions" :? CategoryParam(cat) =>
      val ip = SecurityMiddleware.clientIp(req)
      apiLimiter.check(s"analytics:pred:$ip").flatMap { rl =>
        if (!rl.allowed) TooManyRequests(ApiError("Rate limit exceeded.", "RATE_LIMITED").asJson)
        else analyticsService.getPredictions(cat).flatMap(res => Ok(res.asJson))
      }

    case req @ POST -> Root / "api" / "analytics" / "run-spark" =>
      SecurityMiddleware.requireRoles(req, jwt, Set("officer", "admin")) { (_, _) =>
        analyticsService.triggerSparkRun().flatMap {
          case Left((503, err)) => ServiceUnavailable(err.asJson)
          case Left((_, err))   => InternalServerError(err.asJson)
          case Right(msg)       => Ok(msg.asJson)
        }
      }
  }
}
