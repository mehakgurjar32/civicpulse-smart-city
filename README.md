# CivicPulse — Intelligent Civic Issue Prediction & Resolution Platform

CivicPulse is a full-stack civic issue reporting, municipal operations, and Big Data analytics platform built with **Next.js (TypeScript + Tailwind CSS)**, **Scala + http4s + Doobie**, **PostgreSQL 16**, and **Apache Spark 3.5 (Spark SQL, DataFrames, MLlib, and Structured Streaming)** using the **Aurora Breeze 2.0** light & dark design system.

> **Demo Data Notice:** Seeded statistics, historical complaints, and demo accounts (`@civicpulse.demo`) are synthetic **DEMO DATA** created for testing and analytics verification.

## Architecture

```
Citizen / Officer Browser (Next.js 16 + Aurora Breeze 2.0 + Leaflet/OSM + Recharts)
        │  REST / JSON / Multipart Uploads (/api/*)
        ▼
Scala http4s API Server (:8080)
  ├── Security Middleware (PBKDF2, HS256 JWT, RBAC, Rate Limiter, Magic-Byte Upload Check)
  ├── PostgreSQL 16 (:5432) — Transactional Database (15 normalized tables)
  └── EventEmitter ──► events/incoming/*.json
                              │
                              ▼
Apache Spark + Scala Engine (:8090)
  ├── Batch Pipeline (CivicPulseBatchJob): Ingestion → Cleaning → Temporal/Geo/Resolution
  │     → Z-Score Anomaly Detection → MLlib RandomForestRegressor → PostgreSQL & Parquet
  └── Streaming Pipeline (CivicPulseStreamingJob): Structured Streaming (15m windows)
```

## Exact Startup Commands

### Option A: Local Development (Windows PowerShell)

Ensure `.env` exists (copy `.env.example` to `.env` and set strong secrets).

1. **Start PostgreSQL 16** (initialized in `%LOCALAPPDATA%\civicpulse-pgdata`):
   ```powershell
   & "$env:LOCALAPPDATA\civicpulse-tools\pgsql\bin\pg_ctl.exe" -D "$env:LOCALAPPDATA\civicpulse-pgdata" -l "$env:LOCALAPPDATA\civicpulse-pg.log" -o "-p 5432" start
   ```

2. **Start Apache Spark + Scala Engine (`:8090`)**:
   ```powershell
   cd spark-engine
   sbt "runMain com.civicpulse.spark.jobs.CivicPulseBatchJob server"
   ```
   *(Optional Structured Streaming worker: `sbt "runMain com.civicpulse.spark.jobs.CivicPulseStreamingJob"`)*

3. **Start Scala http4s Backend (`:8080`)**:
   ```powershell
   cd backend
   sbt run
   ```

4. **Start Next.js Frontend (`:3000`)**:
   ```powershell
   cd frontend
   npm run dev
   ```

Or launch all four services together with:
```powershell
.\scripts\start-dev.ps1
```
And stop them cleanly with:
```powershell
.\scripts\stop-dev.ps1
```

### Option B: Docker Compose

```bash
cp .env.example .env
# Edit .env with strong POSTGRES_PASSWORD and JWT_SECRET
docker compose up -d --build
```

## Demo Accounts (DEMO DATA)

| Role | Email | Password |
|---|---|---|
| Citizen | `citizen@civicpulse.demo` | `CitizenDemo!2026` |
| Municipal Officer | `officer@civicpulse.demo` | `OfficerDemo!2026` |
| Administrator | `admin@civicpulse.demo` | `AdminDemo!2026` |

## Documentation

- [API Documentation](docs/API.md)
- [Security Review & Architecture](SECURITY.md)
- [Dependency Audit Report](docs/DEPENDENCY_AUDIT.md)
- [Verification & Test Report](docs/TEST_REPORT.md)
