import React,{useEffect,useMemo,useState} from 'react'
import {productionManifest,productionChanges} from '../core/productionWorkflow.js'
import {makeProjectVersion,versionDifferences} from '../core/projectVersions.js'
import {createDraftVersion,listDraftVersions} from '../../web/workflowDocuments'
const money=(n:any)=>Number.isFinite(n)?Math.round(n).toLocaleString('uz-UZ')+' so‘m':'—'
function downloadProject(version:any){
 const file=URL.createObjectURL(new Blob([JSON.stringify(version.project,null,2)],{type:'application/json'}))
 const link=document.createElement('a');link.href=file;link.download='loyiha-'+new Date(version.at).toISOString().slice(0,10)+'.m3d';link.click();setTimeout(()=>URL.revokeObjectURL(file),1000)
}
export function ProjectVersions({project,analysis}:any){
 const [rows,R]=useState<any[]>([]),[selected,S]=useState(''),[target,T]=useState('current'),[note,N]=useState(''),[busy,B]=useState(false),[error,E]=useState(''),[refresh,F]=useState(0)
 useEffect(()=>{let alive=true;B(true);E('')
  listDraftVersions(project.jobId).then(v=>{if(alive){R(v);S(prev=>v.some(row=>row.id===prev)?prev:v[0]?.id||'');T(prev=>v.some(row=>row.id===prev)?prev:'current')}}).catch(e=>{if(alive)E(e.message||'Bulutdan yuklanmadi.')}).finally(()=>{if(alive)B(false)})
  return()=>{alive=false}
 },[project.jobId,refresh])
 const current=useMemo(()=>makeProjectVersion(project,analysis,productionManifest(analysis),'','current'),[project,analysis])
 const before=rows.find(v=>v.id===selected),after=target==='current'?current:rows.find(v=>v.id===target)
 const diff=before&&after?versionDifferences(before,after):null
 const changes=before&&after?productionChanges(before.parts,after.parts):[]
 const label=(v:any)=>new Date(v.at).toLocaleString('uz-UZ')+' · '+(v.note||'Izohsiz')
 async function save(){
  B(true);E('')
  try{const saved=await createDraftVersion(makeProjectVersion(project,analysis,productionManifest(analysis),note,crypto.randomUUID()));R(v=>[saved,...v].slice(0,100));S(saved.id);T('current');N('')}
  catch(e:any){E(e.message||'Versiya saqlanmadi.')}finally{B(false)}
 }
 return <section aria-label="Loyiha versiyalari">
  <p className="rp-note">Qoralama versiya joriy loyiha, detallar (kromka, presadka) va smetani o‘sha holatda hisobingizga saqlaydi. Mijoz tasdig‘i yoki tayyor ishlab chiqarish ZIPi emas. Eski nusxalar o‘zgarmaydi.</p>
  <label className="form-row">Versiya izohi<input value={note} maxLength={150} onChange={e=>N(e.target.value)} placeholder="Masalan, 600 dan 560 mm ga o‘zgardi"/></label>
  <div className="rp-actions"><button className="rp-btn rp-primary" disabled={busy} onClick={save}>Joriy versiyani saqlash</button><button className="rp-btn" disabled={busy} onClick={()=>F(v=>v+1)}>Bulutdan yangilash</button></div>
  {error&&<p role="alert">{error}</p>}{busy&&<p role="status">Sinxronlanmoqda…</p>}
  {before&&diff&&<>
   <p role="status">{rows.length} ta saqlangan nusxa (so‘nggi 100 tagacha)</p>
   <label className="form-row">Eski versiya<select value={selected} onChange={e=>S(e.target.value)}>{rows.map(v=><option key={v.id} value={v.id}>{label(v)}</option>)}</select></label>
   <label className="form-row">Solishtirish<select value={target} onChange={e=>T(e.target.value)}><option value="current">Joriy loyiha</option>{rows.map(v=><option key={v.id} value={v.id}>{label(v)}</option>)}</select></label>
   <button className="rp-btn" onClick={()=>downloadProject(before)}>Eski .m3d nusxasini yuklash</button>
   {(!before.pricingPolicy||!after?.pricingPolicy)&&<p className="rp-note">Eski nusxa avvalgi tarif qoidasi bilan saqlangan bo‘lishi mumkin. Joriy hisobda presadka xizmati buyurtma narxiga kirmaydi; saqlangan narxlar o‘zgarmaydi.</p>}
   <h3>Smeta farqi: {money(diff.cost.find(c=>c.key==='total')?.delta)}</h3>
   <div className="rp-scroll"><table className="rp-table"><thead><tr><th>Xarajat</th><th>Oldin</th><th>Keyin</th><th>Farq</th></tr></thead><tbody>{diff.cost.map(c=><tr key={c.key}><td>{c.label}</td><td>{money(c.before)}</td><td>{money(c.after)}</td><td>{money(c.delta)}</td></tr>)}</tbody></table></div>
   <h3>Modul farqlari ({diff.modules.length})</h3>
   {diff.projectChanges.length>0&&<p>{diff.projectChanges.join(', ')} ham o‘zgargan.</p>}
   {diff.modules.length?<div className="rp-scroll"><table className="rp-table"><thead><tr><th>Modul / farq</th><th>Oldin</th><th>Keyin</th></tr></thead><tbody>{diff.modules.map(m=><tr key={m.id}><td>{m.name} · {m.change}</td><td>{m.before}</td><td>{m.after}</td></tr>)}</tbody></table></div>:<p>Modul farqi yo‘q.</p>}
   <h3>Detal farqlari ({changes.length})</h3>
   {changes.length?<div className="rp-scroll"><table className="rp-table"><thead><tr><th>Detal</th><th>Farq</th></tr></thead><tbody>{changes.map((p:any,i:number)=><tr key={p.code+'-'+i}><td>{p.code} · {p.module} / {p.name}</td><td>{p.change}</td></tr>)}</tbody></table></div>:<p>Detal farqi yo‘q.</p>}
  </>}
 </section>
}
