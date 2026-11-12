# Clinical intelligence additions

Open **Model evaluation** in the menu. The two buttons train independent mock clinical-event and treatment-response candidates. Review a candidate and enter a reason to select it for evaluation. Selecting an older candidate provides rollback. This selection is never a clinical-use approval.

The patient workspace now includes clinical model inspection, per-feature Shapley contributions, time-weighted symptom changes and a medication label-check form. Consent opt-out suppresses model outputs. A doctor recording a medication must enter a separate medication review reason; the server saves the check results and rationale with the signed decision. Checks never issue prescriptions or change medication automatically.

## What was added

| Area | Implementation |
| --- | --- |
| Clinical event and response evaluation | Logistic gradient boosting with decision stumps; mock 30-day binary labels; patient-disjoint holdout and five-fold evaluation |
| Explainability | Exact interventional Shapley contributions for the additive stump model on the log-odds scale; an engineered interaction is treated as a separate feature |
| Model review | Frozen candidates, training hash, source revision, explicit selection reason and rollback; organization/source-scoped audit history |
| Monitoring | Held-out AUC, Brier, sensitivity, specificity, calibration bins, subgroup sample counts and selection-to-overall ratios; normalized feature-mean drift alerts |
| Medication review | Limited sertraline/escitalopram label checks, selected brand aliases, exact allergy match, MAOI/washout, pimozide and selected serotonergic/duplicate therapy alerts |
| Data quality | Before-birth clinical events, missing or inconsistent preceding-visit dependencies, and contradictions between documented-none history and recorded events |
| Context | Explicit daily exponential decay of symptom changes, with original interval-count and normalized-weight denominators available in the API |
| Clinician feedback | Audited confirmed/disputed/insufficient review of saved decisions; no automatic retraining or conversion of doctor choices into clinical outcome labels |
| Outcomes | Configurable follow-up windows, attrition counts, paired t statistics and 95% confidence intervals, exploratory score-response counts, paired survey statistics |
| Economics | Entered-cost/benefit scenario calculations, ROI and payback with ±25% benefit sensitivity |

## Data and interpretation

The user authorized mock data and unvalidated clinical models. Training is therefore deliberately limited to the included sample source. The models learn authored simulated labels, not observed clinical events or actual treatment response. They cannot establish suicide-risk accuracy, medication benefit, clinical efficacy or fair clinical performance. The treatment indicator is an illustrative binary feature, not a specific medication comparison.

The display thresholds (AUC ≥0.80, Brier ≤0.15, subgroup n ≥30 and selection-to-overall ratio 0.80–1.25) are review signals, not validated release criteria. Failed thresholds remain visible and do not block **evaluation-only** inspection. No production model promotion exists. Feature-mean changes above 0.15 trigger review; this is not a labeled performance-drift measurement. Small subgroup samples remain explicitly identified.

Medication coverage is intentionally limited and has no comprehensive formulary, dosing, pregnancy or organ-function logic. Unknown drugs return review-required, never an all-clear. Findings can be documented with clinician rationale; the workflow does not verify the correctness of that rationale. The references are official DailyMed labels linked in the check result.

For dependency checks, add scalar `dependsOnVisitId` to a clinical event. For paired staff surveys, use `instrument`, `respondentId` (or `doctorId`), `phase` (`baseline` or `followup`) and numeric `score`; exactly one record for each phase is required. Existing NPS records without paired phases produce no paired estimate. Outcome t-tests assume independent patients; they do not adjust for confounding, site clustering or multiple testing. Economic outputs are projections from entered assumptions, not measured savings.

Integration/scale and company deployment were excluded from this update. No Git operation was performed.
