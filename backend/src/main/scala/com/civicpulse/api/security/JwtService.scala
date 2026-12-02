package com.civicpulse.api.security

import io.circe.{Decoder, Encoder}
import io.circe.generic.semiauto._
import io.circe.parser.decode
import io.circe.syntax._
import java.nio.charset.StandardCharsets
import java.security.MessageDigest
import java.time.Instant
import java.util.{Base64, UUID}
import javax.crypto.Mac
import javax.crypto.spec.SecretKeySpec

final case class JwtClaims(
  sub: String,
  email: String,
  role: String,
  iat: Long,
  exp: Long,
  jti: String
)

object JwtClaims {
  implicit val encoder: Encoder[JwtClaims] = deriveEncoder
  implicit val decoder: Decoder[JwtClaims] = deriveDecoder
}

class JwtService(secret: String, val ttlSeconds: Long = 86400L) {
  private val keyBytes = secret.getBytes(StandardCharsets.UTF_8)
  private val b64UrlEnc = Base64.getUrlEncoder.withoutPadding()
  private val b64UrlDec = Base64.getUrlDecoder
  private val headerB64 = b64UrlEnc.encodeToString("""{"alg":"HS256","typ":"JWT"}""".getBytes(StandardCharsets.UTF_8))

  def issueToken(userId: UUID, email: String, role: String): String = {
    val now = Instant.now().getEpochSecond
    val claims = JwtClaims(
      sub = userId.toString,
      email = email,
      role = role,
      iat = now,
      exp = now + ttlSeconds,
      jti = UUID.randomUUID().toString
    )
    val payloadB64 = b64UrlEnc.encodeToString(claims.asJson.noSpaces.getBytes(StandardCharsets.UTF_8))
    val signingInput = s"$headerB64.$payloadB64"
    val sig = sign(signingInput)
    s"$signingInput.$sig"
  }

  def verifyToken(token: String): Either[String, JwtClaims] = {
    val parts = token.split("\\.")
    if (parts.length != 3) return Left("Malformed token")
    val signingInput = s"${parts(0)}.${parts(1)}"
    val expectedSig = sign(signingInput)
    val actualSigBytes = parts(2).getBytes(StandardCharsets.UTF_8)
    val expectedSigBytes = expectedSig.getBytes(StandardCharsets.UTF_8)
    if (!MessageDigest.isEqual(actualSigBytes, expectedSigBytes)) {
      return Left("Invalid signature")
    }
    val payloadJson = try {
      new String(b64UrlDec.decode(parts(1)), StandardCharsets.UTF_8)
    } catch {
      case _: IllegalArgumentException => return Left("Invalid payload encoding")
    }
    decode[JwtClaims](payloadJson) match {
      case Left(_) => Left("Invalid claims")
      case Right(claims) =>
        val now = Instant.now().getEpochSecond
        if (claims.exp <= now) Left("Token expired")
        else Right(claims)
    }
  }

  private def sign(input: String): String = {
    val mac = Mac.getInstance("HmacSHA256")
    mac.init(new SecretKeySpec(keyBytes, "HmacSHA256"))
    b64UrlEnc.encodeToString(mac.doFinal(input.getBytes(StandardCharsets.UTF_8)))
  }
}
