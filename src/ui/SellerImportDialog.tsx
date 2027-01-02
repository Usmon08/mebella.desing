import {tr} from '../i18n'
import React,{useEffect,useState,useRef} from 'react'
import {X,Download,Plus,ExternalLink} from 'lucide-react'
import {readSellerModel} from '../core/sellerModelImport.js'
export function SellerImportDialog({initialId,api,openFile,add,newProject,close}:any){
 const [rows,setRows]=useState<any[]>([]),[selected,S]=useState<any>(null),[raw,R]=useState<any>(null),[busy,B]=useState(true),[error,E]=useState('')
 const live=useRef(true),selection=useRef(0)
 async function choose(id:string){
  const n=++selection.current;B(true);E('');R(null);S(null)
  try{const data=await api.downloadModel(id);const checked=readSellerModel(data);if(live.current&&selection.current===n){R(data);S(checked)}}
  catch(e:any){if(live.current&&selection.current===n)E(e?.message||'Model yuklanmadi.')}
  finally{if(live.current&&selection.current===n)B(false)}
 }
 useEffect(()=>{live.current=true;let active=true;api.listModels().then((r:any)=>{if(active){setRows(Array.isArray(r)?r:[]);if(!initialId)B(false)}}).catch((e:any)=>{if(active&&!initialId){E(e?.message||'Seller katalogiga ulanib bo‘lmadi.');B(false)}});if(initialId)void choose(initialId);return()=>{active=false;live.current=false;selection.current++}},[])
 async function file(){
  const n=++selection.current;B(true);E('');R(null);S(null)
  try{const v=await openFile();if(!v)return;const data=JSON.parse(v.content.replace(/^\uFEFF/,''));const checked=readSellerModel(data);if(live.current&&selection.current===n){R(data);S(checked)}}catch(e:any){if(live.current&&selection.current===n)E(e?.message||'Fayl ochilmadi.')}finally{if(live.current&&selection.current===n)B(false)}
 }
 function commit(openNew:boolean){
  if(!raw||busy)return
  try{(openNew?newProject:add)(raw);close()}catch(e:any){E(e?.message||'Model joylashtirilmadi.')}
 }
 return <div className="scrim"><section className="dialog workshop-stock" aria-label="Seller modelini qo‘shish"><header><h2>{tr("Seller’dan model qo‘shish")}</h2><button aria-label={tr("Yopish")} onClick={close}><X size={18}/></button></header><div className="dialog-body workshop-form" style={{maxHeight:'65vh',overflow:'auto'}}>
 <p>Faqat egasi bepul tahrirlash va yuklashga ruxsat bergan M3D modellar. Mijoz ma’lumoti va eski narxlar ko‘chmaydi.</p>
 <div className="live-voice-controls"><button className="outline" disabled={busy} onClick={file}><Download size={15}/> {tr("Yuklangan M3D fayl")}</button><a href="https://mebella-seller.vercel.app/" target="_blank" rel="noopener noreferrer">Seller’ni ochish <ExternalLink size={13}/></a></div>
 {rows.map(row=><button key={row.id} className="outline" disabled={busy} onClick={()=>choose(row.id)}>{row.title} · {row.category}</button>)}
 {busy&&<p role="status">{tr("Model yuklanmoqda…")}</p>}
 {error&&<p role="alert">{error}</p>}
 {selected&&<div className="property-set"><h3>{selected.name}</h3><p>{selected.modules.length} ta tahrirlanadigan modul</p><ul>{selected.modules.slice(0,12).map((m:any,i:number)=><li key={m.id}>{i+1}. {m.w} × {m.h} × {m.d} mm · {m.drawers||0} tortma</li>)}</ul><small>Bu geometriya nusxasi. Material, presadka va raskroyni ishlab chiqarishdan oldin tekshiring.</small><button className="primary" onClick={()=>commit(false)}><Plus size={16}/> {tr("Joriy loyihaga joylash")}</button><button className="outline" onClick={()=>commit(true)}>{tr("Yangi loyiha sifatida ochish")}</button></div>}
 </div></section></div>
}
