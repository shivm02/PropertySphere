$ErrorActionPreference = "Stop"
Write-Host "=== PropertySphere Stack Launcher ===" -ForegroundColor Cyan
if (-not (Test-Path ".env")) {
    Copy-Item ".env.example" ".env"
    Write-Host "[OK] Created .env from .env.example" -ForegroundColor Green
}
try { docker info | Out-Null } catch {
    Write-Host "[ERROR] Docker Desktop is not running. Start Docker Desktop and re-run ./start.ps1" -ForegroundColor Red
    exit 1
}
Write-Host "Building and starting PropertySphere containers..."
docker compose up -d --build

function Wait-Health($name, $url, $retries = 30) {
    for ($i = 1; $i -le $retries; $i++) {
        try {
            $resp = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 3
            if ($resp.StatusCode -eq 200) { Write-Host "[HEALTHY] $name -> $url" -ForegroundColor Green; return }
        } catch { Start-Sleep -Seconds 2 }
    }
    Write-Host "[WARN] $name did not return HTTP 200 yet ($url)." -ForegroundColor Yellow
}

Wait-Health "Storage" "http://localhost:9013/health"
Wait-Health "Analytics (FastAPI)" "http://localhost:8013/health"
Wait-Health "API (Express)" "http://localhost:4013/health"
Wait-Health "Web (Next.js)" "http://localhost:3013/"

Write-Host ""
Write-Host "PropertySphere is ready:" -ForegroundColor Cyan
Write-Host "  Web UI:       http://localhost:3013"
Write-Host "  Swagger Docs: http://localhost:4013/docs"
Write-Host "  FastAPI Docs: http://localhost:8013/docs"
Write-Host "  Mailpit UI:   http://localhost:8035"
Write-Host "  Demo Login:   owner@propertysphere.local / PropertySphere#2026"
Write-Host "Run full verification: .\verify-all.ps1"
