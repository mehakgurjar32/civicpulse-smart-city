package com.civicpulse.api.security

import java.security.{MessageDigest, SecureRandom}
import java.util.Base64
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec
import scala.util.Try

object PasswordHasher {
  private val Iterations = 210000
  private val KeyLengthBits = 256
  private val SaltBytes = 16
  private val rng = new SecureRandom()

  def hash(password: String): String = {
    val salt = new Array[Byte](SaltBytes)
    rng.nextBytes(salt)
    val dk = pbkdf2(password.toCharArray, salt, Iterations, KeyLengthBits)
    val b64 = Base64.getEncoder
    s"pbkdf2_sha256$$$Iterations$$${b64.encodeToString(salt)}$$${b64.encodeToString(dk)}"
  }

  def verify(password: String, storedHash: String): Boolean = {
    val parts = storedHash.split("\\$")
    if (parts.length != 4 || parts(0) != "pbkdf2_sha256") return false
    Try {
      val iter = parts(1).toInt
      if (iter < 100000 || iter > 1000000) return false
      val b64 = Base64.getDecoder
      val salt = b64.decode(parts(2))
      val expected = b64.decode(parts(3))
      val actual = pbkdf2(password.toCharArray, salt, iter, expected.length * 8)
      MessageDigest.isEqual(actual, expected)
    }.getOrElse(false)
  }

  private def pbkdf2(chars: Array[Char], salt: Array[Byte], iterations: Int, bits: Int): Array[Byte] = {
    val spec = new PBEKeySpec(chars, salt, iterations, bits)
    try {
      val skf = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256")
      skf.generateSecret(spec).getEncoded
    } finally {
      spec.clearPassword()
    }
  }
}
