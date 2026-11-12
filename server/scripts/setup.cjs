require('dotenv').config();
const {PrismaClient}=require('@prisma/client');
const bcrypt=require('bcryptjs');
const {randomBytes}=require('node:crypto');
const {writeFileSync}=require('node:fs');
const {ensureDemoSource}=require('./demo-source.cjs');
const {ensureClinicalDemo}=require('./clinical-demo.cjs');
const prisma=new PrismaClient();
async function main(){
 const email=(process.env.ADMIN_EMAIL||'reviewer@mindcare.local').toLowerCase();
 const existing=await prisma.user.findUnique({where:{email}});
 if(existing){if(existing.organizationId){await ensureDemoSource(prisma,existing.organizationId);await ensureClinicalDemo(prisma,existing.organizationId);}console.log('Account already exists. Existing credentials and records were preserved.');return;}
 const password=process.env.ADMIN_PASSWORD||randomBytes(18).toString('base64url');
 if(password.length<12||Buffer.byteLength(password,'utf8')>72)throw new Error('ADMIN_PASSWORD must contain at least 12 characters and at most 72 UTF-8 bytes.');
 const passwordHash=await bcrypt.hash(password,12);
 await prisma.$transaction(async tx=>{
 const org=await tx.organization.create({data:{name:'MindCare Clinic',dataOrigin:'SYNTHETIC'}});
 const user=await tx.user.create({data:{email,passwordHash,firstName:'Local',lastName:'Reviewer',role:'ADMIN',organizationId:org.id}});
 const clinician=await tx.clinician.create({data:{userId:user.id,organizationId:org.id,specialty:'Synthetic demonstration'}});
 for(let i=0;i<30;i++){
  const p=await tx.patient.create({data:{firstName:`Synthetic${i}`,lastName:'Example',dateOfBirth:new Date('1990-01-01T00:00:00Z'),gender:i%2?'Female':'Male',contactInfo:i%5===0?null:`example-${i}@example.invalid`,organizationId:org.id,clinicianId:clinician.id}});
  for(let month=1;month<=6;month++)for(const metricType of ['PHQ9','GAD7'])await tx.outcomeMetric.create({data:{patientId:p.id,metricType,score:metricType==='GAD7'&&i===0&&month===1?25:((i+month)%15),recordedAt:new Date(`2025-${String(month).padStart(2,'0')}-15T12:00:00Z`)}});
  await tx.therapySession.create({data:{patientId:p.id,clinicianId:clinician.id,sessionDate:new Date('2025-06-15T12:00:00Z'),notes:'Synthetic session record; no actual patient.'}});
 }
 });
 const user=await prisma.user.findUniqueOrThrow({where:{email}});
 await ensureDemoSource(prisma,user.organizationId);
 await ensureClinicalDemo(prisma,user.organizationId);
 writeFileSync('.local-login.txt',`LOCAL SYNTHETIC DEMO ACCOUNT\nEmail: ${email}\nPassword: ${password}\nKeep this file private. This credential is only for the included local demo.\n`,{mode:0o600});
 console.log(`Created SYNTHETIC workspace with 30 example patients.\nEmail: ${email}\nPassword: ${password}\nSave this password privately. It is not stored in plaintext by the application.`);
}
main().catch(e=>{console.error(e.message);process.exitCode=1;}).finally(()=>prisma.$disconnect());

