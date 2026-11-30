# Assessment 04 — Property authorization

## Objective & Delivered Scope
JWT access tokens, rotating revocable SHA-256 refresh tokens, 6-role RBAC middleware, and server-side resource authorization (`canManageProperty`, `canAccessLease`, `canAccessDocument`, `canUpdateMaintenance`) with IDOR regression tests.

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
