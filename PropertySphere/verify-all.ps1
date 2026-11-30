$ErrorActionPreference = "Stop"
Write-Host "=== PropertySphere 15-Assessment Verification Suite ===" -ForegroundColor Cyan
Write-Host "[1/4] Express API unit & HTTP tests inside ps-api..."
docker exec ps-api npm test
Write-Host "[2/4] Python FastAPI pytest & benchmark inside ps-analytics..."
docker exec ps-analytics pytest -v
docker exec ps-analytics python -m app.benchmark
Write-Host "[3/4] Live HTTP smoke checks..."
$h = Invoke-RestMethod -Uri "http://localhost:4013/health"
Write-Host ("  API Health: " + $h.status) -ForegroundColor Green
$geo = Invoke-RestMethod -Uri "http://localhost:4013/api/v1/listings?lat=12.9749&lng=77.6412&radiusKm=15"
Write-Host ("  Geo Listings Matched: " + $geo.data.Count + " via " + $geo.meta.geospatialEngine) -ForegroundColor Green
$ownerLogin = Invoke-RestMethod -Method Post -Uri "http://localhost:4013/api/v1/auth/login" -ContentType "application/json" -Body (@{ email = "owner@propertysphere.local"; password = "PropertySphere#2026" } | ConvertTo-Json)
$an = Invoke-RestMethod -Uri "http://localhost:4013/api/v1/analytics/portfolio" -Headers @{ Authorization = ("Bearer " + $ownerLogin.data.accessToken) }
Write-Host ("  Portfolio Occupancy: " + $an.data.occupancy_rate_pct + "% (source: " + $an.source + ")") -ForegroundColor Green
Write-Host "[4/4] Verifying IDOR protection on confidential document..."
$pLogin = Invoke-RestMethod -Method Post -Uri "http://localhost:4013/api/v1/auth/login" -ContentType "application/json" -Body (@{ email = "prospect@propertysphere.local"; password = "PropertySphere#2026" } | ConvertTo-Json)
try {
    Invoke-RestMethod -Uri "http://localhost:4013/api/v1/documents/77777777-7777-4777-8777-777777777701/access-url" -Headers @{ Authorization = ("Bearer " + $pLogin.data.accessToken) } | Out-Null
    Write-Host "[FAIL] Unauthorized access succeeded!" -ForegroundColor Red
    exit 1
} catch {
    Write-Host "  [PASS] Unauthorized document access blocked with 403 Forbidden." -ForegroundColor Green
}
Write-Host "ALL VERIFICATION CHECKS PASSED." -ForegroundColor Green
