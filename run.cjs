const {existsSync,mkdirSync,createWriteStream,readFileSync}=require('node:fs');
const {join}=require('node:path');
const {spawn}=require('node:child_process');
const net=require('node:net');
const {localEngineEnv}=require('./scripts/tooling.cjs');
const root=__dirname,children=[],streams=[];
let stopping=false;
function stop(code=0){if(stopping)return;stopping=true;for(const child of children)child.kill();for(const stream of streams)stream.end();process.exitCode=code;process.stdin.pause();}
process.on('SIGINT',()=>stop());process.on('SIGTERM',()=>stop());process.on('exit',()=>{for(const child of children)child.kill();});
async function available(port){await new Promise((resolve,reject)=>{const probe=net.createServer();probe.once('error',()=>reject(new Error(`Port ${port} is in use. Close the previous v2 launcher or use the running app.`)));probe.listen(port,'127.0.0.1',()=>probe.close(resolve));});}
async function main(){
 if(!existsSync(join(root,'server/prisma/mindcare-v2.db'))||!existsSync(join(root,'client/.next-v2/BUILD_ID')))throw new Error('Run setup.bat first and save the displayed credentials.');
 await available(3100);await available(4100);
 const env=localEngineEnv(join(root,'server'),{...process.env,DATABASE_URL:'file:./mindcare-v2.db',PORT:'4100',HOST:'127.0.0.1',LOCAL_ONLY:'true',SECURE_COOKIES:'false',APP_ORIGINS:'http://localhost:3100,http://127.0.0.1:3100'});
 mkdirSync(join(root,'logs'),{recursive:true});
 for(const [part,args] of [['server',['dist/index.js']],['client',['node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port','3100']]]){
  const child=spawn(process.execPath,args,{cwd:join(root,part),env,windowsHide:true,stdio:['ignore','pipe','pipe']});children.push(child);
  const log=createWriteStream(join(root,'logs',part+'.log'));streams.push(log);child.stdout.pipe(log,{end:false});child.stderr.pipe(log,{end:false});
  child.on('error',error=>{console.error(error.message);stop(1);});child.on('exit',()=>{if(!stopping){console.error(`${part} stopped. See logs/${part}.log.`);stop(1);}});
 }
 let ready=false;
 for(let i=0;i<30&&!stopping;i++){try{const response=await fetch('http://127.0.0.1:3100/api/health',{signal:AbortSignal.timeout(1500)});if(response.ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,1000));}
 if(!ready)throw new Error('Services did not become ready. Inspect the logs folder.');
 console.log('MindCare Clinical is ready: http://127.0.0.1:3100/clinic\nKeep this launcher open. Press Enter to stop both services.');
 const loginFile=join(root,'server/.local-login.txt');
 if(existsSync(loginFile))console.log('Sign-in details are in server/.local-login.txt.');
 process.stdin.resume();process.stdin.once('data',()=>stop());
}
main().catch(error=>{console.error(error.message);stop(1);});


