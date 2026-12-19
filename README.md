# MindCare AI

MindCare integrates mental-health records into a local clinician workspace. Clinicians can review a visit brief, assess suggested next steps, and record their plan and follow-up. A separate search ranks matching completed visit notes using the most recent recorded visit symptoms or, when unavailable, symptoms from the patient profile. External data sources are read-only.

![Doctor workspace with a generated patient chart](documentation/images/chart.png)

[Automated checks](https://github.com/rambabu2854/MindCareAI/actions) | [Setup and adapters](RELEASE-GUIDE.md) | [Security](SECURITY.md) | [Contributing](CONTRIBUTING.md)

**Upgrading from an earlier version?** [Review imported consent before enabling AI](RELEASE-GUIDE.md#upgrade-to-042).

## Run locally

Install Node.js 24 with npm and Python 3.15. Set MINDCARE_PYTHON to the full path of your Python executable if python3 is not available. On Windows PowerShell, set it in the same terminal before setup and launch.

    npm run setup
    npm start

Open http://127.0.0.1:3100/clinic. The first setup creates a unique local sign-in in server/.local-login.txt. Keep that file private. Setup generates demonstration records for 1,000 patients, 10 doctors and 7,000 visits. No real patient records or shared passwords are distributed. Windows users can also run setup.bat and then START.cmd.

## Try a sample visit

1. In Doctor Workspace search for P0004. Review the chart and expand the appointment estimate to see which factors contributed.
2. Choose Prepare relevant notes. Compare the excerpts with the visit history using the displayed visit IDs.
3. In a disposable demo, select Modify, record a reason and a sample plan, then sign. Reopen P0004 and confirm the local decision history.
4. In Connections & Imports use Test & preview with the generated SQLite file. Check the 1,000 patient and 7,000 source visit counts. Connecting a new source changes the active chart context.

## Architecture

MindCare reads from one active clinical source at a time. A company can keep its existing database. MindCare stores a local snapshot in SQLite and saves clinician decisions and audit records locally. It does not write changes back to the source.

```mermaid
flowchart TD
  DB["Read-only databases<br/>Oracle, PostgreSQL, MySQL, MariaDB<br/>SQL Server, MongoDB, SQLite"]
  F["File uploads<br/>CSV, TSV, XLSX, JSON"]
  API["REST API<br/>JSON over HTTPS"]
  DB --> M[Mapping and validation]
  F --> M
  API --> M
  M --> S[(Local SQLite snapshot)]
  S --> A[Express API]
  A <--> P[Local Python note retrieval]
  A <--> U[Next.js clinician workspace]
  A <--> D[(Local decisions and audit records)]
```

## Connect a source

![Oracle connection form with example defaults](documentation/images/connect.png)

Under **Connections & Imports**, select your adapter. Remote database fields appear immediately. Oracle accepts either a service name or SID; MongoDB includes an authentication database. Enter the read-only account's password in the backend environment variable named by the form. Configure table and column mappings, then use **Test & preview** to reconcile the records before replacing the active source.

Supported adapters: PostgreSQL, MySQL, MariaDB, SQL Server, Oracle, MongoDB, SQLite and HTTPS JSON. Imports support CSV, TSV, XLSX and JSON. Each company's schema, network access and credentials require a live acceptance test.

## AI and verification

The framework includes appointment non-attendance estimation, anomaly detection, clinical model evaluation and local Python note retrieval. Note retrieval returns verbatim excerpts; medication checks are limited rules for clinician review. The application does not issue prescriptions.

Run npm run verify after setup. Version 0.4.2 passed 69 backend tests, repository checks, mock-data regression checks, client lint and the production build. [Separate integration checks](https://github.com/rambabu2854/MindCareAI/actions/runs/50508998264) passed for the Docker server image, Python note retrieval and disposable PostgreSQL, MySQL, MariaDB and MongoDB databases. Oracle and SQL Server still require live database tests. Software tests do not establish clinical effectiveness.

## Clinical Validation and Responsible AI

MindCare AI includes configurable clinical decision-support models trained on simulated data for technical evaluation. Organizations must independently validate model performance before clinical deployment.

See [clinical workflows](CLINICAL-GUIDE.md), [model evaluation](INTELLIGENCE-GUIDE.md), and the [architecture, test, security and operations manuals](documentation/). This source repository builds its own dependencies, working database and sample files locally.

## License

This project's code is available under the [MIT License](LICENSE).
Copyright (c) 2026 Rambabu Tangirala. Third-party dependencies retain their own licenses.
