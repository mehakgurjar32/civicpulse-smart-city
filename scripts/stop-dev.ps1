$Tools = "$env:LOCALAPPDATA\civicpulse-tools"
$PgBin = "$Tools\pgsql\bin"
$PgData = "$env:LOCALAPPDATA\civicpulse-pgdata"

Write-Host "Stopping CivicPulse services..."
Get-CimInstance Win32_Process | Where-Object {
  $_.CommandLine -match "civicpulse" -or $_.CommandLine -match "CivicPulseBatchJob" -or $_.CommandLine -match "next dev" -or $_.CommandLine -match "next-server"
} | ForEach-Object {
  Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue
}

if (Test-Path "$PgData\postmaster.pid") {
  & "$PgBin\pg_ctl.exe" -D $PgData stop -m fast
}
Write-Host "All local CivicPulse services stopped."
