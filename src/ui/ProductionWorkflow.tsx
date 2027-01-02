import {tr} from '../i18n'
import React,{useEffect,useMemo,useState} from 'react'
import {warehouseRevision} from '../../web/warehouse'
import {WarehouseStatus} from './WarehouseStatus'
import {defaultRoom} from '../scene/placement.js'
import {isWallRowCabinet,wallLayout,productionManifest,productionChanges,
  readProductionReleases,readReleasePackage,backupProductionRelease,readHardwareStock,saveHardwareStock,hardwareShortages} from '../core/productionWorkflow.js'
import {csvText} from '../views/exports.js'
import {workshopLabelsDocument} from '../views/productionPrint.js'
import {workshopLink} from '../core/projectVersions.js'
import {ProjectVersions} from './ProjectVersions'

const titles:Record<string,string>={
  wall:'Modullarni devorga moslash',releases:'Ishlab chiqarish versiyalari',
  remake:'Detalni qayta ishlab chiqarish',hardwareStock:'Furnitura qoldig‘i',
  partLabels:'Detal etiketkalari',
}
const quantity=new Intl.NumberFormat('uz-UZ',{maximumFractionDigits:4})

export function ProductionWorkflow({type,project,selected,analysis,close,applyWall,exportPdf,
  approve,saveFile,edit}:any){
  return <div className="scrim" onMouseDown={e=>{if(e.target===e.currentTarget)close()}}>
    <section className="dialog wide" role="dialog" aria-modal="true" aria-label={titles[type]}>
      <header><h2>{titles[type]}</h2><button onClick={close}>{tr("Yopish")}</button></header>
      <div className="dialog-body">
        {type==='wall'&&<Wall project={project} analysis={analysis} apply={applyWall}/>}
        {type==='releases'&&<Releases project={project} analysis={analysis} approve={approve} saveFile={saveFile} edit={edit}/>}
        {type==='remake'&&<PartExport analysis={analysis} selected={selected} exportPdf={exportPdf} labels={false}/>}
        {type==='partLabels'&&<PartExport analysis={analysis} selected={selected} exportPdf={exportPdf} labels/>}
        {type==='hardwareStock'&&<Hardware project={project} analysis={analysis} saveFile={saveFile}/>}
      </div>
    </section>
  </div>
}

function Wall({project,analysis,apply}:any){
  const eligible=project.modules.filter(isWallRowCabinet)
  const room=project.room||project.settings?.room||defaultRoom
  const [ids,I]=useState<string[]>(()=>eligible.map((m:any)=>m.id))
  const [start,S]=useState('0'),[length,L]=useState(String(room.w))
  const [filler,F]=useState(false)
  const plan=useMemo(()=>wallLayout(project,analysis,ids,Number(start),Number(length),filler),
    [project,analysis,ids,start,length,filler])
  return <>
    <p className="rp-note">Orqa devor bo‘ylab burilmagan pastki shkaflar chapdan o‘ngga joylashtiriladi.</p>
    <div className="rp-actions">
      <button className="rp-btn" onClick={()=>I(eligible.map((m:any)=>m.id))}>Barchasini tanlash</button>
      <button className="rp-btn" onClick={()=>I([])}>Tanlovni tozalash</button>
    </div>
    <div className="production-picker">{eligible.map((m:any)=><label key={m.id}>
      <input type="checkbox" checked={ids.includes(m.id)}
        onChange={e=>I(e.target.checked?[...ids,m.id]:ids.filter(id=>id!==m.id))}/>
      <span>{m.name} · {m.w} mm</span>
    </label>)}</div>
    <label className="form-row">Chapdan boshlanishi (mm)<input type="number" min="0" value={start} onChange={e=>S(e.target.value)}/></label>
    <label className="form-row">Devor uzunligi (mm)<input type="number" min="10" value={length} onChange={e=>L(e.target.value)}/></label>
    <label className="production-check"><input type="checkbox" checked={filler} onChange={e=>F(e.target.checked)}/>Qolgan joyga o‘ng to‘ldirgich qo‘shish</label>
    <p>Shkaflar jami {quantity.format(plan.needed)} mm. {plan.remaining>=0?'Qolgan joy '+quantity.format(plan.remaining)+' mm.':''}</p>
    {plan.error&&<p role="status">{plan.error}</p>}
    <button className="rp-btn rp-primary" disabled={!start||!length||!!plan.error} onClick={()=>apply(plan)}>Joylashtirish</button>
  </>
}

const workStages=[['survey','O‘lchash'],['design','Loyiha'],['cutting','Raspil'],['edging','Kromka'],['drilling','Presadka'],['assembly','Yig‘ish'],['delivery','Yetkazish'],['installation','Montaj']]
function Releases({project,analysis,approve,saveFile,edit}:any){
  const [versions,V]=useState<any[]>([]),[active,A]=useState(''),[note,N]=useState(''),
    [customer,C]=useState(''),[consent,Consent]=useState(false),
    [busy,B]=useState(false),[loading,L]=useState(true),[message,M]=useState(''),[drafts,Drafts]=useState(false)
  useEffect(()=>{
    let open=true
    readProductionReleases(project.jobId).then(rows=>{
      if(open){V(rows);A(rows[0]?.id||'')}
    }).catch(error=>{if(open)M(error.message)}).finally(()=>{if(open)L(false)})
    return ()=>{open=false}
  },[project.jobId])
  const selected=versions.find(v=>v.id===active)
  const changes=useMemo(()=>selected?productionChanges(selected.parts,productionManifest(analysis)):[],[selected,analysis])
  const confirm=async()=>{
    B(true);M('')
    try {
      if(!customer.trim()||!consent)throw Error('Mijoz ismi va tasdig‘ini kiriting.')
      const version=await approve(note.trim(),(versions[0]?.number||0)+1,{name:customer.trim(),approvedAt:Date.now()})
      V(rows=>[version,...rows]);A(version.id);N('');M(version.cloudBacked?'Versiya qurilma va xususiy bulutga saqlandi.':'Versiya qurilmaga saqlandi. Bulutga yozilmadi: '+(version.cloudError||'Internetni tekshiring.'))
    }catch(error:any){M(error.message)}finally{B(false)}
  }
  const download=async()=>{
    if(!selected)return
    B(true);M('')
    try{
      const bytes=await readReleasePackage(selected.id)
      if(!bytes)throw Error('Saqlangan ZIP topilmadi.')
      await saveFile(selected.projectName.slice(0,95)+' - v'+selected.number+'.zip',bytes)
    }catch(error:any){M(error.message)}finally{B(false)}
  }
  const backup=async()=>{if(!selected)return;B(true);M('');try{const bytes=await readReleasePackage(selected.id);if(!bytes)throw Error('Mahalliy ZIP topilmadi.');const saved=await backupProductionRelease(selected,bytes);V(rows=>rows.map(v=>v.id===saved.id?saved:v));M('Versiya xususiy bulutga saqlandi.')}catch(e:any){M(e.message||'Bulutga yozilmadi.')}finally{B(false)}}
  return <>
    <div className="rp-actions"><button className="rp-btn" aria-expanded={drafts} onClick={()=>Drafts(v=>!v)}>{drafts?'Qoralama tarixini yopish':'Qoralama loyiha va smeta versiyalari'}</button></div>
    {drafts&&<ProjectVersions key={project.jobId} project={project} analysis={analysis}/>}
    <h3>Mijoz tasdig‘i</h3>
    <p className="rp-note">Mijoz loyihani ko‘rib, ismini kiritadi va joriy chizmani tasdiqlaydi. Keyingi tahrirlar farqlar ro‘yxatida ko‘rinadi.</p>
    <label className="form-row">Mijoz ismi<input value={customer} maxLength={100} onChange={e=>C(e.target.value)} placeholder="Tasdiqlagan mijoz"/></label>
    <label className="form-row">Versiya izohi<input value={note} maxLength={150} onChange={e=>N(e.target.value)}/></label>
    <label className="production-check"><input type="checkbox" checked={consent} onChange={e=>Consent(e.target.checked)}/>Men, ko‘rsatilgan mijoz, joriy chizma va o‘lchamlarni tasdiqlayman</label>
    <button className="rp-btn rp-primary" disabled={busy||loading||!analysis.parts.length||!customer.trim()||!consent} onClick={confirm}>
      {busy?'Tayyorlanmoqda…':'Ishlab chiqarishga tasdiqlash'}
    </button>
    <p className="rp-note">Tasdiqlangan ZIPda o‘sha paytdagi loyiha, yig‘ish PDFi, raskroy, presadka va etiketkalar saqlanadi.</p>
    {message&&<p role="status">{message}</p>}
    {selected&&<>
      <label className="form-row">Saqlangan versiya<select value={active} onChange={e=>A(e.target.value)}>
        {versions.map(v=><option key={v.id} value={v.id}>v{v.number} · {new Date(v.at).toLocaleString('uz-UZ')} {v.note}</option>)}
      </select></label>
      <button className="rp-btn" disabled={busy} onClick={download}>Tasdiqlangan ZIPni yuklash</button> {selected.cloudBacked?<small> Bulutda saqlangan</small>:<button className="rp-btn" disabled={busy} onClick={backup}>Eski ZIPni bulutga zaxiralash</button>}
      {selected.cloudBacked&&selected.parts?.length>0&&<div className="rp-actions">
        <button className="rp-btn" disabled={busy} onClick={async()=>{B(true);try{await saveFile('sex-qr-v'+selected.number+'.html',workshopLabelsDocument(selected,location.origin))}catch(e:any){M(e.message||'Etiketkalar tayyorlanmadi.')}finally{B(false)}}}>Sex QR etiketkalarini yuklash</button>
        <a className="rp-btn" href={workshopLink(location.origin,selected.id,selected.parts[0].code)} target="_blank" rel="noreferrer">Sex holatlari</a>
      </div>}
      <p className="rp-note">Sex QR yorlig‘i faqat shu tasdiqlangan bulut versiyasi uchun; eski/offline ish etiketkalarini almashtirmaydi.</p>
      <p>{selected.customer?.name?`Tasdiqlagan: ${selected.customer.name} · ${new Date(selected.customer.approvedAt).toLocaleString('uz-UZ')}`:'Eski versiyada mijoz tasdig‘i qayd etilmagan.'}</p>
      <h3>Joriy loyiha bilan farqlar ({changes.length})</h3>
      {changes.length?<div className="production-picker">{changes.map(p=><p key={p.code}>
        <strong>{p.code}</strong> · {p.module} / {p.name} · {p.change}</p>)}</div>:<p>Detallarda farq yo‘q.</p>}
    </>}
    <h3>Ustaxona va montaj bosqichlari</h3>
    <p className="rp-note">Holat, mas’ul usta va muddat loyiha bilan birga saqlanadi.</p>
    <div className="production-picker"><table className="rp-table production-stock"><thead><tr><th>Bosqich</th><th>{tr("Holat")}</th><th>Mas’ul</th><th>Muddat</th></tr></thead><tbody>{workStages.map(([key,label])=>{
      const stage=project.settings?.workStages?.[key]||{}
      const change=(field:string,value:string)=>edit((p:any)=>{p.settings.workStages={...(p.settings.workStages||{}),[key]:{...(p.settings.workStages?.[key]||{}),[field]:value,updatedAt:Date.now()}}})
      return <tr key={key}><td>{label}</td><td><select aria-label={label+' holati'} value={stage.status||'pending'} onChange={e=>change('status',e.target.value)}><option value="pending">Kutilmoqda</option><option value="working">Bajarilmoqda</option><option value="done">{tr("Tayyor")}</option></select></td><td><input aria-label={label+' mas’uli'} value={stage.assignee||''} maxLength={80} onChange={e=>change('assignee',e.target.value)}/></td><td><input aria-label={label+' muddati'} type="date" value={stage.due||''} onChange={e=>change('due',e.target.value)}/></td></tr>
    })}</tbody></table></div>
  </>
}

function PartExport({analysis,selected,exportPdf,labels}:any){
  const [query,Q]=useState(''),[choice,C]=useState(''),[busy,B]=useState(false)
  const term=query.trim().toLowerCase()
  const rows=analysis.parts.filter((p:any)=>(term?[p.code,p.name,p.moduleName].some(v=>String(v).toLowerCase().includes(term)):
    !selected||p.moduleId===selected.id))
  const part=rows.find((p:any)=>p.id===choice)||rows[0]
  const save=async (mode:string)=>{
    B(true)
    try{await exportPdf(mode,part?.id)}finally{B(false)}
  }
  return <>
    <label className="form-row">Detal kodi yoki nomi<input type="search" value={query} onChange={e=>Q(e.target.value)} placeholder="D-…"/></label>
    {rows.length?<label className="form-row">Detal<select value={part.id} onChange={e=>C(e.target.value)}>
      {rows.map((p:any)=><option key={p.id} value={p.id}>{p.code} · {p.moduleName} / {p.name}</option>)}
    </select></label>:<p>Detal topilmadi.</p>}
    {part&&!labels&&<p>{part.code} · {part.w} × {part.h} × {part.t} mm</p>}
    {labels&&<p className="rp-note">3D etiketkasidagi QR detalning yig‘ish joyini, o‘lchamini, kromkasini va presadkasini telefonda ochadi. Havola 30 kun amal qiladi.</p>}
    <div className="rp-actions">
      <button className="rp-btn rp-primary" disabled={!part||busy} onClick={()=>save(labels?'label':'remake')}>
        {labels?'Bitta etiketka PDF':'Qayta ishlab chiqarish PDF'}
      </button>
      {labels&&<button className="rp-btn" disabled={!analysis.parts.length||busy} onClick={()=>save('allLabels')}>Barcha etiketkalar PDF</button>}
      {labels&&<button className="rp-btn" disabled={!analysis.parts.length||busy} onClick={()=>save('assemblyQr')}>3D yig‘ish etiketkalari PDF</button>}
    </div>
  </>
}

function Hardware({project,analysis,saveFile}:any){
  const [stock,S]=useState<Record<string,number>>(readHardwareStock)
  const [revision,R]=useState(()=>warehouseRevision('hardware'))
  const [busy,B]=useState(false)
  const [message,M]=useState('')
  const missing=hardwareShortages(analysis.hardware,stock)
  const save=async()=>{B(true);try{const saved=await saveHardwareStock(stock,revision);S(saved);R(warehouseRevision('hardware'));M('Ombor qoldig‘i bulutga saqlandi.')}catch(e:any){M(e.message||'Ombor qoldig‘ini saqlab bo‘lmadi.')}finally{B(false)}}
  return <>
    <WarehouseStatus onRefresh={()=>{S(readHardwareStock());R(warehouseRevision('hardware'));M('Bulutdagi qoldiq yuklandi.')}}/>
    <p>Loyihaga kerak bo‘lgan furnituradan {missing.length} turini xarid qilish kerak.</p>
    <div className="production-picker"><table className="rp-table production-stock">
      <thead><tr><th>{tr("Furnitura")}</th><th>Kerak</th><th>Omborda</th><th>Xarid</th></tr></thead>
      <tbody>{analysis.hardware.map((row:any)=><tr key={row.id}>
        <td>{row.name}</td><td>{quantity.format(row.qty)} {row.unit}</td>
        <td><input disabled={busy} aria-label={row.name+' ombor qoldig‘i'} type="number" min="0" step="any"
          value={stock[row.id]??''} placeholder="0" onChange={e=>{
            const value=e.target.valueAsNumber
            S({...stock,[row.id]:Number.isFinite(value)?Math.max(0,value):0})
          }}/></td>
        <td>{quantity.format(missing.find(m=>m.id===row.id)?.missing||0)} {row.unit}</td>
      </tr>)}</tbody>
    </table></div>
    <div className="rp-actions">
      <button className="rp-btn rp-primary" disabled={busy} onClick={save}>Qoldiqni saqlash</button>
      <button className="rp-btn" disabled={!missing.length} onClick={()=>saveFile(project.name.slice(0,95)+' - furnitura xaridi.csv',
        csvText([['Furnitura','Birlik','Kerak','Omborda','Xarid'],...missing.map(r=>[r.name,r.unit,r.qty,r.available,r.missing])]))}>
        Xarid ro‘yxatini CSVga saqlash
      </button>
    </div>
    {message&&<p role="status">{message}</p>}
  </>
}

