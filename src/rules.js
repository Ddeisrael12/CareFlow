export const RULESET = Object.freeze({
  id: "careflow-iowa-medicaid-hcbs",
  version: "2026-08-12.1",
  jurisdiction: "IA",
  reviewedOn: "2026-08-12",
  authorities: [
    { id: "CMS-PI", title: "CMS Medicaid Program Integrity", url: "https://www.medicaid.gov/medicaid/program-integrity" },
    { id: "IA-PI", title: "Iowa Medicaid Program Integrity", url: "https://hhs.iowa.gov/medicaid/plans-programs/iowa-health-link/program-integrity" },
    { id: "IA-HCBS", title: "Iowa Medicaid HCBS", url: "https://hhs.iowa.gov/medicaid/services-care/home-and-community-based-services" },
    { id: "HIPAA-SR", title: "HHS HIPAA Security Rule", url: "https://www.hhs.gov/hipaa/for-professionals/security/index.html" }
  ],
  rules: [
    { id: "IA-JURISDICTION", severity: "block", field: "jurisdiction", equals: "IA", message: "This ruleset is validated only for Iowa. Route other jurisdictions to a reviewed state ruleset.", authorities: ["CMS-PI"] },
    { id: "PROVIDER-ENROLLED", severity: "block", field: "provider.medicaidEnrolled", equals: true, message: "Confirm active Iowa Medicaid enrollment before treating a service as billable.", authorities: ["CMS-PI", "IA-PI"] },
    { id: "PROVIDER-EXCLUSIONS", severity: "block", field: "provider.exclusionChecked", equals: true, message: "Document current exclusion and sanctions screening before approval.", authorities: ["CMS-PI", "IA-PI"] },
    { id: "SERVICE-AUTH", severity: "block", field: "service.authorizationVerified", equals: true, message: "Verify applicable service authorization, waiver, limits, and effective dates.", authorities: ["IA-HCBS"] },
    { id: "SERVICE-DOCUMENTATION", severity: "review", field: "service.documentationComplete", equals: true, message: "Required service documentation is incomplete or not yet attested.", authorities: ["IA-PI", "IA-HCBS"] },
    { id: "MINIMUM-NECESSARY", severity: "block", field: "privacy.minimumNecessary", equals: true, message: "Limit data to the minimum necessary for the stated purpose.", authorities: ["HIPAA-SR"] },
    { id: "ACCESS-AUTHORIZED", severity: "block", field: "security.authorizedAccess", equals: true, message: "The requester must be authenticated and authorized for this purpose.", authorities: ["HIPAA-SR"] },
    { id: "AUDIT-CONTEXT", severity: "review", field: "security.auditContextPresent", equals: true, message: "Attach a traceable user, purpose, source record, and request identifier.", authorities: ["HIPAA-SR"] }
  ]
});
