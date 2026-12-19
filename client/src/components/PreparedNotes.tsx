'use client';
import {useState} from 'react';
import {api} from './Workspace';
type Result={patientId?:string;sourceKey:string;status:string;method?:string;python?:string;notesReviewed?:number;excerpts:{visitId:string;date:string;text:string}[]};
export function PreparedNotes({patientId,sourceKey}:{patientId:string;sourceKey:string}){
 const [data,setData]=useState<Result|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function prepare(){setData(null);setBusy(true);setError('');try{setData({...await api<Result>(`/clinical/patient/${encodeURIComponent(patientId)}/notes`),patientId});}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 return <section className="glass-card p-6"><h2 className="text-xl font-bold">AI-assisted note retrieval</h2><p className="my-3">Prepare up to five original visit notes relevant to the patient’s recorded symptoms. Runs locally with Python.</p><button className="secondary" disabled={busy} onClick={()=>void prepare()}>{busy?'Preparing…':'Prepare relevant notes'}</button>{error&&<p role="alert">{error}</p>}{data&&data.patientId===patientId&&<>{data.sourceKey!==sourceKey?<p>Patient data changed. Prepare the notes again.</p>:<><p className="text-sm my-3">{data.method||'Patient consent is required.'} {data.python&&`Python ${data.python}`}</p>{data.status==='ready'&&!data.excerpts.length&&<p>No completed visit notes matched the recorded symptoms.</p>}{data.excerpts.map(v=><article className="border-t py-3" key={v.visitId}><strong>Visit {v.visitId} · {v.date}</strong><p className="whitespace-pre-wrap">{v.text}</p></article>)}</>}</>}</section>;
}
