# CareFlow Iowa Compliance Agent

Deterministic compliance decision-support for Iowa Medicaid and HCBS workflows. It evaluates structured attestations, cites versioned authorities, and always requires a qualified human decision.

This is **not legal advice**, does not determine Medicaid eligibility, and must not make autonomous clinical, payment, enrollment, employment, or adverse-benefit decisions.

## Safety properties

- Read-only evaluation API; no CareFlow writes.
- No database and no request-body logging.
- Does not echo submitted facts in its response.
- Fails closed when required facts are missing.
- Human approval is mandatory for every outcome.
- Versioned Iowa rules and authority links.
- Bearer authentication, constant-time comparison, body-size limits, and `no-store` responses.

## Run

Requires Node.js 20 or later and no third-party packages.

```bash
cp .env.example .env
# Load the variables using your deployment secret manager; do not commit .env.
CAREFLOW_AGENT_API_KEY="a-long-random-secret-of-at-least-32-characters" npm start
```

The service binds to `127.0.0.1:8787` by default. Put it behind an authenticated TLS gateway in production.

## API

- `GET /health` ? unauthenticated liveness only.
- `GET /v1/rules` ? authenticated versioned rule catalog.
- `POST /v1/evaluations` ? authenticated evaluation.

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

The deployed CareFlow dashboard currently has no discoverable API. When its backend is available, it should map internal records to the facts above, call this service server-to-server, and store only the returned fingerprint, ruleset version, decision, finding IDs, reviewer, and final disposition. Do not send names, dates of birth, Medicaid identifiers, diagnoses, clinical notes, or free text unless counsel and the security/privacy team approve a documented necessity.

Before production use, complete a HIPAA security risk analysis, determine covered-entity/business-associate roles, execute required agreements, establish retention and incident-response policies, conduct Iowa counsel review, and validate each rule against the provider type, waiver, MCO contract, and current manuals.

## Authorities

- [CMS Medicaid Program Integrity](https://www.medicaid.gov/medicaid/program-integrity)
- [Iowa Medicaid Program Integrity](https://hhs.iowa.gov/medicaid/plans-programs/iowa-health-link/program-integrity)
- [Iowa Medicaid HCBS](https://hhs.iowa.gov/medicaid/services-care/home-and-community-based-services)
- [HHS HIPAA Security Rule](https://www.hhs.gov/hipaa/for-professionals/security/index.html)

These links are authoritative starting points, not a complete legal inventory. The ruleset must be reviewed and versioned whenever applicable law, waiver terms, manuals, contracts, or agency guidance changes.
