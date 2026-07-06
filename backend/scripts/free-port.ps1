param(
  [int]$Port = 5001
)

$connections = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
$processIds = $connections | Select-Object -ExpandProperty OwningProcess -Unique

if (-not $processIds) {
  Write-Host "Port $Port is already free."
  exit 0
}

foreach ($processId in $processIds) {
  if ($processId -eq 0) {
    continue
  }

  try {
    $process = Get-Process -Id $processId -ErrorAction Stop
    Write-Host "Stopping process $processId ($($process.ProcessName)) on port $Port..."
    Stop-Process -Id $processId -Force
  } catch {
    Write-Host "Could not stop process $processId on port ${Port}: $($_.Exception.Message)"
  }
}
