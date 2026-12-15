import React,{useEffect,useMemo,useState} from 'react'
import {Cloud,ClipboardCheck,PackageCheck,Ruler,Store,Wifi,WifiOff,Mic,Sparkles} from 'lucide-react'
import {storageKey} from '../../web/cloud'
import {parseLayout} from '../store/layout'

const stages=['Taklif','Tasdiqlandi','Ishlab chiqarishda','Tayyor','Yetkazildi']
const money=(value:number)=>new Intl.NumberFormat('uz-UZ').format(Math.round(value||0))+' so‘m'
const safeRead=(key:string,fallback:any)=>{try{return JSON.parse(localStorage.getItem(storageKey(key))||'null')??fallback}catch{return fallback}}

export function BusinessCenter({project,analysis,close,updateProject,createFromVoice}:any){
  const [tab,setTab]=useState('order')
  const [online,setOnline]=useState(navigator.onLine)
  const [notice,setNotice]=useState('')
  const [orders,setOrders]=useState<any[]>(()=>safeRead('mebel3d.orders.1',[]))
  const [supplierMeta,setSupplierMeta]=useState<Record<string,any>>(()=>safeRead('mebel3d.suppliers.1',{}))
  const existing=orders.find(row=>row.jobId===project.jobId)
  const [customer,setCustomer]=useState(existing?.customer||'')
  const [phone,setPhone]=useState(existing?.phone||'')
  const [stage,setStage]=useState(existing?.stage||stages[0])
  const [due,setDue]=useState(existing?.due||'')
  const [note,setNote]=useState(existing?.note||'')
  const [obstacles,setObstacles]=useState<any[]>(()=>structuredClone(project.settings?.obstacles||[]))
  const [room,setRoom]=useState<any>(()=>project.room||project.settings?.room||{w:6000,h:2800,d:4000})
  const [materialPrices,setMaterialPrices]=useState<Record<string,number>>(()=>({...project.settings?.materialPrices}))
  const [partStates,setPartStates]=useState<Record<string,string>>(()=>safeRead('mebel3d.partFlow.1',{}))
  const [voiceText,setVoiceText]=useState(''),[listening,setListening]=useState(false)
  const parts=analysis.parts||[]
  const voiceLayout=useMemo(()=>parseLayout(voiceText),[voiceText])
  const currentOrder=useMemo(()=>orders.find(row=>row.jobId===project.jobId),[orders,project.jobId])
  useEffect(()=>{
    const update=()=>setOnline(navigator.onLine)
    window.addEventListener('online',update);window.addEventListener('offline',update)
    return()=>{window.removeEventListener('online',update);window.removeEventListener('offline',update)}
  },[])
  function setOrderRows(next:any[]){setOrders(next);localStorage.setItem(storageKey('mebel3d.orders.1'),JSON.stringify(next))}
  function saveOrder(){
    const row={jobId:project.jobId,project:project.name,customer:customer.trim(),phone:phone.trim(),stage,due,note:note.trim(),price:analysis.totals.total,updatedAt:new Date().toISOString()}
    const next=[row,...orders.filter(item=>item.jobId!==project.jobId)]
    setOrderRows(next);setNotice('Buyurtma kartasi saqlandi.')
  }
  function saveQuote(){
    const body=[`MEBELLA3D · ${project.name}`,`Mijoz: ${customer||'—'}`,`Telefon: ${phone||'—'}`,`Jami: ${money(analysis.totals.total)}`,`Bosqich: ${stage}`,`Muddat: ${due||'kelishiladi'}`,note].filter(Boolean).join('\n')
    void navigator.clipboard?.writeText(body).then(()=>setNotice('Taklif matni nusxalandi.')).catch(()=>setNotice('Nusxalashga ruxsat berilmadi.'))
  }
  function saveRoom(){
    updateProject((p:any)=>{p.room={w:Number(room.w),h:Number(room.h),d:Number(room.d)};p.settings.obstacles=obstacles})
    setNotice('Xona va to‘siqlar o‘lchovi loyihaga saqlandi; ishlab chiqarish tekshiruvi bilan solishtiring.')
  }
  function savePrices(){
    updateProject((p:any)=>{p.settings.materialPrices={...materialPrices}})
    localStorage.setItem(storageKey('mebel3d.suppliers.1'),JSON.stringify(supplierMeta))
    setNotice('Material narxlari loyiha smetasiga qo‘llandi.')
  }
  function setPartStage(code:string,value:string){
    const next={...partStates,[project.jobId+':'+code]:value}
    setPartStates(next);localStorage.setItem(storageKey('mebel3d.partFlow.1'),JSON.stringify(next))
  }
  function addObstacle(){
    setObstacles(rows=>[...rows,{id:crypto.randomUUID(),name:'Deraza / quvur',x:0,y:0,z:0,w:600,h:700,d:100}])
  }
  function dictate(){
    const Speech=(window as any).SpeechRecognition||(window as any).webkitSpeechRecognition
    if(!Speech){setNotice('Bu brauzerda ovozli kiritish yo‘q. Matn maydonidan foydalaning.');return}
    const recognition=new Speech();recognition.lang='uz-UZ';recognition.interimResults=false;recognition.maxAlternatives=1
    recognition.onstart=()=>setListening(true)
    recognition.onerror=()=>{setListening(false);setNotice('Mikrofon ishlamadi. Ruxsat va brauzer sozlamalarini tekshiring.')}
    recognition.onend=()=>setListening(false)
    recognition.onresult=(event:any)=>setVoiceText(event.results?.[0]?.[0]?.transcript||'')
    recognition.start()
  }
  const tabs=[['voice','Ovozli konstruktor',Mic],['order','Buyurtma',ClipboardCheck],['room','Xona o‘lchovi',Ruler],['prices','Yetkazib beruvchilar',Store],['floor','Sex oqimi',PackageCheck]] as const
  return <div className="scrim" onMouseDown={event=>{if(event.target===event.currentTarget)close()}}><section className="dialog wide business-center" role="dialog" aria-modal="true" aria-labelledby="business-title">
    <header><div><h2 id="business-title">Loyiha ish markazi</h2><p className="business-subtitle">{project.name} · loyiha ma’lumotlari qurilmangizda ham saqlanadi</p></div><button type="button" onClick={close}>Yopish</button></header>
    <div className="business-status" role="status">{online?<Wifi size={15}/>:<WifiOff size={15}/>} {online?'Internet bor · mahalliy avto-saqlash yoqilgan':'Internet uzilgan · mahalliy avto-saqlash davom etadi'}</div>
    <nav className="business-tabs" aria-label="Ish markazi bo‘limlari">{tabs.map(([id,label,Icon])=><button type="button" key={id} className={tab===id?'on':''} aria-pressed={tab===id} onClick={()=>setTab(id)}><Icon size={16}/>{label}</button>)}</nav>
    <div className="dialog-body business-body">
      {tab==='voice'&&<>
        <p className="rp-note">Buyruq qurilmada matnga aylantiriladi, andoza lokal ravishda tanlanadi. Natijani ko‘rib chiqibgina yangi loyiha yarating.</p>
        <label className="form-row">Oshxona tarkibi<textarea rows={3} maxLength={1200} value={voiceText} onChange={e=>setVoiceText(e.target.value)} placeholder="Masalan: 3 metr oshxona, moyka 800, 2 ta tortmali 600, pech 600"/></label>
        <div className="rp-actions"><button type="button" className="rp-btn" onClick={dictate}><Mic size={14}/>{listening?'Tinglayapman…':'Ovozdan kiritish'}</button><span>{voiceLayout.length} ta modul topildi</span></div>
        {!!voiceLayout.length&&<div className="rp-scroll"><table className="rp-table"><thead><tr><th>Modul</th><th>O‘lcham</th><th>Qavat</th></tr></thead><tbody>{voiceLayout.map((item:any,i:number)=><tr key={item.id||i}><td>{item.name}</td><td>{item.w} × {item.h} × {item.d} mm</td><td>{item.category}</td></tr>)}</tbody></table></div>}
        <button type="button" className="rp-btn rp-primary" disabled={!voiceLayout.length} onClick={()=>createFromVoice(voiceLayout)}><Sparkles size={14}/>Ko‘rib chiqib yangi loyiha yaratish</button>
        <p className="business-footnote">Ovoz aniqligi brauzer, mikrofon ruxsati va til qo‘lloviga bog‘liq; loyiha faqat siz tasdiqlaganingizda yaratiladi.</p>
      </>}
      {tab==='order'&&<>
        <div className="business-summary"><span>Joriy smeta<strong>{money(analysis.totals.total)}</strong></span><span>Holat<strong>{currentOrder?.stage||stage}</strong></span><span>Detallar<strong>{parts.length}</strong></span></div>
        <div className="three-fields"><label className="form-row">Mijoz nomi<input value={customer} maxLength={120} onChange={e=>setCustomer(e.target.value)} placeholder="Masalan, Aliyevlar oilasi"/></label><label className="form-row">Telefon<input type="tel" value={phone} maxLength={40} onChange={e=>setPhone(e.target.value)} placeholder="+998 …"/></label><label className="form-row">Topshirish sanasi<input type="date" value={due} onChange={e=>setDue(e.target.value)}/></label></div>
        <label className="form-row">Buyurtma bosqichi<select value={stage} onChange={e=>setStage(e.target.value)}>{stages.map(value=><option key={value}>{value}</option>)}</select></label>
        <label className="form-row">Izoh<textarea rows={3} maxLength={600} value={note} onChange={e=>setNote(e.target.value)} placeholder="Rang, yetkazish yoki montaj bo‘yicha kelishuvlar"/></label>
        <div className="rp-actions"><button type="button" className="rp-btn rp-primary" onClick={saveOrder}>Buyurtmani saqlash</button><button type="button" className="rp-btn" onClick={saveQuote}><Cloud size={14}/> Taklif matnini nusxalash</button></div>
        {orders.length>0&&<section className="property-set"><h3>So‘nggi buyurtmalar ({orders.length})</h3>{orders.slice(0,8).map(row=><div className="business-order-row" key={row.jobId}><span><b>{row.project}</b><small>{row.customer||'Mijoz belgilanmagan'} · {row.updatedAt?new Date(row.updatedAt).toLocaleDateString('uz-UZ'):''}</small></span><strong>{row.stage}</strong></div>)}</section>}
      </>}
      {tab==='room'&&<>
        <p className="rp-note">Har bir o‘lchovni millimetrda kiriting. Deraza, eshik, quvur va boshqa to‘siqlar xona koordinatalarida yoziladi.</p>
        <div className="three-fields">{[['w','Xona eni'],['h','Balandligi'],['d','Chuqurligi']].map(([key,label])=><label className="form-row" key={key}>{label}, mm<input type="number" min="500" max="50000" value={room[key]} onChange={e=>setRoom({...room,[key]:e.target.valueAsNumber})}/></label>)}</div>
        <div className="business-section-head"><h3>To‘siqlar</h3><button type="button" className="rp-btn" onClick={addObstacle}>+ To‘siq qo‘shish</button></div>
        {!obstacles.length&&<p className="muted">Hali to‘siq kiritilmagan.</p>}
        {obstacles.map((item,index)=><div className="business-obstacle" key={item.id||index}>
          <label className="form-row">Nomi<input value={item.name||''} onChange={e=>setObstacles(rows=>rows.map((row,i)=>i===index?{...row,name:e.target.value}:row))}/></label>
          {['x','y','z','w','h','d'].map(key=><label className="form-row" key={key}>{key.toUpperCase()}, mm<input type="number" value={item[key]} onChange={e=>setObstacles(rows=>rows.map((row,i)=>i===index?{...row,[key]:e.target.valueAsNumber}:row))}/></label>)}
          <button type="button" className="rp-btn" onClick={()=>setObstacles(rows=>rows.filter((_,i)=>i!==index))}>O‘chirish</button>
        </div>)}
        <button type="button" className="rp-btn rp-primary" onClick={saveRoom}>Xona o‘lchovlarini saqlash</button>
        <p className="business-footnote">Bu qo‘lda kiritilgan o‘lchov yordamchisi; telefon kamerasi/LiDAR avtomatik skaneri emas. Devordagi o‘lchovlarni qayta tekshiring.</p>
      </>}
      {tab==='prices'&&<>
        <p className="rp-note">Har bir material uchun mahalliy yetkazib beruvchi va kelishilgan narxni kiriting. Narxlar real vaqt onlayn API’sidan olinmaydi; kiritilgan ma’lumot smetaga qo‘llanadi.</p>
        <div className="rp-scroll"><table className="rp-table"><thead><tr><th>Material</th><th>Yetkazib beruvchi</th><th>Telefon / havola</th><th>Narx / list</th></tr></thead><tbody>
          {(analysis.materials||[]).map((material:any)=><tr key={material.id}><td>{material.name}<small className="business-inline">{material.thickness} mm · {material.w} × {material.h}</small></td>
            <td><input aria-label={material.name+' yetkazib beruvchi'} value={supplierMeta[material.id]?.name||''} onChange={e=>setSupplierMeta({...supplierMeta,[material.id]:{...supplierMeta[material.id],name:e.target.value}})} placeholder="Kompaniya nomi"/></td>
            <td><input aria-label={material.name+' aloqa'} value={supplierMeta[material.id]?.contact||''} onChange={e=>setSupplierMeta({...supplierMeta,[material.id]:{...supplierMeta[material.id],contact:e.target.value}})} placeholder="Telefon yoki URL"/></td>
            <td><input aria-label={material.name+' narxi'} type="number" min="0" value={materialPrices[material.id]??material.price??0} onChange={e=>setMaterialPrices({...materialPrices,[material.id]:e.target.valueAsNumber})}/></td></tr>)}
        </tbody></table></div><button type="button" className="rp-btn rp-primary" onClick={savePrices}>Yetkazib beruvchi va narxlarni saqlash</button>
      </>}
      {tab==='floor'&&<>
        <p className="rp-note">Har bir detalni sexdagi bosqich bilan belgilang. QR yorliqlar alohida PDF sifatida mavjud; bu panel hozircha bitta brauzer hisobidagi ish holatini saqlaydi.</p>
        <div className="rp-scroll"><table className="rp-table"><thead><tr><th>Kod / detal</th><th>O‘lcham</th><th>Holat</th></tr></thead><tbody>{parts.map((part:any)=><tr key={part.id}><td><b>{part.code}</b><small className="business-inline">{part.moduleName} / {part.name}</small></td><td>{part.w} × {part.h} × {part.t} mm</td><td><select aria-label={part.code+' ishlab chiqarish holati'} value={partStates[project.jobId+':'+part.code]||'Kutilmoqda'} onChange={e=>setPartStage(part.code,e.target.value)}>{['Kutilmoqda','Kesildi','Qirralandi','Preslandi','Yig‘ildi','Tekshirildi'].map(value=><option key={value}>{value}</option>)}</select></td></tr>)}</tbody></table></div>
      </>}
      {notice&&<p className="share-message" role="status">{notice}</p>}
    </div>
  </section></div>
}

