# CivicPulse REST API Reference

Base URL (local development): `http://localhost:8080` (proxied via Next.js `/api/*`)

All error responses follow:
```json
{
  "error": "Human-readable safe error message",
  "code": "MACHINE_ERROR_CODE"
}
```

## Health

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/health` | Public | Verifies Scala API & PostgreSQL connectivity |

## Authentication & Profile

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public (Rate-limited) | Registers a new Citizen account (`role = citizen`) |
| `POST` | `/api/auth/login` | Public (Rate-limited + backoff) | Authenticates user, sets `HttpOnly` cookie & returns JWT |
| `POST` | `/api/auth/logout` | Public | Clears session cookie |
| `POST` | `/api/auth/forgot-password` | Public (Rate-limited) | Issues time-limited (30m) password reset token |
| `POST` | `/api/auth/reset-password` | Public (Rate-limited) | Resets password using single-use token |
| `GET` | `/api/auth/me` | Authenticated | Returns current user profile & role |
| `PUT` | `/api/auth/profile` | Authenticated | Updates full name, phone, neighborhood |

## Complaints & File Uploads

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/complaints/public` | Public (Rate-limited) | Sanitized community map issues (`category`, `status`, `neighborhood`, `days`) |
| `GET` | `/api/complaints` | Authenticated | Citizens see own complaints; Officers/Admins see all with filters |
| `POST` | `/api/complaints` | Authenticated | Submits a new complaint (`Pending`, unique `CP-YYYY-XXXXX`, emits Spark event) |
| `GET` | `/api/complaints/:id` | Authenticated | Full complaint details, images & status history (citizen ownership enforced) |
| `PATCH` | `/api/complaints/:id/status` | Officer / Admin | Updates workflow status & resolution notes; creates citizen notification |
| `PATCH` | `/api/complaints/:id/assign` | Officer / Admin | Assigns department, officer, and priority; creates citizen notification |
| `POST` | `/api/uploads` | Authenticated (Rate-limited) | Multipart `file` upload (JPEG/PNG/WebP <= 5 MB, magic-byte verified) |
| `GET` | `/api/uploads/:filename` | Public (Regex-checked) | Serves verified uploaded image safely |

## Municipal Administration, Notifications & Announcements

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/departments` | Public | Lists departments with active/resolved workload counts |
| `POST` | `/api/departments` | Admin | Creates a new municipal department |
| `GET` | `/api/officers` | Officer / Admin | Lists municipal officers |
| `POST` | `/api/officers` | Admin | Registers a new municipal officer account |
| `GET` | `/api/notifications` | Authenticated | Lists notifications for the current user |
| `PATCH` | `/api/notifications/:id/read` | Authenticated | Marks one notification read |
| `POST` | `/api/notifications/read-all` | Authenticated | Marks all notifications read |
| `GET` | `/api/announcements` | Public | Lists civic announcements for the Citizen Portal |
| `GET` | `/api/audit-logs` | Admin | Lists security audit log entries |

## Analytics & Apache Spark Engine

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/analytics/overview` | Public (Rate-limited) | KPIs, daily/monthly trends, categories, statuses, department performance |
| `GET` | `/api/analytics/hotspots` | Public (Rate-limited) | Geospatial hotspots & Z-score emerging anomalies |
| `GET` | `/api/analytics/predictions` | Public (Rate-limited) | Spark MLlib predicted vs actual & next-week hotspot forecasts |
| `POST` | `/api/analytics/run-spark` | Officer / Admin | Triggers Spark batch job on `spark-engine` (`:8090/jobs/batch`) |
