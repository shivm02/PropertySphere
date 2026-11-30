# Assessment 14 — Property deployment

## Objective & Delivered Scope
Production Compose override (`docker-compose.prod.yml`) with Nginx TLS 1.2/1.3 reverse proxy (`infra/nginx/nginx.conf`), HSTS/security headers, rate limiting, private unexposed database, and SHA-256 verified backup/restore scripts.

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
