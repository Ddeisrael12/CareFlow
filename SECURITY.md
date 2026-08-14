# Security policy

Do not report vulnerabilities with real patient, member, caregiver, or employee data. Use synthetic examples only.

Production deployments must use TLS, a managed secret store, network allowlisting, centralized audit logging that excludes request bodies, dependency and vulnerability monitoring, backup/recovery controls, and an incident-response plan. Rotate the API key immediately if exposure is suspected.

The API intentionally binds to loopback by default. Changing that setting requires a reviewed deployment boundary and authenticated reverse proxy.
