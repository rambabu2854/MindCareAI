# MindCare AI 0.4.0 — October 13, 2026

## Start the desktop copy

Open START.cmd, then http://127.0.0.1:3100/clinic. The local account is in LOCAL-LOGIN.txt. Keep the launcher open; press Enter there to stop. Node.js 24 or later is required. Portable Python 3.15.0 is included for Windows x64; no system Python installation is changed.

## Connect a company's source

1. Ask its database administrator for a read-only account, approved network access, table/column mapping, and TLS requirements.
2. Open Connections & Imports and choose PostgreSQL, MySQL, MariaDB, SQL Server, Oracle, MongoDB, SQLite, or HTTPS JSON API.
3. For a remote database, fields appear automatically. Enter host, port, username and database. For Oracle choose **Service name** or **SID** and enter the corresponding value. MongoDB also asks for its authentication database.
4. In the backend `server/.env`, set the selected secret environment variable to the **password only**. Example: `MINDCARE_CONNECTOR_CLINIC='replace-with-your-password'`. Never place a password in the JSON profile. Restart the backend after editing environment variables. Use deployment secret injection for company hosting.
5. Map actual source tables and fields in the advanced profile. Canonical entities: patients, doctors, visits, assessments, diagnoses, medications, allergies, surveys, operations. Remove entities that your source does not provide. Patient IDs must join correctly across entities.
6. Use **Test & preview** and reconcile counts and sample values with the source. Only then choose **Connect new source**. Connecting replaces the active source identity; refreshing that source retains local clinical decisions.

Guided mode supports basic host/port connections with TLS enabled by default. Host accepts DNS names and IPv4. For MongoDB clusters, custom certificate options or other advanced driver options, disable guided mode and use the existing full connection-string secret. Oracle legacy secrets are JSON objects with user, password and connectString. Switching modes changes the expected secret format.

SQLite files must be under MINDCARE_IMPORT_ROOT (default mock-data). HTTPS API hosts must be allowed in MINDCARE_API_HOSTS; bearer authentication is optional. API pagination and OAuth refresh require an adapter extension. CSV, TSV, JSON and XLSX upload are also supported. The framework does not infer an arbitrary company's schema automatically and does not write back to external sources.

## AI functionality

| Component | Actual implementation |
|---|---|
| Appointment non-attendance | Learned logistic regression, held-out evaluation and feature contributions |
| Unusual record patterns | Isolation Forest anomaly detection for human review |
| Clinical candidate evaluation | Boosted stumps using simulated labels, frozen versions, selection and rollback |
| Relevant visit notes | Python TF-IDF cosine similarity; verbatim source-linked excerpts, never generated medication advice |
| Chart preparation | Structured chart assembly, symptom trend calculation and transparent guideline rules |
| Medication checks | Limited label-based rules with clinician review; not a comprehensive formulary |

Choose **Prepare relevant notes** in an open patient chart. This runs the local Python worker and returns up to five notes matching the current recorded symptoms. No cloud AI subscription or API key is needed. This release does not contain an external LLM or generative chatbot. Clinical models remain unvalidated, as agreed for mock-data development.

## Python for a source checkout

Install stable Python 3.15 from https://www.python.org/downloads/release/python-3150/. Set MINDCARE_PYTHON to the interpreter executable if it is not available as python3. The worker uses only the standard library. On Windows the launcher automatically finds runtime/python/python.exe when bundled. The package contains Python's license with the runtime.

Official Windows x64 portable archive SHA-256:
`a6999bcbcbe56f937159ef79c2630260eca99f65f7860bc5cd20430324079a44`

## Verification and release boundary

64 backend tests passed; repository hygiene, authored regression evaluation, frontend lint and production build passed. See verification/october-verification.log. Tests use temporary databases. Existing sample patients and signed decisions are retained. Database-driver configuration tests do not replace live company database testing.

This is a working local framework package. Company deployment still requires its own credentials/schema mapping, TLS hosting, account lifecycle/access review, backup/restore acceptance, and clinical validation. No production certification is claimed.

The working copy includes a private demo account, databases and dependencies. Do not upload the whole desktop folder. Before public source release, choose a repository license, exclude private data/credentials/runtime/builds, review the source archive and run check:repo. Nothing has been committed or uploaded to Git.
