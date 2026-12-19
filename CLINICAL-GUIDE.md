# MindCare Clinical

Follow the [source installation instructions](README.md). Open http://127.0.0.1:3100/clinic and use the credentials generated in server/.local-login.txt.

## Doctor workflow

The server prepares briefs for patients scheduled within 14 days at startup and checks every minute while running. Opening a patient prepares the current chart if necessary. Imported updates and local clinical actions invalidate old briefs. Preparation and refresh stop when the server stops.

The chart shows recorded history, symptoms, diagnoses, medication/allergy records, relevant events, guideline discussion options, experimental symptom-score projections and operational no-show predictions. These sources are distinguished on screen. Guideline rules are not labeled as a generative model.

The doctor accepts/modifies/rejects the support, records a reason and care plan, and can document a different medication, explicitly discontinue an existing medication and schedule follow-up. The signed action preserves the original brief/predictions, authenticated actor, selected doctor and timestamp. It updates MindCare's local care record and appends a completed encounter. It does not transmit a prescription or automatically complete an existing scheduled appointment. Stale-chart saves are rejected.

The 10 doctors are synthetic directory records, not 10 login accounts. The supplied administrator can demonstrate their workflows. Organization and role boundaries are enforced; per-doctor assignment authorization and production identity administration remain future work. Both the actual user and selected doctor are recorded.

AI opt-out suppresses suggestions, forecasts and predictions, and excludes the patient from model training. Existing signed historical snapshots remain in the audit record.

## Synthetic dataset

The original files contain 1,000 patients, 10 doctors and 7,000 visits: six historical and one upcoming visit per patient. There are 10,072 assessments, 1,000 diagnoses, 1,000 medication histories, 34 allergy records, 100 NPS responses and 5,036 operational records. These counts describe the supplied synthetic fixture.

Setup generates JSON, SQLite and CSV files in mock-data. Run `node server/scripts/demo-workbook.cjs` to add the optional XLSX workbook. Missing histories, one invalid assessment and one inconsistent medication date deliberately exercise checks.

## Connection support

| Adapter | Implementation | Verification |
|---|---|---|
| SQLite | Read-only mapped tables within permitted import directory | Full supplied dataset read successfully |
| PostgreSQL | pg driver; SELECTs in read-only transaction | Passed mapped import against a disposable database in CI |
| MySQL/MariaDB | mysql2 driver; SELECTs in read-only transaction | Passed mapped import against a disposable database in CI |
| SQL Server | mssql driver; mapped SELECTs | Installed; requires read-only account; no live company test |
| Oracle | oracledb thin driver; read-only transaction | Installed; no live company test |
| MongoDB | Collection reads with optional projection | Passed mapped import in CI. Use a read-only account for deployment |
| HTTPS JSON API | Complete canonical bundle or mapped arrays | Controlled-response mapping test |
| JSON/CSV/TSV | Bundle or entity files with field mapping | Parser/validation tests |
| XLSX | Value-only entity-named worksheets | Round-trip test; formulas rejected |

[Hosted test results](https://github.com/rambabu2854/MindCareAI/actions/runs/50508998264) include the server image, Python retrieval and four disposable databases. These tests use isolated credentials and sample records.

This covers these adapters, not automatic compatibility with every database or API. Other engines, FHIR bundles, HL7 messages, XML, GraphQL-specific flows, pagination, OAuth renewal and proprietary EHR endpoints need adapters/transformation. A JSON API can serve a canonical export from those systems.

Each organization has one active source. Replacing it creates a new source identity so unrelated IDs cannot inherit old decisions. Prior source snapshots and actions are retained; administrators can export recent source/decision history. Refreshing the same source preserves local signed actions as an overlay. Reconciliation when the external source also changes a medication plan is manual.

### Database setup

Create a read-only account. Put its connection secret in the server's private `.env` file or a launcher environment variable named `MINDCARE_CONNECTOR_...`. Do not put credentials in browser profiles or public source files.

In guided mode, enter connection fields in the form. The named server environment variable contains **only the password**, including for Oracle service names and SIDs. Restart the backend after changing it. See [connection steps](RELEASE-GUIDE.md).

Use the following full secret formats only when guided mode is disabled:

- PostgreSQL: `postgresql://READ_ONLY_USER:PASSWORD@HOST:5432/DATABASE`
- MySQL: `mysql://READ_ONLY_USER:PASSWORD@HOST:3306/DATABASE`
- SQL Server: `Server=HOST;Database=DATABASE;User Id=READ_ONLY_USER;Password=PASSWORD;Encrypt=true`
- Oracle: JSON text containing `user`, `password`, `connectString`.
- MongoDB: `mongodb://...` or `mongodb+srv://...`, plus profile `database`.

Preserve certificate validation and configure company trust appropriately. Example profile:

```json
{
  "provider": "postgres",
  "secretEnv": "MINDCARE_CONNECTOR_CLINIC",
  "intervalMinutes": 15,
  "tables": {
    "patients": {
      "table": "public.people",
      "fields": {
        "id": "patient_id",
        "firstName": "given_name",
        "lastName": "family_name",
        "dateOfBirth": "birth_date",
        "gender": "gender",
        "contactInfo": "contact"
      }
    },
    "doctors": {"table": "public.doctors"},
    "visits": {"table": "public.visits"},
    "assessments": {"table": "public.assessments"}
  }
}
```

Omit `fields` when columns already match canonical names. Map all clinical entities needed by your workflow. Arbitrary SQL is rejected; use simple identifiers and prepared views/extracts for joins and transformations. SQLite uses relative `file` within the default `mock-data` directory. `MINDCARE_IMPORT_ROOT` can designate another controlled import directory; do not point it broadly at a user drive.

### API setup

Set `MINDCARE_API_HOSTS=api.yourcompany.example` on the server. HTTPS and explicitly allowed hostnames are required; redirects are rejected. Optional bearer tokens use a `MINDCARE_CONNECTOR_...` variable. Configure only hosts trusted to receive that credential.

```json
{
  "provider": "rest",
  "url": "https://api.yourcompany.example/clinical-export",
  "secretEnv": "MINDCARE_CONNECTOR_API",
  "intervalMinutes": 15,
  "tables": {
    "patients": {
      "path": "data.patients",
      "fields": {"id": "patientId", "firstName": "name.given", "lastName": "name.family"}
    },
    "visits": {"path": "data.visits"}
  }
}
```

The endpoint must return a complete snapshot; pagination is not followed. File/API limit: 20 MB. Dataset limits: 10,000 patients, 100,000 records/entity, 150,000 records total. Refresh uses full snapshots, not change-data capture. Failed refresh keeps the last good source and records a monitoring message. Scheduling runs only while the application is open.

### Data contract

For AI consent, only true, yes or 1 enables AI (case-insensitive, surrounding spaces ignored). Missing, blank and unrecognized values disable AI on full import. Partial CSV updates preserve omitted fields. Local opt-outs persist across refreshes. A local grant applies to the current source revision. Recheck consent after a refresh.

Every entity needs a unique string `id`. Related clinical rows need `patientId`; visits need `doctorId`. JSON symptoms are string arrays; CSV symptoms can use JSON arrays or pipe-separated strings. Dates should be ISO strings.

| Entity | Main fields |
|---|---|
| patients | id, firstName, lastName, dateOfBirth, gender, contactInfo, doctorId, diagnosisStatus, medicationStatus, allergyStatus, aiConsent |
| doctors | id, name, specialty, email |
| visits | id, patientId, doctorId, date, status, symptoms, notes |
| assessments | id, patientId, visitId, metricType, score, recordedAt |
| diagnoses | id, patientId, condition, date, status |
| medications | id, patientId, name, startDate, endDate, status, prescribedDoses, takenDoses |
| allergies | id, patientId, substance, reaction |
| surveys | id, doctorId, instrument, score, date |
| operations | id, doctorId, patientId, date, documentationMinutes, cost, currency |

History status is `reviewed`, `none`, or `unknown`. Documented absence differs from missing information. Recognized attendance statuses are `completed`, `no_show`, `scheduled`; cancellations are excluded. Measures: PHQ9 (0–27), GAD7 (0–21), legacy SATISFACTION (0–5). NPS is a separate 0–10 survey. Do not silently mix score scales or currencies.

## Quality and outcomes

Clinical completeness has configurable weights for identity, contact and reviewed diagnosis/medication/allergy histories. Date/range/reference validity is separate. Findings can be assigned or accepted with reasons; a failing rule cannot be resolved before a source correction. Medication/allergy matching is exact-name only, not a comprehensive interaction service.

Progress uses matched earliest/latest valid assessments with paired/unpaired counts and simple changes. It does not establish treatment effects, remission or clinical response. Adherence uses recorded taken/prescribed doses, not inference from prescriptions. No-show rates exclude future and cancelled visits. NPS and documentation time derive from source observations.

## AI implementation

- **Isolation Forest:** learned unusual-pattern detection; not illness probabilities.
- **Logistic regression:** appointment no-show prediction from prior attendance, visit spacing, age and weekday. Patient-disjoint training/test split, held-out AUC/Brier and subgroup monitoring. Linear interventional SHAP contributions on log-odds use training feature means; correlated-feature assumptions apply. This is not SHAP for the Isolation Forest.
- **Patient-specific linear regression:** experimental 30-day PHQ9/GAD7 extrapolation from enough valid observations; no calibrated uncertainty or clinical validation.

Operational models fit current data when data/actions change and cache in memory. New clinical candidates persist as frozen versions with explicit evaluation-only selection and rollback. Reviews remain linked to source/model information. Medication overrides are not automatically correct training labels. Hourly snapshots track quality/model metrics; the UI flags completeness changes of at least five points. No external messages are sent. See [INTELLIGENCE-GUIDE.md](INTELLIGENCE-GUIDE.md) for the new clinical model, medication, feedback and statistical workflows and their limits.

Medication discussion rules cite [NICE NG222](https://www.nice.org.uk/guidance/ng222/chapter/Recommendations) and [NICE CG113](https://www.nice.org.uk/guidance/cg113/chapter/Recommendations). These are limited reference prompts, not a personalized prescribing model. Clinicians determine diagnosis, suitability, interactions, local labeling, dose and prescription.

## Verification and limits

`npm run verify` runs backend tests, synthetic regression, client lint and production build. Tests use isolated databases. Live company connector tests remain dependent on that company's infrastructure and credentials.

Real deployment requires validated clinical workflows and suitable privacy, identity and operational controls; demonstration tests do not establish clinical effectiveness.
