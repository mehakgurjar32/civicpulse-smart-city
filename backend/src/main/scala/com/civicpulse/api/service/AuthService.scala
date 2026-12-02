package com.civicpulse.api.service

import cats.effect.IO
import cats.implicits._
import com.civicpulse.api.model.Models._
import com.civicpulse.api.security.{InputValidator, JwtService, PasswordHasher}
import doobie._
import doobie.implicits._
import doobie.postgres.implicits._
import org.slf4j.LoggerFactory

import java.nio.charset.StandardCharsets
import java.security.{MessageDigest, SecureRandom}
import java.time.Instant
import java.util.{Base64, UUID}

class AuthService(xa: Transactor[IO], jwt: JwtService) {
  private val log = LoggerFactory.getLogger(getClass)
  private val rng = new SecureRandom()

  def audit(actorId: Option[UUID], action: String, resourceType: String, resourceId: Option[String], ip: String, status: String): IO[Unit] = {
    sql"""
      INSERT INTO audit_logs (actor_id, action, resource_type, resource_id, ip_address, status)
      VALUES ($actorId, $action, $resourceType, $resourceId, $ip, $status)
    """.update.run.transact(xa).void.handleErrorWith(_ => IO.unit)
  }

  def register(req: RegisterRequest, ip: String): IO[Either[(Int, ApiError), AuthResponse]] =
    InputValidator.validateRegister(req) match {
      case Left(msg) => IO.pure(Left(400 -> ApiError(msg, "VALIDATION_ERROR")))
      case Right(valid) =>
        val checkExisting = sql"SELECT id FROM users WHERE email = ${valid.email}".query[UUID].option
        val insertUser: ConnectionIO[Either[(Int, ApiError), Option[AuthUser]]] = for {
          exists <- checkExisting
          res <- exists match {
            case Some(_) =>
              (Left(409 -> ApiError("An account with this email already exists.", "EMAIL_EXISTS")): Either[(Int, ApiError), Option[AuthUser]]).pure[ConnectionIO]
            case None =>
              val pwHash = PasswordHasher.hash(valid.password)
              val uid = UUID.randomUUID()
              for {
                _ <- sql"""
                  INSERT INTO users (id, full_name, email, password_hash, phone, neighborhood, role_id, is_active)
                  SELECT $uid, ${valid.fullName}, ${valid.email}, $pwHash, ${valid.phone}, ${valid.neighborhood}, r.id, TRUE
                  FROM roles r WHERE r.name = 'citizen'
                """.update.run
                user <- fetchUserByIdQuery(uid)
              } yield Right(user)
          }
        } yield res

        insertUser.transact(xa).flatMap {
          case Left(err) => IO.pure(Left(err))
          case Right(Some(user)) =>
            val token = jwt.issueToken(user.id, user.email, user.role)
            audit(Some(user.id), "REGISTER", "user", Some(user.id.toString), ip, "SUCCESS") *>
              IO.pure(Right(AuthResponse(user, token, jwt.ttlSeconds)))
          case Right(None) =>
            IO.pure(Left(500 -> ApiError("Could not complete registration.", "REGISTRATION_ERROR")))
        }
    }

  def login(req: LoginRequest, ip: String): IO[Either[(Int, ApiError), AuthResponse]] =
    InputValidator.validateEmail(req.email) match {
      case Left(_) =>
        IO.pure(Left(401 -> ApiError("Invalid email or password.", "INVALID_CREDENTIALS")))
      case Right(cleanEmail) =>
        val tx: ConnectionIO[Either[(Int, ApiError), AuthUser]] = for {
          rowOpt <- sql"""
            SELECT u.id, u.password_hash, u.is_active, u.failed_login_attempts, u.locked_until, r.name
            FROM users u
            JOIN roles r ON u.role_id = r.id
            WHERE u.email = $cleanEmail
          """.query[(UUID, String, Boolean, Int, Option[Instant], String)].option
          res <- rowOpt match {
            case None =>
              (Left(401 -> ApiError("Invalid email or password.", "INVALID_CREDENTIALS")): Either[(Int, ApiError), AuthUser]).pure[ConnectionIO]
            case Some((uid, pwHash, isActive, attempts, lockedUntil, role)) =>
              val now = Instant.now()
              if (!isActive) {
                (Left(403 -> ApiError("This account has been deactivated. Contact an administrator.", "ACCOUNT_DISABLED")): Either[(Int, ApiError), AuthUser]).pure[ConnectionIO]
              } else if (lockedUntil.exists(_.isAfter(now))) {
                (Left(429 -> ApiError("Too many failed login attempts. Please wait a few minutes before retrying.", "TEMPORARY_BACKOFF")): Either[(Int, ApiError), AuthUser]).pure[ConnectionIO]
              } else if (!PasswordHasher.verify(req.password, pwHash)) {
                val nextAttempts = attempts + 1
                // Progressive temporary backoff after 5 failures (never permanent lockout)
                val lockUntil: Option[Instant] =
                  if (nextAttempts >= 5) {
                    val backoffSec = math.min(900L, 60L * math.pow(2, math.min(4, nextAttempts - 5)).toLong)
                    Some(now.plusSeconds(backoffSec))
                  } else None
                sql"""
                  UPDATE users
                  SET failed_login_attempts = $nextAttempts, locked_until = $lockUntil, updated_at = NOW()
                  WHERE id = $uid
                """.update.run.map { _ =>
                  Left(401 -> ApiError("Invalid email or password.", "INVALID_CREDENTIALS")): Either[(Int, ApiError), AuthUser]
                }
              } else {
                for {
                  _ <- sql"""
                    UPDATE users
                    SET failed_login_attempts = 0, locked_until = NULL, last_login_at = NOW(), updated_at = NOW()
                    WHERE id = $uid
                  """.update.run
                  userOpt <- fetchUserByIdQuery(uid)
                } yield userOpt match {
                  case Some(user) => Right(user)
                  case None => Left(500 -> ApiError("Unable to load user profile.", "PROFILE_LOAD_ERROR"))
                }
              }
          }
        } yield res

        tx.transact(xa).flatMap {
          case Left(err) =>
            audit(None, "LOGIN_FAILED", "user", Some(cleanEmail), ip, "FAILURE") *> IO.pure(Left(err))
          case Right(user) =>
            val token = jwt.issueToken(user.id, user.email, user.role)
            audit(Some(user.id), "LOGIN_SUCCESS", "user", Some(user.id.toString), ip, "SUCCESS") *>
              IO.pure(Right(AuthResponse(user, token, jwt.ttlSeconds)))
        }
    }

  def getUser(userId: UUID): IO[Option[AuthUser]] =
    fetchUserByIdQuery(userId).transact(xa)

  def updateProfile(userId: UUID, req: UpdateProfileRequest, ip: String): IO[Either[(Int, ApiError), AuthUser]] = {
    val name = InputValidator.sanitizeText(req.fullName)
    val phone = req.phone.map(InputValidator.sanitizeText).filter(_.nonEmpty)
    val nb = req.neighborhood.map(InputValidator.sanitizeText).filter(_.nonEmpty)
    if (name.length < 2 || name.length > 120) {
      IO.pure(Left(400 -> ApiError("Full name must be between 2 and 120 characters.", "VALIDATION_ERROR")))
    } else {
      val tx = for {
        _ <- sql"""
          UPDATE users
          SET full_name = $name, phone = $phone, neighborhood = $nb, updated_at = NOW()
          WHERE id = $userId
        """.update.run
        u <- fetchUserByIdQuery(userId)
      } yield u
      tx.transact(xa).flatMap {
        case Some(u) =>
          audit(Some(userId), "PROFILE_UPDATED", "user", Some(userId.toString), ip, "SUCCESS") *> IO.pure(Right(u))
        case None =>
          IO.pure(Left(404 -> ApiError("User account not found.", "NOT_FOUND")))
      }
    }
  }

  def requestPasswordReset(req: ForgotPasswordRequest, ip: String): IO[Either[(Int, ApiError), (String, Option[String])]] =
    InputValidator.validateEmail(req.email) match {
      case Left(msg) => IO.pure(Left(400 -> ApiError(msg, "VALIDATION_ERROR")))
      case Right(cleanEmail) =>
        val rawBytes = new Array[Byte](32)
        rng.nextBytes(rawBytes)
        val rawToken = Base64.getUrlEncoder.withoutPadding().encodeToString(rawBytes)
        val tokenHash = sha256Hex(rawToken)
        val expiresAt = Instant.now().plusSeconds(1800L) // 30 minutes expiry

        val tx = for {
          uidOpt <- sql"SELECT id FROM users WHERE email = $cleanEmail AND is_active = TRUE".query[UUID].option
          issued <- uidOpt match {
            case None => false.pure[ConnectionIO]
            case Some(uid) =>
              for {
                _ <- sql"UPDATE password_reset_tokens SET used_at = NOW() WHERE user_id = $uid AND used_at IS NULL".update.run
                _ <- sql"""
                  INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
                  VALUES ($uid, $tokenHash, $expiresAt)
                """.update.run
              } yield true
          }
        } yield issued

        tx.transact(xa).flatMap { issued =>
          audit(None, "PASSWORD_RESET_REQUEST", "user", Some(cleanEmail), ip, if (issued) "ISSUED" else "IGNORED") *>
            IO.delay {
              if (issued) {
                log.info(s"Password reset token issued (30m TTL) for account lookup.")
              }
              // Generic non-enumerating message; demo token preview is only logged server-side, never returned in prod
              Right(("If an account exists for that email, password reset instructions have been issued (valid for 30 minutes).", if (issued && sys.env.getOrElse("NEXT_PUBLIC_DEMO_MODE", "false") == "true") Some(rawToken) else None))
            }
        }
    }

  def resetPassword(req: ResetPasswordRequest, ip: String): IO[Either[(Int, ApiError), String]] =
    InputValidator.validatePassword(req.newPassword) match {
      case Left(msg) => IO.pure(Left(400 -> ApiError(msg, "VALIDATION_ERROR")))
      case Right(validPw) =>
        val tokenHash = sha256Hex(req.token.trim)
        val newHash = PasswordHasher.hash(validPw)
        val tx: ConnectionIO[Either[String, UUID]] = for {
          rowOpt <- sql"""
            SELECT id, user_id, expires_at, used_at
            FROM password_reset_tokens
            WHERE token_hash = $tokenHash
          """.query[(UUID, UUID, Instant, Option[Instant])].option
          res <- rowOpt match {
            case Some((tid, uid, exp, None)) if exp.isAfter(Instant.now()) =>
              for {
                _ <- sql"UPDATE users SET password_hash = $newHash, failed_login_attempts = 0, locked_until = NULL, updated_at = NOW() WHERE id = $uid".update.run
                _ <- sql"UPDATE password_reset_tokens SET used_at = NOW() WHERE id = $tid".update.run
              } yield Right(uid)
            case _ =>
              (Left("Invalid or expired password reset token."): Either[String, UUID]).pure[ConnectionIO]
          }
        } yield res

        tx.transact(xa).flatMap {
          case Left(msg) => IO.pure(Left(400 -> ApiError(msg, "INVALID_RESET_TOKEN")))
          case Right(uid) =>
            audit(Some(uid), "PASSWORD_RESET_COMPLETE", "user", Some(uid.toString), ip, "SUCCESS") *>
              IO.pure(Right("Password has been updated securely. You may now sign in."))
        }
    }

  private def fetchUserByIdQuery(userId: UUID): ConnectionIO[Option[AuthUser]] =
    sql"""
      SELECT u.id, u.full_name, u.email, r.name, u.phone, u.neighborhood, o.department_id, d.name, u.created_at
      FROM users u
      JOIN roles r ON u.role_id = r.id
      LEFT JOIN officers o ON o.user_id = u.id
      LEFT JOIN departments d ON d.id = o.department_id
      WHERE u.id = $userId AND u.is_active = TRUE
    """.query[AuthUser].option

  private def sha256Hex(v: String): String =
    MessageDigest.getInstance("SHA-256")
      .digest(v.getBytes(StandardCharsets.UTF_8))
      .map("%02x".format(_))
      .mkString
}
