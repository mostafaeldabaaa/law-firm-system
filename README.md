# Enterprise Law Firm Management System

A backend system for managing law firm operations: cases, lawyers, clients, court sessions, tasks, documents, and reporting — built with **Node.js, Express, and MongoDB**.

This implementation focuses on **production-grade backend architecture and business logic** rather than infrastructure scale. See [Scaling Beyond This Implementation](#scaling-beyond-this-implementation) for how it maps to a full microservices/enterprise deployment.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js, Express.js |
| Database | MongoDB + Mongoose |
| Auth | JWT (access + refresh tokens), bcrypt |
| Authorization | Custom RBAC via a centralized permissions matrix |
| Validation | express-validator |
| File uploads | Multer (disk storage) |
| Security | Helmet, CORS, express-rate-limit |
| Logging | Winston (file + console) + Morgan (HTTP logs) |
| Scheduled jobs | node-cron (SLA monitoring) |

## Architecture

Layered (MVC-style) monolith — chosen deliberately over physically separate microservices, since a single well-organized Node process is easier to run, debug, and showcase, while the **internal module boundaries mirror what would become separate services at scale** (see the scaling section).

```
Client (Postman / Web / Mobile)
        │
   Express App (app.js)
        │
 ┌──────┴───────────────────────────────┐
 │  Security: helmet, cors, rate-limit  │
 │  Routes → Validators → Controllers   │
 │  → Services (business logic)         │
 │  → Models (Mongoose schemas)         │
 └──────┬───────────────────────────────┘
        │
     MongoDB
```

**Project structure:**
```
src/
├── config/          # DB connection, RBAC permissions matrix
├── models/          # Mongoose schemas
├── controllers/     # Request/response handling
├── services/        # Business logic (conflict detection, workflow, reports)
├── routes/          # Express routers per resource
├── middlewares/      # auth, authorization, validation, audit logging, errors
├── validators/       # express-validator rule sets
├── jobs/            # cron jobs (SLA monitor)
├── utils/           # AppError, catchAsync, logger, sendResponse, seed
├── app.js
└── server.js
```

## Core Features

### 1. Authentication & RBAC
- JWT access + refresh tokens, stored server-side per device for revocation.
- 6 roles: `super_admin`, `branch_manager`, `senior_lawyer`, `lawyer`, `secretary`, `client`.
- **Centralized permissions matrix** (`config/permissions.js`) maps `resource × action → allowed roles`. Adding a role or resource never touches route code.

### 2. Case Management
- Explicit lifecycle: `draft → under_review → active → court_session → judgment_issued → closed`.
- Transitions are validated server-side (`services/caseService.js`) — illegal jumps are rejected with a clear error.
- Full timeline/audit trail embedded per case (status changes, notes, document events).

### 3. Session Scheduling with Conflict Detection
- `services/sessionService.js` checks for overlapping time ranges for the same lawyer before booking.
- Reschedule flow creates a linked replacement session and re-runs the conflict check.

### 4. Task & Workflow Automation
- Creating a case auto-generates initial tasks and notifies the lead lawyer (`services/taskService.js`).
- Hourly cron job (`jobs/slaMonitor.js`) flags tasks that breached their due date.

### 5. Document Management
- Versioned documents: every re-upload adds a new version rather than overwriting.
- Files stored on local disk via Multer; swapping to S3/R2 only requires changing the storage adapter, not the schema.

### 6. Audit Logging
- Middleware (`middlewares/auditLog.js`) records every sensitive action: who, what, when, IP, user agent, outcome.
- Read-only, append-only — visible only to `super_admin`.

### 7. Reporting Engine
- Aggregation-based reports: case status breakdown, lawyer performance, revenue by month, session outcomes, workload distribution.

### 8. Global Search
- Cross-collection search over cases and documents using MongoDB text indexes.

---

## Getting Started

### Prerequisites
- Node.js 18+
- MongoDB (local install or a connection string from MongoDB Atlas)

### Setup
```bash
npm install
cp .env.example .env
# edit .env: set MONGO_URI, JWT_SECRET, JWT_REFRESH_SECRET

npm run seed   # populates sample admin/lawyers/clients/case/session
npm run dev    # starts with nodemon on http://localhost:5000
```

### Sample credentials (after seeding)
| Role | Email | Password |
|---|---|---|
| Super Admin | admin@lawfirm.com | Admin@12345 |
| Senior Lawyer | ahmed.hassan@lawfirm.com | Lawyer@12345 |
| Lawyer | mona.tarek@lawfirm.com | Lawyer@12345 |
| Client | khaled.ibrahim@client.com | Client@12345 |

> Change these credentials immediately in any non-local environment.

## API Reference (selected endpoints)

All routes are prefixed with `/api/v1`.

| Method | Endpoint | Description |
|---|---|---|
| POST | `/auth/register` | Public client signup |
| POST | `/auth/login` | Login, returns access + refresh tokens |
| POST | `/auth/refresh-token` | Exchange refresh token for new access token |
| GET | `/auth/me` | Current authenticated user |
| POST | `/users` | Create staff account (admin only) |
| POST | `/cases` | Create case (auto-generates tasks) |
| PATCH | `/cases/:id/status` | Transition case status (workflow-validated) |
| POST | `/cases/:id/notes` | Add a timeline note |
| POST | `/sessions` | Schedule a session (conflict-checked) |
| POST | `/sessions/:id/reschedule` | Reschedule with conflict re-check |
| GET | `/lawyers/:id/performance` | Lawyer KPI dashboard |
| POST | `/documents` (multipart) | Upload a document |
| POST | `/documents/:id/versions` (multipart) | Add a new version |
| GET | `/search?q=keyword` | Global search across cases & documents |
| GET | `/reports/case-status` | Case status report |
| GET | `/reports/revenue` | Monthly revenue report |
| GET | `/audit-logs` | Full audit trail (super_admin only) |

## Permissions Matrix (excerpt)

| Resource | View | Create | Edit | Delete |
|---|---|---|---|---|
| Cases | all roles | admin, manager, senior/lawyer, secretary | admin, manager, senior/lawyer | admin, manager |
| Clients | staff roles | staff roles | staff roles | admin, manager |
| Users | admin, manager | admin only | admin, manager | admin only |
| Audit Logs | admin only | — | — | — |

Full matrix lives in `src/config/permissions.js`.

---

## Scaling Beyond This Implementation

This codebase intentionally trades some infrastructure complexity for clarity and runnability. Each module here is already boundary-clean and would map directly onto these upgrades without a rewrite:

| Today (this repo) | At enterprise scale |
|---|---|
| Single Express monolith | Split into services: Auth, Cases, Sessions, Documents, Notifications — each owning its routes/services/models |
| MongoDB text index search | Elasticsearch cluster, fed by change-stream events from MongoDB |
| In-process notification calls | RabbitMQ/Kafka queue decoupling producers (cases, sessions) from consumers (email/SMS/push workers) |
| node-cron in the same process | Dedicated worker/scheduler service (e.g. BullMQ + Redis, or Kubernetes CronJobs) |
| Local disk storage (Multer) | AWS S3 / Cloudflare R2, with signed URLs |
| No caching layer | Redis for session storage, rate-limit counters, and report caching |
| Single MongoDB instance | Replica set + read replicas; sharding by tenant at very high scale |
| Implicit single-tenant | Multi-tenant via a `tenantId` discriminator on every collection + middleware-enforced isolation, or fully separate databases per tenant |
| Manual deploy | Dockerfile per service + Kubernetes manifests + CI/CD (GitHub Actions) |

This table is also the answer to "how would this scale" in a technical interview — the architecture was designed with these seams in mind from the start (e.g., `searchService.js` and `notificationService.js` are isolated specifically so the backing technology can change without touching callers).

## Known Limitations (by design, for this implementation)

- Email/SMS/push notification channels are stubbed (logged, not actually sent) — wiring in Nodemailer/Twilio/FCM only requires implementing the channel branch in `notificationService.js`.
- OCR and digital signatures are out of scope for this implementation.
- Multi-tenancy is not implemented; the data model assumes a single firm.
