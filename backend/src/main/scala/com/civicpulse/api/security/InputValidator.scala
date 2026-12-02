package com.civicpulse.api.security

import com.civicpulse.api.model.Models._

object InputValidator {
  private val EmailRegex = "^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$".r
  private val SafeCodeRegex = "^[A-Z0-9_-]{2,20}$".r
  private val SafeFilenameRegex = "^[a-f0-9-]{36}\\.(jpg|png|webp)$".r

  def sanitizeText(input: String): String =
    input
      .replace("\u0000", "")
      .replaceAll("<[^>]*>", "")
      .trim

  def validateEmail(email: String): Either[String, String] = {
    val clean = email.trim.toLowerCase
    if (clean.length > 255 || !EmailRegex.matches(clean))
      Left("Please provide a valid email address.")
    else Right(clean)
  }

  def validatePassword(pw: String): Either[String, String] = {
    if (pw.length < 8 || pw.length > 128)
      Left("Password must be between 8 and 128 characters.")
    else if (!pw.exists(_.isUpper) || !pw.exists(_.isLower) || !pw.exists(_.isDigit))
      Left("Password must include uppercase, lowercase, and numeric characters.")
    else Right(pw)
  }

  def validateRegister(req: RegisterRequest): Either[String, RegisterRequest] =
    for {
      email <- validateEmail(req.email)
      pw <- validatePassword(req.password)
      name = sanitizeText(req.fullName)
      _ <- Either.cond(name.length >= 2 && name.length <= 120, (), "Full name must be 2-120 characters.")
      phoneClean = req.phone.map(sanitizeText).filter(_.nonEmpty)
      _ <- Either.cond(phoneClean.forall(_.length <= 30), (), "Phone number is too long.")
      nbClean = req.neighborhood.map(sanitizeText).filter(_.nonEmpty)
      _ <- Either.cond(nbClean.forall(_.length <= 120), (), "Neighborhood name is too long.")
    } yield RegisterRequest(name, email, pw, phoneClean, nbClean)

  def validateCreateComplaint(req: CreateComplaintRequest): Either[String, CreateComplaintRequest] = {
    val title = sanitizeText(req.title)
    val desc = sanitizeText(req.description)
    val addr = sanitizeText(req.addressText)
    val nb = req.neighborhood.map(sanitizeText).filter(_.nonEmpty)
    val prio = req.priority.getOrElse("Medium")

    for {
      _ <- Either.cond(title.length >= 5 && title.length <= 160, (), "Issue title must be between 5 and 160 characters.")
      _ <- Either.cond(desc.length >= 10 && desc.length <= 2500, (), "Description must be between 10 and 2500 characters.")
      _ <- Either.cond(AllowedCategories.contains(req.category), (), "Invalid complaint category.")
      _ <- Either.cond(addr.length >= 4 && addr.length <= 255, (), "Location address must be between 4 and 255 characters.")
      _ <- Either.cond(!req.latitude.isNaN && req.latitude >= -90.0 && req.latitude <= 90.0, (), "Latitude must be between -90 and 90.")
      _ <- Either.cond(!req.longitude.isNaN && req.longitude >= -180.0 && req.longitude <= 180.0, (), "Longitude must be between -180 and 180.")
      _ <- Either.cond(AllowedPriorities.contains(prio), (), "Invalid priority value.")
    } yield req.copy(
      title = title,
      description = desc,
      addressText = addr,
      neighborhood = nb,
      priority = Some(prio)
    )
  }

  def validateStatusUpdate(req: UpdateStatusRequest): Either[String, UpdateStatusRequest] =
    for {
      _ <- Either.cond(AllowedStatuses.contains(req.status), (), "Invalid status transition target.")
      notes = req.notes.map(sanitizeText).filter(_.nonEmpty)
      resNotes = req.resolutionNotes.map(sanitizeText).filter(_.nonEmpty)
      _ <- Either.cond(notes.forall(_.length <= 1000), (), "Notes exceed maximum length.")
      _ <- Either.cond(resNotes.forall(_.length <= 2000), (), "Resolution notes exceed maximum length.")
    } yield UpdateStatusRequest(req.status, notes, resNotes)

  def validateDepartment(req: CreateDepartmentRequest): Either[String, CreateDepartmentRequest] = {
    val code = req.code.trim.toUpperCase
    val name = sanitizeText(req.name)
    val desc = sanitizeText(req.description)
    for {
      _ <- Either.cond(SafeCodeRegex.matches(code), (), "Department code must be 2-20 uppercase alphanumeric characters.")
      _ <- Either.cond(name.length >= 3 && name.length <= 120, (), "Department name must be 3-120 characters.")
      _ <- Either.cond(desc.length >= 5 && desc.length <= 500, (), "Department description must be 5-500 characters.")
      _ <- Either.cond(req.slaHours >= 1 && req.slaHours <= 720, (), "SLA hours must be between 1 and 720.")
    } yield CreateDepartmentRequest(code, name, desc, req.contactEmail.map(_.trim).filter(_.nonEmpty), req.slaHours)
  }

  def isSafeStoredFilename(name: String): Boolean =
    SafeFilenameRegex.matches(name)
}
