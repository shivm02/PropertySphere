# PropertySphere Architecture, Data Ownership & Diagrams

## 1. Service Ownership Matrix
- **PostgreSQL (`ps-postgres`)**: Single system of record for users, properties, units, listings, inquiries, site visits, applications, leases, occupants, rent schedules, deposits, payments, maintenance requests, documents metadata, audit logs, idempotency keys, webhook events, and failed jobs.
- **Express Core API (`apps/api`)**: Authoritative business API owning authentication, RBAC/resource authorization, database transactions, lease lifecycle invariants, webhook verification, and audit trail generation.
- **BullMQ Worker (`apps/api/src/jobs/worker.ts`)**: Retry-safe background processor for email notifications, periodic overdue rent detection, and dead-letter persistence (`failed_jobs`).
- **FastAPI Analytics & Geo Service (`apps/analytics`)**: Stateless Python compute service owning portfolio analytics (occupancy, yield, arrears aging, valuation) and geospatial search (bounding-box prefilter + WGS-84 Haversine distance + area benchmarks). Never duplicates authoritative transactional rows.
- **Private Object Storage (`apps/storage`)**: Containerized bucket vault storing confidential files on a persistent Docker volume with HMAC-signed short-lived user-bound URLs.
- **Next.js 15 Frontend (`apps/web`)**: Editorial real-estate UI with TanStack Query and Zod schemas; never trusted as a security boundary.

## 2. System Architecture Diagram
```mermaid
flowchart LR
  Browser[Next.js 15 Editorial UI :3013] -->|HTTPS / REST JWT| API[Express Core API :4013]
  API -->|SQL Transactions + btree_gist| PG[(PostgreSQL 16 :5443)]
  API -->|BullMQ Jobs| Redis[(Redis 7 :6393)]
  Redis --> Worker[BullMQ Lifecycle Worker]
  Worker --> PG
  Worker -->|SMTP| Mailpit[Mailpit Sandbox :8035]
  API -->|HTTP JSON + X-Request-ID| Py[FastAPI Analytics & Geo :8013]
  API -->|Internal PUT + HMAC Presign| Vault[Private Object Storage :9013]
  Browser -.->|Short-Lived HMAC Signed GET| Vault
```

## 3. Database Entity-Relationship Diagram
```mermaid
erDiagram
  USERS ||--o{ PROPERTIES : owns
  PROPERTIES ||--o{ UNITS : contains
  UNITS ||--o{ LISTINGS : advertises
  LISTINGS ||--o{ INQUIRIES : receives
  LISTINGS ||--o{ SITE_VISITS : schedules
  UNITS ||--o{ APPLICATIONS : receives
  UNITS ||--o{ LEASES : "non-overlapping ACTIVE"
  LEASES ||--o{ LEASE_OCCUPANTS : lists
  LEASES ||--o{ RENT_SCHEDULES : bills
  LEASES ||--|| DEPOSITS : holds
  LEASES ||--o{ PAYMENTS : records
  UNITS ||--o{ MAINTENANCE_REQUESTS : tracks
  LEASES ||--o{ DOCUMENTS : stores
```

## 4. Rental Lifecycle Data Flow (Capstone Invariant)
```mermaid
sequenceDiagram
  participant T as Prospective Tenant
  participant API as Express API
  participant DB as PostgreSQL (btree_gist)
  participant O as Owner
  T->>API: POST /applications (Idempotency-Key)
  API->>DB: INSERT application (unit stays AVAILABLE)
  O->>API: PATCH /applications/:id/review (APPROVED)
  O->>API: POST /leases (SELECT unit FOR UPDATE + overlap check)
  O->>API: POST /leases/:id/send-esign (SANDBOX_NON_BINDING)
  T->>API: POST /leases/:id/sign-sandbox
  T->>API: POST /rent/payments (DEPOSIT)
  O->>API: POST /leases/:id/activate (Atomic Transaction)
  API->>DB: UPDATE lease=ACTIVE, unit=OCCUPIED, listing=LEASED + INSERT rent_schedules
```
