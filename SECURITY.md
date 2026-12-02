# CivicPulse Security Architecture & Review

> **Note:** No software system is hack-proof. This document describes the layered security controls implemented in CivicPulse, along with operational guidelines for production deployment.

## 1. Authentication & Session Management

- **Password Hashing:** `PBKDF2WithHmacSHA256` with 210,000 iterations and a unique 16-byte cryptographic salt per user (`backend/src/main/scala/com/civicpulse/api/security/PasswordHasher.scala`). Verification uses constant-time `MessageDigest.isEqual`.
- **Session Tokens:** HMAC-SHA256 signed JWTs (`JwtService.scala`) with `sub`, `email`, `role`, `iat`, `exp` (24-hour TTL), and `jti` claims, verified with constant-time signature checks.
- **Cookies:** Issued with `HttpOnly`, `SameSite=Lax`, `Path=/`, and configurable `COOKIE_SECURE=true` for HTTPS environments.
- **Password Reset:** Cryptographically random 256-bit tokens stored as SHA-256 hashes in `password_reset_tokens` with strict 30-minute expiry and single-use invalidation (`used_at`). Non-enumerating responses are returned to callers.

## 2. Role-Based Authorization (RBAC)

Server-side enforcement in `SecurityMiddleware.requireRoles`:
- **`citizen`**: May register, manage their own profile, submit complaints, upload verified image evidence, view public map summaries, and inspect full details **only** of their own complaints (`citizen_id == viewerId` enforced on `/api/complaints/:id`).
- **`officer`**: May view all municipal complaints, assign departments/priorities, update workflow statuses, record resolution notes, inspect geographic intelligence, and trigger Apache Spark analytics.
- **`admin`**: Inherits officer capabilities and additionally manages departments, registers municipal officers, and reviews security audit logs (`/api/audit-logs`).

Frontend route guards are strictly UX conveniences; every privileged action is validated server-side against the verified JWT claims.

## 3. File Upload Safety

Implemented in `FileUploadValidator.scala` and `UploadRoutes.scala`:
- **Size Limit:** Enforced during stream consumption (`MAX_UPLOAD_BYTES`, default 5 MB).
- **Magic-Byte Signature Verification:** Validates actual binary headers for JPEG (`FF D8 FF`), PNG (`89 50 4E 47 0D 0A 1A 0A`), and WebP (`RIFF....WEBP`). Rejects PE (`MZ`), ELF (`7F 45 4C 46`), shebang scripts (`#!`), SVG, and HTML payloads regardless of file extension or `Content-Type` header.
- **Path Traversal & Naming:** Assigns a fresh UUID filename (`<uuid>.<ext>`), normalizes and verifies `targetPath.startsWith(uploadDir)`, and validates download requests against `^[a-f0-9-]{36}\.(jpg|png|webp)$`.
- **Isolated Storage & Permissions:** Files are stored outside the Next.js web root (`UPLOAD_DIR`), never executed, marked non-executable (`rw-r-----` on POSIX), and served with `X-Content-Type-Options: nosniff` and `Content-Disposition: inline`.
- **Signed Upload Receipts:** `POST /api/uploads` returns a short-lived HMAC-signed `uploadToken` bound to the uploader's `userId` and SHA-256 checksum.

## 4. Input Validation & Injection Defense

- **Strict Schemas (`InputValidator.scala`):** Validates email format, password complexity (min 8 chars, upper, lower, digit), text length limits, allowed category/status/priority enumerations, numeric latitude (`[-90, 90]`) and longitude (`[-180, 180]`) bounds, and SLA boundaries.
- **XSS & Control Byte Sanitization:** Strips null bytes and HTML tags from user-supplied text fields before storage, while React/Circe automatically context-encode outputs.
- **SQL Injection Prevention:** All PostgreSQL queries in Doobie (`sql"..."`) and Spark JDBC use parameterized statements.

## 5. Rate Limiting & Brute-Force Protection

Implemented in `RateLimiter.scala` and `AuthService.scala`:
- Configurable sliding-window rate limits on `/api/auth/*`, `/api/uploads`, `/api/complaints`, and public analytics endpoints returning `HTTP 429 Too Many Requests` with `Retry-After`.
- Progressive temporary authentication backoff after 5 consecutive failed logins (60s scaling up to 15 minutes max) without permanent account lockouts.

## 6. Error Handling, Headers & Audit Logging

- **Centralized Error Handling (`SecurityMiddleware.errorHandler`):** Unhandled exceptions are logged server-side via SLF4J/Logback while returning generic safe JSON errors (`{"error": "...", "code": "INTERNAL_ERROR"}`) without stack traces, SQL errors, or filesystem paths.
- **Security Headers:** `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Cache-Control: no-store`, and `Content-Security-Policy`.
- **CORS:** Restricted to `CORS_ALLOWED_ORIGIN` (`http://localhost:3000` in development).
- **Audit Logs:** Authentication events, complaint creations, assignments, status changes, and department/officer administration actions are recorded in PostgreSQL `audit_logs`.

## 7. Secrets Management

- All secrets (`POSTGRES_PASSWORD`, `JWT_SECRET`) are loaded exclusively from environment variables with startup validation (`JWT_SECRET` must be >= 32 chars).
- `.env` and key material are excluded via `.gitignore`; `.env.example` contains only non-sensitive placeholders.
