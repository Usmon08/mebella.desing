import React,{useEffect,useRef,useState} from 'react'
import {cloud} from '../../web/cloud'

type Preview={project:any;summary:string;warnings:string[]}
export function AiProjectPanel({room,onCreate}:{
  room?:{w:number;h:number;d:number};onCreate:(project:any)=>void
}){
  const [available,Available]=useState<boolean|null>(null)
  const [text,Text]=useState('')
  const [audio,Audio]=useState<Blob|null>(null)
  const [recording,Recording]=useState(false)
  const [busy,Busy]=useState(false)
  const [error,ErrorMessage]=useState('')
  const [preview,PreviewResult]=useState<Preview|null>(null)
  const recorder=useRef<MediaRecorder|null>(null)
  const stream=useRef<MediaStream|null>(null)
  const timer=useRef<number|undefined>()
  useEffect(()=>{
    let live=true
    fetch('/api/voice-project',{cache:'no-store'}).then(response=>response.json())
      .then(data=>{if(live)Available(Boolean(data.available))})
      .catch(()=>{if(live)Available(false)})
    return ()=>{live=false;clearTimeout(timer.current);try{recorder.current?.stop()}catch{}
      stream.current?.getTracks().forEach(track=>track.stop())}
  },[])
  async function start(){
    ErrorMessage('');PreviewResult(null);Audio(null)
    if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==='undefined'){
      ErrorMessage('Bu brauzer yozib olishni qo‘llamaydi. Tavsifni yozing.');return
    }
    try{
      const live=await navigator.mediaDevices.getUserMedia({audio:true})
      stream.current=live
      const mime=['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus']
        .find(value=>MediaRecorder.isTypeSupported(value))
      const record=new MediaRecorder(live,mime?{mimeType:mime}:undefined)
      const chunks:BlobPart[]=[]
      record.ondataavailable=event=>{if(event.data.size)chunks.push(event.data)}
      record.onstop=()=>{
        clearTimeout(timer.current)
        live.getTracks().forEach(track=>track.stop())
        const result=new Blob(chunks,{type:record.mimeType||mime||'audio/webm'})
        if(result.size>1350000)ErrorMessage('Ovoz yozuvi juda katta. 20 soniyadan qisqaroq ayting.')
        else if(result.size<100)ErrorMessage('Ovoz yozilmadi. Qayta urinib ko‘ring.')
        else Audio(result)
        Recording(false)
      }
      recorder.current=record;record.start(500);Recording(true)
      timer.current=window.setTimeout(()=>{if(record.state==='recording')record.stop()},20000)
    }catch{Recording(false);ErrorMessage('Mikrofonga ruxsat berilmadi yoki uni ochib bo‘lmadi. Tavsifni yozing.')}
  }
  function stop(){if(recorder.current?.state==='recording')recorder.current.stop()}
  async function encode(blob:Blob){
    const bytes=new Uint8Array(await blob.arrayBuffer())
    let binary=''
    for(let index=0;index<bytes.length;index+=8192)
      binary+=String.fromCharCode(...bytes.subarray(index,index+8192))
    return btoa(binary)
  }
  async function generate(){
    ErrorMessage('');PreviewResult(null);Busy(true)
    try{
      if(!cloud)throw Error('Bulut hisobiga ulanish yo‘q.')
      const {data}=await cloud.auth.getSession()
      if(!data.session?.access_token)throw Error('Avval hisobga kiring.')
      const encoded=audio?await encode(audio):null
      const response=await fetch('/api/voice-project',{
        method:'POST',headers:{'Content-Type':'application/json',
          Authorization:'Bearer '+data.session.access_token},
        body:JSON.stringify({text:text.trim(),room,audio:audio?{
          mimeType:audio.type||'audio/webm',data:encoded
        }:null})
      })
      const result=await response.json()
      if(!response.ok)throw Error(result.error||'AI javob bermadi.')
      if(!result.project?.modules?.length)throw Error('AI loyiha yaratmadi.')
      PreviewResult(result)
    }catch(reason:any){ErrorMessage(reason?.message||'Loyihani yaratib bo‘lmadi.')}
    finally{Busy(false)}
  }
  return <section className="ai-project-panel">
    <h3>Ovozdan oshxona loyihasi</h3>
    <p className="muted">20 soniyagacha gapiring yoki tavsif yozing. AI xonani va modullarni taklif qiladi; loyihani ochishdan oldin tekshirasiz.</p>
    <p className="ai-privacy">Ovoz Google Gemini xizmatiga faqat loyiha tuzish uchun yuboriladi. Yozuv MEBELLA3D bulutiga saqlanmaydi.</p>
    {available===false&&<p role="status" className="innovation-message">Serverdagi AI kaliti hali sozlanmagan. Hozircha matnli/ovozli oddiy buyruqlar bo‘limidan foydalaning.</p>}
    <div className="innovation-actions"><button type="button" className="outline" disabled={busy||recording}
      onClick={()=>void start()}>🎙 {audio?'Qayta yozish':'Ovoz yozish'}</button>
      {recording&&<button type="button" className="outline" onClick={stop}>Yozishni tugatish</button>}
      {audio&&<span className="ai-recorded">Yozildi · {Math.round(audio.size/1024)} KB</span>}
      {recording&&<span className="ai-recorded">Yozilmoqda · ko‘pi bilan 20 soniya</span>}</div>
    <label>Tavsif (ixtiyoriy)<textarea rows={3} maxLength={1000} value={text} onChange={event=>Text(event.target.value)}
      placeholder="Masalan: 4 metrli L shaklida oshxona, moyka, pech, muzlatgich va tortmalar"/></label>
    <button className="primary" type="button" disabled={busy||recording||available===false||(!audio&&!text.trim())}
      onClick={()=>void generate()}>{busy?'AI loyiha tuzmoqda…':'AI bilan loyiha yaratish'}</button>
    {error&&<p role="alert" className="share-error">{error}</p>}
    {preview&&<div className="ai-project-preview">
      <h4>{preview.project.name}</h4><p>{preview.summary}</p>
      <p>{preview.project.room.w} × {preview.project.room.d} × {preview.project.room.h} mm · {preview.project.modules.length} modul</p>
      <div className="ai-module-list">{preview.project.modules.map((module:any)=><span key={module.id}>{module.name} · {module.w} mm</span>)}</div>
      {preview.warnings?.length>0&&<p className="share-error">{preview.warnings.join(' ')}</p>}
      <button type="button" className="primary" onClick={()=>onCreate(preview.project)}>Loyihani yangi tabda ochish</button>
    </div>}
    <small>AI taklifi ishlab chiqarish chizmasi emas. O‘lcham, raskroy va montajni tasdiqlashdan oldin tekshiring.</small>
  </section>
}
