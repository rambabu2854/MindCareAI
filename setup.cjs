const {existsSync}=require('node:fs');
const {join}=require('node:path');
const {execFileSync}=require('node:child_process');
const {npmCli,localEngineEnv}=require('./scripts/tooling.cjs');
const root=__dirname;
if(Number(process.versions.node.split('.')[0])<22)throw new Error('Use Node.js 22 or 24 LTS.');
const env=localEngineEnv(join(root,'server'),{...process.env,DATABASE_URL:'file:./mindcare-v2.db',API_INTERNAL_URL:'http://127.0.0.1:4100'});
function run(cwd,args){execFileSync(process.execPath,args,{cwd,env,stdio:'inherit',windowsHide:true});}
try {
 for(const part of ['server','client']){
  const cwd=join(root,part);
  if(!existsSync(join(cwd,'node_modules'))){
   run(cwd,[npmCli(),'ci','--ignore-scripts']);
  }
 }
 const server=join(root,'server');
 run(server,['node_modules/prisma/build/index.js','generate']);
 run(server,['scripts/init-db.cjs']);
 run(server,['node_modules/typescript/bin/tsc']);
 run(server,['scripts/setup.cjs']);
 run(join(root,'client'),['node_modules/next/dist/bin/next','build','--webpack']);
 console.log('Setup complete. Read server/.local-login.txt privately, then run run.bat.');
}catch(error){console.error(error.message);process.exitCode=1;}
