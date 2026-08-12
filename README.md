# CareFlow Iowa Backend and Compliance Agent

An agency-scoped backend API plus deterministic compliance decision-support for Iowa Medicaid and HCBS workflows.

This is **not legal advice**, does not determine Medicaid eligibility, and must not make autonomous clinical, payment, enrollment, employment, or adverse-benefit decisions.

## Safety properties

- Read-only evaluation API; no CareFlow writes.
- No database and no request-body logging.
- Does not echo submitted facts in its response.
- Fails closed when required facts are missing.
- Human approval is mandatory for every outcome.
- Versioned Iowa rules and authority links.
- Bearer authentication, constant-time comparison, body-size limits, and `no-store` responses.
- Tenant isolation on every inquiry and audit operation.
- Role-based access and optimistic concurrency for updates.
- PostgreSQL row-level-security migration for production storage.

## Run

Requires Node.js 20 or later and no third-party packages.

```bash
cp .env.example .env
# Load the variables using your deployment secret manager; do not commit .env.
CAREFLOW_AUTH_SECRET="a-long-random-secret-of-at-least-32-characters" npm start
```

The service binds to `127.0.0.1:8787` by default. Put it behind an authenticated TLS gateway in production.

## API

- `GET /health` ? unauthenticated liveness only.
- `GET /v1/rules` ? authenticated versioned rule catalog.
- `POST /v1/compliance/evaluations` ? authenticated evaluation.
- `GET|POST /v1/inquiries` ? tenant-scoped intake collection.
- `GET|PATCH /v1/inquiries/{id}` ? tenant-scoped inquiry workflow; PATCH requires the current version in `If-Match`.
- `GET /v1/audit-events` ? compliance/admin audit view.

See [docs/openapi.yaml](docs/openapi.yaml) for the machine-readable contract. Access tokens are HS256 JWTs with `sub`, `agencyId`, `roles`, `iat`, and `exp` claims and a 15-minute lifetime. In production, issue them through the organization's identity provider or an authentication gateway; the helper in `src/auth.js` exists for testing and trusted server-side issuance.

Example facts (use synthetic data in development):

```json
{
  "jurisdiction": "IA",
  "provider": { "medicaidEnrolled": true, "exclusionChecked": true },
  "service": { "authorizationVerified": true, "documentationComplete": true },
  "privacy": { "minimumNecessary": true },
  "security": { "authorizedAccess": true, "auditContextPresent": true }
}
```

## CareFlow integration contract

The dashboard should call this API through a same-origin gateway, send the access token in `Authorization: Bearer`, and use the returned inquiry `version` as `If-Match` on updates. The intake API intentionally rejects unknown fields such as diagnoses and clinical notes. Store only the compliance fingerprint, ruleset version, decision, finding IDs, reviewer, and final disposition unless counsel and the security/privacy team approve a documented necessity.

The default `MemoryStore` is development-only. Set `DATABASE_URL` to activate `PostgresStore`. Apply `migrations/001_initial.sql` first, and connect with a database role that does not own the tables, is not a superuser, and cannot bypass row-level security. The repository sets `app.agency_id` inside every transaction before querying tenant data.

Before production use, complete a HIPAA security risk analysis, determine covered-entity/business-associate roles, execute required agreements, establish retention and incident-response policies, conduct Iowa counsel review, and validate each rule against the provider type, waiver, MCO contract, and current manuals.

## Authorities

- [CMS Medicaid Program Integrity](https://www.medicaid.gov/medicaid/program-integrity)
- [Iowa Medicaid Program Integrity](https://hhs.iowa.gov/medicaid/plans-programs/iowa-health-link/program-integrity)
- [Iowa Medicaid HCBS](https://hhs.iowa.gov/medicaid/services-care/home-and-community-based-services)
- [HHS HIPAA Security Rule](https://www.hhs.gov/hipaa/for-professionals/security/index.html)

These links are authoritative starting points, not a complete legal inventory. The ruleset must be reviewed and versioned whenever applicable law, waiver terms, manuals, contracts, or agency guidance changes.
