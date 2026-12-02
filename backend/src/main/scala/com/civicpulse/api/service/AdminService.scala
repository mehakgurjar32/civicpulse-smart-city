package com.civicpulse.api.service

import cats.effect.IO
import cats.implicits._
import com.civicpulse.api.model.Models._
import com.civicpulse.api.security.{InputValidator, PasswordHasher}
import doobie._
import doobie.implicits._
import doobie.postgres.implicits._

import java.util.UUID

class AdminService(xa: Transactor[IO]) {

  def listDepartments(): IO[List[DepartmentDto]] =
    sql"""
      SELECT d.id, d.code, d.name, d.description, d.contact_email, d.sla_hours,
             COUNT(c.id) FILTER (WHERE c.status <> 'Resolved') AS active_cnt,
             COUNT(c.id) FILTER (WHERE c.status = 'Resolved') AS resolved_cnt
      FROM departments d
      LEFT JOIN complaints c ON c.department_id = d.id
      GROUP BY d.id
      ORDER BY d.id ASC
    """.query[DepartmentDto].to[List].transact(xa)

  def createDepartment(req: CreateDepartmentRequest, actorId: UUID, ip: String): IO[Either[(Int, ApiError), DepartmentDto]] =
    InputValidator.validateDepartment(req) match {
      case Left(msg) => IO.pure(Left(400 -> ApiError(msg, "VALIDATION_ERROR")))
      case Right(valid) =>
        val tx: ConnectionIO[Either[(Int, ApiError), DepartmentDto]] = for {
          exists <- sql"SELECT id FROM departments WHERE code = ${valid.code} OR lower(name) = lower(${valid.name})".query[Int].option
          res <- exists match {
            case Some(_) => Left(409 -> ApiError("Department code or name already exists.", "CONFLICT")).asInstanceOf[Either[(Int, ApiError), DepartmentDto]].pure[ConnectionIO]
            case None =>
              for {
                id <- sql"""
                  INSERT INTO departments (code, name, description, contact_email, sla_hours)
                  VALUES (${valid.code}, ${valid.name}, ${valid.description}, ${valid.contactEmail}, ${valid.slaHours})
                """.update.withUniqueGeneratedKeys[Int]("id")
                _ <- sql"""
                  INSERT INTO audit_logs (actor_id, action, resource_type, resource_id, ip_address, status)
                  VALUES ($actorId, 'DEPARTMENT_CREATED', 'department', ${id.toString}, $ip, 'SUCCESS')
                """.update.run
              } yield Right(DepartmentDto(id, valid.code, valid.name, valid.description, valid.contactEmail, valid.slaHours, 0L, 0L))
          }
        } yield res
        tx.transact(xa)
    }

  def listOfficers(): IO[List[OfficerDto]] =
    sql"""
      SELECT o.id, u.id, u.full_name, u.email, d.id, d.name, o.badge_number, o.title, o.is_available
      FROM officers o
      JOIN users u ON o.user_id = u.id
      JOIN departments d ON o.department_id = d.id
      WHERE u.is_active = TRUE
      ORDER BY d.name ASC, u.full_name ASC
    """.query[OfficerDto].to[List].transact(xa)

  def createOfficer(req: CreateOfficerRequest, actorId: UUID, ip: String): IO[Either[(Int, ApiError), OfficerDto]] = {
    val name = InputValidator.sanitizeText(req.fullName)
    val badge = InputValidator.sanitizeText(req.badgeNumber).toUpperCase
    val title = InputValidator.sanitizeText(req.title)

    (InputValidator.validateEmail(req.email), InputValidator.validatePassword(req.password)) match {
      case (Left(msg), _) => IO.pure(Left(400 -> ApiError(msg, "VALIDATION_ERROR")))
      case (_, Left(msg)) => IO.pure(Left(400 -> ApiError(msg, "VALIDATION_ERROR")))
      case _ if name.length < 2 || badge.length < 3 || title.length < 2 =>
        IO.pure(Left(400 -> ApiError("Invalid officer name, badge number, or title.", "VALIDATION_ERROR")))
      case (Right(email), Right(pw)) =>
        val uid = UUID.randomUUID()
        val oid = UUID.randomUUID()
        val pwHash = PasswordHasher.hash(pw)
        val tx: ConnectionIO[Either[(Int, ApiError), OfficerDto]] = for {
          deptOpt <- sql"SELECT name FROM departments WHERE id = ${req.departmentId}".query[String].option
          emailExists <- sql"SELECT id FROM users WHERE email = $email".query[UUID].option
          badgeExists <- sql"SELECT id FROM officers WHERE badge_number = $badge".query[UUID].option
          res <- (deptOpt, emailExists, badgeExists) match {
            case (None, _, _) => (Left(404 -> ApiError("Department not found.", "NOT_FOUND")): Either[(Int, ApiError), OfficerDto]).pure[ConnectionIO]
            case (_, Some(_), _) => (Left(409 -> ApiError("An account with this email already exists.", "EMAIL_EXISTS")): Either[(Int, ApiError), OfficerDto]).pure[ConnectionIO]
            case (_, _, Some(_)) => (Left(409 -> ApiError("Badge number already exists.", "BADGE_EXISTS")): Either[(Int, ApiError), OfficerDto]).pure[ConnectionIO]
            case (Some(deptName), None, None) =>
              for {
                _ <- sql"""
                  INSERT INTO users (id, full_name, email, password_hash, role_id, is_active)
                  SELECT $uid, $name, $email, $pwHash, r.id, TRUE FROM roles r WHERE r.name = 'officer'
                """.update.run
                _ <- sql"""
                  INSERT INTO officers (id, user_id, department_id, badge_number, title, is_available)
                  VALUES ($oid, $uid, ${req.departmentId}, $badge, $title, TRUE)
                """.update.run
                _ <- sql"""
                  INSERT INTO audit_logs (actor_id, action, resource_type, resource_id, ip_address, status)
                  VALUES ($actorId, 'OFFICER_CREATED', 'officer', ${oid.toString}, $ip, 'SUCCESS')
                """.update.run
              } yield Right(OfficerDto(oid, uid, name, email, req.departmentId, deptName, badge, title, isAvailable = true))
          }
        } yield res
        tx.transact(xa)
    }
  }

  def listNotifications(userId: UUID): IO[List[NotificationDto]] =
    sql"""
      SELECT id, complaint_id, notification_type, title, message, is_read, created_at
      FROM notifications
      WHERE user_id = $userId
      ORDER BY created_at DESC
      LIMIT 50
    """.query[NotificationDto].to[List].transact(xa)

  def markNotificationRead(userId: UUID, notifId: UUID): IO[Boolean] =
    sql"UPDATE notifications SET is_read = TRUE WHERE id = $notifId AND user_id = $userId"
      .update.run.transact(xa).map(_ > 0)

  def markAllNotificationsRead(userId: UUID): IO[Int] =
    sql"UPDATE notifications SET is_read = TRUE WHERE user_id = $userId AND is_read = FALSE"
      .update.run.transact(xa)

  def listAnnouncements(): IO[List[AnnouncementDto]] =
    sql"""
      SELECT a.id, a.title, a.summary, d.name, a.neighborhood, a.severity, a.is_demo_data, a.published_at
      FROM civic_announcements a
      LEFT JOIN departments d ON d.id = a.department_id
      ORDER BY a.published_at DESC
      LIMIT 12
    """.query[AnnouncementDto].to[List].transact(xa)

  def listAuditLogs(limit: Int = 50): IO[List[AuditLogDto]] = {
    val safeLimit = math.max(1, math.min(200, limit))
    sql"""
      SELECT l.id, u.email, l.action, l.resource_type, l.resource_id, l.ip_address, l.status, l.created_at
      FROM audit_logs l
      LEFT JOIN users u ON u.id = l.actor_id
      ORDER BY l.created_at DESC
      LIMIT $safeLimit
    """.query[AuditLogDto].to[List].transact(xa)
  }
}
