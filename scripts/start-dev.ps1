# Starts CivicPulse PostgreSQL 16, Apache Spark Engine (:8090), Scala http4s Backend (:8080), and Next.js Frontend (:3000)
$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$Tools = "$env:LOCALAPPDATA\civicpulse-tools"
$PgBin = "$Tools\pgsql\bin"
$PgData = "$env:LOCALAPPDATA\civicpulse-pgdata"

# Load .env variables into process environment
Get-Content (Join-Path $Root ".env") | ForEach-Object {
  if ($_ -match "^\s*([^#][^=]+)=(.*)$") {
    [Environment]::SetEnvironmentVariable($matches[1].Trim(), $matches[2].Trim(), "Process")
  }
}

$env:JAVA_HOME = "$Tools\jdk17"
$env:PATH = "$Tools\jdk17\bin;$Tools\sbt\bin;$PgBin;$env:PATH"
$env:SPARK_TRIGGER_URL = "http://localhost:8090"

Write-Host "[1/4] Ensuring PostgreSQL 16 is running on port 5432..."
& "$PgBin\pg_ctl.exe" -D $PgData status 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) {
  & "$PgBin\pg_ctl.exe" -D $PgData -l "$env:LOCALAPPDATA\civicpulse-pg.log" -o "-p 5432" start
}

Write-Host "[2/4] Starting Apache Spark + Scala Engine on :8090..."
Start-Process -FilePath "$Tools\sbt\bin\sbt.bat" -ArgumentList '"runMain com.civicpulse.spark.jobs.CivicPulseBatchJob server"' -WorkingDirectory (Join-Path $Root "spark-engine") -WindowStyle Minimized

Write-Host "[3/4] Starting Scala http4s Backend on :8080..."
Start-Process -FilePath "$Tools\sbt\bin\sbt.bat" -ArgumentList "run" -WorkingDirectory (Join-Path $Root "backend") -WindowStyle Minimized

Write-Host "[4/4] Starting Next.js Frontend on :3000..."
Start-Process -FilePath "npm.cmd" -ArgumentList "run dev" -WorkingDirectory (Join-Path $Root "frontend") -WindowStyle Minimized

Write-Host "CivicPulse services launched! Frontend: http://localhost:3000 | Backend: http://localhost:8080 | Spark: http://localhost:8090"
