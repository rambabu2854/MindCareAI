import {Dataset,Row} from './clinical-domain';
const source='https://www.dailymed.nlm.nih.gov/dailymed/fda/fdaDrugXsl.cfm?setid=4da914d0-629e-4766-b57f-6119fa8283cf&type=display';
const aliases:Record<string,string>={zoloft:'sertraline',lexapro:'escitalopram',nardil:'phenelzine',parnate:'tranylcypromine',marplan:'isocarboxazid',emsam:'selegiline',orap:'pimozide'};
export function drugName(value:unknown){const name=String(value||'').trim().toLowerCase();return aliases[name]||name;}
const maoi=['phenelzine','tranylcypromine','isocarboxazid','selegiline','linezolid','methylene blue'];
export function medicationReview(d:Dataset,patientId:string,candidate:string,now=new Date()){
 const p=d.patients.find(p=>p.id===patientId);if(!p)throw new Error('Patient not found.');
 const name=drugName(candidate),findings:Row[]=[];const add=(severity:string,code:string,message:string)=>findings.push({severity,code,message});
 if(!['none','reviewed'].includes(p.allergyStatus)||!['none','reviewed'].includes(p.medicationStatus))add('review','history','Reconcile medication and allergy history before selecting treatment.');
 const covered=['sertraline','escitalopram'].includes(name);
 if(!covered)add('review','coverage','This medication is outside the limited label-check library. Obtain a formulary/pharmacist review.');
 for(const a of d.allergies.filter(a=>a.patientId===patientId))if(drugName(a.substance)===name)add('stop','allergy',`Recorded allergy to ${candidate}: ${a.reaction||'reaction not documented'}.`);
 for(const m of d.medications.filter(m=>m.patientId===patientId)){
  const other=drugName(m.name),active=m.status==='active',end=Date.parse(m.endDate),recent=Number.isFinite(end)&&+now-end<14*86400000;
  if(covered&&maoi.includes(other)&&(active||recent||!Number.isFinite(end)))add('stop','maoi',`MAOI-related medicine ${m.name} is active, recently stopped, or has no reliable stop date. Review contraindications and washout with a pharmacist.`);
  if(covered&&active&&other==='pimozide')add('stop','pimozide','Concurrent pimozide requires contraindication review.');
  if(covered&&active&&['sertraline','escitalopram','fluoxetine','paroxetine','citalopram','venlafaxine','duloxetine','tramadol','lithium','buspirone'].includes(other))add('review',other===name?'duplicate':'serotonergic',`${m.name} is already active. Review duplication, switching and serotonergic risk.`);
 }
 return {candidate,normalizedName:name,version:'label-checks-1.0.0',status:findings.some(f=>f.severity==='stop')?'STOP_REVIEW':findings.length?'REVIEW_REQUIRED':'LIMITED_CHECKS_COMPLETE',findings,coverage:covered?'Limited SSRI label checks':'Not covered',source:name==='escitalopram'?'https://www.dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=d31c02d0-81d9-4aa4-bde9-52135aa5a66d':source,limitations:'No result establishes suitability or safety. This limited library does not check all drugs, doses, pregnancy, organ function or interactions. Local formulary and clinician review remain required.'};
}
