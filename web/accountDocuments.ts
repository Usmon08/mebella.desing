import {useEffect,useRef,useState} from 'react'
import {account,cloud,storageKey} from './cloud'
export type AccountDocument<T>={owner_id:string;document_key:string;revision:number;document:T}
const table='mebella_account_documents'
function active(){
 if(!account||!cloud)throw Error('Bulutga ulanish uchun hisobga kiring.')
 return {client:cloud,owner:account.id}
}
export function legacyValue<T>(key:string,fallback:T,tail=''):T{
 // Previous BusinessCenter versions sometimes accidentally appended the account twice.
 for(const k of [storageKey(key+tail),storageKey(key)+tail,storageKey(storageKey(key)+tail),storageKey(storageKey(key+tail))]){
  try{const data=localStorage.getItem(k);if(data!==null)return JSON.parse(data) as T}catch{}
 }
 return fallback
}
export async function loadAccountDocument<T>(key:string,legacy:T,seedLegacy=true):Promise<AccountDocument<T>>{
 const {client,owner}=active()
 const result=await client.from(table).select('owner_id,document_key,revision,document').eq('owner_id',owner).eq('document_key',key).maybeSingle()
 if(result.error)throw result.error
 if(account?.id!==owner)throw Error('Hisob o‘zgardi.')
 if(result.data)return result.data as AccountDocument<T>
 // Legacy remains on device. Do not overwrite or automatically seed a remote row.
 const fresh={owner_id:owner,document_key:key,revision:0,document:legacy}
 const populated=(v:any):boolean=>Array.isArray(v)?v.some(populated):v&&typeof v==='object'?Object.values(v).some(populated):v!==null&&v!==undefined&&v!==''&&v!==false
 if(seedLegacy&&populated(legacy)){
  try{return await saveAccountDocument(fresh,legacy)}
  catch(error){const current=await client.from(table).select('owner_id,document_key,revision,document').eq('owner_id',owner).eq('document_key',key).maybeSingle();if(current.data)return current.data as AccountDocument<T>;throw error}
 }
 return fresh
}
export async function saveAccountDocument<T>(row:AccountDocument<T>,next:T):Promise<AccountDocument<T>>{
 const {client,owner}=active()
 if(row.owner_id!==owner)throw Error('Hisob o‘zgardi.')
 const value={document:next,updated_at:new Date().toISOString(),revision:row.revision+1}
 const query=row.revision===0
  ?client.from(table).insert({owner_id:owner,document_key:row.document_key,...value})
  :client.from(table).update(value).eq('owner_id',owner).eq('document_key',row.document_key).eq('revision',row.revision)
 const {data,error}=await query.select('owner_id,document_key,revision,document').maybeSingle()
 if(error?.code==='23505'||!error&&!data)throw Error('Boshqa qurilmada ma’lumot yangilangan. Oynani qayta oching. Eski qiymat ustiga yozilmadi.')
 if(error)throw error
 if(account?.id!==owner)throw Error('Hisob o‘zgardi.')
 return data as AccountDocument<T>
}
export function useAccountDocument<T>(key:string,initial:()=>T,options:{seedLegacy?:boolean}={}){
 const [legacyValueOnce]=useState<T>(initial),legacy=useRef(legacyValueOnce),[row,Row]=useState<AccountDocument<T>|null>(null),[busy,Busy]=useState(false),[error,ErrorText]=useState('')
 const live=useRef(true),saving=useRef(false)
 useEffect(()=>{live.current=true;Row(null);ErrorText('');let current=true
  loadAccountDocument(key,legacy.current,options.seedLegacy!==false).then(v=>{if(current)Row(v)}).catch(e=>{if(current)ErrorText(e?.message||'Bulut yuklanmadi.')})
  return()=>{current=false;live.current=false}
 },[key])
 async function commit(next:T){
  if(!row||row.document_key!==key||saving.current)throw Error('Bulut ma’lumoti hali yuklanmagan yoki saqlanmoqda.')
  saving.current=true;Busy(true);ErrorText('')
  try{const result=await saveAccountDocument(row,next);if(live.current)Row(result);return result.document}
  catch(e:any){if(live.current)ErrorText(e?.message||'Bulutga saqlanmadi.');throw e}
  finally{saving.current=false;if(live.current)Busy(false)}
 }
 async function reload(){
  if(saving.current)throw Error('Saqlash tugashini kuting.')
  saving.current=true;Busy(true);ErrorText('')
  try{const result=await loadAccountDocument(key,legacy.current,options.seedLegacy!==false);if(live.current)Row(result);return result.document}
  catch(e:any){if(live.current)ErrorText(e?.message||'Bulutdan yangilanmadi.');throw e}
  finally{saving.current=false;if(live.current)Busy(false)}
 }
 return {reload,value:row?.document??legacy.current,ready:!!row&&row.document_key===key,busy,error,revision:row?.revision??0,commit}
}
