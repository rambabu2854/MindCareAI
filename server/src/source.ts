import { DatabaseSync } from 'node:sqlite';
import { openSync, readSync, closeSync, statSync, realpathSync } from 'node:fs';
import { resolve, relative, isAbsolute } from 'node:path';
import { PrismaClient } from '@prisma/client';
import { RecordInput } from './quality';
import {clinicalState} from './clinical';
import {asRecords} from './clinical-domain';

export const sourceRoot = () => resolve(process.env.DATA_SOURCE_ROOT || '../data-sources');
const quote = (name:string) => '"' + name.replaceAll('"', '""') + '"';
export interface SourceMapping {
  patients: { table:string; id:string; firstName:string; lastName:string; dateOfBirth:string; gender:string; contactInfo:string };
  outcomes: { table:string; id:string; patientId:string; metricType:string; score:string; recordedAt:string };
  metricAliases?: Record<string,string>;
}
export function openSource(filePath:string) {
  const path=realpathSync(resolve(sourceRoot(),filePath)), root=realpathSync(sourceRoot());
  const rel=relative(root,path);
  if(!rel || rel.startsWith('..') || isAbsolute(rel)) throw new Error('Database must be inside the configured data-sources directory.');
  if(statSync(path).size>50*1024*1024)throw new Error('The SQLite file exceeds the 50 MB limit of this local version.');
  const fd=openSync(path,'r'),header=Buffer.alloc(16);try{readSync(fd,header,0,16,0);}finally{closeSync(fd);}
  if(header.toString()!=='SQLite format 3\0') throw new Error('The selected file is not a SQLite database.');
  const db=new DatabaseSync(path,{readOnly:true,enableForeignKeyConstraints:false,allowExtension:false});
  db.exec('PRAGMA query_only=ON; PRAGMA busy_timeout=2000;');
  return db;
}
export function inspectSource(filePath:string) {
  const db=openSource(filePath);
  try {
    const tables=db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND upper(sql) NOT LIKE 'CREATE VIRTUAL TABLE%' ORDER BY name LIMIT 100").all();
    return tables.map(t=>({name:String(t.name),columns:db.prepare(`PRAGMA table_info(${quote(String(t.name))})`).all().map(c=>({name:String(c.name),type:String(c.type)}))}));
  } finally { db.close(); }
}
function validateMapping(mapping:SourceMapping, schema:ReturnType<typeof inspectSource>) {
  if(!mapping || !mapping.patients || !mapping.outcomes) throw new Error('Patient and outcome mappings are required.');
  for(const [key,required] of [['patients',['id','firstName','lastName','dateOfBirth','gender','contactInfo']],['outcomes',['id','patientId','metricType','score','recordedAt']]] as const) {
    const part=mapping[key], table=schema.find(t=>t.name===part.table);
    if(!table) throw new Error(`Unknown ${key} table.`);
    for(const field of required) if(typeof (part as unknown as Record<string,unknown>)[field]!=='string' || !table.columns.some(c=>c.name===(part as unknown as Record<string,string>)[field])) throw new Error(`Map ${key}.${field} to an existing column.`);
  }
  if(mapping.metricAliases && (typeof mapping.metricAliases!=='object' || Array.isArray(mapping.metricAliases) || Object.entries(mapping.metricAliases).some(([key,value])=>key.length>100 || !['PHQ9','GAD7','SATISFACTION'].includes(value)))) throw new Error('Metric aliases must map source values to PHQ9, GAD7, or SATISFACTION.');
}
function dateValue(value:unknown):Date {
  if(value===null || value===undefined || value==='')return new Date(NaN);
  if(typeof value==='number' || typeof value==='bigint') { const number=Number(value); return new Date(Math.abs(number)<100_000_000_000?number*1000:number); }
  return new Date(String(value));
}
export function readMappedSource(filePath:string,mapping:SourceMapping,connectionId:string) {
  validateMapping(mapping,inspectSource(filePath));
  const db=openSource(filePath);
  try {
    const p=mapping.patients,m=mapping.outcomes;
    const patientColumns=[...new Set([p.id,p.firstName,p.lastName,p.dateOfBirth,p.gender,p.contactInfo])].map(quote).join(',');
    const outcomeColumns=[...new Set([m.id,m.patientId,m.metricType,m.score,m.recordedAt])].map(quote).join(',');
    const people=db.prepare(`SELECT ${patientColumns} FROM ${quote(p.table)} LIMIT 5001`).all();
    const outcomes=db.prepare(`SELECT ${outcomeColumns} FROM ${quote(m.table)} LIMIT 100001`).all();
    if(people.length>5000 || outcomes.length>100000)throw new Error('This local version supports up to 5,000 patients and 100,000 outcomes per database. Use a smaller extract.');
    const namespace=(value:unknown)=>`source:${connectionId}:${String(value)}`;
    const seen=new Set<string>();
    const result:RecordInput[]=people.map(row=>{
      if(row[p.id]===null || row[p.id]===undefined || String(row[p.id]).trim()==='')throw new Error('The mapped patient ID contains an empty value.');
      const id=namespace(row[p.id]);if(seen.has(id))throw new Error('The mapped patient ID is not unique.');seen.add(id);
      return {id,firstName:String(row[p.firstName]??''),lastName:String(row[p.lastName]??''),gender:String(row[p.gender]??''),contactInfo:row[p.contactInfo]===null?null:String(row[p.contactInfo]??''),dateOfBirth:dateValue(row[p.dateOfBirth]),outcomeMetrics:[]};
    });
    const byId=new Map(result.map(r=>[r.id,r])),metricIds=new Set<string>();let orphanOutcomes=0;
    for(const row of outcomes) {
      if(row[m.id]===null || row[m.id]===undefined || String(row[m.id]).trim()==='')throw new Error('The mapped outcome ID contains an empty value.');
      const id=namespace(row[m.id]);if(metricIds.has(id))throw new Error('The mapped outcome ID is not unique.');metricIds.add(id);
      const target=byId.get(namespace(row[m.patientId]));if(!target){orphanOutcomes++;continue;}
      const raw=String(row[m.metricType]??''), type=Object.hasOwn(mapping.metricAliases||{},raw)?mapping.metricAliases![raw]:raw.toUpperCase().replaceAll('-','').replaceAll('_','');
      const rawScore=row[m.score];
      target.outcomeMetrics.push({id,metricType:type,score:rawScore===null || rawScore===undefined || String(rawScore).trim()===''?NaN:Number(rawScore),recordedAt:dateValue(row[m.recordedAt])});
    }
    return {records:result,orphanOutcomes};
  } finally {db.close();}
}
export async function connectionFor(prisma:PrismaClient,organizationId:string) {
  const connection=await prisma.dataConnection.findUnique({where:{organizationId}});
  if(!connection)return null;
  const file=await prisma.dataSourceFile.findFirst({where:{id:connection.fileId,organizationId}});
  if(!file)throw new Error('Connected source is unavailable.');
  return {connection,file};
}
export async function sourceRecords(prisma:PrismaClient,organizationId:string) {
  const clinical=await clinicalState(prisma,organizationId);
  if(clinical)return asRecords(clinical.d,clinical.source.id);
  const active=await connectionFor(prisma,organizationId);
  if(!active)return prisma.patient.findMany({where:{organizationId},include:{outcomeMetrics:true},orderBy:{id:'asc'}});
  return readMappedSource(active.file.filePath,JSON.parse(active.connection.mappingJson),active.connection.id).records;
}
