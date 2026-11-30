# PropertySphere — Project 13

**Property Listings, Rental Lifecycle & Facility Management Platform**

PropertySphere is a full-stack, containerized real-estate operations platform built across Next.js 15, Express/TypeScript, Python/FastAPI, PostgreSQL 16, Redis/BullMQ, Private Object Storage, Mailpit, and Nginx TLS.

## Quick Start (VS Code / PowerShell on Windows)
```powershell
# 1. Start the full 8-container stack (auto-creates .env, runs migrations & seeds data)
.\start.ps1

# 2. Run all automated backend, FastAPI, benchmark & live security checks
.\verify-all.ps1
```

## Quick Start (macOS / Linux)
```bash
./start.sh
./verify-all.sh
```

## Service Endpoints (Default Non-Conflicting Host Ports)
| Service | URL | Notes |
| :--- | :--- | :--- |
| **Web Application (Next.js 15)** | `http://localhost:3013` | Editorial listings, interactive map & 6-role portals |
| **Core REST API (Express)** | `http://localhost:4013/api/v1` | Health: `/health`, Ready: `/ready`, Metrics: `/metrics` |
| **Swagger / OpenAPI UI** | `http://localhost:4013/docs` | Served from `docs/openapi.yaml` |
| **FastAPI Analytics & Geo Docs** | `http://localhost:8013/docs` | Portfolio analytics + Haversine geospatial search |
| **Mailpit Sandbox Inbox** | `http://localhost:8035` | Captures inquiry & lease activation emails |
| **Private Object Storage** | `http://localhost:9013/health` | HMAC-signed short-lived document downloads |

## Seeded Synthetic Demo Accounts (All 6 Roles)
Password for all demo accounts: `PropertySphere#2026`
- **Owner**: `owner@propertysphere.local` (Meera Nair)
- **Broker**: `broker@propertysphere.local` (Vikram Menon)
- **Prospective Tenant**: `prospect@propertysphere.local` (Ananya Rao)
- **Active Tenant**: `tenant@propertysphere.local` (Karthik Iyer)
- **Facility Manager**: `facility@propertysphere.local` (Suresh Kulkarni)
- **Administrator**: `admin@propertysphere.local` (Priya Subramanian)

## Production / HTTPS Deployment & Backups (Assessment 14)
```bash
sh infra/nginx/generate-dev-cert.sh
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
sh infra/scripts/backup-db.sh
```

## Sandbox & Mock Disclosures
- **E-Signature**: Simulated watermarked sandbox (`SANDBOX_NON_BINDING`); does **not** create legally binding signatures.
- **Payments**: Simulated sandbox checkout & HMAC-signed webhook verifier (`SANDBOX_PAY`); does **not** process live cards or bank transfers.
- **Email**: Delivered locally to Mailpit SMTP (`localhost:8035`).
- **Maps**: Custom SVG cartographic viewport paired with OpenStreetMap deep links and FastAPI WGS-84 Haversine distance engine.

## Mandatory 15 Assessments Documentation
See `docs/assessments/assessment-01.md` through `docs/assessments/assessment-15.md`, plus `docs/architecture.md` and `docs/incident-runbook.md`.
