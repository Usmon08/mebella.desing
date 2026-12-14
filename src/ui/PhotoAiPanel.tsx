import React,{useEffect,useRef,useState} from 'react'
import {photoProject} from '../core/photoPlan.js'
import {download} from '../../web/browser'

export function PhotoAiPanel({onCreate}: {onCreate:(project:any)=>void}){
  const [image,Image]=useState('')
  const [width,Width]=useState(3000)
  const [status,Status]=useState('Surat tanlang. WebGPU qo‘llaydigan brauzer kerak.')
  const [result,Result]=useState('')
  const [draft,Draft]=useState<any>(null)
  const [busy,Busy]=useState(false)
  const worker=useRef<Worker|null>(null)
  const requestedWidth=useRef(width)
  useEffect(()=>()=>{worker.current?.terminate();worker.current=null},[])
  async function selectImage(file?:File){
    Image('');Result('');Draft(null)
    if(!file)return
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>4*1024*1024){
      Status('JPG, PNG yoki WebP tanlang (4 MB gacha).');return
    }
    try{
      const bitmap=await createImageBitmap(file)
      const scale=Math.min(1,768/Math.max(bitmap.width,bitmap.height))
      const canvas=document.createElement('canvas')
      canvas.width=Math.round(bitmap.width*scale)
      canvas.height=Math.round(bitmap.height*scale)
      canvas.getContext('2d')?.drawImage(bitmap,0,0,canvas.width,canvas.height)
      bitmap.close()
      Image(canvas.toDataURL('image/jpeg',.82))
      Status('Surat tayyor. Modelni ishga tushiring.')
    }catch{Status('Suratni ochib bo‘lmadi. Boshqa fayl tanlang.')}
  }
  function analyze(){
    if(!image||!Number.isInteger(width)||width<1800||width>6000){
      Status('Devor uzunligini 1800–6000 mm oralig‘ida kiriting.');return
    }
    if(!(navigator as any).gpu){
      Status('WebGPU topilmadi. Yangilangan Chrome yoki Edge brauzerida sinang.');return
    }
    requestedWidth.current=width
    Busy(true);Result('');Draft(null)
    Status('Model yuklanmoqda. Birinchi safar bir necha daqiqa olishi mumkin…')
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
          if(data.type!=='result')return
          const text=String(data.text||'').trim()
          const project=photoProject(text,requestedWidth.current)
          Result(text)
          if(!project){
            Status('Model aniq natija qaytarmadi. Boshqa surat tanlang yoki qayta sinang.')
            return
          }
          Draft(project)
          Status('Qoralama tayyor. Ochgandan keyin o‘lchamlarni tekshiring.')
        }
      }catch{Status('WebGPU ishchisini boshlashning iloji bo‘lmadi.');Busy(false);return}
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
    <button type="button" className="primary" disabled={!image||busy} onClick={analyze}>
      {busy?'Tahlil qilinmoqda…':'Suratni tahlil qilish'}
    </button>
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
    <small>Surat serverimizga yuborilmaydi. Model kodi va fayllari Hugging Face hamda jsDelivr’dan brauzerga yuklanadi. WebGPU bo‘lmagan qurilmada ishlamaydi.</small>
  </section>
}
