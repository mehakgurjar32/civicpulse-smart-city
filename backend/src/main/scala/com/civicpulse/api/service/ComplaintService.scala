package com.civicpulse.api.service

import cats.effect.IO
import cats.implicits._
import com.civicpulse.api.model.Models._
import com.civicpulse.api.security.{InputValidator, VerifiedUpload}
import doobie._
import doobie.implicits._
import doobie.postgres.implicits._

import java.time.Instant
import java.util.UUID
import scala.util.Random

class ComplaintService(xa: Transactor[IO], emitter: EventEmitter) {

  private case class RawComplaintRow(
    id: UUID,
    trackingCode: String,
    citizenId: UUID,
    title: String,
    description: String,
    category: String,
    status: String,
    priority: String,
    addressText: String,
    neighborhood: Option[String],
    latitude: Double,
    longitude: Double,
    departmentId: Option[Int],
    departmentName: Option[String],
    citizenName: Option[String],
    resolutionNotes: Option[String],
    isDemoData: Boolean,
    submittedAt: Instant,
    resolvedAt: Option[Instant]
  )

  def createComplaint(
    citizenId: UUID,
    req: CreateComplaintRequest,
    pendingUpload: Option[VerifiedUpload],
    ip: String
  ): IO[Either[(Int, ApiError), ComplaintDetailDto]] =
    InputValidator.validateCreateComplaint(req) match {
      case Left(msg) => IO.pure(Left(400 -> ApiError(msg, "VALIDATION_ERROR")))
      case Right(valid) =>
        val cid = UUID.randomUUID()
        val now = Instant.now()
        val trackingCode = s"CP-${java.time.Year.now().getValue}-${10000 + Random.nextInt(89999)}"
        val prio = valid.priority.getOrElse("Medium")

        val tx = for {
          locOpt <- valid.neighborhood match {
            case Some(nb) =>
              sql"SELECT id, neighborhood FROM locations WHERE lower(neighborhood) = lower($nb) LIMIT 1"
                .query[(Int, String)].option
            case None =>
              // Snap to nearest neighborhood center
              sql"""
                SELECT id, neighborhood FROM locations
                ORDER BY ((center_lat - ${valid.latitude}) * (center_lat - ${valid.latitude}) +
                          (center_lng - ${valid.longitude}) * (center_lng - ${valid.longitude})) ASC
                LIMIT 1
              """.query[(Int, String)].option
          }
          locId = locOpt.map(_._1)
          resolvedNb = valid.neighborhood.orElse(locOpt.map(_._2))

          _ <- sql"""
            INSERT INTO complaints (
              id, tracking_code, citizen_id, location_id, title, description, category,
              status, priority, address_text, neighborhood, latitude, longitude, is_demo_data,
              submitted_at, created_at, updated_at
            ) VALUES (
              $cid, $trackingCode, $citizenId, $locId, ${valid.title}, ${valid.description}, ${valid.category},
              'Pending', $prio, ${valid.addressText}, $resolvedNb, ${valid.latitude}, ${valid.longitude}, FALSE,
              $now, $now, $now
            )
          """.update.run

          _ <- sql"""
            INSERT INTO complaint_status_history (complaint_id, previous_status, new_status, changed_by, notes, changed_at)
            VALUES ($cid, NULL, 'Pending', $citizenId, 'Complaint submitted by citizen.', $now)
          """.update.run

          _ <- pendingUpload match {
            case Some(up) =>
              sql"""
                INSERT INTO complaint_images (complaint_id, stored_filename, original_filename, mime_type, file_size_bytes, sha256_checksum, uploaded_by)
                VALUES ($cid, ${up.storedFilename}, ${up.originalFilename}, ${up.mimeType}, ${up.sizeBytes}, ${up.sha256}, $citizenId)
              """.update.run
            case None => 0.pure[ConnectionIO]
          }

          // Citizen confirmation notification
          _ <- sql"""
            INSERT INTO notifications (user_id, complaint_id, notification_type, title, message)
            VALUES (
              $citizenId, $cid, 'complaint_received',
              ${s"Complaint $trackingCode Received"},
              ${s"Your report '${valid.title}' has been logged and is Pending municipal review."}
            )
          """.update.run

          // Notify officers/admins of new complaint (and highlight if High/Critical)
          notifType = if (prio == "High" || prio == "Critical") "high_priority_issue" else "new_complaint"
          notifTitle = if (prio == "High" || prio == "Critical") s"High-Priority Alert: $trackingCode" else s"New Complaint: $trackingCode"
          _ <- sql"""
            INSERT INTO notifications (user_id, complaint_id, notification_type, title, message)
            SELECT u.id, $cid, $notifType, $notifTitle,
                   ${s"[${valid.category}] ${valid.title} reported in ${resolvedNb.getOrElse("Urban Area")}."}
            FROM users u
            JOIN roles r ON u.role_id = r.id
            WHERE r.name IN ('officer', 'admin') AND u.is_active = TRUE
          """.update.run

          _ <- sql"""
            INSERT INTO audit_logs (actor_id, action, resource_type, resource_id, ip_address, status)
            VALUES ($citizenId, 'COMPLAINT_CREATED', 'complaint', ${cid.toString}, $ip, 'SUCCESS')
          """.update.run

          detail <- fetchDetailQuery(cid)
        } yield (detail, resolvedNb)

        tx.transact(xa).flatMap {
          case (Some((detail, _)), resolvedNb) =>
            emitter.emitComplaintEvent(
              eventType = "COMPLAINT_CREATED",
              complaintId = cid,
              trackingCode = trackingCode,
              category = valid.category,
              status = "Pending",
              priority = prio,
              neighborhood = resolvedNb,
              latitude = valid.latitude,
              longitude = valid.longitude,
              departmentId = None,
              submittedAt = now,
              resolvedAt = None
            ) *> IO.pure(Right(detail))
          case (None, _) =>
            IO.pure(Left(500 -> ApiError("Complaint saved but could not load details.", "FETCH_ERROR")))
        }
    }

  def listComplaints(
    viewerId: UUID,
    viewerRole: String,
    category: Option[String],
    status: Option[String],
    priority: Option[String],
    neighborhood: Option[String],
    search: Option[String],
    limit: Int,
    offset: Int
  ): IO[List[ComplaintSummaryDto]] = {
    val safeLimit = math.max(1, math.min(100, limit))
    val safeOffset = math.max(0, offset)
    val citizenScope = if (viewerRole == "citizen") fr"c.citizen_id = $viewerId" else fr"TRUE"
    val catF = category.filter(_.nonEmpty).map(c => fr"c.category = $c").getOrElse(fr"TRUE")
    val stF = status.filter(_.nonEmpty).map(s => fr"c.status = $s").getOrElse(fr"TRUE")
    val prF = priority.filter(_.nonEmpty).map(p => fr"c.priority = $p").getOrElse(fr"TRUE")
    val nbF = neighborhood.filter(_.nonEmpty).map(n => fr"c.neighborhood = $n").getOrElse(fr"TRUE")
    val qF = search.map(_.trim).filter(_.nonEmpty).map { q =>
      val pat = s"%$q%"
      fr"(c.title ILIKE $pat OR c.tracking_code ILIKE $pat OR c.address_text ILIKE $pat OR COALESCE(c.neighborhood, '') ILIKE $pat)"
    }.getOrElse(fr"TRUE")

    val query =
      fr"""
        SELECT c.id, c.tracking_code, c.citizen_id, c.title, c.description, c.category, c.status, c.priority,
               c.address_text, c.neighborhood, c.latitude, c.longitude, c.department_id, d.name, u.full_name,
               c.resolution_notes, c.is_demo_data, c.submitted_at, c.resolved_at
        FROM complaints c
        LEFT JOIN departments d ON d.id = c.department_id
        LEFT JOIN users u ON u.id = c.citizen_id
        WHERE """ ++ citizenScope ++ fr" AND " ++ catF ++ fr" AND " ++ stF ++ fr" AND " ++ prF ++ fr" AND " ++ nbF ++ fr" AND " ++ qF ++
        fr"""
        ORDER BY c.submitted_at DESC
        LIMIT $safeLimit OFFSET $safeOffset
      """

    val tx = for {
      rows <- query.query[RawComplaintRow].to[List]
      ids = rows.map(_.id)
      imagesMap <- fetchImagesForComplaints(ids)
    } yield rows.map { r =>
      ComplaintSummaryDto(
        id = r.id,
        trackingCode = r.trackingCode,
        title = r.title,
        description = r.description,
        category = r.category,
        status = r.status,
        priority = r.priority,
        addressText = r.addressText,
        neighborhood = r.neighborhood,
        latitude = r.latitude,
        longitude = r.longitude,
        departmentId = r.departmentId,
        departmentName = r.departmentName,
        citizenName = if (viewerRole == "citizen") None else r.citizenName,
        resolutionNotes = r.resolutionNotes,
        isDemoData = r.isDemoData,
        submittedAt = r.submittedAt,
        resolvedAt = r.resolvedAt,
        imageUrls = imagesMap.getOrElse(r.id, Nil)
      )
    }
    tx.transact(xa)
  }

  def getComplaintDetail(complaintId: UUID, viewerId: UUID, viewerRole: String): IO[Either[(Int, ApiError), ComplaintDetailDto]] =
    fetchDetailQuery(complaintId).transact(xa).map {
      case None =>
        Left(404 -> ApiError("Complaint not found.", "NOT_FOUND"))
      case Some((detail, ownerId)) =>
        if (viewerRole == "citizen" && ownerId != viewerId) {
          Left(403 -> ApiError("You can only view full private details of your own complaints.", "FORBIDDEN"))
        } else {
          Right(detail)
        }
    }

  def listPublicMapIssues(
    category: Option[String],
    status: Option[String],
    neighborhood: Option[String],
    days: Option[Int]
  ): IO[List[PublicMapIssueDto]] = {
    val catF = category.filter(_.nonEmpty).map(c => fr"c.category = $c").getOrElse(fr"TRUE")
    val stF = status.filter(_.nonEmpty).map(s => fr"c.status = $s").getOrElse(fr"TRUE")
    val nbF = neighborhood.filter(_.nonEmpty).map(n => fr"c.neighborhood = $n").getOrElse(fr"TRUE")
    val daysF = days.filter(d => d > 0 && d <= 365).map(d => fr"c.submitted_at >= NOW() - ($d || ' days')::interval").getOrElse(fr"TRUE")

    val query =
      fr"""
        SELECT c.id, c.tracking_code, c.title, c.category, c.status, c.priority,
               c.neighborhood, c.latitude, c.longitude, d.name, c.is_demo_data, c.submitted_at
        FROM complaints c
        LEFT JOIN departments d ON d.id = c.department_id
        WHERE """ ++ catF ++ fr" AND " ++ stF ++ fr" AND " ++ nbF ++ fr" AND " ++ daysF ++
        fr"""
        ORDER BY c.submitted_at DESC
        LIMIT 1000
      """
    query.query[PublicMapIssueDto].to[List].transact(xa)
  }

  def updateStatus(
    complaintId: UUID,
    actorId: UUID,
    req: UpdateStatusRequest,
    ip: String
  ): IO[Either[(Int, ApiError), ComplaintDetailDto]] =
    InputValidator.validateStatusUpdate(req) match {
      case Left(msg) => IO.pure(Left(400 -> ApiError(msg, "VALIDATION_ERROR")))
      case Right(valid) =>
        val now = Instant.now()
        val tx: ConnectionIO[Either[(Int, ApiError), (Option[(ComplaintDetailDto, UUID)], String, String, String, Option[String], Double, Double, Option[Int], Instant, Option[Instant])]] = for {
          currOpt <- sql"""
            SELECT status, citizen_id, tracking_code, title, category, priority, neighborhood, latitude, longitude, department_id, submitted_at
            FROM complaints WHERE id = $complaintId
          """.query[(String, UUID, String, String, String, String, Option[String], Double, Double, Option[Int], Instant)].option
          res <- currOpt match {
            case None => (Left(404 -> ApiError("Complaint not found.", "NOT_FOUND")): Either[(Int, ApiError), (Option[(ComplaintDetailDto, UUID)], String, String, String, Option[String], Double, Double, Option[Int], Instant, Option[Instant])]).pure[ConnectionIO]
            case Some((prevStatus, citizenId, tcode, title, cat, prio, nb, lat, lng, deptId, subAt)) =>
              val resolvedAt: Option[Instant] = if (valid.status == "Resolved") Some(now) else None
              val notifType = valid.status match {
                case "Under Review" => "complaint_reviewed"
                case "Assigned"     => "department_assigned"
                case "In Progress"  => "work_started"
                case "Resolved"     => "complaint_resolved"
                case _              => "status_update"
              }
              val notifMsg = valid.status match {
                case "Under Review" => s"Complaint $tcode ('$title') is now Under Review by municipal staff."
                case "Assigned"     => s"Complaint $tcode has been assigned to a municipal department."
                case "In Progress"  => s"Field crew has started work on $tcode ('$title')."
                case "Resolved"     => s"Complaint $tcode ('$title') has been marked Resolved."
                case other          => s"Complaint $tcode status updated to $other."
              }

              for {
                _ <- sql"""
                  UPDATE complaints
                  SET status = ${valid.status},
                      resolution_notes = COALESCE(${valid.resolutionNotes}, resolution_notes),
                      resolved_at = CASE WHEN ${valid.status} = 'Resolved' THEN $now ELSE resolved_at END,
                      updated_at = $now
                  WHERE id = $complaintId
                """.update.run
                _ <- sql"""
                  INSERT INTO complaint_status_history (complaint_id, previous_status, new_status, changed_by, notes, changed_at)
                  VALUES ($complaintId, $prevStatus, ${valid.status}, $actorId, ${valid.notes.orElse(valid.resolutionNotes)}, $now)
                """.update.run
                _ <- sql"""
                  INSERT INTO notifications (user_id, complaint_id, notification_type, title, message)
                  VALUES ($citizenId, $complaintId, $notifType, ${s"$tcode: ${valid.status}"}, $notifMsg)
                """.update.run
                _ <- sql"""
                  INSERT INTO audit_logs (actor_id, action, resource_type, resource_id, ip_address, status)
                  VALUES ($actorId, 'STATUS_UPDATED', 'complaint', ${complaintId.toString}, $ip, 'SUCCESS')
                """.update.run
                detail <- fetchDetailQuery(complaintId)
              } yield Right((detail, tcode, cat, prio, nb, lat, lng, deptId, subAt, resolvedAt))
          }
        } yield res

        tx.transact(xa).flatMap {
          case Left(err) => IO.pure(Left(err))
          case Right((Some((detail, _)), tcode, cat, prio, nb, lat, lng, deptId, subAt, resolvedAt)) =>
            emitter.emitComplaintEvent(
              eventType = "STATUS_UPDATED",
              complaintId = complaintId,
              trackingCode = tcode,
              category = cat,
              status = valid.status,
              priority = prio,
              neighborhood = nb,
              latitude = lat,
              longitude = lng,
              departmentId = deptId,
              submittedAt = subAt,
              resolvedAt = resolvedAt
            ) *> IO.pure(Right(detail))
          case Right((None, _, _, _, _, _, _, _, _, _)) =>
            IO.pure(Left(500 -> ApiError("Failed to reload updated complaint.", "FETCH_ERROR")))
        }
    }

  def assignComplaint(
    complaintId: UUID,
    actorId: UUID,
    req: AssignComplaintRequest,
    ip: String
  ): IO[Either[(Int, ApiError), ComplaintDetailDto]] = {
    val prio = req.priority.getOrElse("Medium")
    if (!AllowedPriorities.contains(prio)) {
      IO.pure(Left(400 -> ApiError("Invalid priority specified.", "VALIDATION_ERROR")))
    } else {
      val now = Instant.now()
      val notesClean = req.notes.map(InputValidator.sanitizeText).filter(_.nonEmpty)
      val tx: ConnectionIO[Either[(Int, ApiError), (Option[(ComplaintDetailDto, UUID)], String, String, String, Option[String], Double, Double, Int, Instant)]] = for {
        deptOpt <- sql"SELECT id, name FROM departments WHERE id = ${req.departmentId}".query[(Int, String)].option
        currOpt <- sql"""
          SELECT status, citizen_id, tracking_code, title, category, neighborhood, latitude, longitude, submitted_at
          FROM complaints WHERE id = $complaintId
        """.query[(String, UUID, String, String, String, Option[String], Double, Double, Instant)].option
        res <- (deptOpt, currOpt) match {
          case (None, _) => (Left(404 -> ApiError("Department not found.", "NOT_FOUND")): Either[(Int, ApiError), (Option[(ComplaintDetailDto, UUID)], String, String, String, Option[String], Double, Double, Int, Instant)]).pure[ConnectionIO]
          case (_, None) => (Left(404 -> ApiError("Complaint not found.", "NOT_FOUND")): Either[(Int, ApiError), (Option[(ComplaintDetailDto, UUID)], String, String, String, Option[String], Double, Double, Int, Instant)]).pure[ConnectionIO]
          case (Some((deptId, deptName)), Some((prevStatus, citizenId, tcode, title, cat, nb, lat, lng, subAt))) =>
            val nextStatus = if (prevStatus == "Pending" || prevStatus == "Under Review") "Assigned" else prevStatus
            for {
              _ <- sql"""
                UPDATE complaints
                SET department_id = $deptId, priority = $prio, status = $nextStatus, updated_at = $now
                WHERE id = $complaintId
              """.update.run
              _ <- sql"""
                INSERT INTO complaint_assignments (complaint_id, department_id, officer_id, assigned_by, priority, notes, assigned_at)
                VALUES ($complaintId, $deptId, ${req.officerId}, $actorId, $prio, $notesClean, $now)
              """.update.run
              _ <- if (nextStatus != prevStatus) {
                sql"""
                  INSERT INTO complaint_status_history (complaint_id, previous_status, new_status, changed_by, notes, changed_at)
                  VALUES ($complaintId, $prevStatus, $nextStatus, $actorId, ${Some(s"Assigned to $deptName (${notesClean.getOrElse("Priority: " + prio)})")}, $now)
                """.update.run
              } else 0.pure[ConnectionIO]
              _ <- sql"""
                INSERT INTO notifications (user_id, complaint_id, notification_type, title, message)
                VALUES ($citizenId, $complaintId, 'department_assigned',
                        ${s"$tcode Assigned to $deptName"},
                        ${s"Your report '$title' was routed to $deptName with $prio priority."})
              """.update.run
              _ <- sql"""
                INSERT INTO audit_logs (actor_id, action, resource_type, resource_id, ip_address, status)
                VALUES ($actorId, 'COMPLAINT_ASSIGNED', 'complaint', ${complaintId.toString}, $ip, 'SUCCESS')
              """.update.run
              detail <- fetchDetailQuery(complaintId)
            } yield Right((detail, tcode, cat, nextStatus, nb, lat, lng, deptId, subAt))
        }
      } yield res

      tx.transact(xa).flatMap {
        case Left(err) => IO.pure(Left(err))
        case Right((Some((detail, _)), tcode, cat, nextStatus, nb, lat, lng, deptId, subAt)) =>
          emitter.emitComplaintEvent(
            eventType = "COMPLAINT_ASSIGNED",
            complaintId = complaintId,
            trackingCode = tcode,
            category = cat,
            status = nextStatus,
            priority = prio,
            neighborhood = nb,
            latitude = lat,
            longitude = lng,
            departmentId = Some(deptId),
            submittedAt = subAt,
            resolvedAt = None
          ) *> IO.pure(Right(detail))
        case Right((None, _, _, _, _, _, _, _, _)) =>
          IO.pure(Left(500 -> ApiError("Could not reload assigned complaint.", "FETCH_ERROR")))
      }
    }
  }

  def recordPendingUpload(userId: UUID, up: VerifiedUpload): IO[UUID] = {
    // Store temporary/detached image metadata or attach directly on complaint creation;
    // here we verify upload belongs to user when submitted or attach directly on multipart endpoint.
    IO.pure(UUID.randomUUID())
  }

  private def fetchDetailQuery(complaintId: UUID): ConnectionIO[Option[(ComplaintDetailDto, UUID)]] =
    for {
      rowOpt <- sql"""
        SELECT c.id, c.tracking_code, c.citizen_id, c.title, c.description, c.category, c.status, c.priority,
               c.address_text, c.neighborhood, c.latitude, c.longitude, c.department_id, d.name, u.full_name,
               c.resolution_notes, c.is_demo_data, c.submitted_at, c.resolved_at
        FROM complaints c
        LEFT JOIN departments d ON d.id = c.department_id
        LEFT JOIN users u ON u.id = c.citizen_id
        WHERE c.id = $complaintId
      """.query[RawComplaintRow].option
      res <- rowOpt match {
        case None => None.pure[ConnectionIO]
        case Some(r) =>
          for {
            imgs <- sql"""
              SELECT id, stored_filename, original_filename, mime_type, file_size_bytes
              FROM complaint_images WHERE complaint_id = $complaintId ORDER BY created_at ASC
            """.query[(UUID, String, String, String, Int)].to[List]
            hist <- sql"""
              SELECT h.id, h.previous_status, h.new_status, u.full_name, h.notes, h.changed_at
              FROM complaint_status_history h
              JOIN users u ON u.id = h.changed_by
              WHERE h.complaint_id = $complaintId
              ORDER BY h.changed_at ASC
            """.query[StatusHistoryDto].to[List]
          } yield {
            val imgDtos = imgs.map { case (iid, sf, of, mt, sz) =>
              ComplaintImageDto(iid, s"/api/uploads/$sf", of, mt, sz)
            }
            val summary = ComplaintSummaryDto(
              id = r.id,
              trackingCode = r.trackingCode,
              title = r.title,
              description = r.description,
              category = r.category,
              status = r.status,
              priority = r.priority,
              addressText = r.addressText,
              neighborhood = r.neighborhood,
              latitude = r.latitude,
              longitude = r.longitude,
              departmentId = r.departmentId,
              departmentName = r.departmentName,
              citizenName = r.citizenName,
              resolutionNotes = r.resolutionNotes,
              isDemoData = r.isDemoData,
              submittedAt = r.submittedAt,
              resolvedAt = r.resolvedAt,
              imageUrls = imgDtos.map(_.url)
            )
            Some((ComplaintDetailDto(summary, imgDtos, hist), r.citizenId))
          }
      }
    } yield res

  private def fetchImagesForComplaints(ids: List[UUID]): ConnectionIO[Map[UUID, List[String]]] =
    cats.data.NonEmptyList.fromList(ids) match {
      case None => Map.empty[UUID, List[String]].pure[ConnectionIO]
      case Some(nel) =>
        val inFrag = Fragments.in(fr"complaint_id", nel)
        (fr"SELECT complaint_id, stored_filename FROM complaint_images WHERE " ++ inFrag)
          .query[(UUID, String)]
          .to[List]
          .map(_.groupMap(_._1)(x => s"/api/uploads/${x._2}"))
    }
}
