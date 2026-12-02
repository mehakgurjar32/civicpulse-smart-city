package com.civicpulse.api.security

import cats.effect.IO
import java.nio.file.{Files, Path, StandardOpenOption}
import java.nio.file.attribute.PosixFilePermissions
import java.security.MessageDigest
import java.util.UUID
import scala.util.Try

final case class VerifiedUpload(
  storedFilename: String,
  originalFilename: String,
  mimeType: String,
  sizeBytes: Int,
  sha256: String
)

object FileUploadValidator {
  private val AllowedExtensions = Set("jpg", "png", "webp")

  /**
   * Validates actual magic bytes (file signature), rejects executables/SVG/HTML,
   * generates a UUID-based filename with no path traversal, and writes to isolated storage.
   */
  def validateAndStore(
    bytes: Array[Byte],
    declaredMime: Option[String],
    originalFilename: String,
    uploadDir: Path,
    maxBytes: Int
  ): IO[Either[String, VerifiedUpload]] = IO.blocking {
    if (bytes.isEmpty) {
      Left("Uploaded file is empty.")
    } else if (bytes.length > maxBytes) {
      Left(s"File exceeds maximum allowed size of ${maxBytes / (1024 * 1024)} MB.")
    } else {
      detectSignature(bytes) match {
        case None =>
          Left("Unsupported or invalid image signature. Only genuine JPEG, PNG, and WebP images are permitted.")
        case Some((detectedMime, ext)) =>
          if (declaredMime.exists(m => m.nonEmpty && !isCompatibleMime(m, detectedMime))) {
            Left("Declared MIME type does not match actual file signature.")
          } else {
            Files.createDirectories(uploadDir)
            val safeName = s"${UUID.randomUUID()}.$ext"
            val targetPath = uploadDir.resolve(safeName).normalize()
            if (!targetPath.startsWith(uploadDir)) {
              Left("Invalid storage path.")
            } else {
              Files.write(targetPath, bytes, StandardOpenOption.CREATE_NEW, StandardOpenOption.WRITE)
              // Best-effort restrictive POSIX permissions (non-executable)
              Try {
                val perms = PosixFilePermissions.fromString("rw-r-----")
                Files.setPosixFilePermissions(targetPath, perms)
              }
              val sha256 = MessageDigest.getInstance("SHA-256")
                .digest(bytes)
                .map("%02x".format(_))
                .mkString
              val cleanOrig = originalFilename
                .replaceAll("[^A-Za-z0-9._-]", "_")
                .take(120)
              Right(VerifiedUpload(
                storedFilename = safeName,
                originalFilename = if (cleanOrig.isEmpty) s"upload.$ext" else cleanOrig,
                mimeType = detectedMime,
                sizeBytes = bytes.length,
                sha256 = sha256
              ))
            }
          }
      }
    }
  }

  def detectSignature(bytes: Array[Byte]): Option[(String, String)] = {
    if (bytes.length < 12) return None
    // Reject PE/ELF/Script signatures explicitly
    if (bytes(0) == 'M'.toByte && bytes(1) == 'Z'.toByte) return None
    if (bytes(0) == 0x7f.toByte && bytes(1) == 'E'.toByte && bytes(2) == 'L'.toByte && bytes(3) == 'F'.toByte) return None
    if (bytes(0) == '#'.toByte && bytes(1) == '!'.toByte) return None

    // JPEG: FF D8 FF
    if ((bytes(0) & 0xff) == 0xff && (bytes(1) & 0xff) == 0xd8 && (bytes(2) & 0xff) == 0xff) {
      Some(("image/jpeg", "jpg"))
    }
    // PNG: 89 50 4E 47 0D 0A 1A 0A
    else if (
      (bytes(0) & 0xff) == 0x89 && bytes(1) == 0x50 && bytes(2) == 0x4e && bytes(3) == 0x47 &&
      bytes(4) == 0x0d && bytes(5) == 0x0a && bytes(6) == 0x1a && bytes(7) == 0x0a
    ) {
      Some(("image/png", "png"))
    }
    // WebP: RIFF....WEBP
    else if (
      bytes(0) == 'R'.toByte && bytes(1) == 'I'.toByte && bytes(2) == 'F'.toByte && bytes(3) == 'F'.toByte &&
      bytes(8) == 'W'.toByte && bytes(9) == 'E'.toByte && bytes(10) == 'B'.toByte && bytes(11) == 'P'.toByte
    ) {
      Some(("image/webp", "webp"))
    } else {
      None
    }
  }

  private def isCompatibleMime(declared: String, detected: String): Boolean = {
    val norm = declared.toLowerCase.trim.split(";").headOption.getOrElse("")
    norm == detected || (norm == "image/jpg" && detected == "image/jpeg")
  }
}
