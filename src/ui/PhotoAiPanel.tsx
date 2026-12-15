import React,{useEffect,useRef,useState} from 'react'
import {photoProject} from '../core/photoPlan.js'
import {download} from '../../web/browser'
import {cloud} from '../../web/cloud'

export function PhotoAiPanel({onCreate}: {onCreate:(project:any)=>void}){
  const [image,Image]=useState('')
  const [width,Width]=useState(3000)
  const [status,Status]=useState('Surat tanlang va devor uzunligini kiriting.')
  const [result,Result]=useState('')
  const [draft,Draft]=useState<any>(null)
  const [busy,Busy]=useState(false)
  const request=useRef<AbortController|null>(null)
  const requestedWidth=useRef(width)
  useEffect(()=>()=>request.current?.abort(),[])

  async function selectImage(file?:File){
    request.current?.abort();Image('');Result('');Draft(null)
    if(!file)return
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>4*1024*1024){Status('JPG, PNG yoki WebP tanlang (4 MB gacha).');return}
    try{
      const bitmap=await createImageBitmap(file)
      const scale=Math.min(1,768/Math.max(bitmap.width,bitmap.height))
      const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale))
      canvas.getContext('2d')?.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close()
      Image(canvas.toDataURL('image/jpeg',.78));Status('Surat tayyor. Tahlilni boshlang.')
    }catch{Status('Suratni ochib bo‘lmadi. Boshqa fayl tanlang.')}
  }

  async function analyze(){
    if(!image||!Number.isInteger(width)||width<1800||width>6000){Status('Surat va 1800–6000 mm oralig‘idagi devor uzunligini kiriting.');return}
    requestedWidth.current=width;Busy(true);Result('');Draft(null);Status('Surat GPT‑6 Luna bilan tahlil qilinmoqda…')
    const controller=new AbortController();request.current=controller
    try{
      if(!cloud)throw Error('Hisob xizmati sozlanmagan.')
      const {data,error}=await cloud.auth.getSession()
      if(error||!data.session?.access_token)throw Error('Avval hisobingizga kiring.')
      const response=await fetch('/api/photo-analyze',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${data.session.access_token}`},body:JSON.stringify({image}),signal:controller.signal})
      const payload=await response.json().catch(()=>({}))
      if(!response.ok)throw Error(String(payload.error||'Tahlil bajarilmadi.'))
      const text=String(payload.text||'').trim();Result(text)
      const project=photoProject(text,requestedWidth.current)
      if(!project){Status('Aniq natija chiqmadi. Boshqa surat bilan urinib ko‘ring.');return}
      Draft(project);Status(`Qoralama tayyor (${payload.model||'OpenAI'}). O‘lchamlarni tekshiring.`)
    }catch(error:any){if(error?.name!=='AbortError')Status(error?.message||'Tahlil bajarilmadi.')}
    finally{if(request.current===controller)request.current=null;Busy(false)}
  }

  return <section className="photo-ai-panel">
    <h3>Suratdan oshxona loyihasi · GPT‑6 Luna</h3>
    <p className="muted">Model suratda aniq ko‘ringan jihozlarni aniqlab, tahrirlanadigan qoralama tuzadi. Haqiqiy o‘lchamni kiriting.</p>
    <label>Oshxona surati (JPG, PNG, WebP; 4 MB gacha)<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={event=>void selectImage(event.target.files?.[0])}/></label>
    {image&&<img className="photo-ai-preview" src={image} alt="Tanlangan oshxona surati"/>}
    <label>Devor uzunligi, mm<input type="number" min="1800" max="6000" step="10" value={width} disabled={busy} onChange={event=>{Width(Number(event.target.value));Draft(null)}}/></label>
    <button type="button" className="primary" disabled={!image||busy} onClick={()=>void analyze()}>{busy?'Tahlil qilinmoqda…':'GPT‑6 Luna bilan tahlil qilish'}</button>
    <p role="status" className="photo-ai-status">{status}</p>
    {result&&<div className="photo-ai-result"><b>Ko‘rinib turgan jihozlar</b><pre>{result}</pre></div>}
    {draft&&<div className="photo-ai-result"><b>{draft.modules.length} ta taxminiy modul</b><p>Bu qoralama. Loyiha ochilgach, joylashuv, xona va raskroyni tekshiring.</p><div className="innovation-actions"><button type="button" className="primary" onClick={()=>onCreate(draft)}>Loyihani ochish</button><button type="button" className="outline" onClick={()=>download('suratdan-qoralama.m3d',JSON.stringify(draft,null,2))}>.m3d yuklab olish</button></div></div>}
    <small>Kichraytirilgan surat OpenAI API’ga yuboriladi. API ishlatish tarif bo‘yicha hisoblanadi. Model o‘lchamlarni suratdan kafolatlamaydi.</small>
  </section>
}

