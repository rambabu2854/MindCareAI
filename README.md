# MindCare AI

MindCare integrates mental-health records into a local clinician workspace. A clinician can prepare a visit, retrieve the original notes used in the briefing, review decision support, and document the chosen plan and follow-up. External data sources are read-only. Clinical models trained on mock labels are unvalidated and intended for evaluation.

## Run locally

Install Node.js 24 with npm and Python 3.15. Set MINDCARE_PYTHON to the full path of your Python executable if python3 is not available. On Windows PowerShell, set it in the same terminal before setup and launch.

    npm run setup
    npm start

Open http://127.0.0.1:3100/clinic. The first setup creates a unique local sign-in in server/.local-login.txt. Keep that file private. Setup generates demonstration records for 1,000 patients, 10 doctors and 7,000 visits. No real patient records or shared passwords are distributed. Windows users can also run setup.bat and then START.cmd.

## Connect a source

Under **Connections & Imports**, select your adapter. Remote database fields appear immediately. Oracle accepts either a service name or SID; MongoDB includes an authentication database. Enter the read-only account's password in the backend environment variable named by the form. Configure table and column mappings, then use **Test & preview** to reconcile the records before replacing the active source.

Supported adapters: PostgreSQL, MySQL, MariaDB, SQL Server, Oracle, MongoDB, SQLite and HTTPS JSON. Imports support CSV, TSV, XLSX and JSON. Each company's schema, network access and credentials require a live acceptance test.

## AI and verification

The framework includes appointment non-attendance estimation, anomaly detection, clinical model evaluation and local Python note retrieval. Note retrieval returns verbatim excerpts; medication checks are limited rules for clinician review. The application does not issue prescriptions.

Run npm run verify after setup. The delivered application passed 65 backend tests, repository checks, mock-data regression checks, client lint and the production build. This is software verification, not clinical validation.

See [clinical workflows](CLINICAL-GUIDE.md), [model evaluation](INTELLIGENCE-GUIDE.md), and the [architecture, test, security and operations manuals](documentation/). The October manuals also describe a separate prebuilt Windows bundle. This source repository builds its own dependencies, working database and sample files locally.

## License

This project's code is available under the [MIT License](LICENSE).
Copyright (c) 2026 Rambabu Tangirala. Third-party dependencies retain their own licenses.
The bundled October manuals predate this licensing decision; their references to a pending repository license are superseded by LICENSE.
