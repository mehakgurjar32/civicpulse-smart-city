package com.civicpulse.api.model

import io.circe.{Decoder, Encoder}
import io.circe.generic.semiauto._
import java.time.Instant
import java.util.UUID

object Models {
  val AllowedCategories: Set[String] = Set(
    "Roads and potholes",
    "Garbage and sanitation",
    "Water leakage",
    "Drainage",
    "Streetlights",
    "Public infrastructure",
    "Other"
  )

  val AllowedStatuses: List[String] = List(
    "Pending",
    "Under Review",
    "Assigned",
    "In Progress",
    "Resolved"
  )

  val AllowedPriorities: Set[String] = Set("Low", "Medium", "High", "Critical")

  final case class AuthUser(
    id: UUID,
    fullName: String,
    email: String,
    role: String,
    phone: Option[String],
    neighborhood: Option[String],
    departmentId: Option[Int],
    departmentName: Option[String],
    createdAt: Instant
  )
  object AuthUser {
    implicit val encoder: Encoder[AuthUser] = deriveEncoder
  }

  final case class RegisterRequest(
    fullName: String,
    email: String,
    password: String,
    phone: Option[String],
    neighborhood: Option[String]
  )
  object RegisterRequest {
    implicit val decoder: Decoder[RegisterRequest] = deriveDecoder
  }

  final case class LoginRequest(email: String, password: String)
  object LoginRequest {
    implicit val decoder: Decoder[LoginRequest] = deriveDecoder
  }

  final case class ForgotPasswordRequest(email: String)
  object ForgotPasswordRequest {
    implicit val decoder: Decoder[ForgotPasswordRequest] = deriveDecoder
  }

  final case class ResetPasswordRequest(token: String, newPassword: String)
  object ResetPasswordRequest {
    implicit val decoder: Decoder[ResetPasswordRequest] = deriveDecoder
  }

  final case class UpdateProfileRequest(
    fullName: String,
    phone: Option[String],
    neighborhood: Option[String]
  )
  object UpdateProfileRequest {
    implicit val decoder: Decoder[UpdateProfileRequest] = deriveDecoder
  }

  final case class AuthResponse(
    user: AuthUser,
    token: String,
    expiresInSeconds: Long
  )
  object AuthResponse {
    implicit val encoder: Encoder[AuthResponse] = deriveEncoder
  }

  final case class CreateComplaintRequest(
    title: String,
    description: String,
    category: String,
    addressText: String,
    neighborhood: Option[String],
    latitude: Double,
    longitude: Double,
    priority: Option[String],
    uploadToken: Option[String]
  )
  object CreateComplaintRequest {
    implicit val decoder: Decoder[CreateComplaintRequest] = deriveDecoder
  }

  final case class UpdateStatusRequest(
    status: String,
    notes: Option[String],
    resolutionNotes: Option[String]
  )
  object UpdateStatusRequest {
    implicit val decoder: Decoder[UpdateStatusRequest] = deriveDecoder
  }

  final case class AssignComplaintRequest(
    departmentId: Int,
    officerId: Option[UUID],
    priority: Option[String],
    notes: Option[String]
  )
  object AssignComplaintRequest {
    implicit val decoder: Decoder[AssignComplaintRequest] = deriveDecoder
  }

  final case class ComplaintImageDto(
    id: UUID,
    url: String,
    originalFilename: String,
    mimeType: String,
    fileSizeBytes: Int
  )
  object ComplaintImageDto {
    implicit val encoder: Encoder[ComplaintImageDto] = deriveEncoder
  }

  final case class StatusHistoryDto(
    id: UUID,
    previousStatus: Option[String],
    newStatus: String,
    changedByName: String,
    notes: Option[String],
    changedAt: Instant
  )
  object StatusHistoryDto {
    implicit val encoder: Encoder[StatusHistoryDto] = deriveEncoder
  }

  final case class ComplaintSummaryDto(
    id: UUID,
    trackingCode: String,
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
    resolvedAt: Option[Instant],
    imageUrls: List[String]
  )
  object ComplaintSummaryDto {
    implicit val encoder: Encoder[ComplaintSummaryDto] = deriveEncoder
  }

  final case class ComplaintDetailDto(
    complaint: ComplaintSummaryDto,
    images: List[ComplaintImageDto],
    history: List[StatusHistoryDto]
  )
  object ComplaintDetailDto {
    implicit val encoder: Encoder[ComplaintDetailDto] = deriveEncoder
  }

  final case class PublicMapIssueDto(
    id: UUID,
    trackingCode: String,
    title: String,
    category: String,
    status: String,
    priority: String,
    neighborhood: Option[String],
    latitude: Double,
    longitude: Double,
    departmentName: Option[String],
    isDemoData: Boolean,
    submittedAt: Instant
  )
  object PublicMapIssueDto {
    implicit val encoder: Encoder[PublicMapIssueDto] = deriveEncoder
  }

  final case class DepartmentDto(
    id: Int,
    code: String,
    name: String,
    description: String,
    contactEmail: Option[String],
    slaHours: Int,
    activeComplaints: Long,
    resolvedComplaints: Long
  )
  object DepartmentDto {
    implicit val encoder: Encoder[DepartmentDto] = deriveEncoder
  }

  final case class CreateDepartmentRequest(
    code: String,
    name: String,
    description: String,
    contactEmail: Option[String],
    slaHours: Int
  )
  object CreateDepartmentRequest {
    implicit val decoder: Decoder[CreateDepartmentRequest] = deriveDecoder
  }

  final case class OfficerDto(
    id: UUID,
    userId: UUID,
    fullName: String,
    email: String,
    departmentId: Int,
    departmentName: String,
    badgeNumber: String,
    title: String,
    isAvailable: Boolean
  )
  object OfficerDto {
    implicit val encoder: Encoder[OfficerDto] = deriveEncoder
  }

  final case class CreateOfficerRequest(
    fullName: String,
    email: String,
    password: String,
    departmentId: Int,
    badgeNumber: String,
    title: String
  )
  object CreateOfficerRequest {
    implicit val decoder: Decoder[CreateOfficerRequest] = deriveDecoder
  }

  final case class NotificationDto(
    id: UUID,
    complaintId: Option[UUID],
    notificationType: String,
    title: String,
    message: String,
    isRead: Boolean,
    createdAt: Instant
  )
  object NotificationDto {
    implicit val encoder: Encoder[NotificationDto] = deriveEncoder
  }

  final case class AnnouncementDto(
    id: UUID,
    title: String,
    summary: String,
    departmentName: Option[String],
    neighborhood: Option[String],
    severity: String,
    isDemoData: Boolean,
    publishedAt: Instant
  )
  object AnnouncementDto {
    implicit val encoder: Encoder[AnnouncementDto] = deriveEncoder
  }

  final case class OverviewKpis(
    totalComplaints: Long,
    pendingComplaints: Long,
    inProgressComplaints: Long,
    resolvedComplaints: Long,
    activeComplaints: Long,
    highPriorityComplaints: Long,
    avgResolutionHours: Double,
    resolutionRatePercent: Double,
    sparkLastRunAt: Option[Instant],
    containsDemoData: Boolean
  )
  object OverviewKpis {
    implicit val encoder: Encoder[OverviewKpis] = deriveEncoder
  }

  final case class TrendPoint(period: String, count: Long, resolvedCount: Long, avgResolutionHours: Double)
  object TrendPoint { implicit val encoder: Encoder[TrendPoint] = deriveEncoder }

  final case class CategoryBreakdown(category: String, count: Long, resolvedCount: Long, avgResolutionHours: Double)
  object CategoryBreakdown { implicit val encoder: Encoder[CategoryBreakdown] = deriveEncoder }

  final case class StatusBreakdown(status: String, count: Long)
  object StatusBreakdown { implicit val encoder: Encoder[StatusBreakdown] = deriveEncoder }

  final case class DepartmentPerf(department: String, totalAssigned: Long, resolved: Long, avgResolutionHours: Double, resolutionPercent: Double)
  object DepartmentPerf { implicit val encoder: Encoder[DepartmentPerf] = deriveEncoder }

  final case class AnalyticsOverviewResponse(
    kpis: OverviewKpis,
    dailyTrends: List[TrendPoint],
    monthlyTrends: List[TrendPoint],
    categoryDistribution: List[CategoryBreakdown],
    statusDistribution: List[StatusBreakdown],
    departmentPerformance: List[DepartmentPerf]
  )
  object AnalyticsOverviewResponse { implicit val encoder: Encoder[AnalyticsOverviewResponse] = deriveEncoder }

  final case class HotspotDto(
    region: String,
    category: String,
    latitude: Double,
    longitude: Double,
    complaintCount: Long,
    baselineWeeklyAvg: Double,
    zScore: Double,
    isAnomaly: Boolean,
    historicalCount: Long,
    growthPercent: Double
  )
  object HotspotDto { implicit val encoder: Encoder[HotspotDto] = deriveEncoder }

  final case class PredictionDto(
    targetRegion: String,
    targetCategory: String,
    forecastPeriod: String,
    predictedVolume: Double,
    actualVolume: Option[Double],
    confidenceLower: Option[Double],
    confidenceUpper: Option[Double],
    riskLevel: String,
    modelName: String,
    evalRmse: Option[Double],
    evalR2: Option[Double]
  )
  object PredictionDto { implicit val encoder: Encoder[PredictionDto] = deriveEncoder }

  final case class ApiError(error: String, code: String)
  object ApiError { implicit val encoder: Encoder[ApiError] = deriveEncoder }

  final case class MessageResponse(message: String)
  object MessageResponse { implicit val encoder: Encoder[MessageResponse] = deriveEncoder }

  final case class AuditLogDto(
    id: UUID,
    actorEmail: Option[String],
    action: String,
    resourceType: String,
    resourceId: Option[String],
    ipAddress: Option[String],
    status: String,
    createdAt: Instant
  )
  object AuditLogDto { implicit val encoder: Encoder[AuditLogDto] = deriveEncoder }
}
