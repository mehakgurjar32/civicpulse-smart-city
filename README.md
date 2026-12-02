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

# 🌐 CivicPulse
### Intelligent Civic Issue Prediction & Resolution Platform

**Building smarter cities through citizen participation, Big Data and predictive intelligence.**

CivicPulse is a full-stack civic technology platform designed to streamline urban issue reporting and support data-driven municipal decision-making. It combines complaint management, geographical intelligence and Apache Spark-powered analytics to help identify recurring civic problems and emerging infrastructure hotspots.

## 🎯 Problem Statement

Urban communities face recurring challenges such as potholes, garbage accumulation, water leakage, drainage failures and damaged public infrastructure.

Traditional complaint systems often lack centralized monitoring, geographical insights and predictive capabilities.

CivicPulse aims to bridge this gap through an intelligent, data-driven approach.

## ✨ Key Features

- **Smart Complaint Reporting:** Submit civic complaints with descriptions, photographs and geographical locations.
- **Complaint Tracking:** Monitor complaint status and resolution progress.
- **Geospatial Intelligence:** Visualize civic issues and identify geographical hotspots.
- **Municipal Dashboard:** Manage complaints, departments and resolution workflows.
- **Big Data Analytics:** Process large complaint datasets using Apache Spark and Scala.
- **Anomaly Detection:** Identify unusual increases in complaint volumes.
- **Predictive Analytics:** Explore future complaint trends and potential infrastructure risks.
- **Data Visualization:** Present insights through interactive charts and maps.

## 🛠️ Technology Stack

| Category | Technologies |
|---|---|
| Frontend | Next.js, React, TypeScript |
| UI | Tailwind CSS, Lucide React |
| Backend | Scala, REST APIs |
| Big Data | Apache Spark, Spark SQL, Spark MLlib |
| Database | PostgreSQL |
| Visualization | Recharts |
| Maps | Leaflet, OpenStreetMap |
| Streaming | Spark Structured Streaming, optional Kafka |

## 🏗️ System Workflow

Citizen Complaint → Backend API → PostgreSQL → Spark + Scala Processing → Analytics & Prediction → Municipal Dashboard

## 📊 Big Data Components

- Data ingestion and preprocessing.
- Data cleaning and transformation.
- Temporal complaint analysis.
- Geospatial aggregation.
- Complaint trend analysis.
- Anomaly detection.
- Predictive hotspot identification.
- Department-wise resolution analytics.

## 🔐 Security

Security considerations include:
- Input validation.
- Secure authentication and authorization.
- File upload validation.
- Rate limiting.
- Secrets management.
- Dependency vulnerability auditing.
- Secure error handling.

## 🚀 Project Goals

1. Improve transparency in civic complaint management.
2. Enable geographical analysis of urban problems.
3. Identify recurring infrastructure issues.
4. Support preventive maintenance planning.
5. Demonstrate practical applications of Big Data engineering.

## 📌 Project Status

Development in progress.

Features and modules will be updated as implementation and testing progress.

## 👩‍💻 Developed By

**Mehak**

CivicPulse — Intelligent Civic Issue Prediction & Resolution Platform.

---

*Turning civic data into meaningful insights for smarter urban communities.*
