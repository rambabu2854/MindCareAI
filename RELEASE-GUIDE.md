# MindCare AI 0.4.2

Follow [local setup](README.md) before connecting sources.

## Upgrade to 0.4.2

Earlier imports could store a denial such as No or 0 as true. A stored boolean cannot recover the original value. Before resuming AI, back up the stopped application and verify consent against the original source. Check that the saved mapping includes aiConsent. Refresh only with a verified mapping on the same source to preserve its decision history. A new connection replaces the active source. For file imports, merge a verified patient CSV with id and aiConsent for every existing patient. Check opt-outs in the workspace. Recheck any previous local grants.

New demo setups generate varied visit notes. Existing databases are preserved. Use a separate clean checkout for the updated demo. Old generic notes may produce no matches.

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

## Verification

Run `npm run verify` after setup. Check [security and deployment requirements](SECURITY.md) before company use.
