# Assessment 11 — Property CI/CD

## Objective & Delivered Scope
`.github/workflows/ci.yml` running API/Web/Python linting, unit/HTTP/pytest tests, benchmark, security audit, and Docker image build validation; `.github/workflows/release.yml` publishing lowercase GHCR tags on `v*.*.*`.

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
