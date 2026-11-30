# Assessment 08 — Property integrations

## Objective & Delivered Scope
OpenStreetMap/transit adapter, containerized private HMAC object storage (`apps/storage`), watermarked non-binding e-sign sandbox (`SANDBOX_NON_BINDING`), payment sandbox with HMAC webhook verification, and Mailpit SMTP notifications.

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
