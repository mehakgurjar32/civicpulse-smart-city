package com.civicpulse.api.routes

import cats.effect.IO
import com.civicpulse.api.config.AppConfig
import com.civicpulse.api.model.Models.ApiError
import com.civicpulse.api.security._
import io.circe.{Decoder, Encoder}
import io.circe.generic.semiauto._
import io.circe.parser.decode
import io.circe.syntax._
import org.http4s._
import org.http4s.circe.CirceEntityCodec._
import org.http4s.dsl.io._
import org.http4s.multipart.Multipart
import org.typelevel.ci.CIString

import java.nio.charset.StandardCharsets
import java.nio.file.Files
import java.security.MessageDigest
import java.time.Instant
import java.util.{Base64, UUID}
import javax.crypto.Mac
import javax.crypto.spec.SecretKeySpec

final case class SignedUploadPayload(
  userId: String,
  storedFilename: String,
  originalFilename: String,
  mimeType: String,
  sizeBytes: Int,
  sha256: String,
  exp: Long
)
object SignedUploadPayload {
  implicit val encoder: Encoder[SignedUploadPayload] = deriveEncoder
  implicit val decoder: Decoder[SignedUploadPayload] = deriveDecoder
}

final case class UploadResponseDto(
  uploadToken: String,
  storedFilename: String,
  url: String,
  originalFilename: String,
  mimeType: String,
  sizeBytes: Int
)
object UploadResponseDto {
  implicit val encoder: Encoder[UploadResponseDto] = deriveEncoder
}

class UploadTokenService(secret: String) {
  private val keyBytes = secret.getBytes(StandardCharsets.UTF_8)
  private val b64Enc = Base64.getUrlEncoder.withoutPadding()
  private val b64Dec = Base64.getUrlDecoder

  def sign(userId: UUID, up: VerifiedUpload): String = {
    val payload = SignedUploadPayload(
      userId = userId.toString,
      storedFilename = up.storedFilename,
      originalFilename = up.originalFilename,
      mimeType = up.mimeType,
      sizeBytes = up.sizeBytes,
      sha256 = up.sha256,
      exp = Instant.now().getEpochSecond + 3600L
    )
    val b64 = b64Enc.encodeToString(payload.asJson.noSpaces.getBytes(StandardCharsets.UTF_8))
    s"$b64.${hmac(b64)}"
  }

  def verify(token: String, expectedUserId: UUID): Either[String, VerifiedUpload] = {
    val parts = token.split("\\.")
    if (parts.length != 2) return Left("Invalid upload token format.")
    val expectedSig = hmac(parts(0))
    if (!MessageDigest.isEqual(parts(1).getBytes(StandardCharsets.UTF_8), expectedSig.getBytes(StandardCharsets.UTF_8))) {
      return Left("Invalid upload token signature.")
    }
    val jsonStr = try {
      new String(b64Dec.decode(parts(0)), StandardCharsets.UTF_8)
    } catch {
      case _: IllegalArgumentException => return Left("Malformed upload token.")
    }
    decode[SignedUploadPayload](jsonStr) match {
      case Left(_) => Left("Invalid upload receipt.")
      case Right(p) =>
        if (p.exp < Instant.now().getEpochSecond) Left("Upload token expired. Please re-upload the image.")
        else if (p.userId != expectedUserId.toString) Left("Upload token does not belong to current user.")
        else Right(VerifiedUpload(p.storedFilename, p.originalFilename, p.mimeType, p.sizeBytes, p.sha256))
    }
  }

  private def hmac(data: String): String = {
    val mac = Mac.getInstance("HmacSHA256")
    mac.init(new SecretKeySpec(keyBytes, "HmacSHA256"))
    b64Enc.encodeToString(mac.doFinal(data.getBytes(StandardCharsets.UTF_8)))
  }
}

object UploadRoutes {
  def routes(
    cfg: AppConfig,
    jwt: JwtService,
    uploadLimiter: RateLimiter,
    uploadTokens: UploadTokenService
  ): HttpRoutes[IO] = HttpRoutes.of[IO] {

    case req @ POST -> Root / "api" / "uploads" =>
      SecurityMiddleware.requireRoles(req, jwt, Set("citizen", "officer", "admin")) { (_, uid) =>
        val ip = SecurityMiddleware.clientIp(req)
        uploadLimiter.check(s"upload:$uid:$ip").flatMap { rl =>
          if (!rl.allowed) {
            TooManyRequests(ApiError("Upload rate limit exceeded. Please wait a moment.", "RATE_LIMITED").asJson)
          } else {
            req.decode[Multipart[IO]] { mp =>
              mp.parts.find(_.name.contains("file")) match {
                case None =>
                  BadRequest(ApiError("Missing 'file' part in multipart upload.", "MISSING_FILE").asJson)
                case Some(part) =>
                  val origName = part.filename.getOrElse("evidence.jpg")
                  val declaredMime = part.headers.get(CIString("Content-Type")).map(_.head.value)
                  part.body.take(cfg.maxUploadBytes.toLong + 1L).compile.to(Array).flatMap { bytes =>
                    FileUploadValidator.validateAndStore(bytes, declaredMime, origName, cfg.uploadDir, cfg.maxUploadBytes).flatMap {
                      case Left(msg) => BadRequest(ApiError(msg, "UPLOAD_VALIDATION_FAILED").asJson)
                      case Right(up) =>
                        val token = uploadTokens.sign(uid, up)
                        Created(UploadResponseDto(
                          uploadToken = token,
                          storedFilename = up.storedFilename,
                          url = s"/api/uploads/${up.storedFilename}",
                          originalFilename = up.originalFilename,
                          mimeType = up.mimeType,
                          sizeBytes = up.sizeBytes
                        ).asJson)
                    }
                  }
              }
            }.handleErrorWith { _ =>
              BadRequest(ApiError("Invalid multipart file upload request.", "MALFORMED_UPLOAD").asJson)
            }
          }
        }
      }

    case GET -> Root / "api" / "uploads" / filename =>
      if (!InputValidator.isSafeStoredFilename(filename)) {
        BadRequest(ApiError("Invalid filename.", "INVALID_FILENAME").asJson)
      } else {
        val target = cfg.uploadDir.resolve(filename).normalize()
        if (!target.startsWith(cfg.uploadDir) || !Files.isRegularFile(target)) {
          NotFound(ApiError("Uploaded image not found.", "NOT_FOUND").asJson)
        } else {
          val mime =
            if (filename.endsWith(".png")) MediaType.image.png
            else if (filename.endsWith(".webp")) MediaType.image.webp
            else MediaType.image.jpeg
          IO.blocking(Files.readAllBytes(target)).flatMap { bytes =>
            IO.pure(
              Response[IO](Status.Ok)
                .withEntity(bytes)(EntityEncoder.byteArrayEncoder[IO])
                .withContentType(org.http4s.headers.`Content-Type`(mime))
                .putHeaders(
                  Header.Raw(CIString("Content-Disposition"), s"""inline; filename="$filename""""),
                  Header.Raw(CIString("X-Content-Type-Options"), "nosniff")
                )
            )
          }
        }
      }
  }
}
