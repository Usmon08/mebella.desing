import {tr} from '../i18n'
import React,{useEffect,useRef,useState} from 'react'
import {flushSync} from 'react-dom'
import {Mic,MicOff,X,Settings2,ChevronDown} from 'lucide-react'
import {planLiveCommands} from '../core/liveVoice.js'
import {DEFAULT_VOICE_MODEL,validPersonalKey,translateVoice,transcribeVoice} from '../core/openRouterVoice.js'
import {startVoiceCapture} from '../core/voiceCapture.js'
type Props={module?:any;part?:any;execute:(action:any)=>string;close:()=>void;otherAI?:()=>void;transcribe?:(audio:Uint8Array,mime:string)=>Promise<string>}
const sleep=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms))
const normalized=(text:string)=>text.toLowerCase().replace(/[’‘ʼʻ]/g,"'").replace(/[,]/g,' ').replace(/\s+/g,' ').trim().replace(/[.!?]+$/,'')
export function VoiceWorkshop({module,part,execute,close,otherAI}:Props){
 const [running,setRunning]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('Mikrofonni yoqing. Buyruqlarni birin-ketin ayting.'),[heard,setHeard]=useState(''),[steps,setSteps]=useState<string[]>([]),[settings,setSettings]=useState(false),[connected,setConnected]=useState(false),[mode,setMode]=useState<'browser'|'router'>('browser'),[model,setModel]=useState(DEFAULT_VOICE_MODEL),[pending,setPending]=useState<string[]>([]),[expanded,setExpanded]=useState(true)
 const key=useRef(''),keyInput=useRef<HTMLInputElement>(null),listener=useRef<any>(null),stopAudio=useRef<null|(()=>void)>(null),controller=useRef<AbortController|null>(null),live=useRef(false),generation=useRef(0),active=useRef(true),restart=useRef<any>(null),ttl=useRef<any>(null),count=useRef(0),queue=useRef(Promise.resolve()),queued=useRef(0),latest=useRef(execute),waiting=useRef<any[]|null>(null),busyRef=useRef(false),lastError=useRef('')
 latest.current=execute
 useEffect(()=>{active.current=true;const hide=()=>{if(document.hidden&&live.current)stop('Sahifa yopiq: mikrofon to‘xtatildi.')};document.addEventListener('visibilitychange',hide);return ()=>{document.removeEventListener('visibilitychange',hide);active.current=false;cleanup();key.current='';waiting.current=null}},[])
 function cleanup(){live.current=false;generation.current++;clearTimeout(restart.current);clearTimeout(ttl.current);controller.current?.abort();controller.current=null;try{listener.current?.abort()}catch{}listener.current=null;stopAudio.current?.();stopAudio.current=null;queue.current=Promise.resolve();queued.current=0;busyRef.current=false;waiting.current=null}
 function stop(text='Mikrofon to‘xtatildi.'){cleanup();if(active.current){setRunning(false);setBusy(false);setPending([]);setMessage(text)}}
 const isCurrent=(id:number)=>live.current&&active.current&&generation.current===id
 const say=(text:string)=>{setSteps(prev=>[text,...prev].slice(0,6));setMessage(text)}
 function connect(){const value=keyInput.current?.value.trim()||'';if(!validPersonalKey(value)){setMessage('OpenRouter sk-or-v1-… kalitini kiriting.');return}key.current=value;if(keyInput.current)keyInput.current.value='';setConnected(true);setSettings(false);setMessage('Shaxsiy kalit seansga ulandi. Faqat siz boshlagan API so‘rovlari hisoblanadi.')}
 function disconnect(){key.current='';setConnected(false);setMode('browser');if(keyInput.current)keyInput.current.value='';setMessage('OpenRouter kaliti seansdan o‘chirildi.')}
 async function apiCall<T>(fn:(signal:AbortSignal)=>Promise<T>){
   const ac=new AbortController();controller.current=ac;const timeout=setTimeout(()=>ac.abort(),30000)
   try{return await fn(ac.signal)}finally{clearTimeout(timeout);if(controller.current===ac)controller.current=null}
 }
 async function perform(items:any[],id:number){
   for(let n=0;n<items.length;n++){
     if(!isCurrent(id))return
     const item=items[n];if(item.kind==='stop'){stop();return}
     setMessage('Amal '+(n+1)+'/'+items.length+' bajarilmoqda…')
     let result='';flushSync(()=>{result=latest.current(item)})
     if(!isCurrent(id))return
     say(result)
     // Give the real 3D scene time to render every completed operation, and let
     // React commit the latest project before running the next instruction.
     await sleep(620)
   }
 }
 async function consume(raw:string,id:number){
   if(!isCurrent(id))return
   const text=raw.trim();if(!text)return;setHeard(text)
   const phrase=normalized(text)
   if(/^(to'xtat|stop|yetarli|tinglashni to'xtat)$/.test(phrase)){stop();return}
   busyRef.current=true;setBusy(true);lastError.current=''
   try{
    if(waiting.current){
      const plan=waiting.current
      waiting.current=null;setPending([])
      if(/^(ha|ha bajar|bajar|tasdiqlayman|tasdiqla|ha tasdiqlayman)$/.test(phrase)){await perform(plan,id);return}
      if(/^(yo'q|bekor qil|rad et)$/.test(phrase)){say('AI rejasi bekor qilindi.');return}
      // A new command replaces the tentative one; never apply it silently.
    }
    let plan:any[]
    try{plan=planLiveCommands(text)}
    catch(local:any){
      const explanation=String(local?.message||'Buyruq tushunilmadi.')
      // Never convert an implausibly small explicit size into a plausible one.
      if(!key.current||explanation.startsWith('Modul eni ')||explanation.includes('alohida nomlab'))throw local
      setMessage('OpenRouter buyruqni tushunmoqda…')
      const translated=await apiCall(signal=>translateVoice(key.current,model,text,signal))
      if(!isCurrent(id))return
      waiting.current=translated.actions;setExpanded(true);setPending(translated.commands);say('AI rejasi tayyor. To‘g‘ri bo‘lsa «Ha, bajar» deng.');return
    }
    await perform(plan,id)
   }catch(error:any){if(isCurrent(id)){lastError.current=error?.message||'Buyruq bajarilmadi.';say(lastError.current);if(mode==='router'&&/kaliti yaroqsiz|krediti tugagan|ruxsat bermadi|limiti/.test(lastError.current))stop(lastError.current)}}
   finally{if(isCurrent(id)){busyRef.current=false;setBusy(false)}}
 }
 function enqueue(raw:string,id:number){
   if(!isCurrent(id))return Promise.resolve()
   if(/^(to'xtat|stop|yetarli|tinglashni to'xtat)$/.test(normalized(raw))){stop();return Promise.resolve()}
   if(queued.current>=8){setMessage('Navbat to‘la. Bajarilishini kuting.');return Promise.resolve()}
   queued.current++
   const work=queue.current.then(()=>consume(raw,id)).catch(()=>{}).finally(()=>{if(isCurrent(id))queued.current=Math.max(0,queued.current-1)})
   queue.current=work;return work
 }
 function browserListen(id:number){
   if(!isCurrent(id))return
   const Engine=(window as any).SpeechRecognition||(window as any).webkitSpeechRecognition
   if(!Engine){stop('Bu brauzer ovoz tanishni qo‘llamaydi. Chrome/Edge yoki OpenRouter mikrofon rejimini tanlang.');return}
   try{
     const recognition=new Engine();listener.current=recognition
     recognition.lang='uz-UZ';recognition.interimResults=true;recognition.continuous=true;recognition.maxAlternatives=1
     let last=-1
     recognition.onresult=(event:any)=>{
       if(!isCurrent(id))return
       for(let i=event.resultIndex??0;i<event.results.length;i++){
         const result=event.results[i],text=String(result?.[0]?.transcript||'').trim()
         if(!text)continue
         if(result.isFinal===false)setHeard(text)
         else if(i>last){last=i;void enqueue(text,id)}
       }
     }
     recognition.onerror=(event:any)=>{if(!isCurrent(id))return;if(event.error==='no-speech'||event.error==='aborted')return;stop(event.error==='not-allowed'?'Mikrofonga ruxsat bering.':'Brauzer ovoz tanimadi. OpenRouter mikrofon rejimini sinang.')}
     recognition.onend=()=>{if(isCurrent(id)){listener.current=null;restart.current=setTimeout(()=>browserListen(id),350)}}
     recognition.start();if(!busyRef.current)setMessage('Tinglayapman…')
   }catch{stop('Mikrofonni yoqib bo‘lmadi.')}
 }
 async function start(){
   if(live.current)return
   if(mode==='router'&&!key.current){setSettings(true);setMessage('OpenRouter kalitini kiriting.');return}
   if(mode==='browser'&&!(window as any).SpeechRecognition&&!(window as any).webkitSpeechRecognition){setSettings(true);setMessage('Bu qurilmada brauzer ovoz tanishi yo‘q. OpenRouter mikrofonini tanlang.');return}
   const id=++generation.current;live.current=true;count.current=0;queue.current=Promise.resolve();queued.current=0;setRunning(true);setSteps([]);setHeard('');setExpanded(!window.matchMedia('(max-width:820px)').matches);lastError.current='';setMessage('Mikrofonga ruxsat so‘ralmoqda…')
   ttl.current=setTimeout(()=>{if(isCurrent(id))stop('10 daqiqalik ovozli seans tugadi. Davom etish uchun mikrofonni yoqing.')},10*60*1000)
   if(mode==='browser'){browserListen(id);return}
   try{
    const end=await startVoiceCapture(async audio=>{
      if(!isCurrent(id))return
      if(++count.current>60){stop('60 ta ovoz segmenti chegarasi. Yangi seans boshlang.');return}
      try{const text=await apiCall(signal=>transcribeVoice(key.current,audio,signal));if(isCurrent(id))await enqueue(text,id)}
      catch(e:any){if(isCurrent(id)){lastError.current=e?.message||'Ovoz tanilmadi.';say(lastError.current);if(/kaliti yaroqsiz|krediti tugagan|ruxsat bermadi|limiti/.test(lastError.current))stop(lastError.current)}}
    },state=>{if(isCurrent(id)&&!busyRef.current&&!lastError.current&&!waiting.current)setMessage(state)},()=>isCurrent(id))
    if(isCurrent(id))stopAudio.current=end;else end()
   }catch(error:any){if(isCurrent(id))stop(error?.message||'Mikrofonni ochib bo‘lmadi.')}
 }
 return <aside className={'live-voice '+(expanded?'':'live-voice-min')} aria-label="Jonli ovozli AI Usta">
   <header><div className="live-voice-brand"><span className={'live-voice-dot '+(running?'on':'')}/><b>AI Usta · Jonli</b></div><button type="button" aria-label={tr("Ovoz sozlamalari")} disabled={running} onClick={()=>{setSettings(!settings);setExpanded(true)}}><Settings2 size={16}/></button><button type="button" aria-label="Panelni ixchamlash" onClick={()=>setExpanded(!expanded)}><ChevronDown size={16}/></button><button type="button" aria-label="Ovozli AI Ustani yopish" onClick={()=>{stop();close()}}><X size={17}/></button></header>
   <div className="live-voice-content">
   <div className="live-voice-controls"><button type="button" className={running?'live-stop primary':'primary'} onClick={running?()=>stop():start}>{running?<><MicOff size={17}/> {tr("To‘xtatish")}</>:<><Mic size={17}/> {tr("Boshlash")}</>}</button><span>{running?(busy?'Bajarmoqda':'Tinglash yoqilgan'):mode==='router'?'OpenRouter':'Brauzer ovozi'}</span></div>
   <p className="live-voice-status" role="status">{message}</p>
   {expanded&&<>
    <small className="voice-target">{module?module.name:'Modul tanlanmagan'}{part?' / '+part.name:''}</small>
    {heard&&<p className="live-voice-heard"><b>Eshitildi:</b> {heard}</p>}
    {pending.length>0&&<div className="live-voice-plan"><b>AI rejasi — ovoz bilan tasdiqlang</b><ol>{pending.map((q,i)=><li key={i}>{q}</li>)}</ol><small>«Ha, bajar» yoki «Bekor qil» deng.</small></div>}
    {settings&&<div className="live-voice-settings"><label>Ovozni tanish<select value={mode} disabled={running} onChange={e=>setMode(e.target.value as any)}><option value="browser">Brauzer (bepul mahalliy buyruqlar)</option><option value="router">OpenRouter mikrofon (API krediti)</option></select></label>
     <label>OpenRouter modeli<input aria-label="OpenRouter model nomi" value={model} onChange={e=>setModel(e.target.value)} disabled={running}/></label>
     <label>Shaxsiy, limitli API kaliti<input ref={keyInput} type="password" autoComplete="off" spellCheck={false} placeholder={connected?'Kalit seansda ulangan':'sk-or-v1-…'} aria-label="OpenRouter API kaliti" disabled={running}/></label>
     <div className="live-voice-controls"><button className="outline" disabled={running} onClick={connect}>Kalitni ulash</button>{connected&&<button className="outline" disabled={running} onClick={disconnect}>Uzish</button>}</div>
     <small>Kalit faqat joriy seans xotirasida; OpenRouter'ga bevosita yuboriladi, saqlanmaydi. API rejimida ovoz segmentlari va tushunarsiz buyruqlar pullik bo‘lishi mumkin. Limitli shaxsiy kalit ishlating.</small>
    </div>}
    {steps.length>0?<ol className="live-voice-history" aria-label="Bajarilgan amallar">{steps.map((s,i)=><li key={i}>{s}</li>)}</ol>:<div className="live-voice-example"><small>Sinab ko‘ring:</small><br/>«Yangi loyiha och»<br/>«800 mm moyka qo‘y»<br/>«Undan keyin to‘rtta tortmali 700 mm shkaf qo‘y»</div>}
    <small>3D sahna ochiq qoladi. «Orqaga qaytar» yoki «To‘xtat» deng.</small>
    {otherAI&&!running&&<button type="button" className="outline live-other" onClick={otherAI}>{tr("Boshqa AI vositalari")}</button>}
   </>}
   </div>
 </aside>
}
