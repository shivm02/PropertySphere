# Assessment 02 — Property backend APIs

## Objective & Delivered Scope
Modular Express REST API (`/api/v1`) covering auth, properties, units, listings, inquiries, visits, applications, leases, rent schedules, deposits, payments, maintenance, documents, analytics, and incidents with correlation IDs and Supertest tests.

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
