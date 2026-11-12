import {spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';
export function prepareNotes(payload:unknown):Promise<unknown>{
 const bundled=resolve(__dirname,'../../runtime/python/python.exe');
 const executable=process.env.MINDCARE_PYTHON||(existsSync(bundled)?bundled:'python3');
 const input=JSON.stringify(payload);
 if(Buffer.byteLength(input)>2000000)return Promise.reject(new Error('Too many notes to prepare.'));
 return new Promise((resolvePromise,reject)=>{
  const child=spawn(executable,['-I',resolve(__dirname,'../../python-ai/prepare.py')],{windowsHide:true,stdio:['pipe','pipe','pipe']});
  let out='',finished=false;
  const timer=setTimeout(()=>finish(new Error('Python note preparation timed out.')),10000);
  function finish(error?:Error){if(finished)return;finished=true;clearTimeout(timer);child.kill();if(error)reject(error);else{try{resolvePromise(JSON.parse(out));}catch{reject(new Error('Invalid Python response.'));}}}
  child.on('error',()=>finish(new Error('Python runtime unavailable. Configure MINDCARE_PYTHON.')));
  child.stdout.on('data',chunk=>{out+=chunk.toString();if(out.length>1000000)finish(new Error('Python output exceeded limit.'));});
  child.stderr.resume();child.stdin.on('error',()=>finish(new Error('Python input failed.')));
  child.on('close',code=>finish(code===0?undefined:new Error('Python note preparation failed.')));
  child.stdin.end(input);
 });
}
