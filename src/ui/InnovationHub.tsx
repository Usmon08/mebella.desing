import {tr} from '../i18n'
import React,{useEffect,useMemo,useRef,useState} from 'react'
import {stockFitSuggestions,usageClearance,voicePlan,kitchenRoutes} from '../core/innovation.js'
import {productionReview} from '../core/productionReview.js'
import {account} from '../../web/cloud'
import {cloneTemplate,listTemplates,publishTemplate,removeTemplate,type TemplateRow} from '../store/templates'

type HubTab='stockfit'|'usage'|'market'|'voice'
const labels:Record<HubTab,string>={
  stockfit:'Qoldiqdan loyihalash',usage:'Foydalanish sinovi',
  market:'Shablonlar bozori',voice:'Ovozli konstruktor'
}
export function InnovationHub({type,project,selected,analysis,stock,scene,close,apply,onClone,onPhotoCreate}:any){
  const [tab,Tab]=useState<HubTab>(type)
  const [message,Message]=useState('')
  const [busy,Busy]=useState(false)
  const [suggestions,Suggestions]=useState<any[]|null>(null)
  const [templates,Templates]=useState<TemplateRow[]>([])
  const [query,Query]=useState('')
  const [title,Title]=useState(project.name)
  const [description,Description]=useState('')
  const [category,Category]=useState('Oshxona')
  const [rights,Rights]=useState(false)
  const [voiceText,VoiceText]=useState('')
  const [listening,Listening]=useState(false)
  const recognition=useRef<any>(null)
  const usage=useMemo(()=>tab==='usage'?usageClearance(project,analysis):[],[tab,project,analysis])
  const routes=useMemo(()=>tab==='usage'?kitchenRoutes(project):[],[tab,project])
  const voice=useMemo(()=>tab==='voice'?voicePlan(voiceText,project,selected):null,[tab,voiceText,project,selected])
  const publishIssues=useMemo(()=>tab==='market'?productionReview(project,analysis):[],[tab,project,analysis])
  const found=templates.filter(item=>(item.title+' '+item.description+' '+item.category).toLocaleLowerCase('uz-UZ')
    .includes(query.toLocaleLowerCase('uz-UZ')))
  useEffect(()=>{
    if(tab!=='market'||!account)return
    let live=true
    listTemplates().then(items=>{if(live)Templates(items)}).catch(error=>{if(live)Message(error.message)})
    return ()=>{live=false}
  },[tab])
  useEffect(()=>()=>{try{recognition.current?.stop()}catch{}},[])
  async function run(task:()=>Promise<void>){
    Busy(true);Message('')
    try{await task()}catch(error:any){Message(error?.message||'Amal bajarilmadi.')}
    finally{Busy(false)}
  }
  function toggleFronts(target:boolean){
    if(!scene)return Message('3D sahna hali tayyor emas.')
    for(const module of project.modules){
      for(const front of scene.getFronts(module.id)){
        if(Boolean(front.open)!==target)scene.toggleFront(module.id,front.key)
      }
    }
  }
  function startSpeech(){
    const Engine=(window as any).SpeechRecognition||(window as any).webkitSpeechRecognition
    if(!Engine)return Message('Bu brauzer ovozni tanimaydi. Buyruqni pastdagi maydonga yozing.')
    try{
      recognition.current?.stop()
      const listener=new Engine()
      listener.lang='uz-UZ';listener.interimResults=false;listener.maxAlternatives=1
      listener.onresult=(event:any)=>{VoiceText(String(event.results?.[0]?.[0]?.transcript||''));Listening(false)}
      listener.onerror=(event:any)=>{Listening(false);Message(event.error==='not-allowed'?'Mikrofonga ruxsat berilmadi. Matn orqali davom eting.':'Ovozni tanib bo‘lmadi. Matn orqali davom eting.')}
      listener.onend=()=>Listening(false)
      recognition.current=listener;listener.start();Listening(true);Message('')
    }catch{Listening(false);Message('Mikrofonni ishga tushirib bo‘lmadi. Buyruqni yozing.')}
  }
  return <div className="scrim" onMouseDown={event=>{if(event.target===event.currentTarget)close()}}>
    <section className="dialog innovation-dialog" role="dialog" aria-modal="true" aria-label="Aqlli vositalar">
      <header><h2>Aqlli vositalar</h2><button type="button" onClick={close}>{tr("Yopish")}</button></header>
      <div className="innovation-tabs" role="tablist" aria-label="Vositalar">
        {(Object.keys(labels) as HubTab[]).map(key=><button key={key} type="button" role="tab"
          aria-selected={tab===key} className={tab===key?'on':''} onClick={()=>{Tab(key);Message('')}}>{tr(labels[key])}</button>)}
      </div>
      <div className="dialog-body innovation-body">
        {tab==='stockfit'&&<section>
          <h3>{tr("Qoldiqdan loyihalash")}</h3>
          <p className="muted">Tanlangan pastki modul uchun eni variantlari haqiqiy ombor qoldig‘i va joriy raskroy bilan solishtiriladi. Taklif qo‘llanmaguncha loyiha o‘zgarmaydi.</p>
          <p>Omborda {stock?.pieces?.length||0} ta qoldiq · Tanlangan modul: <b>{selected?.name||'yo‘q'}</b></p>
          <button className="primary" type="button" disabled={busy||!selected||!stock?.pieces?.length}
            onClick={()=>void run(async()=>{await new Promise(resolve=>setTimeout(resolve,20));Suggestions(stockFitSuggestions(project,stock,analysis,selected))})}>
            {busy?'Hisoblanmoqda…':'Variantlarni hisoblash'}</button>
          {suggestions&&<div className="innovation-results">{suggestions.length?suggestions.map(item=><div className="innovation-result" key={item.width}>
            <span><b>{item.width} mm</b><small>{item.detail}</small><small>{item.newSheets} yangi list · {item.usedOffcuts} qoldiq</small></span>
            <button type="button" className="outline" onClick={()=>{apply({type:'resize',id:selected.id,width:item.width});close()}}>Qo‘llash</button>
          </div>):<p>Hozirgi qoldiqlar bilan foydali va to‘qnashuvsiz eni varianti topilmadi.</p>}</div>}
          <small>Natija taxminiy. Kesishdan oldin raskroy va detallarni qayta tekshiring.</small>
        </section>}
        {tab==='usage'&&<section>
          <h3>{tr("Foydalanish sinovi")}</h3>
          <p className="muted">Eshik va tortmalar oldidagi bo‘sh joy hamda mavjud eshik ochilish tekshiruvi hisoblanadi. 3D sahnada barcha fasadni ochib ko‘rishingiz mumkin.</p>
          <div className="innovation-actions"><button className="outline" type="button" onClick={()=>toggleFronts(true)}>Fasadlarni ochish</button>
            <button className="outline" type="button" onClick={()=>toggleFronts(false)}>{tr("Yopish")}</button></div>
          {routes.length>0&&<div className="innovation-routes"><b>Asosiy harakat yo‘llari</b>{routes.map(route=><span key={route.label}>{route.label}: {route.meters} m</span>)}</div>}
          <p>{usage.length?usage.length+' ta ehtimoliy to‘siq topildi.':'Tekshirilgan ochilish zonalarida to‘siq topilmadi.'}</p>
          <div className="innovation-results">{usage.map((item:any,index:number)=><div className="innovation-result" key={item.moduleId+'-'+index}>
            <span><b>{item.moduleName} · {item.type}</b><small>{item.message}</small></span>
          </div>)}</div>
          <small>Bo‘sh joy tekshiruvi taxminiy. Montajdan oldin xonadagi haqiqiy o‘lchamlarni tekshiring.</small>
        </section>}
        {tab==='market'&&<section>
          <h3>{tr("Hamjamiyat shablonlari")}</h3>
          <p className="muted">Bepul shablonni joylang yoki o‘z bulutingizga nusxa oling. Boshqalar siz joylagan loyiha tarkibini ko‘ra oladi. To‘lov va muallif ulushi hali ulanmagan.</p>
          {!account?<p>Shablonlar uchun hisobga kiring.</p>:<>
            <details className="innovation-publish"><summary>Joriy loyihani ulashish</summary>
              <label>{tr("Nomi")}<input value={title} maxLength={120} onChange={e=>Title(e.target.value)}/></label>
              <label>Tur<select value={category} onChange={e=>Category(e.target.value)}><option value="Oshxona">{tr("Oshxona")}</option><option value="Shkaf">{tr("Shkaf")}</option><option value="TV zona">{tr("TV zona")}</option><option>Boshqa</option></select></label>
              <label>Tavsif<textarea value={description} maxLength={600} rows={2} onChange={e=>Description(e.target.value)}/></label>
              <label className="innovation-rights"><input type="checkbox" checked={rights} onChange={e=>Rights(e.target.checked)}/>Bu loyiha huquqi menga tegishli va uni ommaga bepul ulashishga roziman.</label>
              <small>{publishIssues.length||analysis.unplaced.length?
                'Avval ishlab chiqarish tekshiruvidagi ogohlantirishlarni va raskroy xatolarini tuzating.':
                'Avtomatik tekshiruv o‘tdi. Bu ekspert tasdig‘i emas.'}</small>
              <button className="primary" type="button" disabled={busy||!account||!project.modules.length||
                publishIssues.length>0||analysis.unplaced.length>0||title.trim().length<3||!rights}
                onClick={()=>void run(async()=>{
                  await publishTemplate(project,title,description,category)
                  Templates(await listTemplates())
                  Message('Bepul shablon joylandi. Ekspert tasdig‘i bo‘lmaguncha “Tekshirilmagan” deb ko‘rsatiladi.')
                })}>Bepul joylash</button>
            </details>
            <label className="innovation-search">Shablon qidirish<input type="search" value={query} onChange={e=>Query(e.target.value)} placeholder="Nomi yoki turi"/></label>
            <div className="innovation-market-list">{found.map(item=><article className="innovation-template" key={item.id}>
              <div><b>{item.title}</b><small>{item.category} · {item.verified_at?'Ekspert tasdiqlagan':'Tekshirilmagan'} · {item.clone_count} nusxa</small>
                {item.description&&<p>{item.description}</p>}</div>
              <div className="innovation-actions"><button className="outline" type="button" disabled={busy} onClick={()=>void run(async()=>{
                const copy=await cloneTemplate(item.id);onClone(copy);close()
              })}>{tr("Nusxa olish")}</button>
                {item.owner_id===account.id&&<button type="button" className="outline" disabled={busy}
                  onClick={()=>void run(async()=>{await removeTemplate(item.id);Templates(await listTemplates())})}>Olib tashlash</button>}</div>
            </article>)}{!found.length&&<p>Hozircha shablon yo‘q yoki qidiruvga mos kelmadi.</p>}</div>
          </>}
        </section>}
        {tab==='voice'&&<section>
          <h3>O‘zbekcha ovozli konstruktor</h3>
          <p className="muted">Buyruq avval ko‘rib chiqish uchun chiqariladi. “Tasdiqlash” bosilmaguncha loyiha o‘zgarmaydi.</p>
          <div className="innovation-actions"><button className="outline" type="button" onClick={startSpeech}>{listening?'Tinglanmoqda…':'🎙 Ovoz bilan aytish'}</button>
            {listening&&<button className="outline" type="button" onClick={()=>recognition.current?.stop()}>{tr("To‘xtatish")}</button>}</div>
          <label>Buyruq matni<textarea value={voiceText} rows={3} maxLength={300} onChange={e=>VoiceText(e.target.value)}
            placeholder="600 mm tortma qo‘sh yoki enini 700 mm qil"/></label>
          {voiceText&&<div className="innovation-voice-preview">{voice?.error?<p role="alert">{voice.error}</p>:<>
            <b>{voice?.label}</b><button type="button" className="primary" onClick={()=>{apply(voice);close()}}>{tr("Tasdiqlash")}</button>
          </>}</div>}
          <small>Mikrofonni brauzer qo‘llab-quvvatlamasa, shu matn maydoni ishlaydi. Buyruqlar mahalliy qoidalar bilan talqin qilinadi.</small>
        </section>}

        {message&&<p role="status" className="innovation-message">{message}</p>}
      </div>
    </section>
  </div>
}
