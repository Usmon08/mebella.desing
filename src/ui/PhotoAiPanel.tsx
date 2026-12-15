import React,{useEffect,useRef,useState} from 'react'
import {photoProject} from '../core/photoPlan.js'
import {download} from '../../web/browser'
import {cloud} from '../../web/cloud'

export function PhotoAiPanel({onCreate}: {onCreate:(project:any)=>void}){
  const [image,Image]=useState('')
  const [width,Width]=useState(3000)
  const [status,Status]=useState('Surat tanlang. Bulutli tahlil uchun WebGPU kerak emas.')
  const [result,Result]=useState('')
  const [draft,Draft]=useState<any>(null)
  const [busy,Busy]=useState(false)
  const worker=useRef<Worker|null>(null)
  const request=useRef<AbortController|null>(null)
  const requestedWidth=useRef(width)
  useEffect(()=>()=>{request.current?.abort();worker.current?.terminate();worker.current=null},[])

  async function selectImage(file?:File){
    request.current?.abort()
    Image('');Result('');Draft(null)
    if(!file)return
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>4*1024*1024){
      Status('JPG, PNG yoki WebP tanlang (4 MB gacha).');return
    }
    try{
      const bitmap=await createImageBitmap(file)
      const scale=Math.min(1,768/Math.max(bitmap.width,bitmap.height))
      const canvas=document.createElement('canvas')
      canvas.width=Math.max(1,Math.round(bitmap.width*scale))
      canvas.height=Math.max(1,Math.round(bitmap.height*scale))
      canvas.getContext('2d')?.drawImage(bitmap,0,0,canvas.width,canvas.height)
      bitmap.close()
      Image(canvas.toDataURL('image/jpeg',.78))
      Status('Surat tayyor. Tahlilni boshlang.')
    }catch{Status('Suratni ochib bo‘lmadi. Boshqa fayl tanlang.')}
  }

  function validInput(){
    if(image&&Number.isInteger(width)&&width>=1800&&width<=6000)return true
    Status('Surat va 1800–6000 mm oralig‘idagi devor uzunligini kiriting.')
    return false
  }

  function finish(text:string){
    const project=photoProject(text,requestedWidth.current)
    Result(text)
    if(!project){Status('Model aniq natija qaytarmadi. Boshqa surat tanlang yoki qayta sinang.');return}
    Draft(project)
    Status('Qoralama tayyor. Ochgandan keyin o‘lchamlarni tekshiring.')
  }

  async function analyzeCloud(){
    if(!validInput())return
    requestedWidth.current=width
    Busy(true);Result('');Draft(null)
    Status('Surat bulutda tahlil qilinmoqda…')
    const controller=new AbortController()
    request.current=controller
    try{
      if(!cloud)throw Error('Hisob xizmati sozlanmagan.')
      const {data,error}=await cloud.auth.getSession()
      if(error||!data.session?.access_token)throw Error('Avval qayta hisobingizga kiring.')
      const response=await fetch('/api/photo-analyze',{
        method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${data.session.access_token}`},
        body:JSON.stringify({image}),signal:controller.signal
      })
      const payload=await response.json().catch(()=>({}))
      if(!response.ok)throw Error(String(payload.error||'Tahlil bajarilmadi.'))
      finish(String(payload.text||'').trim())
    }catch(error:any){
      if(error?.name!=='AbortError')Status(error?.message||'Tahlil bajarilmadi.')
    }finally{if(request.current===controller)request.current=null;Busy(false)}
  }

  function analyzeLocal(){
    if(!validInput())return
    if(!(navigator as any).gpu){Status('Bu qurilmada WebGPU yo‘q. Bulutli tahlilni tanlang.');return}
    requestedWidth.current=width
    Busy(true);Result('');Draft(null)
    Status('Mahalliy model yuklanmoqda. Birinchi safar bir necha daqiqa olishi mumkin…')
    if(!worker.current){
      try{
        const next=new Worker('/assets/photo-ai-worker.js',{type:'module'})
        worker.current=next
        next.onerror=()=>{
          Status('Model kodini yuklab bo‘lmadi. Internetni tekshiring.')
          Busy(false);next.terminate();worker.current=null
        }
        next.onmessage=(event:MessageEvent<any>)=>{
          const data=event.data||{}
          if(data.type==='progress'){Status(String(data.message||'Model ishlayapti…'));return}
          Busy(false)
          if(data.type==='error'){Status('Tahlil bajarilmadi: '+String(data.message||'noma’lum xato'));return}
          if(data.type==='result')finish(String(data.text||'').trim())
        }
      }catch{Status('Mahalliy modelni boshlashning iloji bo‘lmadi.');Busy(false);return}
    }
    worker.current.postMessage({type:'analyze',image})
  }

  return <section className="photo-ai-panel">
    <h3>Suratdan oshxona loyihasi · sinov</h3>
    <p className="muted">Model suratdagi jihozlarni taxminan aniqlaydi. Devorning haqiqiy uzunligini kiriting; tayyor loyiha yangi tabda ochiladi.</p>
    <label>Oshxona surati (JPG, PNG, WebP; 4 MB gacha)
      <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy}
        onChange={event=>void selectImage(event.target.files?.[0])}/>
    </label>
    {image&&<img className="photo-ai-preview" src={image} alt="Tanlangan oshxona surati"/>}
    <label>Devorning o‘lchangan uzunligi, mm
      <input type="number" min="1800" max="6000" step="10" value={width} disabled={busy}
        onChange={event=>{Width(Number(event.target.value));Draft(null)}}/>
    </label>
    <div className="innovation-actions">
      <button type="button" className="primary" disabled={!image||busy} onClick={()=>void analyzeCloud()}>
        {busy?'Tahlil qilinmoqda…':'Bulutda tahlil qilish'}</button>
      <button type="button" className="outline" disabled={!image||busy||!(navigator as any).gpu} onClick={analyzeLocal}>
        Mahalliy WebGPU modeli</button>
    </div>
    <p role="status" className="photo-ai-status">{status}</p>
    {result&&<div className="photo-ai-result"><b>Model natijasi</b><pre>{result}</pre></div>}
    {draft&&<div className="photo-ai-result">
      <b>{draft.modules.length} ta taxminiy modul</b>
      <p>Joylashuv va modul turlari qoralama. Loyiha ochilgach, xona, kommunikatsiya, montaj va raskroyni tekshiring.</p>
      <div className="innovation-actions">
        <button type="button" className="primary" onClick={()=>onCreate(draft)}>Loyihani ochish</button>
        <button type="button" className="outline" onClick={()=>download('suratdan-qoralama.m3d',JSON.stringify(draft,null,2))}>.m3d yuklab olish</button>
      </div>
    </div>}
    <small>Bulutli tahlilda kichraytirilgan surat Cloudflare’ga yuboriladi. Mahalliy WebGPU rejimida surat brauzerda tahlil qilinadi. Har ikkisi faqat taxminiy loyiha yaratadi.</small>
  </section>
}

