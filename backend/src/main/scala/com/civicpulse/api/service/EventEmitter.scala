package com.civicpulse.api.service

import cats.effect.IO
import io.circe.syntax._
import io.circe.Json
import org.slf4j.LoggerFactory
import java.nio.charset.StandardCharsets
import java.nio.file.{Files, Path, StandardCopyOption}
import java.time.Instant
import java.util.UUID

/**
 * Emits structured JSON complaint lifecycle events to EVENT_SPOOL_DIR
 * using atomic write-then-move so Apache Spark Structured Streaming
 * never reads partially written files.
 */
class EventEmitter(eventSpoolDir: Path) {
  private val log = LoggerFactory.getLogger(getClass)

  def emitComplaintEvent(
    eventType: String,
    complaintId: UUID,
    trackingCode: String,
    category: String,
    status: String,
    priority: String,
    neighborhood: Option[String],
    latitude: Double,
    longitude: Double,
    departmentId: Option[Int],
    submittedAt: Instant,
    resolvedAt: Option[Instant]
  ): IO[Unit] = IO.blocking {
    Files.createDirectories(eventSpoolDir)
    val tmpDir = eventSpoolDir.getParent.resolve("tmp")
    Files.createDirectories(tmpDir)

    val payload = Json.obj(
      "eventId" -> UUID.randomUUID().toString.asJson,
      "eventType" -> eventType.asJson,
      "eventTimestamp" -> Instant.now().toString.asJson,
      "complaintId" -> complaintId.toString.asJson,
      "trackingCode" -> trackingCode.asJson,
      "category" -> category.asJson,
      "status" -> status.asJson,
      "priority" -> priority.asJson,
      "neighborhood" -> neighborhood.asJson,
      "latitude" -> latitude.asJson,
      "longitude" -> longitude.asJson,
      "departmentId" -> departmentId.asJson,
      "submittedAt" -> submittedAt.toString.asJson,
      "resolvedAt" -> resolvedAt.map(_.toString).asJson
    )

    val fileName = s"evt_${System.currentTimeMillis()}_${UUID.randomUUID()}.json"
    val tmpFile = tmpDir.resolve(fileName)
    val destFile = eventSpoolDir.resolve(fileName)
    Files.write(tmpFile, (payload.noSpaces + "\n").getBytes(StandardCharsets.UTF_8))
    Files.move(tmpFile, destFile, StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING)
    ()
  }.handleErrorWith { err =>
    IO.delay(log.warn(s"Non-fatal event emission failure for $trackingCode: ${err.getMessage}"))
  }
}
