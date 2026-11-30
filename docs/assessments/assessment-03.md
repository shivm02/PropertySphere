# Assessment 03 — Property relational database

## Objective & Delivered Scope
Normalized PostgreSQL 16 schema across `001_init_schema.sql` and `002_audit_and_jobs.sql`, `btree_gist` exclusion constraint blocking overlapping active leases, partial unique index preventing duplicate applications, and realistic 6-role seed data.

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
