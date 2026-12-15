import React,{useEffect,useRef,useState} from 'react'
import {ImagePlus,Sparkles,ArrowRight,LoaderCircle} from 'lucide-react'
import {cloud} from '../../web/cloud'
import {buildPhotoProject} from '../store/photoProject'

const MAX_IMAGE_BYTES=1250000

async function compressPhoto(file:File){
  if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw new Error('JPG, PNG yoki WebP surat tanlang.')
  if(file.size>12*1024*1024)throw new Error('Surat 12 MB dan kichik bo‘lsin.')
  const bitmap=await createImageBitmap(file)
  try{
    let scale=Math.min(1,1400/Math.max(bitmap.width,bitmap.height))
    let quality=.78
    for(let attempt=0;attempt<7;attempt++){
      const canvas=document.createElement('canvas')
      canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale))
      const context=canvas.getContext('2d')
      if(!context)throw new Error('Suratni tayyorlab bo‘lmadi. Boshqa suratni sinab ko‘ring.')
      context.drawImage(bitmap,0,0,canvas.width,canvas.height)
      const data=canvas.toDataURL('image/jpeg',quality)
      if(Math.ceil((data.length-data.indexOf(',')-1)*.75)<=MAX_IMAGE_BYTES)return data
      if(quality>.54)quality-=.08
      else scale*=.78
    }
  }finally{bitmap.close()}
  throw new Error('Suratni kichraytirib bo‘lmadi. Boshqa suratni tanlang.')
}

export function PhotoAiPanel({onCreate}: {onCreate:(project:any)=>boolean|void}){
  const [image,Image]=useState('')
  const [fileName,FileName]=useState('')
  const [wallWidth,WallWidth]=useState(3000)
  const [status,Status]=useState('Oshxona suratini tanlang va devorning ma’lum enini kiriting.')
  const [error,ErrorText]=useState('')
  const [draft,Draft]=useState<any>(null)
  const [busy,Busy]=useState(false)
  const request=useRef<AbortController|null>(null)
  useEffect(()=>()=>request.current?.abort(),[])

  async function selectImage(file?:File){
    request.current?.abort();Image('');Draft(null);ErrorText('');FileName('')
    if(!file)return
    try{
      const compressed=await compressPhoto(file)
      Image(compressed);FileName(file.name)
      Status('Surat tayyor. AI ko‘rinib turgan shkaflarni aniqlab, tahrirlanadigan 3D qoralama tuzadi.')
    }catch(reason:any){Status('Surat tayyorlanmadi.');ErrorText(reason?.message||'Suratni ochib bo‘lmadi.')}
  }

  async function analyze(){
    if(!image||!Number.isInteger(wallWidth)||wallWidth<1800||wallWidth>6000){ErrorText('Surat va 1800–6000 mm oralig‘idagi devor enini kiriting.');return}
    if(!cloud){ErrorText('Hisob xizmati sozlanmagan.');return}
    const controller=new AbortController();request.current?.abort();request.current=controller
    Busy(true);ErrorText('');Draft(null);Status('Surat AI tomonidan ko‘rilmoqda…')
    const timeout=window.setTimeout(()=>controller.abort(),50000)
    try{
      const {data,error}=await cloud.auth.getSession()
      if(error||!data.session?.access_token)throw new Error('Sessiya topilmadi. Qayta kiring.')
      const response=await fetch('/api/photo-to-project',{
        method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${data.session.access_token}`},
        body:JSON.stringify({image,wallWidth}),signal:controller.signal
      })
      const payload=await response.json().catch(()=>({}))
      if(!response.ok)throw new Error(String(payload.error||'Surat tahlili bajarilmadi.'))
      const project=buildPhotoProject(payload.draft,wallWidth)
      if(!project.modules.length)throw new Error('AI 3D modul tuza olmadi. Oshxonani old tomondan aniqroq suratga olib qayta urinib ko‘ring.')
      Draft(project)
      Status(`${project.modules.length} ta 3D modul tayyor · ${payload.model||'AI'}. Konstruktor ochilmoqda…`)
      if(onCreate(project)===false)throw new Error('3D loyiha konstruktor ichida ochilmadi. Qayta urinib ko‘ring.')
    }catch(reason:any){
      if(reason?.name==='AbortError')ErrorText('Tahlil vaqti tugadi. Kichikroq surat bilan qayta urinib ko‘ring.')
      else ErrorText(reason?.message||'Surat tahlili bajarilmadi.')
      Status('Loyiha qoralamasi tayyorlanmadi.')
    }finally{window.clearTimeout(timeout);if(request.current===controller)request.current=null;Busy(false)}
  }

  function create(){
    if(!draft?.modules?.length){ErrorText('Avval suratni tahlil qilib, 3D qoralama oling.');return}
    const created=onCreate(draft)
    if(created===false)ErrorText('3D loyiha ochilmadi. Qayta urinib ko‘ring.')
  }

  return <section className="photo-ai-panel">
    <div className="photo-ai-heading"><span><ImagePlus size={17}/></span><div><h3>Suratdan 3D oshxona</h3><p>Suratdagi ko‘rinadigan shkaflar konstruktorda modullarga aylanadi.</p></div></div>
    <label className="photo-ai-file">Oshxona surati
      <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={event=>void selectImage(event.target.files?.[0])}/>
      <small>{fileName||'JPG, PNG yoki WebP · 12 MB gacha'}</small>
    </label>
    {image&&<img className="photo-ai-preview" src={image} alt="AI tahlili uchun tanlangan oshxona surati"/>}
    <label className="form-row photo-ai-width">Suratdagi asosiy devor eni, mm
      <input type="number" min="1800" max="6000" step="10" value={wallWidth} disabled={busy} onChange={event=>{WallWidth(event.target.valueAsNumber);Draft(null)}}/>
    </label>
    <button type="button" className="rp-btn rp-primary photo-ai-analyze" disabled={!image||busy} onClick={()=>void analyze()}>
      {busy?<LoaderCircle size={15} className="photo-ai-spin"/>:<Sparkles size={15}/>}{busy?'Surat tahlil qilinmoqda…':'Suratni ko‘rib 3D qoralama yaratish'}
    </button>
    <p role="status" className="photo-ai-status">{status}</p>
    {error&&<p role="alert" className="share-error">{error}</p>}
    {draft&&<div className="photo-ai-result">
      <b>{draft.modules.length} ta modul 3D loyihaga tayyor</b>
      <p>{draft.observation}</p>
      <div className="photo-ai-module-list">{draft.modules.slice(0,10).map((module:any)=><span key={module.id}>{module.name}<small>{module.w} × {module.h} × {module.d} mm</small></span>)}{draft.modules.length>10&&<small>yana {draft.modules.length-10} ta modul</small>}</div>
      <button type="button" className="rp-btn rp-primary" onClick={create}>Konstruktor ichida ochish <ArrowRight size={15}/></button>
    </div>}
    <small className="photo-ai-privacy">Surat kichraytirilib tahlil uchun OpenAI’ga yuboriladi; MEBELLA3D uni saqlamaydi. Bitta suratdan o‘lchamlar aniq chiqmaydi — loyiha qoralama bo‘ladi, o‘lchovlarni konstruktor ichida tekshiring. Foydalanish AI tokeni/limiti bilan hisoblanadi.</small>
  </section>
}

