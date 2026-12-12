import React,{useState,useEffect} from 'react'
import {customerSnapshot} from '../share/snapshot.js'

const labels={pending:'Javob kutilmoqda',approved:'Tasdiqlangan',revoked:'Bekor qilingan',expired:'Muddati tugagan',replaced:'Yangilangan'}
export function RemoteOffer({project}){
 const api=window.studio.offers
 const [url,U]=useState(''),[key,K]=useState(''),[connected,C]=useState(false),[setup,S]=useState(false)
 const [row,R]=useState(null),[price,P]=useState(''),[busy,B]=useState(false),[msg,M]=useState('')
 async function action(kind){
   return api.action({job:project.jobId,action:kind,project:customerSnapshot(project),price:Number(price)})
 }
 useEffect(()=>{let live=true; (async()=>{
   const config=await api.config();if(!live)return;U(config.url);C(!!config.url)
   if(config.url){const result=await action('status');if(live){R(result);if(result)P(String(result.price))}}
 })().catch(e=>live&&M(e.message));return ()=>{live=false}},[project.jobId])
 async function perform(fn){B(true);M('');try{await fn()}catch(e){M(e.message)}finally{B(false)}}
 const active=row&&['approved','pending'].includes(row.status)&&row.expires>Date.now()
 return <div className="workshop-form"><h3>Telefonda buyurtmani tasdiqlash</h3>
 {(!connected||setup)?<form onSubmit={e=>{e.preventDefault();perform(async()=>{await api.connect({url,key});K('');C(true);S(false);R(await action('status'));M('Server ulandi.')})}}>
 <label>Server domeni<input required type="url" placeholder="https://taklif.ustaxona.uz" value={url} onChange={e=>U(e.target.value)}/></label>
 <label>Ustaxona kaliti<input required type="password" minLength={32} value={key} onChange={e=>K(e.target.value)}/></label><button disabled={busy} className="primary">Serverga ulash</button></form>:
 <><button className="outline" onClick={()=>S(true)}>Server sozlamalari</button>
 <form onSubmit={e=>{e.preventDefault();perform(async()=>{R(await action('publish'));M('Havola tayyor. Mijozga yuborish uchun nusxalang.')})}}>
 <label>Mijoz uchun sotuv narxi, so‘m<input required type="number" min="0" step="1" value={price} onChange={e=>P(e.target.value)}/></label>
 <button className="primary" disabled={busy||!project.modules.length}>Taklifni 7 kunga e’lon qilish</button></form>
 {row&&<section><strong>{row.revision}-versiya · {labels[row.status]}</strong><p>{Number(row.price).toLocaleString('ru-RU')} so‘m · {row.current?'Joriy model':'Model o‘zgargan'}</p>
 {active&&<><input aria-label="Mijoz havolasi" readOnly value={row.url}/><button disabled={busy} onClick={()=>perform(async()=>{R(await action('copy'));M('Havola nusxalandi.')})}>Havolani nusxalash</button></>}
 {row.history?.length>0&&<details><summary>Avvalgi versiyalar</summary>{row.history.map(v=><p key={v.revision}>{v.revision}-versiya · {labels[v.status]} · {v.price.toLocaleString('ru-RU')} so‘m {v.feedback.map((f,i)=><span key={i}> · {f.note|| (f.action==='approve'?'Tasdiq':'')}</span>)}</p>)}</details>}
 {row.feedback.map((f,i)=><p key={i}>{new Date(f.at).toLocaleString()} · {f.action==='approve'?'Tasdiq':'Izoh'} {f.note}</p>)}
 <button disabled={busy} onClick={()=>perform(async()=>R(await action('status')))}>Javoblarni yangilash</button>
 {active&&<button disabled={busy} onClick={()=>perform(async()=>R(await action('revoke')))}>Havolani yopish</button>}</section>}</>}
 {msg&&<p role="status">{msg}</p>}</div>
}
