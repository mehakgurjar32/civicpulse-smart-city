package com.civicpulse.api.routes

import cats.effect.IO
import com.civicpulse.api.config.AppConfig
import com.civicpulse.api.model.Models._
import com.civicpulse.api.security.{JwtService, RateLimiter, SecurityMiddleware}
import com.civicpulse.api.service.AuthService
import io.circe.Json
import io.circe.syntax._
import org.http4s._
import org.http4s.circe.CirceEntityCodec._
import org.http4s.dsl.io._

object AuthRoutes {

  def routes(
    authService: AuthService,
    jwt: JwtService,
    authLimiter: RateLimiter,
    cfg: AppConfig
  ): HttpRoutes[IO] = HttpRoutes.of[IO] {

    case req @ POST -> Root / "api" / "auth" / "register" =>
      val ip = SecurityMiddleware.clientIp(req)
      authLimiter.check(s"auth:reg:$ip").flatMap { rl =>
        if (!rl.allowed) {
          TooManyRequests(
            ApiError("Too many registration attempts. Please try again shortly.", "RATE_LIMITED").asJson,
            Header.Raw(org.typelevel.ci.CIString("Retry-After"), rl.retryAfterSeconds.toString)
          )
        } else {
          req.attemptAs[RegisterRequest].value.flatMap {
            case Left(_) => BadRequest(ApiError("Invalid JSON request body.", "MALFORMED_REQUEST").asJson)
            case Right(body) =>
              authService.register(body, ip).flatMap {
                case Left((409, err)) => Conflict(err.asJson)
                case Left((_, err))   => BadRequest(err.asJson)
                case Right(resp) =>
                  Created(resp.asJson).map(_.addCookie(sessionCookie(resp.token, cfg)))
              }
          }
        }
      }

    case req @ POST -> Root / "api" / "auth" / "login" =>
      val ip = SecurityMiddleware.clientIp(req)
      authLimiter.check(s"auth:login:$ip").flatMap { rl =>
        if (!rl.allowed) {
          TooManyRequests(
            ApiError("Too many login attempts. Please wait before trying again.", "RATE_LIMITED").asJson,
            Header.Raw(org.typelevel.ci.CIString("Retry-After"), rl.retryAfterSeconds.toString)
          )
        } else {
          req.attemptAs[LoginRequest].value.flatMap {
            case Left(_) => BadRequest(ApiError("Invalid JSON request body.", "MALFORMED_REQUEST").asJson)
            case Right(body) =>
              authService.login(body, ip).flatMap {
                case Left((429, err)) => TooManyRequests(err.asJson)
                case Left((403, err)) => Forbidden(err.asJson)
                case Left((_, err))   => Unauthorized(org.http4s.headers.`WWW-Authenticate`(Challenge("Bearer", "CivicPulse")), err.asJson)
                case Right(resp) =>
                  Ok(resp.asJson).map(_.addCookie(sessionCookie(resp.token, cfg)))
              }
          }
        }
      }

    case req @ POST -> Root / "api" / "auth" / "logout" =>
      val cleared = ResponseCookie(
        name = SecurityMiddleware.CookieName,
        content = "",
        maxAge = Some(0L),
        path = Some("/"),
        httpOnly = true,
        secure = cfg.cookieSecure,
        sameSite = Some(SameSite.Lax)
      )
      Ok(MessageResponse("Signed out successfully.").asJson).map(_.addCookie(cleared))

    case req @ POST -> Root / "api" / "auth" / "forgot-password" =>
      val ip = SecurityMiddleware.clientIp(req)
      authLimiter.check(s"auth:forgot:$ip").flatMap { rl =>
        if (!rl.allowed) {
          TooManyRequests(ApiError("Too many reset requests. Please try again later.", "RATE_LIMITED").asJson)
        } else {
          req.attemptAs[ForgotPasswordRequest].value.flatMap {
            case Left(_) => BadRequest(ApiError("Invalid JSON request body.", "MALFORMED_REQUEST").asJson)
            case Right(body) =>
              authService.requestPasswordReset(body, ip).flatMap {
                case Left((_, err)) => BadRequest(err.asJson)
                case Right((msg, demoTokenOpt)) =>
                  val payload = demoTokenOpt match {
                    case Some(tok) => Json.obj("message" -> msg.asJson, "demoResetToken" -> tok.asJson)
                    case None      => Json.obj("message" -> msg.asJson)
                  }
                  Ok(payload)
              }
          }
        }
      }

    case req @ POST -> Root / "api" / "auth" / "reset-password" =>
      val ip = SecurityMiddleware.clientIp(req)
      authLimiter.check(s"auth:reset:$ip").flatMap { rl =>
        if (!rl.allowed) {
          TooManyRequests(ApiError("Too many password reset attempts.", "RATE_LIMITED").asJson)
        } else {
          req.attemptAs[ResetPasswordRequest].value.flatMap {
            case Left(_) => BadRequest(ApiError("Invalid JSON request body.", "MALFORMED_REQUEST").asJson)
            case Right(body) =>
              authService.resetPassword(body, ip).flatMap {
                case Left((_, err)) => BadRequest(err.asJson)
                case Right(msg)     => Ok(MessageResponse(msg).asJson)
              }
          }
        }
      }

    case req @ GET -> Root / "api" / "auth" / "me" =>
      SecurityMiddleware.requireRoles(req, jwt, Set("citizen", "officer", "admin")) { (_, uid) =>
        authService.getUser(uid).flatMap {
          case Some(u) => Ok(u.asJson)
          case None    => NotFound(ApiError("User profile not found.", "NOT_FOUND").asJson)
        }
      }

    case req @ PUT -> Root / "api" / "auth" / "profile" =>
      SecurityMiddleware.requireRoles(req, jwt, Set("citizen", "officer", "admin")) { (_, uid) =>
        val ip = SecurityMiddleware.clientIp(req)
        req.attemptAs[UpdateProfileRequest].value.flatMap {
          case Left(_) => BadRequest(ApiError("Invalid JSON request body.", "MALFORMED_REQUEST").asJson)
          case Right(body) =>
            authService.updateProfile(uid, body, ip).flatMap {
              case Left((404, err)) => NotFound(err.asJson)
              case Left((_, err))   => BadRequest(err.asJson)
              case Right(u)         => Ok(u.asJson)
            }
        }
      }
  }

  private def sessionCookie(token: String, cfg: AppConfig): ResponseCookie =
    ResponseCookie(
      name = SecurityMiddleware.CookieName,
      content = token,
      maxAge = Some(86400L),
      path = Some("/"),
      httpOnly = true,
      secure = cfg.cookieSecure,
      sameSite = Some(SameSite.Lax)
    )
}
