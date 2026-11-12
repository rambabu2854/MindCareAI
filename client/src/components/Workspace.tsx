'use client';
import { createContext, useContext, useEffect, useState, type ReactNode, type FormEvent } from 'react';
type Account={organization:string;dataOrigin:string;role:string};
const AccountContext=createContext<Account|null>(null);
export const useAccount=()=>useContext(AccountContext)!;
export async function api<T>(path:string, init?:RequestInit):Promise<T>{
 const response=await fetch(`/api${path}`,{...init,body:init?.body??(init?.method==='POST'?'{}':undefined),headers:{'Content-Type':'application/json',...init?.headers},cache:'no-store'});
 const body=await response.json().catch(()=>({error:'The server returned an unreadable response.'}));
 if(!response.ok){if(response.status===401 && path!=='/auth/login')window.dispatchEvent(new Event('mindcare-expired'));throw new Error(body.error||'Request failed.');}return body;
}
export function Workspace({children}:{children:ReactNode}){
 const [account,setAccount]=useState<Account|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{const update=()=>{void api<Account>('/auth/me').then(setAccount).catch(e=>setError(e.message));};window.addEventListener('mindcare-source-changed',update);return()=>window.removeEventListener('mindcare-source-changed',update);},[]);
 useEffect(()=>{let active=true;api<Account>('/auth/me').then(a=>{if(active)setAccount(a);}).catch(e=>{if(active&&!String(e.message).includes('Sign in'))setError(e.message);}).finally(()=>{if(active)setLoading(false);});const expire=()=>{setAccount(null);setError('Please sign in again.');};window.addEventListener('mindcare-expired',expire);return()=>{active=false;window.removeEventListener('mindcare-expired',expire);};},[]);
 async function login(e:FormEvent<HTMLFormElement>){e.preventDefault();const f=new FormData(e.currentTarget);setBusy(true);setError('');try{await api('/auth/login',{method:'POST',body:JSON.stringify({email:f.get('email'),password:f.get('password')})});setAccount(await api<Account>('/auth/me'));}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 if(loading)return <p role="status">Connecting to MindCare…</p>;
 if(!account)return <section className="glass-card mx-auto max-w-lg p-8 mt-10"><h1 className="text-3xl font-bold">Sign in to MindCare</h1><p className="my-4 text-slate-600">Sign in to access your clinical workspace.</p><form onSubmit={login} className="space-y-4"><label className="block">Email<input className="field" name="email" type="email" required autoComplete="username"/></label><label className="block">Password<input className="field" name="password" type="password" required autoComplete="current-password"/></label>{error&&<p role="alert" className="text-red-700">{error}</p>}<button className="action" disabled={busy}>{busy?'Signing in…':'Sign in'}</button></form></section>;
 return <AccountContext.Provider value={account}><div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4"><div><strong>{account.dataOrigin==='SYNTHETIC'?'MindCare Clinic':account.organization}</strong><p className="text-sm">Clinical workspace</p></div><button className="secondary" onClick={async()=>{try{await api('/auth/logout',{method:'POST'});setAccount(null);setError('');}catch(e){setError((e as Error).message);}}}>Sign out</button></div>{error&&<p role="alert">{error}</p>}{children}</AccountContext.Provider>;
}

