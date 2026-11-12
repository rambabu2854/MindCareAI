const {DatabaseSync}=require('node:sqlite');
const {mkdirSync,existsSync}=require('node:fs');
const {join}=require('node:path');
const {sourceRoot}=require('../dist/source');
async function ensureDemoSource(prisma,organizationId){
 if(await prisma.dataSourceFile.findFirst({where:{organizationId,name:'Company example — synthetic.db'}}))return;
 const dir=join(sourceRoot(),organizationId);mkdirSync(dir,{recursive:true});const filename='company-example.db',path=join(dir,filename);
 if(!existsSync(path)){
  const db=new DatabaseSync(path);
  try{
   db.exec('CREATE TABLE people (person_id TEXT PRIMARY KEY, given_name TEXT, family_name TEXT, birth_date TEXT, gender TEXT, email TEXT); CREATE TABLE measurements (measurement_id TEXT PRIMARY KEY, person_id TEXT, instrument TEXT, value REAL, observed_at TEXT);');
   const patient=db.prepare('INSERT INTO people VALUES (?,?,?,?,?,?)'),metric=db.prepare('INSERT INTO measurements VALUES (?,?,?,?,?)');
   db.exec('BEGIN');
   for(let i=0;i<60;i++){
    patient.run(`company-${i}`,`Example ${i}`,'Synthetic',`${i===59?'1940':'1985'}-05-10`,i%2?'Female':'Male',i%10===0?null:`example-${i}@example.invalid`);
    for(let month=1;month<=6;month++)for(const instrument of ['PHQ-9','GAD-7']){
     let score=4+(i%7)+(6-month);if(i===59)score=instrument==='PHQ-9'?26:20;if(i===58&&month===6&&instrument==='GAD-7')score=28;
     metric.run(`${i}-${month}-${instrument}`,`company-${i}`,instrument,score,`2025-${String(month).padStart(2,'0')}-15T12:00:00Z`);
    }
   }
   db.exec('COMMIT');
  }finally{db.close();}
 }
 const file=await prisma.dataSourceFile.create({data:{organizationId,name:'Company example — synthetic.db',filePath:join(organizationId,filename),dataOrigin:'SYNTHETIC'}});
 if(!await prisma.dataConnection.findUnique({where:{organizationId}}))await prisma.dataConnection.create({data:{organizationId,fileId:file.id,mappingJson:JSON.stringify({patients:{table:'people',id:'person_id',firstName:'given_name',lastName:'family_name',dateOfBirth:'birth_date',gender:'gender',contactInfo:'email'},outcomes:{table:'measurements',id:'measurement_id',patientId:'person_id',metricType:'instrument',score:'value',recordedAt:'observed_at'},metricAliases:{}})}});
}
module.exports={ensureDemoSource};
