import React,{useMemo,useState} from 'react'
import {useAccountDocument} from '../../web/accountDocuments'
import {cabinetPreset,readCabinetPresets,saveCabinetPresets} from '../core/cabinetPresets.js'
import {isLowerCabinet} from '../core/lowerCabinet.js'
import {productionReview} from '../core/productionReview.js'

const titles:Record<string,string>={
  presets:'Korpus andozalari',batch:'Guruhlab tahrirlash',
  review:'Ishlab chiqarish tekshiruvi',assembly:'Yig‘ish kartasi',
}

export function ProductionTools({type,project,module,analysis,close,applyPreset,applyBatch,focus,saveCard}:any){
  return <div className="scrim" onMouseDown={e=>{if(e.target===e.currentTarget)close()}}>
    <section className="dialog wide" role="dialog" aria-modal="true" aria-label={titles[type]}>
      <header><h2>{titles[type]}</h2><button onClick={close}>Yopish</button></header>
      <div className="dialog-body">
        {type==='presets'?<Presets module={module} project={project} apply={applyPreset}/>:null}
        {type==='batch'?<Batch project={project} module={module} analysis={analysis} apply={applyBatch}/>:null}
        {type==='review'?<Review project={project} analysis={analysis} focus={focus}/>:null}
        {type==='assembly'?<Assembly project={project} module={module} save={saveCard}/>:null}
      </div>
    </section>
  </div>
}

function Presets({module,project,apply}:any){
  const doc=useAccountDocument("cabinet-presets",readCabinetPresets)
  const saved=doc.value.map(cabinetPreset).filter(Boolean)
  const [choice,C]=useState('')
  const [message,M]=useState('')
  const selected=isLowerCabinet(module||{})?module:null
  const [draft,D]=useState(()=>({
    name:'',d:selected?.d??500,rearWallGap:selected?.rearWallGap??100,
    frontRailDepth:selected?.frontRailDepth??project.settings?.lowerCabinetRailDepths?.frontRailDepth??80,
    rearRailDepth:selected?.rearRailDepth??project.settings?.lowerCabinetRailDepths?.rearRailDepth??80,
    bottomJoint:selected?.bottomJoint||'under',facadeStyle:selected?.facadeStyle||project.settings?.kitchenStyle||'handles',
  }))
  const change=(key:string,value:string|number)=>D({...draft,[key]:value})
  const save=async()=>{
    const item=cabinetPreset(draft)
    if(!item)return M('Nom va o‘lchamlarni tekshiring. Ikkala planka orasida bo‘sh joy qolishi kerak.')
    const remaining=saved.filter(row=>row.name!==item.name)
    if(remaining.length>=100)return M('100 ta andoza saqlangan. Yangisi uchun bittasini o‘chiring.')
    const next=[...remaining,item]
    try{await doc.commit(next);C(item.name);M('Andoza hisobingizga bulutda saqlandi.')}catch(e:any){M(e.message||'Andozani saqlab bo‘lmadi.')}
  }
  const remove=async()=>{
    const next=saved.filter(item=>item.name!==choice)
    try{await doc.commit(next);C('');M('Andoza o‘chirildi.')}catch(e:any){M(e.message||'Andozani o‘chirib bo‘lmadi.')}
  }
  const fields=[['d','Korpus chuqurligi',200,1200],['rearWallGap','Orqa devor oralig‘i',0,500],
    ['frontRailDepth','Old planka',1,1200],['rearRailDepth','Orqa planka',1,1200]] as const
  return <>
    <label className="form-row">Saqlangan andoza<select value={choice} onChange={e=>{
      C(e.target.value);const item=saved.find(row=>row.name===e.target.value);if(item)D({...item});M('')
    }}><option value="">Andozani tanlang</option>{saved.map(row=><option key={row.name}>{row.name}</option>)}</select></label>
    <label className="form-row">Andoza nomi<input maxLength={80} value={draft.name} onChange={e=>change('name',e.target.value)}/></label>
    {fields.map(([key,label,min,max])=><label className="form-row" key={key}>{label} (mm)
      <input type="number" min={min} max={max} step="0.1" value={Number.isNaN(draft[key])?'':draft[key]}
        onChange={e=>change(key,e.target.valueAsNumber)}/></label>)}
    <label className="form-row">Tub birikmasi<select value={draft.bottomJoint} onChange={e=>change('bottomJoint',e.target.value)}>
      <option value="under">Yon panellar tub ustida</option><option value="between">Tub yon panellar orasida</option></select></label>
    <label className="form-row">Fasad turi<select value={draft.facadeStyle} onChange={e=>change('facadeStyle',e.target.value)}>
      <option value="handles">Ruchkali</option><option value="gola">Gola profilli</option><option value="facadeless">Fasadsiz</option></select></label>
    <p className="rp-note">{doc.error||(!doc.ready?'Bulutdan yuklanmoqda…':doc.revision?'Hisobingiz bilan sinxronlandi.':'Mahalliy zaxira ko‘rsatildi; birinchi saqlash bulutga yozadi.')}</p><div className="rp-actions"><button disabled={!doc.ready||doc.busy} className="rp-btn rp-primary" onClick={save}>Andozani saqlash</button>
      <button className="rp-btn" disabled={!doc.ready||doc.busy||!choice} onClick={remove}>Andozani o‘chirish</button>
      <button className="rp-btn" disabled={!selected||!cabinetPreset(draft)} onClick={()=>apply(draft,false)}>Tanlangan shkafga</button>
      <button className="rp-btn" disabled={!cabinetPreset(draft)} onClick={()=>apply(draft,true)}>Loyihadagi pastki shkaflarga</button></div>
    {message&&<p role="status">{message}</p>}
  </>
}

function Batch({project,module,analysis,apply}:any){
  const [ids,I]=useState<string[]>(module?[module.id]:[])
  const [body,B]=useState(''),[front,F]=useState(''),[edge,E]=useState(''),[frontRail,FR]=useState(''),[rearRail,RR]=useState('')
  const materials=analysis.materials.filter((m:any)=>m.id!=='hdf' && m.type!=='Stoleshnitsa')
  const canApply=ids.length>0 && !!(body||front||edge!==''||frontRail!==''||rearRail!=='')
  return <form onSubmit={e=>{
    e.preventDefault()
    if(canApply)apply(ids,{body,front,edge,frontRail,rearRail})
  }}>
    <div className="rp-actions"><button className="rp-btn" type="button" onClick={()=>I(project.modules.map((m:any)=>m.id))}>Barchasini tanlash</button>
      <button className="rp-btn" type="button" onClick={()=>I([])}>Tanlovni tozalash</button></div>
    <div className="rp-scroll" style={{maxHeight:180}}>{project.modules.map((m:any)=><label className="property-set" key={m.id}>
      <input type="checkbox" checked={ids.includes(m.id)} onChange={e=>I(e.target.checked?[...ids,m.id]:ids.filter(id=>id!==m.id))}/>
      {' '+m.name+' · '+m.w+' × '+m.h+' × '+m.d+' mm'}
    </label>)}</div>
    <label className="form-row">Korpus materiali<select value={body} onChange={e=>B(e.target.value)}><option value="">O‘zgartirilmasin</option>
      {materials.map((m:any)=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
    <label className="form-row">Fasad materiali<select value={front} onChange={e=>F(e.target.value)}><option value="">O‘zgartirilmasin</option>
      {materials.map((m:any)=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
    <label className="form-row">Mavjud kromka qalinligi (mm)<input type="number" min="0" max="10" step="0.1" placeholder="O‘zgartirilmasin" value={edge} onChange={e=>E(e.target.value)}/></label>
    <label className="form-row">Old planka (mm)<input type="number" min="1" max="1200" step="0.01" placeholder="O‘zgartirilmasin" value={frontRail} onChange={e=>FR(e.target.value)}/></label>
    <label className="form-row">Orqa planka (mm)<input type="number" min="1" max="1200" step="0.01" placeholder="O‘zgartirilmasin" value={rearRail} onChange={e=>RR(e.target.value)}/></label>
    <button className="rp-btn rp-primary" disabled={!canApply}>Tanlangan modullarga qo‘llash ({ids.length})</button>
  </form>
}

function Review({project,analysis,focus}:any){
  const issues=useMemo(()=>productionReview(project,analysis),[project,analysis])
  if(!project.modules.length)return <p>Loyihada tekshiriladigan modul yo‘q.</p>
  return <>
    <p>{issues.length?issues.length+' ta ogohlantirish topildi.':'Tekshirilgan joylarda muammo topilmadi.'}</p>
    <p className="rp-note">Joylashuv, tortma relsi, stoleshnitsa kesimi va yon tomonga ochiladigan eshiklar tekshiriladi.</p>
    {issues.map((issue,i)=><section className="property-set" key={i}>
      <h3>{issue.type} · {issue.moduleName}</h3><p>{issue.message}</p>
      <button className="rp-btn" onClick={()=>focus(issue.moduleId)}>3D sahnada ko‘rsatish</button>
    </section>)}
  </>
}

function Assembly({project,module,save}:any){
  const modules=project.modules.filter((m:any)=>m.kind!=='countertop')
  const [id,I]=useState(module && module.kind!=='countertop'?module.id:modules[0]?.id||'')
  const [busy,B]=useState<'one'|'all'|null>(null)
  const selectedId=modules.some((m:any)=>m.id===id)?id:modules[0]?.id
  const exportCards=async (scope:'one'|'all')=>{
    B(scope)
    try{await save(scope==='all'?undefined:selectedId)}finally{B(null)}
  }
  return <>
    {modules.length>0?<label className="form-row">Modul<select value={selectedId} onChange={e=>I(e.target.value)}>
      {modules.map((m:any)=><option key={m.id} value={m.id}>{m.name} · {m.w} × {m.h} × {m.d} mm</option>)}
    </select></label>:<p>Yig‘ish kartasi chiqarish uchun modul qo‘shing.</p>}
    <p className="rp-note">Bitta PDFga saqlanganda har bir modul yangi sahifadan boshlanadi.</p>
    <div className="rp-actions">
      <button type="button" className="rp-btn" disabled={!selectedId||busy!==null} onClick={()=>exportCards('one')}>
        {busy==='one'?'Tayyorlanmoqda…':'PDF saqlash'}
      </button>
      <button type="button" className="rp-btn rp-primary" disabled={!modules.length||busy!==null} onClick={()=>exportCards('all')}>
        {busy==='all'?'Tayyorlanmoqda…':'Barcha modullarni bitta PDFga saqlash'}
      </button>
    </div>
  </>
}
