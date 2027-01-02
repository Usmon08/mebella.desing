import {tr} from '../i18n'
import React,{useState} from 'react'
import {X,Search,Check,ArrowRight} from 'lucide-react'
import {categories,catalog} from '../core/index.js'
import {parseLayout} from '../store/layout'
import {Tile} from './Panels'
import {money} from '../store/project'
export function Dialog({type,quit,ok,p,m,a,target,allMaterials,setAllMaterials,setMaterialTarget}:any){
 const [name,N]=useState(type==='rename'?p.name:type==='new'?'Yangi loyiha':type==='custom'?'Yangi modul':'')
 const [category,C]=useState(categories[0]),[base,B]=useState('mod5'),[text,T]=useState('3 m oshxona: 1 ta moyka 800, 2 ta tortmali 600, 1 ta pech 600')
 const [query,Q]=useState(''),[family,F]=useState('Barchasi')
 const stock=a.materials.filter((v:any)=>(family==='Barchasi'||family===v.type) && (v.name+' '+v.id).toLowerCase().includes(query.toLowerCase()))
 const [mat,M]=useState(m?.[target]||'oak'),chosen=a.materials.find((v:any)=>v.id===mat)
 const defaults=catalog.find((d:any)=>d.id===base)||catalog[0]
 const [sz,S]=useState([defaults.w,defaults.h,defaults.d])
 const [room,R]=useState([p.room?.w||6000,p.room?.h||2800,p.room?.d||4000])
 const [kitchenStyle,K]=useState(p.settings?.kitchenStyle||'handles')
 const prompt=type==='layout'?parseLayout(text):[]
 const titles:any={new:'Yangi loyiha',rename:'Loyiha nomi',custom:'Yangi modul yaratish',materials:'Materiallar kutubxonasi',layout:'Matndan loyiha',close:'Loyiha yopilsinmi?',settings:'Sahna sozlamalari',commands:'Klaviatura va sichqoncha'}
 const changeDef=(d:any)=>{B(d.id);S([d.w,d.h,d.d])}
 return <div className="scrim" onMouseDown={e=>{if(e.target===e.currentTarget)quit()}}><section role="dialog" aria-modal="true" aria-label={tr(titles[type])} className={'dialog '+(type==='materials'?'wide':'')}><header><h2>{tr(titles[type])}</h2><button aria-label={tr("Yopish")} onClick={quit}><X size={18}/></button></header>
 <form onSubmit={e=>{e.preventDefault();if(type==='materials')ok(mat);else if(type==='layout'){if(prompt.length)ok(prompt)}else if(type==='custom')ok({...defaults,id:'custom-'+crypto.randomUUID(),category,name:name.trim(),w:sz[0],h:sz[1],d:sz[2]});else if(type==='settings')ok({room:{w:room[0],h:room[1],d:room[2]},kitchenStyle});else ok(name.trim())}}>
 <div className="dialog-body">{['rename','new','custom'].includes(type)&&<label className="form-row">{tr("Nomi")}<input required autoFocus maxLength={120} value={name} onChange={e=>N(e.target.value)}/></label>}
 {type==='custom'&&<><label className="form-row">{tr("Bo‘lim")}<select value={category} onChange={e=>{C(e.target.value);changeDef(catalog.find((d:any)=>d.category===e.target.value))}}>{categories.map(v=><option key={v} value={v}>{tr(v)}</option>)}</select></label><label className="form-row">Asosiy andoza<select value={base} onChange={e=>changeDef(catalog.find((d:any)=>d.id===e.target.value))}>{catalog.filter((d:any)=>d.category===category).map((d:any)=><option value={d.id} key={d.id}>{d.name} · {d.w} mm</option>)}</select></label><div className="three-fields">{['Eni','Balandligi','Chuqurligi'].map((v,i)=><label className="form-row" key={v}>{v}, mm<input required type="number" min={10} max={10000} value={sz[i]} onChange={e=>S(sz.map((n,j)=>j===i?e.target.valueAsNumber:n))}/></label>)}</div></>}
 {type==='materials'&&<><div className="rp-actions material-apply-scope">
 <button type="button" className={'outline '+(allMaterials?'on':'')} aria-pressed={allMaterials}
   onClick={()=>setAllMaterials(!allMaterials)}>Hammasini belgilash</button>
 {allMaterials&&<label>Rang qo‘llanadi <select aria-label="Rang qo‘llanadigan qism" value={target}
   onChange={e=>setMaterialTarget(e.target.value)}><option value="body">{tr("Korpus")}</option><option value="front">{tr("Fasad")}</option></select></label>}
 </div><label className="search"><Search size={15}/><input autoFocus value={query} onChange={e=>Q(e.target.value)} placeholder="Material yoki artikul bo‘yicha qidirish"/></label><div className="filter-list">{['Barchasi',...new Set(a.materials.map((v:any)=>v.type))].map((v:any)=><button key={v} type="button" className={v===family?'on':''} onClick={()=>F(v)}>{v}</button>)}</div><div className="material-grid">{stock.map((v:any)=><button key={v.id} type="button" className={mat===v.id?'on':''} onClick={()=>M(v.id)}><Tile m={v}/><b>{v.name}</b><small>{v.type} · {v.thickness} mm</small></button>)}{!stock.length&&<p>Material topilmadi.</p>}</div>{chosen&&<div className="chosen"><b>{chosen.name}</b><span>{chosen.w} × {chosen.h} mm</span><span>{money(chosen.price)} / list</span></div>}</>}
 {type==='layout'&&<><label className="form-row">Modullar va o‘lchamlarni kiriting<textarea autoFocus rows={3} value={text} maxLength={1200} onChange={e=>T(e.target.value)}/></label><div className="prompt-preview">{prompt.length?prompt.map((v,i)=><div className="cost-row" key={i}><span>{v.name}</span><b>{v.w} × {v.h}</b></div>):<small>Masalan, “2 ta tortmali 600, 1 ta yuqori 800”.</small>}</div><small>Natija yangi loyiha tabida ochiladi.</small></>}
 {type==='settings'&&<><label className="form-row">{tr("Oshxona turi")}<select value={kitchenStyle} onChange={e=>K(e.target.value)}><option value="handles">{tr("Ruchkali oshxona")}</option><option value="gola">{tr("Gola profilli oshxona")}</option></select></label><p>{kitchenStyle==='gola'?'Pastki shkaflar: Gola profil, 30 mm ochilish joyi. Tepa shkaflar: fasad korpusdan 20 mm pastga chiqadi.':'Shkaflar oddiy ruchkalar bilan.'}</p><div className="three-fields">{['Xona eni','Balandligi','Chuqurligi'].map((v,i)=><label className="form-row" key={v}>{v}, mm<input required type="number" min={500} max={50000} value={room[i]} onChange={e=>R(room.map((n,j)=>j===i?e.target.valueAsNumber:n))}/></label>)}</div></>}
 {type==='close'&&<p>«{p.name}» faylga saqlanmagan. Bu tabdagi o‘zgarishlar bekor qilinadi.</p>}
 {type==='commands'&&[['Loyiha ochish','Ctrl+O'],['Saqlash','Ctrl+S'],['Nusxa olish','Ctrl+D'],['Qaytarish / takrorlash','Ctrl+Z / Ctrl+Y'],['Modulni o‘chirish','Delete'],['3D sahnani burish','Sichqonchani torting'],['Sahnani surish','Shift + tortish'],['Yaqinlashtirish','Sichqoncha g‘ildiragi'],['Eshik yoki tortmani ochish','Fasadni ikki marta bosing']].map(([k,v])=><div key={k} className="cost-row"><span>{k}</span><b>{v}</b></div>)}
 </div><footer><button type="button" className="outline" onClick={quit}>{tr(type==='commands'?'Yopish':'Bekor qilish')}</button>{type!=='commands'&&<button type="submit" className="primary" disabled={type==='layout'&&!prompt.length}>{type==='close'?'Saqlamasdan yopish':type==='materials'?(allMaterials?(target==='body'?'Barcha korpuslarga qo‘llash':'Barcha fasadlarga qo‘llash'):'Materialni qo‘llash'):type==='layout'||type==='new'||type==='custom'?'Yaratish':'Saqlash'}<ArrowRight size={14}/></button>}</footer></form></section></div>
}
