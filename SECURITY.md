# Security and deployment review

Use generated records for evaluation. The local launcher binds to loopback, uses HTTP and creates a local credential file. Keep that file, database copies, exports and logs outside version control.

## Report a problem

Use GitHub private vulnerability reporting if available. Otherwise request a private reporting channel from the maintainer without posting technical details. Include the affected version, expected behavior and a minimal example using invented records. Never attach patient data or credentials.

## Before a company deployment

- [ ] Run npm audit in both packages. Review remaining advisories and document mitigation or remediation before exposure.
- [ ] Configure HTTPS, secure cookies and the exact approved origin behind a managed gateway. Keep internal services private.
- [ ] Review organization isolation and clinician access. Enforce staff authentication, revocation and least privilege. Organization-level access alone does not enforce patient assignments.
- [ ] Restrict outbound connections to approved hosts and ports. Inject credentials from a secret manager. Use read-only accounts and verify TLS and certificate trust.
- [ ] Test imports with non-sensitive samples. Reconcile identifiers, dates, consent and row counts. Restrict workbook imports to trusted sources.
- [ ] Protect storage, exports and backups. Test a restore, assign incident owners and review audit retention.
- [ ] Obtain clinical and privacy review before real patient use. Validate models and medication coverage independently. Clinicians retain responsibility for decisions.
