export const RULE_VERSION = 'dq-rules-1.0.0';
export const ranges: Record<string, number> = { PHQ9: 27, GAD7: 21, SATISFACTION: 5 };
export interface Metric { id: string; metricType: string; score: number; recordedAt: Date }
export interface RecordInput { id: string; firstName: string; lastName: string; dateOfBirth: Date; gender: string; contactInfo: string | null; outcomeMetrics: Metric[] }
export interface Finding { patientId: string; recordId: string; field: string; type: 'MISSING_FIELD' | 'ANOMALY' | 'DUPLICATE'; description: string }
export function validMetric(m: Metric, now = new Date()) {
  return Object.hasOwn(ranges, m.metricType) && Number.isInteger(m.score) && m.score >= 0 && m.score <= ranges[m.metricType] && Number.isFinite(m.recordedAt.getTime()) && m.recordedAt <= now;
}
export function inspect(records: RecordInput[], now = new Date()) {
  const findings: Finding[] = []; const groups = new Map<string, RecordInput[]>(); let missing = 0;
  for (const p of records) {
    for (const field of ['firstName', 'lastName', 'gender', 'contactInfo'] as const) {
      if (!p[field]?.trim()) { missing++; findings.push({patientId:p.id, recordId:p.id, field, type:'MISSING_FIELD', description:`${field} is blank.`}); }
    }
    if (!Number.isFinite(p.dateOfBirth.getTime()) || p.dateOfBirth > now) findings.push({patientId:p.id,recordId:p.id,field:'dateOfBirth',type:'ANOMALY',description:'Birth date is invalid or in the future.'});
    for (const m of p.outcomeMetrics) if (!validMetric(m, now)) findings.push({patientId:p.id,recordId:m.id,field:'outcomeMetric',type:'ANOMALY',description:`${m.metricType}: invalid score or date. PHQ9 0–27; GAD7 0–21; SATISFACTION 0–5; integer scores and non-future dates required.`});
    if (p.firstName.trim() && p.lastName.trim() && Number.isFinite(p.dateOfBirth.getTime())) {
      const key = [p.firstName.trim().toLowerCase(),p.lastName.trim().toLowerCase(),p.dateOfBirth.toISOString().slice(0,10)].join('|'); groups.set(key,[...(groups.get(key)||[]),p]);
    }
  }
  for (const group of groups.values()) if (group.length > 1) for (const p of group) findings.push({patientId:p.id,recordId:p.id,field:'identity',type:'DUPLICATE',description:'Same normalized name and birth date as another record. Candidate only; human review required.'});
  const patientsWithIssues = new Set(findings.map(f=>f.patientId)).size; const requiredFields = records.length * 4;
  return { ruleVersion:RULE_VERSION, evaluatedAt:now.toISOString(), totalRecords:records.length, requiredFields, missingFields:missing,
    completenessScore: requiredFields ? Math.round((requiredFields-missing)/requiredFields*10000)/100 : null,
    patientsWithIssues, patientsWithoutIssues:records.length-patientsWithIssues, findings,
    methodology:'Completeness = nonblank firstName, lastName, gender, contactInfo / all four required fields. Findings include date/score validation and duplicate candidates. No clinical risk prediction.' };
}
export function assessment(records: RecordInput[], patientId: string) {
  const findings = inspect(records).findings.filter(f=>f.patientId===patientId); const p = records.find(p=>p.id===patientId)!;
  return { ruleVersion:RULE_VERSION, status:findings.length ? 'REVIEW_REQUIRED' : 'CHECKS_PASSED', findings,
    validOutcomeCount:p.outcomeMetrics.filter(m=>validMetric(m)).length,
    disclaimer:'Deterministic data checks only. Passing these checks does not establish clinical fitness, completeness of medical history, or low patient risk.' };
}
