# Assessment 05 — Python property analytics

## Objective & Delivered Scope
FastAPI `/v1/analytics/portfolio` calculating occupancy, gross/net rental yield, 0-30/31-60/61+ arrears aging, maintenance ratio, and Income Cap + GRM blended valuation with stated assumptions, pytest suite, and 2,000-unit benchmark (~6-8 ms).

## Verification Commands
```powershell
# Start complete stack
.\start.ps1

# Execute automated tests & live verification
.\verify-all.ps1
```

## Key Evidence Artifacts
- Source implementation committed under `apps/` and `infra/`
- Automated test suites: `apps/api/src/tests/`, `apps/analytics/tests/`, `apps/web/src/__tests__/`, `apps/web/e2e/`
- OpenAPI specification: `docs/openapi.yaml` (live Swagger UI at `http://localhost:4013/docs`)
- Architecture & Incident documentation: `docs/architecture.md`, `docs/incident-runbook.md`
