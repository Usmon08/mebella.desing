import {tr} from '../i18n'
import {hasCarcass,projectCarcassThickness} from '../core/projectCarcass.js'
import React,{useEffect,useRef,useState} from 'react'
import {Box,ChevronDown,SlidersHorizontal,DoorOpen,ArrowRight,PanelLeftOpen,Layers3,Ruler,Minus} from 'lucide-react'
import {antresolDoorOpening,singleDoorCandidate,storedSingleDoorHingeSide} from '../core/doorOpening.js'
import {money} from '../store/project'
import {boardThicknesses,detailSizeAxes,DETAIL_MIN,DETAIL_MAX} from '../core/manualAssembly.js'
import {hardwareRecommendations} from '../core/hardwareRecommendations.js'
export function IconBtn({icon:Icon,label,active=false,children,...props}:any){return <button type="button" title={tr(label)} aria-label={tr(label)} className={'icon-btn '+(active?'active':'')} {...props}><Icon size={17} strokeWidth={1.75}/>{children}</button>}
export function Tile({m}:any){return <span className={'swatch-chip '+(m.grain?'wood ':m.id==='marble'?'marble ':'')} style={{backgroundColor:m.color||'#bd976c'}}/>}
export function Field({label,value,onCommit,min,max,step=1,unit='mm',type='number'}:any){
 const [text,S]=useState(String(value??''));useEffect(()=>S(String(value??'')),[value])
 const cancelled=useRef(false)
 const commit=()=>{
   if(cancelled.current){cancelled.current=false;return}
   const input=text.trim()
   if(!input){S(String(value));return}
   let next:string|number=input
   if(type==='number'){
     const numeric=Number(input)
     if(!Number.isFinite(numeric)){S(String(value));return}
     next=Math.min(max??Infinity,Math.max(min??-Infinity,numeric))
     if(step===1)next=Math.round(next)
   }
   S(String(next))
   if(next!==value&&onCommit(next)===false)S(String(value))
 }
 return <label className="field"><span>{tr(label)}</span><span className="input-box"><input type={type} value={text} aria-label={tr(label)} min={min} max={max} step={step} onChange={e=>S(e.target.value)} onBlur={commit} onKeyDown={e=>{
   if(e.key==='Enter')e.currentTarget.blur()
   if(e.key==='Escape'){
     e.stopPropagation();cancelled.current=true;S(String(value));e.currentTarget.blur()
   }
 }}/>{unit&&<small>{unit}</small>}</span></label>
}
export function BoardSizeFields({part,resize}:any){
 const [width,height,thickness]=detailSizeAxes(part.plane)
 const oldThickness=!boardThicknesses.includes(part.t)
 return <>
   <Field label={tr("Eni")} value={part.w} min={DETAIL_MIN} max={DETAIL_MAX} step={.01} onCommit={(value:number)=>resize({[width]:value})}/>
   <Field label={tr("Uzunligi")} value={part.h} min={DETAIL_MIN} max={DETAIL_MAX} step={.01} onCommit={(value:number)=>resize({[height]:value})}/>
   <label className="field"><span>{tr("Qalinligi")}</span>
     <select aria-label={tr("Detal qalinligi")} disabled={Boolean(part.projectCarcassThickness)} value={part.t} onChange={e=>{
       if(resize({[thickness]:Number(e.target.value)})===false)e.currentTarget.value=String(part.t)
     }}>
       {oldThickness&&<option value={part.t} disabled>{part.t} mm · eski qiymat</option>}
       {boardThicknesses.map(value=><option key={value} value={value}>{value} mm</option>)}
     </select>
   </label>
   {part.projectCarcassThickness&&<small>Qalinlik loyiha uchun tanlangan.</small>}
 </>
}
export function Inspector({p,m,a,scene,update,resizePanel,chooseCarcassThickness,applyRailsToLowerCabinets,mode,materialDialog,removeExtra}:any){
 const [active,A]=useState('Modul')
 const fields=(rows:any[])=>rows.map(([k,label,min,max,unit])=><Field key={k} label={label} value={m[k]??0} min={min} max={max} unit={unit??'mm'} onCommit={(v:any)=>update(m.id,{[k]:v})}/>)
 const fronts=m?scene?.getFronts(m.id)||[]:[], hardware=m?a.moduleHardware[m.id]||[]:[]
 const singlePanel=m?.kind==='panel'
 const corpusThickness=projectCarcassThickness(p.settings)
 const projectThickness=hasCarcass(m)?corpusThickness:null
 const panel=singlePanel?(a.parts||[]).find((part:any)=>part.id===m.id+'/panel1'):null
 const cabinetRails=m ? (a.parts||[]).filter((part:any)=>part.moduleId===m.id && part.cabinetRail)
   .sort((first:any,second:any)=>first.cabinetRail.key.localeCompare(second.cabinetRail.key)) : []
 const singleDoor=m?singleDoorCandidate(m,(a.parts||[]).filter((p:any)=>p.moduleId===m.id)):undefined
 const frontRail=cabinetRails.find((part:any)=>part.cabinetRail.key==='frontRailDepth')?.cabinetRail
 const rearRail=cabinetRails.find((part:any)=>part.cabinetRail.key==='rearRailDepth')?.cabinetRail
 return <aside className="inspect pane"><div className="panel-title"><SlidersHorizontal size={18}/><h2>{tr("Xususiyatlar")}</h2></div><label className="field inspect-seg"><span>{tr("Loyiha korpusi")}</span><select aria-label={tr("Loyiha korpus qalinligi")} value={corpusThickness??''} onChange={e=>{if(!chooseCarcassThickness(e.target.value))e.currentTarget.value=String(corpusThickness??'')}}><option value="">{tr("Har modul alohida")}</option><option value="16">16 mm</option><option value="18">18 mm</option></select></label>{!m?<div className="empty"><Box size={26}/><p>{tr("Modulni tanlang yoki kutubxonadan qo‘shing.")}</p></div>:<>
 <div className="inspect-intro"><div className="selected-icon"><Box size={22}/></div><div><small>{tr(m.category)}</small><strong>{m.name}</strong></div></div>
 <div className="seg inspect-seg">{['Modul','Joylashuv','Furnitura'].map(k=><button className={active===k?'on':''} key={k} onClick={()=>A(k)}>{tr(k)}</button>)}</div>
 <div className="inspect-scroll">{active==='Modul'?<>
 <div className="property-set"><h3><Ruler size={14}/>{tr("O‘lchamlar")}</h3>{m.kind==='custom'?<p>Yig‘ilgan modul: {m.w} × {m.h} × {m.d} mm. Detallar orqali o‘zgartiring.</p>:singlePanel?(panel&&<BoardSizeFields part={panel} resize={(patch:any)=>resizePanel(m.id,panel.id,patch)}/>):fields([
   ['w','Eni',50,10000],['h','Balandligi',10,10000],['d','Chuqurligi',5,6000],...(!projectThickness?[['thickness','Plita qalinligi',3,80]]:[])
 ])}{projectThickness&&<small>Korpus qalinligi: {projectThickness} mm · loyiha sozlamasi</small>}</div>
 {cabinetRails.length>0 && <div className="property-set"><h3><Ruler size={14}/>{tr("Plankalar")}</h3>{cabinetRails.map(({cabinetRail:rail}:any)=><Field key={m.id+rail.key} label={rail.key==='frontRailDepth'?'Old planka chuqurligi':'Orqa planka chuqurligi'} value={rail.depth} min={rail.min} max={rail.max} step={0.01} onCommit={(v:number)=>update(m.id,{[rail.key]:Math.round(v*100)/100})}/>)}
 {frontRail && rearRail && <div className="front-list"><button type="button" className="front" onClick={()=>applyRailsToLowerCabinets(frontRail.depth,rearRail.depth)}>{tr("Barcha pastki shkaflarga qo‘llash")}</button></div>}</div>}
 {m.category==='Antresol' && <div className="property-set"><h3><DoorOpen size={15}/>Antresol eshigi</h3>
 <label className="field"><span>{tr("Ochilish yo‘nalishi")}</span>
 <select aria-label="Antresol eshigi ochilish yo‘nalishi" value={antresolDoorOpening(m)}
   onChange={e=>update(m.id,{antresolDoorOpening:e.target.value})}>
   <option value="top">Tepaga · gazlift</option><option value="left">{tr("Chapga")}</option><option value="right">{tr("O‘ngga")}</option>
 </select></label></div>}
 {singleDoor && <div className="property-set"><h3><DoorOpen size={15}/>{tr("Bir eshikli fasad")}</h3>
 <label className="field"><span>{tr("Petlya tomoni")}</span>
 <select aria-label="Eshik ochilish yo‘nalishi" value={singleDoor.hingeSide} onChange={e=>update(m.id,{singleDoorHingeSide:storedSingleDoorHingeSide(m,e.target.value)})}>
 <option value="left">{tr("Chapda · chapga ochiladi")}</option><option value="right">{tr("O‘ngda · o‘ngga ochiladi")}</option>
 </select></label></div>}
 {m.kind==='sink' && <label className="field"><span>Moyka ustidagi stoleshnitsa</span>
 <select aria-label="Moyka ustidagi stoleshnitsa" value={m.worktop?'on':'off'} onChange={e=>update(m.id,{worktop:e.target.value==='on'?'worktop':null})}>
 <option value="off">Stoleshnitsasiz</option><option value="on">Stoleshnitsa va moyka</option>
 </select></label>}
 {['base','drawer','countertop'].includes(m.kind) && m.worktop && <label className="field"><span>Pishirish plitasi</span>
 <select aria-label="Pishirish plitasi" value={m.hasHob?'on':'off'} onChange={e=>update(m.id,{hasHob:e.target.value==='on'})}>
 <option value="off">Plitasiz</option><option value="on">Plita va stoleshnitsa kesimi</option>
 </select></label>}
 {m.kind==='wall' && m.doors>0 && !m.sliding && <label className="field"><span>{tr("Fasad turi")}</span>
 <select aria-label={tr("Fasad turi")} value={m.glassFront?'glass':'solid'} onChange={e=>update(m.id,{glassFront:e.target.value==='glass'})}>
 <option value="solid">{tr("Yaxlit fasad")}</option><option value="glass">{tr("Romli shisha fasad")}</option>
 </select></label>}
 {fronts.length>0 && <div className="property-set"><h3><DoorOpen size={15}/>Ochilish</h3><div className="front-list">{fronts.map((f:any)=><button key={f.key} className={'front '+(f.open?'on':'')} data-front={f.key} onClick={()=>scene.toggleFront(m.id,f.key)}><span>{f.label}</span><b>{f.open?'Yopish':'Ochish'}</b></button>)}</div></div>}
 <div className="property-set"><h3><Layers3 size={14}/>{singlePanel?'Material':'Materiallar'}</h3>{(singlePanel?['front']:['body','front']).map(k=>{const mat=a.materials.find((v:any)=>v.id===m[k]);return <button key={k} className="mat-line" onClick={()=>materialDialog(k)}><Tile m={mat||{}}/><span>{!singlePanel&&<small>{k==='front'?'Fasad':'Korpus'}</small>}{mat?.name||m[k]}</span><ChevronDown size={13}/></button>})}</div>
 <details className="property-set"><summary>{singlePanel?'Detal nomi':'Konstruksiya'}</summary><Field label={singlePanel?'Nomi':'Modul nomi'} value={m.name} type="text" unit="" onCommit={(name:string)=>update(m.id,{name})}/>{!singlePanel&&fields([['doors','Eshik',0,12,'ta'],['drawers','Tortma',0,12,'ta'],['shelves','Tokcha',0,20,'ta'],['leg','Oyoq',0,400]])}</details>
 </>:active==='Joylashuv'?<div className="property-set"><h3>Koordinatalar</h3>{fields([['x','X',-50000,50000],['y','Y',-5000,15000],['z','Z',-50000,50000],['rotation','Burilish',-360,360,'°']])}</div>:<div className="property-set"><h3>Modul furniturasi</h3>{hardware.map((h:any)=><div className="cost-row" key={h.id}><span>{h.name||h.id}</span><b>{h.qty} {h.unit}</b>{m.extraHardware?.[h.id]>0&&<button title="Qo‘shimcha furniturani kamaytirish" onClick={()=>removeExtra(h.id)}><Minus size={12}/></button>}</div>)}{!hardware.length&&<small>Furnitura belgilanmagan.</small>}<h3>Furnitura tavsiyalari</h3>{hardwareRecommendations(m,a).map((r:any)=><div className="property-set" key={r.kind}><strong>{r.status==='blocked'?'⛔ ':''}{r.title}</strong><p>{r.detail}</p>{r.items.length>0&&<small>Katalog nomzodlari: {r.items.map((v:any)=>v.name).join(' · ')}</small>}</div>)}<small>Joriy o‘lcham va presadka bo‘yicha tavsiya; artikul, yuk va o‘rnatish andozasini usta tekshiradi.</small></div>}
 </div><button className="ins-foot" onClick={()=>mode('parts')}>Modul detallari <ArrowRight size={15}/></button></>}</aside>
}
export function Palette({a,m,target,setTarget,apply,expand,all,setAll}:any){
 const [kind,K]=useState('Materiallar')
 const data=a.materials.filter((v:any)=>v.id!=='hdf' && (kind==='Ranglar'?!v.grain:kind==='Fakturalar'?v.grain:true))
 const order=['white','cream','gray','graphite','oak','sonoma','walnut','wenge','concrete','marble']
 const first=order.map(id=>data.find((m:any)=>m.id===id)).filter(Boolean)
 return <div className="palette"><div className="palette-head"><div className="plain-tabs">{['Materiallar','Ranglar','Fakturalar'].map(k=><button key={k} className={kind===k?'on':''} onClick={()=>K(k)}>{k}</button>)}</div>{(m?.kind!=='panel'||all)&&<div className="target"><button className={target==='body'?'on':''} onClick={()=>setTarget('body')}>{tr("Korpus")}</button><button className={target==='front'?'on':''} onClick={()=>setTarget('front')}>{tr("Fasad")}</button></div>}<button type="button" className={'palette-all '+(all?'on':'')} aria-pressed={all}
 onClick={()=>setAll(!all)}>Hammasini belgilash</button><button className="all-mats" title="Barcha materiallar" aria-label="Barcha materiallar"  onClick={expand}><PanelLeftOpen size={15}/></button></div>
 <div className="swatches">{[...first,...data.filter((v:any)=>!first.includes(v))].map((v:any)=><button key={v.id} title={v.name} aria-label={v.name} className={m?.[target]===v.id?'on':''} onClick={()=>apply(v.id)}><Tile m={v}/><small>{v.name}</small></button>)}</div></div>
}

