import {tr} from '../i18n'
import React,{useEffect,useMemo,useState} from 'react'
import {Cloud,ClipboardCheck,PackageCheck,Ruler,Store,Wifi,WifiOff,Mic,Sparkles} from 'lucide-react'
import {legacyValue,useAccountDocument} from '../../web/accountDocuments'
import {parseLayout} from '../store/layout'
import {ProjectVersions} from './ProjectVersions'
import {productionManifest,readProductionReleases} from '../core/productionWorkflow.js'
import {workshopLink} from '../core/projectVersions.js'

const stages=['Taklif','Tasdiqlandi','Ishlab chiqarishda','Tayyor','Yetkazildi']
const money=(value:number)=>new Intl.NumberFormat('uz-UZ').format(Math.round(value||0))+' so‘m'


export function BusinessCenter({project,projectKey,analysis,close,updateProject,createFromVoice}:any){
  const identity=String(project.jobId||projectKey)
  const legacy=()=>{
    const ids=[...new Set([String(projectKey||identity),identity])]
    const read=(prefix:string,key='',fallback:any=null)=>{
      for(const id of ids){const v=key?legacyValue<any>(prefix+id+'.',null,key.slice(1)):legacyValue<any>(prefix+id,null);if(v!==null)return v}
      return fallback
    }
    return {
      order:read('mebel3d.order.'),
      suppliers:Object.fromEntries((analysis.materials||[]).map((material:any)=>[material.id,
        // The old prefix was account-suffixed before appending the material ID.
        read('mebel3d.supplier.','.'+material.id,legacyValue('mebel3d.supplier.'+identity+'.'+material.id,{}))
      ])),
      parts:Object.fromEntries((analysis.parts||[]).map((part:any)=>[part.id,read('mebel3d.part.','.'+part.id,null)]).filter(([,v]:any)=>v!==null))
    }
  }
  const doc=useAccountDocument<any>('business:'+identity,legacy,{seedLegacy:false})
  const [tab,setTab]=useState('order')
  const [online,setOnline]=useState(navigator.onLine)
  const [notice,setNotice]=useState('')
  const existing=doc.value.order
  const orders=existing?[existing]:[]
  const [supplierMeta,setSupplierMeta]=useState<Record<string,any>>(()=>doc.value.suppliers||{})
  const [customer,setCustomer]=useState(existing?.customer||'')
  const [phone,setPhone]=useState(existing?.phone||'')
  const [stage,setStage]=useState(existing?.stage||stages[0])
  const [due,setDue]=useState(existing?.due||'')
  const [note,setNote]=useState(existing?.note||'')
  const [price,setPrice]=useState(String(existing?.price??Math.round(analysis.totals.total||0)))
  const [releases,setReleases]=useState<any[]>([])
  const [activeRelease,setActiveRelease]=useState('')
  const [releaseError,setReleaseError]=useState('')
  const [obstacles,setObstacles]=useState<any[]>(()=>structuredClone(project.settings?.obstacles||[]))
  const [room,setRoom]=useState<any>(()=>project.room||project.settings?.room||{w:6000,h:2800,d:4000})
  const [materialPrices,setMaterialPrices]=useState<Record<string,number>>(()=>({...project.settings?.materialPrices}))
  const manifests=useMemo(()=>new Map(productionManifest(analysis).map(p=>[p.code,p])),[analysis])
  const partStates=Object.fromEntries((analysis.parts||[]).map((part:any)=>{const saved=doc.value.parts?.[part.id];return [part.id,(saved?.fingerprint===partFingerprint(part)||saved?.fingerprint===legacyFingerprint(part))?saved.status:'Kutilmoqda']}))
  const [voiceText,setVoiceText]=useState(''),[listening,setListening]=useState(false)
  const parts=analysis.parts||[]
  const voiceLayout=useMemo(()=>parseLayout(voiceText),[voiceText])
  const currentOrder=existing
  function hydrate(value:any){const o=value.order;setCustomer(o?.customer||'');setPhone(o?.phone||'');setStage(o?.stage||stages[0]);setDue(o?.due||'');setNote(o?.note||'');setPrice(String(o?.price??Math.round(analysis.totals.total||0)));setSupplierMeta(value.suppliers||{})}
  useEffect(()=>{if(doc.ready)hydrate(doc.value)},[doc.ready,identity])
  useEffect(()=>{if(tab!=='floor')return;let live=true;readProductionReleases(identity).then(rows=>{if(live){const cloudRows=rows.filter(v=>v.cloudBacked);setReleases(cloudRows);setActiveRelease(cloudRows[0]?.id||'');setReleaseError('')}}).catch(e=>{if(live)setReleaseError(e.message||'Versiyalar yuklanmadi.')});return()=>{live=false}},[tab,identity])
  async function refreshBusiness(){
    if(!window.confirm('Bulutdagi so‘nggi ma’lumot yuklanadi. Saqlanmagan buyurtma yoki kontakt tahrirlari almashtiriladi. Davom etasizmi?'))return
    try{hydrate(await doc.reload());setNotice('Bulutdan yangilandi.')}catch(e:any){setNotice(e.message||'Bulutdan yangilanmadi.')}
  }
  useEffect(()=>{
    const update=()=>setOnline(navigator.onLine)
    window.addEventListener('online',update);window.addEventListener('offline',update)
    return()=>{window.removeEventListener('online',update);window.removeEventListener('offline',update)}
  },[])
  async function saveOrder(){
    const amount=Number(price)
    if(!price.trim()||!Number.isFinite(amount)||amount<0||amount>1e15){setNotice('Kelishilgan narx 0 yoki musbat son bo‘lishi kerak.');return}
    const row={...existing,jobId:project.jobId,project:project.name,customer:customer.trim(),phone:phone.trim(),stage,due,note:note.trim(),price:Math.round(amount),updatedAt:new Date().toISOString()}
    if(existing?.stage!==stage)row.stageHistory=[...(existing?.stageHistory||[]).slice(-99),{stage,at:row.updatedAt}]
    try{await doc.commit({...doc.value,order:row});setNotice('Buyurtma kartasi hisobingizga bulutda saqlandi.')}
    catch(e:any){setNotice(e.message||'Buyurtma saqlanmadi.')}
  }
  function saveQuote(){
    const body=[`MEBELLA3D · ${project.name}`,`Mijoz: ${customer||'—'}`,`Telefon: ${phone||'—'}`,`Kelishilgan: ${money(Number(price))}`,`Bosqich: ${stage}`,`Muddat: ${due||'kelishiladi'}`,note].filter(Boolean).join('\n')
    void navigator.clipboard?.writeText(body).then(()=>setNotice('Taklif matni nusxalandi.')).catch(()=>setNotice('Nusxalashga ruxsat berilmadi.'))
  }
  function saveRoom(){
    const valid=(value:number,min:number,max:number)=>Number.isFinite(value)&&value>=min&&value<=max
    if(!valid(Number(room.w),500,50000)||!valid(Number(room.h),500,50000)||!valid(Number(room.d),500,50000)){
      setNotice('Xona o‘lchamlari 500–50 000 mm oralig‘ida bo‘lishi kerak.');return
    }
    if(obstacles.length>100||obstacles.some((item:any)=>!['x','y','z'].every(k=>Number.isFinite(item[k])&&Math.abs(item[k])<=100000)||!['w','h','d'].every(k=>Number.isFinite(item[k])&&item[k]>0&&item[k]<=100000))){
      setNotice('To‘siq qiymati noto‘g‘ri. Koordinata ±100 000 mm, o‘lcham 1–100 000 mm va jami 100 tagacha bo‘lsin.');return
    }
    updateProject((p:any)=>{p.room={w:Number(room.w),h:Number(room.h),d:Number(room.d)};p.settings.obstacles=obstacles})
    setNotice('Xona va to‘siqlar o‘lchovi loyihaga saqlandi; ishlab chiqarish tekshiruvi bilan solishtiring.')
  }
  async function savePrices(){
    if(Object.values(materialPrices).some(value=>!Number.isFinite(Number(value))||Number(value)<0)){
      setNotice('Narx bo‘sh yoki manfiy bo‘lmasin. 0 so‘mni ataylab kiritish mumkin.');return
    }
    try{await doc.commit({...doc.value,suppliers:supplierMeta});updateProject((p:any)=>{p.settings.materialPrices={...materialPrices}});setNotice('Kontaktlar bulutga saqlandi. Narxlar smetaga qo‘llandi; loyihani Saqlash tugmasi bilan bulutga yozing.')}catch(e:any){setNotice(e.message||'Saqlanmadi.')}
  }
  function setSupplierField(id:string,field:string,value:string){
    setSupplierMeta(current=>({...current,[id]:{...current[id],[field]:value}}))
  }
  async function setPartStage(code:string,value:string){
    const part=parts.find((item:any)=>item.code===code)
    if(!part)return
    try{await doc.commit({...doc.value,parts:{...doc.value.parts,[part.id]:{fingerprint:partFingerprint(part),status:value}}});setNotice('Sex bosqichi bulutga saqlandi.')}
    catch(e:any){setNotice(e.message||'Sex bosqichi saqlanmadi.')}
  }
  function legacyFingerprint(part:any){return JSON.stringify([part.w,part.h,part.t,part.material,part.front,part.body,part.moduleName])}
  function partFingerprint(part:any){return JSON.stringify(manifests.get(part.code)||[part.w,part.h,part.t,part.material,part.moduleName])}
  function addObstacle(){
    if(obstacles.length>=100){setNotice('Bir loyihada 100 tagacha to‘siq kiritish mumkin.');return}
    setObstacles(rows=>[...rows,{id:crypto.randomUUID(),name:'Deraza / quvur',x:0,y:0,z:0,w:600,h:700,d:100}])
  }
  function dictate(){
    const Speech=(window as any).SpeechRecognition||(window as any).webkitSpeechRecognition
    if(!Speech){setNotice('Bu brauzerda ovozli kiritish yo‘q. Matn maydonidan foydalaning.');return}
    if(!window.confirm('Ovozli kiritishda brauzer tanish xizmati audioni qurilmadan tashqariga yuborishi mumkin. Maxfiy ma’lumotlarni aytmang. Davom etasizmi?'))return
    const recognition=new Speech();recognition.lang='uz-UZ';recognition.interimResults=false;recognition.maxAlternatives=1
    recognition.onstart=()=>setListening(true)
    recognition.onerror=()=>{setListening(false);setNotice('Mikrofon ishlamadi. Ruxsat va brauzer sozlamalarini tekshiring.')}
    recognition.onend=()=>setListening(false)
    recognition.onresult=(event:any)=>setVoiceText(event.results?.[0]?.[0]?.transcript||'')
    recognition.start()
  }
  const tabs=[['voice','Ovozli konstruktor',Mic],['order','Buyurtma',ClipboardCheck],['room','Xona o‘lchovi',Ruler],['prices','Yetkazib beruvchilar',Store],['floor','Sex oqimi',PackageCheck],['versions','Versiyalar',Cloud]] as const
  return <div className="scrim" onMouseDown={event=>{if(event.target===event.currentTarget)close()}}><section className="dialog wide business-center" role="dialog" aria-modal="true" aria-labelledby="business-title">
    <header><div><h2 id="business-title">{tr("Loyiha ish markazi")}</h2><p className="business-subtitle">{project.name} · loyiha ma’lumotlari hisobingizga saqlanadi</p></div><button type="button" onClick={close}>{tr("Yopish")}</button></header>
    <div className="business-status" role="status">{online?<Wifi size={15}/>:<WifiOff size={15}/>} {online?(doc.error||(!doc.ready?'Bulutdan yuklanmoqda…':doc.busy?'Bulutga saqlanmoqda…':doc.revision?'Hisob bilan sinxronlandi':'Mahalliy zaxira · Saqlash bulutga yozadi')):'Internet uzilgan · bulutga yozilmaydi'}</div>
    <nav className="business-tabs" aria-label="Ish markazi bo‘limlari">{tabs.map(([id,label,Icon])=><button type="button" key={id} className={tab===id?'on':''} aria-pressed={tab===id} onClick={()=>setTab(id)}><Icon size={16}/>{label}</button>)}</nav>
    <div className="dialog-body business-body">{['order','prices','floor'].includes(tab)&&!doc.ready&&<p className="rp-note">{doc.error||'Hisob ma’lumotlari yuklanmoqda…'}</p>}
      {tab==='voice'&&<>
        <p className="rp-note">Nutqni aniqlash brauzerga bog‘liq va audio tarmoqdagi xizmatga yuborilishi mumkin. Qo‘lda matn kiritish ham mumkin. Andoza tanlash qurilmada bajariladi.</p>
        <label className="form-row">Oshxona tarkibi<textarea rows={3} maxLength={1200} value={voiceText} onChange={e=>setVoiceText(e.target.value)} placeholder="Masalan: 3 metr oshxona, moyka 800, 2 ta tortmali 600, pech 600"/></label>
        <div className="rp-actions"><button type="button" className="rp-btn" onClick={dictate}><Mic size={14}/>{listening?'Tinglayapman…':'Ovozdan kiritish'}</button><span>{voiceLayout.length} ta modul topildi</span></div>
        {!!voiceLayout.length&&<div className="rp-scroll"><table className="rp-table"><thead><tr><th>{tr("Modul")}</th><th>{tr("O‘lcham")}</th><th>{tr("Qavat")}</th></tr></thead><tbody>{voiceLayout.map((item:any,i:number)=><tr key={item.id||i}><td>{item.name}</td><td>{item.w} × {item.h} × {item.d} mm</td><td>{item.category}</td></tr>)}</tbody></table></div>}
        <button type="button" className="rp-btn rp-primary" disabled={!voiceLayout.length} onClick={()=>createFromVoice(voiceLayout)}><Sparkles size={14}/>Ko‘rib chiqib yangi loyiha yaratish</button>
        <p className="business-footnote">Ovoz aniqligi brauzer, mikrofon ruxsati va til qo‘lloviga bog‘liq; loyiha faqat siz tasdiqlaganingizda yaratiladi.</p>
      </>}
      {tab==='order'&&doc.ready&&<>
        <div className="business-summary"><span>Joriy smeta<strong>{money(analysis.totals.total)}</strong></span><span>{tr("Holat")}<strong>{currentOrder?.stage||stage}</strong></span><span>{tr("Detallar")}<strong>{parts.length}</strong></span></div>
        <div className="three-fields"><label className="form-row">Mijoz nomi<input value={customer} maxLength={120} onChange={e=>setCustomer(e.target.value)} placeholder="Masalan, Aliyevlar oilasi"/></label><label className="form-row">Telefon<input type="tel" value={phone} maxLength={40} onChange={e=>setPhone(e.target.value)} placeholder="+998 …"/></label><label className="form-row">Topshirish sanasi<input type="date" value={due} onChange={e=>setDue(e.target.value)}/></label></div>
        <label className="form-row">Kelishilgan narx (so‘m)<input type="number" min="0" step="1" value={price} onChange={e=>setPrice(e.target.value)}/></label>
        <button type="button" className="rp-btn" onClick={()=>setPrice(String(Math.round(analysis.totals.total||0)))}>Joriy smeta narxini olish</button>
        {due&&stage!=='Yetkazildi'&&due<new Date().toLocaleDateString('sv-SE')&&<p role="status">Buyurtma muddati o‘tgan.</p>}
        <label className="form-row">Buyurtma bosqichi<select value={stage} onChange={e=>setStage(e.target.value)}>{stages.map(value=><option key={value}>{value}</option>)}</select></label>
        <label className="form-row">{tr("Izoh")}<textarea rows={3} maxLength={600} value={note} onChange={e=>setNote(e.target.value)} placeholder="Rang, yetkazish yoki montaj bo‘yicha kelishuvlar"/></label>
        <div className="rp-actions"><button type="button" className="rp-btn rp-primary" disabled={doc.busy||!online} onClick={saveOrder}>Buyurtmani saqlash</button><button type="button" className="rp-btn" disabled={doc.busy||!online} onClick={refreshBusiness}>Bulutdan yangilash</button><button type="button" className="rp-btn" onClick={saveQuote}><Cloud size={14}/> Taklif matnini nusxalash</button></div>
        {currentOrder?.stageHistory?.length>0&&<details><summary>Buyurtma bosqichlari tarixi</summary>{currentOrder.stageHistory.map((row:any,i:number)=><p key={i}>{row.stage} · {new Date(row.at).toLocaleString('uz-UZ')}</p>)}</details>}
        {orders.length>0&&<section className="property-set"><h3>So‘nggi buyurtmalar ({orders.length})</h3>{orders.slice(0,8).map(row=><div className="business-order-row" key={row.jobId}><span><b>{row.project}</b><small>{row.customer||'Mijoz belgilanmagan'} · {row.updatedAt?new Date(row.updatedAt).toLocaleDateString('uz-UZ'):''}</small></span><strong>{row.stage}</strong></div>)}</section>}
      </>}
      {tab==='room'&&<>
        <p className="rp-note">Har bir o‘lchovni millimetrda kiriting. Deraza, eshik, quvur va boshqa to‘siqlar xona koordinatalarida yoziladi.</p>
        <div className="three-fields">{[['w','Xona eni'],['h','Balandligi'],['d','Chuqurligi']].map(([key,label])=><label className="form-row" key={key}>{label}, mm<input type="number" min="500" max="50000" value={room[key]} onChange={e=>setRoom({...room,[key]:e.target.valueAsNumber})}/></label>)}</div>
        <div className="business-section-head"><h3>To‘siqlar</h3><button type="button" className="rp-btn" onClick={addObstacle}>+ To‘siq qo‘shish</button></div>
        {!obstacles.length&&<p className="muted">Hali to‘siq kiritilmagan.</p>}
        {obstacles.map((item,index)=><div className="business-obstacle" key={item.id||index}>
          <label className="form-row">{tr("Nomi")}<input value={item.name||''} onChange={e=>setObstacles(rows=>rows.map((row,i)=>i===index?{...row,name:e.target.value}:row))}/></label>
          {['x','y','z','w','h','d'].map(key=><label className="form-row" key={key}>{key.toUpperCase()}, mm<input type="number" value={item[key]} onChange={e=>setObstacles(rows=>rows.map((row,i)=>i===index?{...row,[key]:e.target.valueAsNumber}:row))}/></label>)}
          <button type="button" className="rp-btn" onClick={()=>setObstacles(rows=>rows.filter((_,i)=>i!==index))}>{tr("O‘chirish")}</button>
        </div>)}
        <button type="button" className="rp-btn rp-primary" onClick={saveRoom}>Xona o‘lchovlarini saqlash</button>
        <p className="business-footnote">Bu qo‘lda kiritilgan o‘lchov yordamchisi; telefon kamerasi/LiDAR avtomatik skaneri emas. Devordagi o‘lchovlarni qayta tekshiring.</p>
      </>}
      {tab==='prices'&&doc.ready&&<>
        <p className="rp-note">Har bir material uchun mahalliy yetkazib beruvchi va kelishilgan narxni kiriting. Narxlar real vaqt onlayn API’sidan olinmaydi; kiritilgan ma’lumot smetaga qo‘llanadi.</p>
        <div className="rp-scroll"><table className="rp-table"><thead><tr><th>{tr("Material")}</th><th>Yetkazib beruvchi</th><th>Telefon / havola</th><th>Narx / list</th></tr></thead><tbody>
          {(analysis.materials||[]).map((material:any)=><tr key={material.id}><td>{material.name}<small className="business-inline">{material.thickness} mm · {material.w} × {material.h}</small></td>
            <td><input aria-label={material.name+' yetkazib beruvchi'} value={supplierMeta[material.id]?.name||''} onChange={e=>setSupplierField(material.id,'name',e.target.value)} placeholder="Kompaniya nomi"/></td>
            <td><input aria-label={material.name+' aloqa'} value={supplierMeta[material.id]?.contact||''} onChange={e=>setSupplierField(material.id,'contact',e.target.value)} placeholder="Telefon yoki URL"/></td>
            <td><input aria-label={material.name+' narxi'} type="number" min="0" value={materialPrices[material.id]??material.price??0} onChange={e=>setMaterialPrices({...materialPrices,[material.id]:e.target.valueAsNumber})}/></td></tr>)}
        </tbody></table></div><button type="button" className="rp-btn rp-primary" disabled={doc.busy||!online} onClick={savePrices}>Yetkazib beruvchi va narxlarni saqlash</button>
      </>}
      {tab==='versions'&&<ProjectVersions key={identity} project={project} analysis={analysis}/>}
      {tab==='floor'&&doc.ready&&<>
        <h3>Tasdiqlangan versiyaning QR nazorati</h3>
        <p className="rp-note">Sex uchun yangi QR etiketkasi tasdiqlangan ZIP bilan birga beriladi. Ustalar telefon kamerasi bilan havolani ochib, egasining hisobida holatni belgilashi mumkin. Qoralama holati alohida saqlanadi.</p>
        {releaseError&&<p role="status">{releaseError}</p>}
        {releases.length>0?<><label className="form-row">Tasdiqlangan versiya<select value={activeRelease} onChange={e=>setActiveRelease(e.target.value)}>{releases.map(v=><option key={v.id} value={v.id}>v{v.number} · {new Date(v.at).toLocaleString('uz-UZ')}</option>)}</select></label><a className="rp-btn" href={workshopLink(location.origin,activeRelease,releases.find(v=>v.id===activeRelease)?.parts[0]?.code||'choose')} target="_blank" rel="noreferrer">Versiya sex holatlarini ochish</a></>:<p>Bulutda tasdiqlangan ZIP topilmadi. Ishlab chiqarish versiyalari bo‘limida tasdiqlang yoki zaxiralang.</p>}
        <h3>Joriy qoralama detallar holati</h3>
        <button type="button" className="rp-btn" disabled={doc.busy||!online} onClick={refreshBusiness}>Qoralama holatini bulutdan yangilash</button>
        <p className="rp-note">Har bir detalni sexdagi bosqich bilan belgilang; qoralama holatlari QR tasdiqlangan versiyasidan alohida.</p>
        <div className="rp-scroll"><table className="rp-table"><thead><tr><th>Kod / detal</th><th>{tr("O‘lcham")}</th><th>{tr("Holat")}</th></tr></thead><tbody>{parts.map((part:any)=><tr key={part.id}><td><b>{part.code}</b><small className="business-inline">{part.moduleName} / {part.name}</small></td><td>{part.w} × {part.h} × {part.t} mm</td><td><select aria-label={part.code+' ishlab chiqarish holati'} disabled={doc.busy||!online} value={partStates[part.id]||'Kutilmoqda'} onChange={e=>setPartStage(part.code,e.target.value)}>{['Kutilmoqda','Kesildi','Qirralandi','Preslandi','Yig‘ildi','Tekshirildi'].map(value=><option key={value}>{value}</option>)}</select></td></tr>)}</tbody></table></div>
      </>}
      {notice&&<p className="share-message" role="status">{notice}</p>}
    </div>
  </section></div>
}

