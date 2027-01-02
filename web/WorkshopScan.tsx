import {tr} from '../src/i18n'
import React,{useEffect,useState} from 'react'
import {loadWorkshopRelease,shopDocumentKey} from './workflowDocuments'
import {useAccountDocument} from './accountDocuments'
import {partStages,workshopPartStatus,updateWorkshopPart} from '../src/core/projectVersions.js'
import {edgeCodes} from '../src/core/edgebandEngine.js'
export function WorkshopScan({releaseId,partCode}:{releaseId:string;partCode:string}){
 const [release,R]=useState<any>(null),[error,E]=useState('')
 useEffect(()=>{let live=true;loadWorkshopRelease(releaseId).then(r=>{if(live)R(r)}).catch(e=>{if(live)E(e.message||'Versiya yuklanmadi.')});return()=>{live=false}},[releaseId])
 return <div className="scrim"><section className="dialog wide business-center" role="dialog" aria-label="Sex QR nazorati">
  <header><h2>Sex QR nazorati</h2><a className="rp-btn" href="/">Muharrirga qaytish</a></header>
  <div className="dialog-body">
   {error?<p role="alert">{error}</p>:release?<WorkshopRelease release={release} partCode={partCode}/>:<p role="status">Xususiy versiya yuklanmoqda…</p>}
  </div></section></div>
}
function WorkshopRelease({release,partCode}:any){
 const doc=useAccountDocument<any>(shopDocumentKey(release.id),()=>({}),{seedLegacy:false})
 const [query,Q]=useState(''),[chosen,C]=useState(partCode),[message,M]=useState('')
 const list=release.parts.filter((p:any)=>!query||[p.code,p.name,p.module].some(v=>String(v).toLocaleLowerCase().includes(query.toLocaleLowerCase())))
 const part=release.parts.find((p:any)=>p.code===chosen)
 const status=(code:string)=>workshopPartStatus(release,doc.value,code)
 const progress=release.parts.filter((p:any)=>status(p.code)==='Tekshirildi').length
 async function save(next:string){if(!part)return;try{await doc.commit(updateWorkshopPart(release,doc.value,part.code,next));M('Sex bosqichi bulutga saqlandi.')}catch(e:any){M(e.message||'Saqlanmadi.')}}
 return <>
  <p className="rp-note">Tasdiqlangan v{release.number} · {new Date(release.at).toLocaleString('uz-UZ')} · ID {release.id.slice(0,8)}. Shu versiyadagi holatlar keyingi versiyaga aralashmaydi.</p>
  <p>Tekshirildi: <strong>{progress}/{release.parts.length}</strong></p>
  <button type="button" className="rp-btn" disabled={doc.busy} onClick={()=>void doc.reload().then(()=>M('Bulutdan yangilandi.')).catch((e:any)=>M(e.message))}>Bulutdan yangilash</button>
  {doc.error&&<p role="alert">{doc.error}</p>}{!doc.ready&&!doc.error&&<p role="status">Holatlar yuklanmoqda…</p>}
  <label className="form-row">Detal qidirish<input type="search" value={query} onChange={e=>Q(e.target.value)} placeholder="Detal kodi yoki nomi"/></label>
  <label className="form-row">Detal<select aria-label="Detal" value={list.some((p:any)=>p.code===chosen)?chosen:''} onChange={e=>{C(e.target.value);M('')}}><option value="">Tanlang</option>{list.map((p:any,i:number)=><option key={p.code+'-'+i} value={p.code}>{p.code} · {p.name} ({status(p.code)})</option>)}</select></label>
  {!part&&partCode&&<p role="status">QR dagi detal bu versiyada topilmadi. To‘g‘ri detalni tanlang.</p>}
  {part&&<>
   <h3>{part.code} · {part.name}</h3>
   <p>{part.module} · {part.dimensions?.join(' × ')} mm · Material: {part.materialName||part.material}</p>
   <label className="form-row">Ishlab chiqarish holati<select aria-label="Ishlab chiqarish holati" value={status(part.code)} disabled={!doc.ready||doc.busy||!navigator.onLine} onChange={e=>void save(e.target.value)}>{partStages.map(s=><option key={s}>{s}</option>)}</select></label>
   <p>Kromka (mm): {Object.values(edgeCodes).map((key,i)=>key+'='+String(part.edges?.[i]??0)).join(' · ')}</p>
   <h3>{tr("Presadka")}</h3>
   {part.holes?.length?<div className="rp-scroll"><table className="rp-table"><thead><tr><th>{tr("Turi")}</th><th>Yuza</th><th>X</th><th>Y</th><th>Ø</th><th>{tr("Chuqurlik")}</th></tr></thead><tbody>{part.holes.map((h:any,i:number)=>{let row:any=[];try{const parsed=JSON.parse(h);if(Array.isArray(parsed))row=parsed}catch{};return <tr key={i}>{row.slice(0,6).map((v:any,k:number)=><td key={k}>{String(v)}</td>)}</tr>})}</tbody></table></div>:<p>Teshik yo‘q.</p>}
   <p className="rp-note">Ishlab chiqarishda aynan shu versiya ZIPidagi chizmalarni ishlating. Holatni o‘zgartirish ombordagi materialni avtomatik yechmaydi.</p>
  </>}
  {message&&<p role="status">{message}</p>}
 </>
}
