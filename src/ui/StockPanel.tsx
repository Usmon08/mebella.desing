import {tr} from '../i18n'
import React,{useState} from 'react'
import {panelSawOptions} from '../core/panelSawEngine.js'
import {confirmCut,updateStock} from '../core/offcuts.js'
import {WarehouseStatus} from './WarehouseStatus'
export function StockPanel({project,state,signature,cut,analysis:a}){
 const mats=a.materials.filter(m=>m.type!=='Stoleshnitsa')
 const [mat,M]=useState(mats[0]?.id||''),[msg,S]=useState('')
 async function change(fn,success){try{await updateStock(state.rev,fn);S(success)}catch(e){S(e.message)}}
 const name=id=>mats.find(m=>m.id===id)?.name||id
 const saw=a.settings.algorithm==='panelSaw',opts=panelSawOptions(a.settings),otherCut=state.cuts.some(c=>c.job===project.jobId&&c.signature!==signature&&(saw||String(c.signature).includes('panelSaw-v1')))
 return <><WarehouseStatus/><h3>Qoldiq plita qo‘shish</h3><form onSubmit={e=>{
   e.preventDefault();const data=new FormData(e.currentTarget),material=mats.find(m=>m.id===mat);
   if(!material)return
   const w=Number(data.get('w')),h=Number(data.get('h')),reverse=data.get('axis')==='h'
   change(s=>s.pieces.push({id:crypto.randomUUID(),material:mat,t:Number(data.get('t')),w:reverse?h:w,h:reverse?w:h,location:String(data.get('place')).trim()}),'Qoldiq omborga kiritildi.')
 }}>
 <label>{tr("Material")}<select value={mat} onChange={e=>M(e.target.value)}>{mats.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
 <div className="work-fields">{[['w','Eni',600],['h','Bo‘yi',400],['t','Qalinligi',mats.find(m=>m.id===mat)?.thickness||16]].map(([k,n,v])=><label key={String(k)+String(k==='t'?mat:'')}>{n}, mm<input required name={k} type="number" min="1" max={k==='t'?100:15000} defaultValue={v}/></label>)}</div>
 <label>Tola yo‘nalishi<select name="axis"><option value="w">Eni bo‘ylab</option><option value="h">Bo‘yi bo‘ylab</option></select></label>
 <label>Saqlash joyi<input name="place" required maxLength={80} defaultValue="Sex"/></label><button className="outline">Omborga qo‘shish</button></form>
 <h3>Omborda · {state.pieces.length} dona</h3><div className="stock-list">{state.pieces.map(r=><div key={r.id}>{name(r.material)} · {r.w} × {r.h} × {r.t} mm · {r.location} <button aria-label="Ombordan chiqarish" onClick={()=>change(s=>{s.pieces=s.pieces.filter(v=>v.id!==r.id)},'Ombordan chiqarildi.')}>Chiqarish</button></div>)}</div>
 <h3>Joriy raskroy</h3><p>{a.sheets.filter(s=>!s.offcutId&&!s.pricedByArea).length} ta yangi list · {a.sheets.filter(s=>s.offcutId).length} ta qoldiq</p>
 {a.sheets.filter(s=>s.offcutId).map(s=><div key={s.id}>List {s.number} · {name(s.material)} · {s.w} × {s.h} mm · {s.location}</div>)}
 <p>{saw?'Faqat jismonan kesilgan '+opts.minLong+' × '+opts.minShort+' mm va '+opts.minArea+' m² chegarasiga mos qoldiqlar (butun mm gacha pastga yaxlitlab) qaytariladi.':'Kesilgach tasdiqlang. Har ikki tomoni kamida 150 mm qolgan bo‘laklar omborga qaytadi.'}</p>{otherCut&&<p role="alert">Avvalgi kesim tasdiqlangan. O‘zgargan xaritani qayta omborga yozib bo‘lmaydi.</p>}<button className="primary" disabled={!!cut||otherCut||!a.sheets.length||a.unplaced.length>0} onClick={()=>change(s=>confirmCut(s,project,signature,a),'Ombor yangilandi.')}>{cut?'Kesim tasdiqlangan':'Kesim bajarildi'}</button><p role="status">{msg}</p></>
}
