package com.civicpulse.api.routes

import cats.effect.IO
import com.civicpulse.api.model.Models._
import com.civicpulse.api.security.{JwtService, RateLimiter, SecurityMiddleware, VerifiedUpload}
import com.civicpulse.api.service.ComplaintService
import io.circe.syntax._
import org.http4s._
import org.http4s.circe.CirceEntityCodec._
import org.http4s.dsl.io._

import java.util.UUID
import scala.util.Try

object ComplaintRoutes {

  object CategoryParam extends OptionalQueryParamDecoderMatcher[String]("category")
  object StatusParam extends OptionalQueryParamDecoderMatcher[String]("status")
  object PriorityParam extends OptionalQueryParamDecoderMatcher[String]("priority")
  object NeighborhoodParam extends OptionalQueryParamDecoderMatcher[String]("neighborhood")
  object SearchParam extends OptionalQueryParamDecoderMatcher[String]("search")
  object DaysParam extends OptionalQueryParamDecoderMatcher[Int]("days")
  object LimitParam extends OptionalQueryParamDecoderMatcher[Int]("limit")
  object OffsetParam extends OptionalQueryParamDecoderMatcher[Int]("offset")

  def routes(
    complaintService: ComplaintService,
    jwt: JwtService,
    apiLimiter: RateLimiter,
    uploadTokens: UploadTokenService
  ): HttpRoutes[IO] = HttpRoutes.of[IO] {

    case req @ GET -> Root / "api" / "complaints" / "public" :? CategoryParam(cat) +& StatusParam(st) +& NeighborhoodParam(nb) +& DaysParam(days) =>
      val ip = SecurityMiddleware.clientIp(req)
      apiLimiter.check(s"public:map:$ip").flatMap { rl =>
        if (!rl.allowed) TooManyRequests(ApiError("Rate limit exceeded.", "RATE_LIMITED").asJson)
        else complaintService.listPublicMapIssues(cat, st, nb, days).flatMap(rows => Ok(rows.asJson))
      }

    case req @ GET -> Root / "api" / "complaints" :? CategoryParam(cat) +& StatusParam(st) +& PriorityParam(prio) +& NeighborhoodParam(nb) +& SearchParam(q) +& LimitParam(lim) +& OffsetParam(off) =>
      SecurityMiddleware.requireRoles(req, jwt, Set("citizen", "officer", "admin")) { (claims, uid) =>
        complaintService.listComplaints(
          viewerId = uid,
          viewerRole = claims.role,
          category = cat,
          status = st,
          priority = prio,
          neighborhood = nb,
          search = q,
          limit = lim.getOrElse(50),
          offset = off.getOrElse(0)
        ).flatMap(list => Ok(list.asJson))
      }

    case req @ POST -> Root / "api" / "complaints" =>
      SecurityMiddleware.requireRoles(req, jwt, Set("citizen", "officer", "admin")) { (_, uid) =>
        val ip = SecurityMiddleware.clientIp(req)
        apiLimiter.check(s"submit:$uid:$ip").flatMap { rl =>
          if (!rl.allowed) {
            TooManyRequests(ApiError("Complaint submission rate limit reached. Please wait briefly.", "RATE_LIMITED").asJson)
          } else {
            req.attemptAs[CreateComplaintRequest].value.flatMap {
              case Left(_) => BadRequest(ApiError("Invalid complaint payload.", "MALFORMED_REQUEST").asJson)
              case Right(body) =>
                val verifiedUploadRes: Either[String, Option[VerifiedUpload]] = body.uploadToken match {
                  case None | Some("") => Right(None)
                  case Some(tok)       => uploadTokens.verify(tok, uid).map(Some(_))
                }
                verifiedUploadRes match {
                  case Left(msg) => BadRequest(ApiError(msg, "INVALID_UPLOAD_TOKEN").asJson)
                  case Right(upOpt) =>
                    complaintService.createComplaint(uid, body, upOpt, ip).flatMap {
                      case Left((_, err)) => BadRequest(err.asJson)
                      case Right(detail)  => Created(detail.asJson)
                    }
                }
            }
          }
        }
      }

    case req @ GET -> Root / "api" / "complaints" / idStr =>
      SecurityMiddleware.requireRoles(req, jwt, Set("citizen", "officer", "admin")) { (claims, uid) =>
        Try(UUID.fromString(idStr)).toOption match {
          case None => BadRequest(ApiError("Invalid complaint ID format.", "INVALID_ID").asJson)
          case Some(cid) =>
            complaintService.getComplaintDetail(cid, uid, claims.role).flatMap {
              case Left((403, err)) => Forbidden(err.asJson)
              case Left((404, err)) => NotFound(err.asJson)
              case Left((_, err))   => BadRequest(err.asJson)
              case Right(detail)    => Ok(detail.asJson)
            }
        }
      }

    case req @ PATCH -> Root / "api" / "complaints" / idStr / "status" =>
      SecurityMiddleware.requireRoles(req, jwt, Set("officer", "admin")) { (_, uid) =>
        val ip = SecurityMiddleware.clientIp(req)
        Try(UUID.fromString(idStr)).toOption match {
          case None => BadRequest(ApiError("Invalid complaint ID format.", "INVALID_ID").asJson)
          case Some(cid) =>
            req.attemptAs[UpdateStatusRequest].value.flatMap {
              case Left(_) => BadRequest(ApiError("Invalid status update payload.", "MALFORMED_REQUEST").asJson)
              case Right(body) =>
                complaintService.updateStatus(cid, uid, body, ip).flatMap {
                  case Left((404, err)) => NotFound(err.asJson)
                  case Left((_, err))   => BadRequest(err.asJson)
                  case Right(detail)    => Ok(detail.asJson)
                }
            }
        }
      }

    case req @ PATCH -> Root / "api" / "complaints" / idStr / "assign" =>
      SecurityMiddleware.requireRoles(req, jwt, Set("officer", "admin")) { (_, uid) =>
        val ip = SecurityMiddleware.clientIp(req)
        Try(UUID.fromString(idStr)).toOption match {
          case None => BadRequest(ApiError("Invalid complaint ID format.", "INVALID_ID").asJson)
          case Some(cid) =>
            req.attemptAs[AssignComplaintRequest].value.flatMap {
              case Left(_) => BadRequest(ApiError("Invalid assignment payload.", "MALFORMED_REQUEST").asJson)
              case Right(body) =>
                complaintService.assignComplaint(cid, uid, body, ip).flatMap {
                  case Left((404, err)) => NotFound(err.asJson)
                  case Left((_, err))   => BadRequest(err.asJson)
                  case Right(detail)    => Ok(detail.asJson)
                }
            }
        }
      }
  }
}
