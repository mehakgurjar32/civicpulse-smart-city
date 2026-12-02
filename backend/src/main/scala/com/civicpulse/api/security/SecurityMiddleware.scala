package com.civicpulse.api.security

import cats.data.{Kleisli, OptionT}
import cats.effect.IO
import com.civicpulse.api.config.AppConfig
import com.civicpulse.api.model.Models.ApiError
import io.circe.syntax._
import org.http4s._
import org.http4s.circe._
import org.http4s.dsl.io._
import org.http4s.headers.`WWW-Authenticate`
import org.http4s.server.middleware.CORS
import org.slf4j.LoggerFactory
import org.typelevel.ci.CIString

import java.util.UUID

object SecurityMiddleware {
  private val log = LoggerFactory.getLogger(getClass)
  val CookieName = "civicpulse_session"

  def securityHeaders(http: HttpRoutes[IO]): HttpRoutes[IO] = Kleisli { req =>
    http(req).map { resp =>
      resp.putHeaders(
        Header.Raw(CIString("X-Content-Type-Options"), "nosniff"),
        Header.Raw(CIString("X-Frame-Options"), "DENY"),
        Header.Raw(CIString("Referrer-Policy"), "strict-origin-when-cross-origin"),
        Header.Raw(CIString("Permissions-Policy"), "camera=(), microphone=(), geolocation=(self)"),
        Header.Raw(CIString("Cache-Control"), "no-store"),
        Header.Raw(
          CIString("Content-Security-Policy"),
          "default-src 'self'; img-src 'self' data: blob: https://*.tile.openstreetmap.org; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self';"
        )
      )
    }
  }

  def errorHandler(http: HttpRoutes[IO]): HttpRoutes[IO] = Kleisli { req =>
    OptionT {
      http(req).value.handleErrorWith { err =>
        // Log full error safely server-side, never leak stack trace or SQL details to client
        log.error(s"Unhandled server error on ${req.method} ${req.uri.path}: ${err.getClass.getSimpleName} - ${err.getMessage}", err)
        InternalServerError(ApiError("An unexpected internal error occurred. Please try again later.", "INTERNAL_ERROR").asJson)
          .map(Some(_))
      }
    }
  }

  def corsPolicy(cfg: AppConfig)(app: HttpApp[IO]): HttpApp[IO] = {
    val allowed = cfg.corsAllowedOrigin.split(",").map(_.trim).filter(_.nonEmpty).toSet
    CORS.policy
      .withAllowOriginHost(origin => allowed.contains(origin.renderString) || allowed.contains("*"))
      .withAllowCredentials(true)
      .withAllowMethodsIn(Set(Method.GET, Method.POST, Method.PUT, Method.PATCH, Method.DELETE, Method.OPTIONS))
      .withAllowHeadersIn(Set(
        CIString("Content-Type"),
        CIString("Authorization"),
        CIString("X-Requested-With")
      ))
      .apply(app)
  }

  def extractToken(req: Request[IO]): Option[String] = {
    val bearer = req.headers.get(CIString("Authorization")).flatMap { hdrs =>
      val v = hdrs.head.value
      if (v.startsWith("Bearer ")) Some(v.stripPrefix("Bearer ").trim) else None
    }
    bearer.orElse {
      req.cookies.find(_.name == CookieName).map(_.content)
    }
  }

  def clientIp(req: Request[IO]): String =
    req.headers
      .get(CIString("X-Forwarded-For"))
      .map(_.head.value.split(",").head.trim)
      .orElse(req.remoteAddr.map(_.toUriString))
      .getOrElse("unknown")

  def authenticate(req: Request[IO], jwt: JwtService): Either[IO[Response[IO]], JwtClaims] =
    extractToken(req) match {
      case None =>
        Left(Unauthorized(
          `WWW-Authenticate`(Challenge("Bearer", "CivicPulse")),
          ApiError("Authentication required.", "UNAUTHORIZED").asJson
        ))
      case Some(token) =>
        jwt.verifyToken(token) match {
          case Left(_) =>
            Left(Unauthorized(
              `WWW-Authenticate`(Challenge("Bearer", "CivicPulse")),
              ApiError("Invalid or expired session token.", "INVALID_TOKEN").asJson
            ))
          case Right(claims) => Right(claims)
        }
    }

  def requireRoles(req: Request[IO], jwt: JwtService, allowedRoles: Set[String])(
    fn: (JwtClaims, UUID) => IO[Response[IO]]
  ): IO[Response[IO]] =
    authenticate(req, jwt) match {
      case Left(errResp) => errResp
      case Right(claims) =>
        if (!allowedRoles.contains(claims.role)) {
          Forbidden(ApiError("You do not have permission to perform this action.", "FORBIDDEN").asJson)
        } else {
          scala.util.Try(UUID.fromString(claims.sub)).toOption match {
            case None =>
              Unauthorized(
                `WWW-Authenticate`(Challenge("Bearer", "CivicPulse")),
                ApiError("Invalid user identifier in token.", "INVALID_TOKEN").asJson
              )
            case Some(uid) => fn(claims, uid)
          }
        }
    }
}
