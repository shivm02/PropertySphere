# Assessment 15 — Property incident simulation

## Objective & Delivered Scope
Diagnostics endpoint (`/api/v1/incidents/diagnostics`), transactional availability reconciliation (`/reconcile-availability`), payment mismatch flagging, IDOR audit logging, DLQ retry console (`/admin`), and `docs/incident-runbook.md`.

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
