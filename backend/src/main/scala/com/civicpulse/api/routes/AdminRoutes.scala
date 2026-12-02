package com.civicpulse.api.routes

import cats.effect.IO
import com.civicpulse.api.model.Models._
import com.civicpulse.api.security.{JwtService, SecurityMiddleware}
import com.civicpulse.api.service.AdminService
import io.circe.syntax._
import org.http4s._
import org.http4s.circe.CirceEntityCodec._
import org.http4s.dsl.io._

import java.util.UUID
import scala.util.Try

object AdminRoutes {

  def routes(adminService: AdminService, jwt: JwtService): HttpRoutes[IO] = HttpRoutes.of[IO] {

    case GET -> Root / "api" / "departments" =>
      adminService.listDepartments().flatMap(list => Ok(list.asJson))

    case req @ POST -> Root / "api" / "departments" =>
      SecurityMiddleware.requireRoles(req, jwt, Set("admin")) { (_, uid) =>
        val ip = SecurityMiddleware.clientIp(req)
        req.attemptAs[CreateDepartmentRequest].value.flatMap {
          case Left(_) => BadRequest(ApiError("Invalid department payload.", "MALFORMED_REQUEST").asJson)
          case Right(body) =>
            adminService.createDepartment(body, uid, ip).flatMap {
              case Left((409, err)) => Conflict(err.asJson)
              case Left((_, err))   => BadRequest(err.asJson)
              case Right(d)         => Created(d.asJson)
            }
        }
      }

    case req @ GET -> Root / "api" / "officers" =>
      SecurityMiddleware.requireRoles(req, jwt, Set("officer", "admin")) { (_, _) =>
        adminService.listOfficers().flatMap(list => Ok(list.asJson))
      }

    case req @ POST -> Root / "api" / "officers" =>
      SecurityMiddleware.requireRoles(req, jwt, Set("admin")) { (_, uid) =>
        val ip = SecurityMiddleware.clientIp(req)
        req.attemptAs[CreateOfficerRequest].value.flatMap {
          case Left(_) => BadRequest(ApiError("Invalid officer payload.", "MALFORMED_REQUEST").asJson)
          case Right(body) =>
            adminService.createOfficer(body, uid, ip).flatMap {
              case Left((404, err)) => NotFound(err.asJson)
              case Left((409, err)) => Conflict(err.asJson)
              case Left((_, err))   => BadRequest(err.asJson)
              case Right(off)       => Created(off.asJson)
            }
        }
      }

    case req @ GET -> Root / "api" / "notifications" =>
      SecurityMiddleware.requireRoles(req, jwt, Set("citizen", "officer", "admin")) { (_, uid) =>
        adminService.listNotifications(uid).flatMap(list => Ok(list.asJson))
      }

    case req @ PATCH -> Root / "api" / "notifications" / idStr / "read" =>
      SecurityMiddleware.requireRoles(req, jwt, Set("citizen", "officer", "admin")) { (_, uid) =>
        Try(UUID.fromString(idStr)).toOption match {
          case None => BadRequest(ApiError("Invalid notification ID.", "INVALID_ID").asJson)
          case Some(nid) =>
            adminService.markNotificationRead(uid, nid).flatMap {
              case true  => Ok(MessageResponse("Notification marked as read.").asJson)
              case false => NotFound(ApiError("Notification not found.", "NOT_FOUND").asJson)
            }
        }
      }

    case req @ POST -> Root / "api" / "notifications" / "read-all" =>
      SecurityMiddleware.requireRoles(req, jwt, Set("citizen", "officer", "admin")) { (_, uid) =>
        adminService.markAllNotificationsRead(uid).flatMap { cnt =>
          Ok(MessageResponse(s"$cnt notification(s) marked as read.").asJson)
        }
      }

    case GET -> Root / "api" / "announcements" =>
      adminService.listAnnouncements().flatMap(list => Ok(list.asJson))

    case req @ GET -> Root / "api" / "audit-logs" =>
      SecurityMiddleware.requireRoles(req, jwt, Set("admin")) { (_, _) =>
        adminService.listAuditLogs(80).flatMap(list => Ok(list.asJson))
      }
  }
}
