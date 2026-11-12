import express, { Request, NextFunction, Response } from 'express';
import helmet from 'helmet';
import bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { inspect, assessment, validMetric, RULE_VERSION } from './quality';
import { sourceRoot, sourceRecords, connectionFor, inspectSource, readMappedSource, SourceMapping } from './source';
import { analyzeCohort } from './ai';
import { mkdirSync, writeFileSync, unlinkSync } from 'node:fs';
import { join, basename, relative } from 'node:path';
import { randomUUID } from 'node:crypto';
import {clinicalRouter,clinicalState} from './clinical';
type Identity = { id:string; organizationId:string; role:string };
type Authed = Request & { identity: Identity };
const hash = (value:string)=>createHash('sha256').update(value).digest('hex');
class HttpError extends Error { constructor(public status:number, message:string){super(message);} }
function text(value:unknown, name:string, max=2000){if(typeof value!=='string'||!value.trim()||value.length>max)throw new HttpError(400,`${name} is required (maximum ${max} characters).`);return value.trim();}
const fail404 = ()=>{throw new HttpError(404,'Record not found.');};
export function createApp(prisma:PrismaClient, options:{origins:string[]; secureCookies?:boolean}) {
 const app=express(); app.disable('x-powered-by'); app.use(helmet()); app.use('/api/clinical/import',express.json({limit:'29mb'}));app.use(express.json({limit:'64kb'}));
 app.use('/api',(_req,res,next)=>{res.set('Cache-Control','no-store');next();});
 app.get('/api/health',async(_req,res)=>{try{await prisma.patient.count(); res.json({status:'healthy',service:'MindCare AI API'});}catch{res.status(503).json({status:'unavailable'});}});
 app.use('/api',(req,res,next)=>{if(req.path!=='/data-source/upload'&&['POST','PATCH'].includes(req.method)&&(!req.body||typeof req.body!=='object'||Array.isArray(req.body)))return res.status(400).json({error:'A JSON object is required.'});next();});
 app.use('/api',(req,res,next)=>{if(!['GET','HEAD','OPTIONS'].includes(req.method)&&!options.origins.includes(req.get('origin')||''))return res.status(403).json({error:'Request origin is not allowed.'});next();});
 const attempts=new Map<string,{count:number;until:number}>();
 const cookie={httpOnly:true,secure:options.secureCookies??false,sameSite:'strict' as const,path:'/'};
 const dummyHash=bcrypt.hashSync(randomBytes(24).toString('hex'),12);
 app.post('/api/auth/login',async(req,res)=>{
   const email=text(req.body.email,'Email',254).toLowerCase(); const password=req.body.password;
   if(typeof password!=='string'||!password.length||password.length>256)throw new HttpError(400,'Password is required (maximum 256 characters).');
   const key=req.ip||'local'; const now=Date.now();
   for(const [k,v] of attempts)if(v.until<=now)attempts.delete(k);
   const attempt=attempts.get(key)||{count:0,until:now+15*60_000};
   if(attempt.count>=10)return res.status(429).json({error:'Too many attempts. Try again in 15 minutes.'});
   attempt.count++;attempts.set(key,attempt);
   const user=await prisma.user.findUnique({where:{email}});
   const ok=await bcrypt.compare(password,user?.passwordHash?.startsWith('$2')?user.passwordHash:dummyHash);
   if(!ok||!user?.organizationId)return res.status(401).json({error:'Invalid email or password.'});
   const token=randomBytes(32).toString('hex'); const expiresAt=new Date(now+8*60*60_000);
   await prisma.session.create({data:{tokenHash:hash(token),userId:user.id,expiresAt}});
   attempts.delete(key);res.cookie('mindcare_session',token,{...cookie,expires:expiresAt});res.json({success:true});
 });
 app.use('/api',async(req,res,next)=>{
   const token=(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith('mindcare_session='))?.slice(17);
   if(!token)return res.status(401).json({error:'Sign in to continue.'});
   const session=await prisma.session.findUnique({where:{tokenHash:hash(token)}});
   if(!session||session.expiresAt<=new Date())return res.status(401).json({error:'Session expired. Sign in again.'});
   const user=await prisma.user.findUnique({where:{id:session.userId}});
   if(!user?.organizationId)return res.status(401).json({error:'Account unavailable.'});
   (req as Authed).identity={id:user.id,organizationId:user.organizationId,role:user.role};next();
 });
 const identity=(req:Request)=>(req as Authed).identity;
 app.use('/api/clinical',clinicalRouter(prisma));
 const writer=(req:Request)=>{if(!['SUPER_ADMIN','ADMIN','CLINICIAN'].includes(identity(req).role))throw new HttpError(403,'This account cannot modify records.');};
 const records=(req:Request)=>sourceRecords(prisma,identity(req).organizationId);
 const patient=async(req:Request,id:string)=>(await records(req)).find(p=>p.id===id)||fail404();
 const assertLocal=async(req:Request)=>{if(await clinicalState(prisma,identity(req).organizationId)||await connectionFor(prisma,identity(req).organizationId))throw new HttpError(409,'The connected database is read-only. Correct its source records, then refresh the dashboard.');};
 const audit=(req:Request,action:string,entityType:string,entityId:string,details:string)=>({userId:identity(req).id,action,entityType,entityId,details});
 app.get('/api/auth/me',async(req,res)=>{const u=identity(req);const org=await prisma.organization.findUniqueOrThrow({where:{id:u.organizationId}});const active=await connectionFor(prisma,u.organizationId);res.json({...u,organization:org.name,dataOrigin:(await clinicalState(prisma,u.organizationId))?.source.origin||active?.file.dataOrigin||org.dataOrigin});});
 app.post('/api/auth/logout',async(req,res)=>{const token=(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith('mindcare_session='))?.slice(17);if(token)await prisma.session.deleteMany({where:{tokenHash:hash(token)}});res.clearCookie('mindcare_session',cookie);res.json({success:true});});
 app.get('/api/patients',async(req,res)=>{const all=await records(req);res.json(all.map(p=>({id:p.id,name:`${p.firstName} ${p.lastName}`})));});
 app.get('/api/analytics/dashboard',async(req,res)=>{
  const all=await records(req);const quality=inspect(all);const org=await prisma.organization.findUniqueOrThrow({where:{id:identity(req).organizationId}});
  const active=await connectionFor(prisma,org.id),cs=await clinicalState(prisma,org.id);res.json({totalPatients:all.length,clinicians:cs?cs.d.doctors.length:active?null:await prisma.clinician.count({where:{organizationId:org.id}}),dataOrigin:cs?.source.origin||active?.file.dataOrigin||org.dataOrigin,sourceName:cs?.source.name||active?.file.name||'Internal workspace',quality:{completenessScore:quality.completenessScore,patientsWithIssues:quality.patientsWithIssues},validOutcomeCount:all.flatMap(p=>p.outcomeMetrics).filter(m=>validMetric(m)).length,clinicalValidation:'Not evaluated',businessImpact:'Not measured',ruleVersion:RULE_VERSION});
 });
 app.get('/api/data-quality/stats',async(req,res)=>res.json({...inspect(await records(req)),sourceReadOnly:!!(await clinicalState(prisma,identity(req).organizationId)||await connectionFor(prisma,identity(req).organizationId))}));
 app.get('/api/patients/:patientId',async(req,res)=>{res.json(await patient(req,String(req.params.patientId)));});
 app.patch('/api/patients/:patientId',async(req,res)=>{
   writer(req); await assertLocal(req); const p=await patient(req,String(req.params.patientId)); const allowed=['firstName','lastName','gender','contactInfo','dateOfBirth'];
   if(!Object.keys(req.body).length||Object.keys(req.body).some(k=>!allowed.includes(k)))throw new HttpError(400,'Only names, gender, contactInfo, and dateOfBirth can be updated here.');
   const data:Record<string,string|Date>={};for(const key of Object.keys(req.body)){const value=text(req.body[key],key,200);if(key==='dateOfBirth'){const d=new Date(value);if(!Number.isFinite(d.getTime())||d>new Date())throw new HttpError(400,'Birth date must be a valid non-future date.');data[key]=d;}else data[key]=value;}
   await prisma.$transaction(async tx=>{await tx.patient.update({where:{id:p.id},data});await tx.auditLog.create({data:audit(req,'CORRECT_PATIENT','Patient',p.id,JSON.stringify({fields:Object.keys(data)}))});});res.json({success:true});
 });
 app.get('/api/metrics/:metricId',async(req,res)=>{const m=await prisma.outcomeMetric.findFirst({where:{id:String(req.params.metricId),patient:{organizationId:identity(req).organizationId}}});res.json(m||fail404());});
 app.patch('/api/metrics/:metricId',async(req,res)=>{
  writer(req);await assertLocal(req);const m=await prisma.outcomeMetric.findFirst({where:{id:String(req.params.metricId),patient:{organizationId:identity(req).organizationId}}});if(!m)fail404();
  if(Object.keys(req.body).some(k=>!['score','metricType','recordedAt'].includes(k))||typeof req.body.score!=='number')throw new HttpError(400,'Provide a numeric score, metricType, and recordedAt.');
  const metricType=text(req.body.metricType,'Metric type',30),recordedAt=new Date(text(req.body.recordedAt,'Recorded date',60));const updated={...m!,score:req.body.score,metricType,recordedAt};
  if(!validMetric(updated))throw new HttpError(400,'Invalid metric. Use an integer within the measure range and a non-future date.');
  await prisma.$transaction(async tx=>{await tx.outcomeMetric.update({where:{id:m!.id},data:{score:updated.score,metricType,recordedAt}});await tx.auditLog.create({data:audit(req,'CORRECT_OUTCOME','OutcomeMetric',m!.id,JSON.stringify({before:{score:m!.score,metricType:m!.metricType,recordedAt:m!.recordedAt},after:{score:updated.score,metricType,recordedAt}}))});});res.json({success:true});
 });
 app.get('/api/clinical-context/timeline/:patientId',async(req,res)=>{
  const p=await patient(req,String(req.params.patientId));
  const active=await connectionFor(prisma,identity(req).organizationId);
  const full=(active||await clinicalState(prisma,identity(req).organizationId))?{...p,diagnoses:[],medications:[],therapySessions:[],clinicalNotes:[]}:await prisma.patient.findUniqueOrThrow({where:{id:p.id},include:{diagnoses:true,medications:true,outcomeMetrics:true,therapySessions:true,clinicalNotes:true}});
  const events=[...full.diagnoses.map(d=>({id:d.id,type:'Diagnosis',date:d.diagnosedAt,title:d.condition})),...full.medications.map(m=>({id:m.id,type:'Medication',date:m.startDate,title:`${m.name} (${m.dosage})`})),...full.outcomeMetrics.map(m=>({id:m.id,type:m.metricType,date:m.recordedAt,title:`Score: ${m.score}${validMetric(m)?'':' — excluded from summaries: invalid score or date'}`})),...full.therapySessions.map(s=>({id:s.id,type:'Therapy',date:s.sessionDate,title:s.notes||'Session recorded'})),...full.clinicalNotes.map(n=>({id:n.id,type:'Clinical note',date:n.date,title:n.content}))].sort((a,b)=>b.date.getTime()-a.date.getTime());
  const summaries=['PHQ9','GAD7'].map(type=>{const ms=full.outcomeMetrics.filter(m=>m.metricType===type&&validMetric(m)).sort((a,b)=>a.recordedAt.getTime()-b.recordedAt.getTime());return {metric:type,n:ms.length,first:ms[0]||null,latest:ms.at(-1)||null,change:ms.length>1?ms.at(-1)!.score-ms[0].score:null};});res.json({patient:p,events,summaries,summaryMethod:'Arithmetic comparison of earliest and latest valid records. No generated diagnosis or causal inference.'});
 });
 app.get('/api/responsible-ai/prediction/:patientId',async(req,res)=>{const p=await patient(req,String(req.params.patientId));res.json({patientId:p.id,...assessment(await records(req),p.id),reviews:await prisma.dataReview.findMany({where:{patientId:p.id,organizationId:identity(req).organizationId},orderBy:{createdAt:'desc'}})});});
 app.get('/api/ai/analysis',async(req,res)=>{const cs=await clinicalState(prisma,identity(req).organizationId);const all=await records(req);res.json(analyzeCohort(cs?all.filter(p=>cs.d.patients.find(x=>'clinical:'+cs.source.id+':'+x.id===p.id)?.aiConsent!==false):all));});
 app.get('/api/data-source/status',async(req,res)=>{
  const organizationId=identity(req).organizationId,active=await connectionFor(prisma,organizationId);
  let details=null;
  if(active){try{const data=readMappedSource(active.file.filePath,JSON.parse(active.connection.mappingJson),active.connection.id);details={patients:data.records.length,orphanOutcomes:data.orphanOutcomes,error:null};}catch(e){details={patients:null,orphanOutcomes:null,error:(e as Error).message};}}
  res.json({localFolder:join(sourceRoot(),organizationId),active:active?{id:active.connection.id,fileId:active.file.id,name:active.file.name,dataOrigin:active.file.dataOrigin,mapping:JSON.parse(active.connection.mappingJson),...details}:null,files:await prisma.dataSourceFile.findMany({where:{organizationId},select:{id:true,name:true,dataOrigin:true,createdAt:true},orderBy:{createdAt:'desc'}})});
 });
 app.get('/api/data-source/schema/:fileId',async(req,res)=>{const file=await prisma.dataSourceFile.findFirst({where:{id:String(req.params.fileId),organizationId:identity(req).organizationId}});if(!file)fail404();try{res.json({tables:inspectSource(file!.filePath)});}catch(e){throw new HttpError(400,(e as Error).message);}});
 app.post('/api/data-source/upload',express.raw({type:'application/octet-stream',limit:'50mb'}),async(req,res)=>{
  writer(req);if(!Buffer.isBuffer(req.body)||req.body.subarray(0,16).toString()!=='SQLite format 3\0')throw new HttpError(400,'Upload a SQLite .db file (maximum 50 MB).');
  const dir=join(sourceRoot(),identity(req).organizationId);mkdirSync(dir,{recursive:true});const path=join(dir,randomUUID()+'.db');writeFileSync(path,req.body,{flag:'wx'});
  try{inspectSource(path);const file=await prisma.dataSourceFile.create({data:{organizationId:identity(req).organizationId,filePath:relative(sourceRoot(),path),name:basename(decodeURIComponent(req.get('x-filename')||'uploaded.db')).slice(0,200),dataOrigin:'USER_SUPPLIED'}});res.status(201).json({id:file.id,name:file.name});}catch(e){unlinkSync(path);throw new HttpError(400,`Database could not be read: ${(e as Error).message}`);}
 });
 app.post('/api/data-source/register',async(req,res)=>{writer(req);const name=text(req.body.fileName,'File name',200);if(basename(name)!==name||name.includes('..')||!/[.](db|sqlite|sqlite3)$/i.test(name))throw new HttpError(400,'Use a SQLite filename inside your displayed database folder.');const filePath=join(identity(req).organizationId,name);try{inspectSource(filePath);}catch(e){throw new HttpError(400,(e as Error).message);}const file=await prisma.dataSourceFile.create({data:{organizationId:identity(req).organizationId,filePath,name,dataOrigin:'USER_SUPPLIED'}});res.status(201).json({id:file.id,name:file.name});});
 app.post('/api/data-source/connect',async(req,res)=>{
  writer(req);const organizationId=identity(req).organizationId,file=await prisma.dataSourceFile.findFirst({where:{id:text(req.body.fileId,'File ID',100),organizationId}});if(!file)fail404();
  const mapping=req.body.mapping as SourceMapping;let preview;try{preview=readMappedSource(file!.filePath,mapping,'preview');}catch(e){throw new HttpError(400,(e as Error).message);}
  if(!preview.records.length)throw new HttpError(400,'The mapped patient table is empty.');
  const connection=await prisma.$transaction(async tx=>{await tx.dataConnection.deleteMany({where:{organizationId}});const created=await tx.dataConnection.create({data:{organizationId,fileId:file!.id,mappingJson:JSON.stringify(mapping)}});await tx.auditLog.create({data:audit(req,'CONNECT_DATA_SOURCE','DataConnection',created.id,JSON.stringify({fileId:file!.id,patients:preview.records.length,orphanOutcomes:preview.orphanOutcomes}))});return created;});res.json({success:true,connectionId:connection.id,patients:preview.records.length,orphanOutcomes:preview.orphanOutcomes});
 });
 app.post('/api/data-source/disconnect',async(req,res)=>{writer(req);const organizationId=identity(req).organizationId;await prisma.$transaction(async tx=>{await tx.dataConnection.deleteMany({where:{organizationId}});await tx.auditLog.create({data:audit(req,'DISCONNECT_DATA_SOURCE','Organization',organizationId,'Returned to internal workspace records.')});});res.json({success:true});});
 app.post('/api/responsible-ai/override',async(req,res)=>{
  writer(req);const p=await patient(req,text(req.body.patientId,'Patient ID',100));const reason=text(req.body.overrideReason,'Reason');const snapshot=assessment(await records(req),p.id);
  const review=await prisma.$transaction(async tx=>{const r=await tx.dataReview.create({data:{organizationId:identity(req).organizationId,patientId:p.id,userId:identity(req).id,reason,assessmentJson:JSON.stringify(snapshot)}});await tx.auditLog.create({data:audit(req,'RECORD_DATA_REVIEW','DataReview',r.id,reason)});return r;});res.status(201).json({success:true,review,message:'Review and audit entry saved. Data findings remain until the source records are corrected.'});
 });
 app.get('/api/outcomes/metrics',async(req,res)=>{
  const all=(await records(req)).flatMap(p=>p.outcomeMetrics.map(m=>({...m,patientId:p.id})));const valid=all.filter(m=>validMetric(m));const groups=new Map<string,{month:string;metric:string;sum:number;n:number;patients:Set<string>}>();
  for(const m of valid){const month=m.recordedAt.toISOString().slice(0,7);const key=`${month}:${m.metricType}`;const g=groups.get(key)||{month,metric:m.metricType,sum:0,n:0,patients:new Set<string>()};g.sum+=m.score;g.n++;g.patients.add(m.patientId);groups.set(key,g);}
  res.json({total:all.length,valid:valid.length,excluded:all.length-valid.length,trends:[...groups.values()].sort((a,b)=>a.month.localeCompare(b.month)||a.metric.localeCompare(b.metric)).map(g=>({month:g.month,metric:g.metric,mean:Math.round(g.sum/g.n*100)/100,observations:g.n,patients:g.patients.size})),methodology:'Observation-weighted monthly averages, not a matched patient cohort. Changing populations can change averages; no treatment-effect claim. SATISFACTION uses the configured 0–5 scale.'});
 });
 app.get('/api/evidence',async(req,res)=>res.json({status:'Archived supporting sources; not independently verified.',records:await prisma.evidenceRecord.findMany({where:{organizationId:identity(req).organizationId},orderBy:{createdAt:'desc'}})}));
 app.post('/api/evidence',async(req,res)=>{
  writer(req);const title=text(req.body.title,'Title',200),category=text(req.body.category,'Category',40);if(!['METHOD','EVALUATION','ADOPTION','EXPERT_ASSESSMENT'].includes(category))throw new HttpError(400,'Invalid category.');
  const contribution=text(req.body.contribution,'Contribution'),personalRole=text(req.body.personalRole,'Personal role'),sourceUrl=text(req.body.sourceUrl,'Source URL',1000),limitations=text(req.body.limitations,'Limitations');
  try {const u=new URL(sourceUrl);if(!['https:','http:'].includes(u.protocol)||u.username||u.password)throw Error();}catch{throw new HttpError(400,'Provide an HTTP(S) source URL without credentials.');}
  const record=await prisma.$transaction(async tx=>{const r=await tx.evidenceRecord.create({data:{organizationId:identity(req).organizationId,userId:identity(req).id,title,category,contribution,personalRole,sourceUrl,limitations}});await tx.auditLog.create({data:audit(req,'REGISTER_EVIDENCE','EvidenceRecord',r.id,'Self-reported source registered; not independently verified.')});return r;});res.status(201).json(record);
 });
 app.get('/api/audit',async(req,res)=>{res.json(await prisma.auditLog.findMany({where:{user:{organizationId:identity(req).organizationId}},orderBy:{createdAt:'desc'},take:100,select:{id:true,userId:true,action:true,entityType:true,entityId:true,details:true,createdAt:true}}));});
 app.use('/api',(_req,res)=>res.status(404).json({error:'Endpoint not found.'}));
 app.use((err:Error & {type?:string},_req:Request,res:Response,_next:NextFunction)=>{const status=err instanceof HttpError?err.status:err.type==='entity.parse.failed'?400:err.type==='entity.too.large'?413:500;if(status===500)console.error('API operation failed:',err.name);res.status(status).json({error:status===500?'Operation failed. No success has been recorded.':err.message});});return app;
}

