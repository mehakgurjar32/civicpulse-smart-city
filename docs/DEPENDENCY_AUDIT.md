# CivicPulse Dependency Vulnerability Audit

This report documents the dependency audit performed across the Next.js frontend, Scala http4s backend, and Apache Spark + Scala processing engine.

## 1. Frontend (`frontend/package.json`)

**Audit Command:** `cd frontend && npm audit`

### Initial Audit Findings & Remediation
1. **`next` (`<= 16.3.0-preview.10` / `15.5.29` transitive `postcss <= 8.5.22`)**
   - **Severity:** High (`GHSA-qx2v-qp2m-jg93`, `GHSA-6g55-p6wh-862q`, `GHSA-fxqj-rqcc-2cmp`, `GHSA-r28c-9q8g-f849`)
   - **Remediation:** Upgraded `next` and `eslint-config-next` to `16.4.6`.
2. **`vitest` (`2.1.9` transitive `tinypool <= 2.1.1`, `@vitest/mocker`, `esbuild <= 0.24.2`, `vite <= 6.4.3`)**
   - **Severity:** Critical / Moderate (`GHSA-5gmw-xhrv-c9v3`, `GHSA-85c8-ppgw-ccpr`, `GHSA-82fw-gwwq-j7x9`, `GHSA-67mh-4wv8-2f99`)
   - **Remediation:** Upgraded `vitest` to `5.1.2` and `vite` to `^8.4.0`.

### Post-Remediation Audit Result
- **`npm audit` output:** `found 0 vulnerabilities` (0 critical, 0 high, 0 moderate, 0 low).

### Direct Production Dependencies
| Package | Version | Purpose |
|---|---|---|
| `next` | `^16.4.6` | App Router framework |
| `react` / `react-dom` | `^18.3.1` | UI runtime |
| `lucide-react` | `^0.469.0` | Iconography |
| `recharts` | `^2.15.0` | Analytics charts |
| `leaflet` | `^1.9.4` | OpenStreetMap interactive maps |

## 2. Scala Backend (`backend/build.sbt`)

All backend dependencies use current patched releases on Scala `2.13.15` and Eclipse Temurin JDK `17`:
- `org.http4s` `0.23.29` (`http4s-ember-server`, `http4s-ember-client`, `http4s-dsl`, `http4s-circe`)
- `org.tpolecat` Doobie `1.0.0-RC6` + `org.postgresql:postgresql` `42.7.4` (addresses historical SQL/auth advisories in `< 42.7.2`)
- `io.circe` `0.14.10`
- `ch.qos.logback:logback-classic` `1.5.12` (patched against serialization advisories in `<= 1.4.11` / `1.2.x`)
- Authentication uses JDK `javax.crypto` (`PBKDF2WithHmacSHA256` & `HmacSHA256`) directly, avoiding third-party JWT/Jackson transitive surface.

## 3. Apache Spark Engine (`spark-engine/build.sbt`)

- `org.apache.spark` (`spark-core`, `spark-sql`, `spark-mllib`) `3.5.3` (Scala `2.13.15`, JDK `17`)
- `org.postgresql:postgresql` `42.7.4`
- Spark Web UI is disabled (`spark.ui.enabled=false`) in the embedded engine to avoid exposing an unauthenticated Spark UI port.
- **Note:** When running Spark `3.5.3` locally, keep JDK 17 (`--add-opens`) and bind internal trigger ports (`8090`) behind firewall/VPC rules in production.

## 4. Secrets & Git History Scan

- Scanned `.env.example`, `backend/`, `spark-engine/`, `frontend/`, and `database/` for hardcoded production secrets, private keys, or API tokens: **none found**.
- Seeded demo accounts (`*.demo@civicpulse.local` / `@civicpulse.demo`) are explicitly flagged as `is_demo_data = TRUE` and documented as synthetic demonstration credentials only.
