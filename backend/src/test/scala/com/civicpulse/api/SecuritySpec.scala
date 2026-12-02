package com.civicpulse.api

import cats.effect.unsafe.implicits.global
import com.civicpulse.api.model.Models.{CreateComplaintRequest, RegisterRequest}
import com.civicpulse.api.security._
import org.scalatest.funsuite.AnyFunSuite
import org.scalatest.matchers.should.Matchers

import java.nio.file.Files
import java.util.UUID

class SecuritySpec extends AnyFunSuite with Matchers {

  test("PasswordHasher hashes and verifies with PBKDF2-HMAC-SHA256") {
    val hash = PasswordHasher.hash("StrongPass!2026")
    hash should startWith("pbkdf2_sha256$")
    PasswordHasher.verify("StrongPass!2026", hash) shouldBe true
    PasswordHasher.verify("WrongPass!2026", hash) shouldBe false
  }

  test("JwtService issues and verifies HS256 tokens and rejects tampering") {
    val jwt = new JwtService("0123456789abcdef0123456789abcdef0123456789abcdef")
    val uid = UUID.randomUUID()
    val token = jwt.issueToken(uid, "citizen@civicpulse.demo", "citizen")
    val verified = jwt.verifyToken(token)
    verified.isRight shouldBe true
    verified.toOption.get.role shouldBe "citizen"

    val tampered = token.dropRight(3) + "xyz"
    jwt.verifyToken(tampered).isLeft shouldBe true
  }

  test("InputValidator sanitizes XSS and validates coordinates and categories") {
    val req = CreateComplaintRequest(
      title = "<script>alert(1)</script>Broken streetlight",
      description = "<b>Dark</b> intersection near Main St crosswalk for 3 nights.",
      category = "Streetlights",
      addressText = "100 Main St",
      neighborhood = Some("Civic Center"),
      latitude = 37.775,
      longitude = -122.419,
      priority = Some("High"),
      uploadToken = None
    )
    val res = InputValidator.validateCreateComplaint(req)
    res.isRight shouldBe true
    res.toOption.get.title shouldBe "alert(1)Broken streetlight"

    val badLat = req.copy(latitude = 120.0)
    InputValidator.validateCreateComplaint(badLat).isLeft shouldBe true

    val badCat = req.copy(category = "UnknownCategory")
    InputValidator.validateCreateComplaint(badCat).isLeft shouldBe true
  }

  test("FileUploadValidator accepts genuine PNG signature and rejects PE/ELF executables") {
    val tmpDir = Files.createTempDirectory("civicpulse-upload-test")
    val pngBytes: Array[Byte] = Array(0x89.toByte, 0x50.toByte, 0x4e.toByte, 0x47.toByte, 0x0d.toByte, 0x0a.toByte, 0x1a.toByte, 0x0a.toByte, 0.toByte, 0.toByte, 0.toByte, 1.toByte)
    val okRes = FileUploadValidator.validateAndStore(pngBytes, Some("image/png"), "../../evil.png", tmpDir, 5242880).unsafeRunSync()
    okRes.isRight shouldBe true
    okRes.toOption.get.storedFilename should endWith(".png")
    okRes.toOption.get.storedFilename should not include ".."

    val exeBytes: Array[Byte] = Array('M'.toByte, 'Z'.toByte, 0x90.toByte, 0.toByte, 3.toByte, 0.toByte, 0.toByte, 0.toByte, 4.toByte, 0.toByte, 0.toByte, 0.toByte)
    val badRes = FileUploadValidator.validateAndStore(exeBytes, Some("image/png"), "malware.png", tmpDir, 5242880).unsafeRunSync()
    badRes.isLeft shouldBe true
  }

  test("RateLimiter enforces window thresholds") {
    val rl = new RateLimiter(3, 60L)
    rl.check("ip:1.2.3.4").unsafeRunSync().allowed shouldBe true
    rl.check("ip:1.2.3.4").unsafeRunSync().allowed shouldBe true
    rl.check("ip:1.2.3.4").unsafeRunSync().allowed shouldBe true
    val fourth = rl.check("ip:1.2.3.4").unsafeRunSync()
    fourth.allowed shouldBe false
    fourth.retryAfterSeconds should be >= 1L
  }
}
