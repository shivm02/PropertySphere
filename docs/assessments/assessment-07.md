# Assessment 07 — Rental lifecycle engine

## Objective & Delivered Scope
Transactional workflow enforcing Inquiry -> Visit -> Application -> Owner Approval -> Lease Draft -> Sandbox E-Sign -> Deposit Verification -> Atomic Activation -> Prorated Monthly Rent Schedule -> Renewal, plus BullMQ overdue sweep.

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
