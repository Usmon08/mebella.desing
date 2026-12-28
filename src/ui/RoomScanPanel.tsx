import React,{useEffect,useRef,useState} from 'react'
import {assistantHeaders} from '../../web/cloud'
import {scanProposals} from '../core/roomScan.js'
import {validatePlanFeature,wallLength} from '../core/roomPlan2d.js'

type Frame={wall:string;image:string}
const wallLabels={A:'A · asosiy',B:'B · chap',C:'C · o‘ng',D:'D · qarshi'}
async function photoData(source:File|HTMLVideoElement){
  let bitmap:ImageBitmap|undefined
  try{
    bitmap=source instanceof File?await createImageBitmap(source):await createImageBitmap(source)
    const scale=Math.min(1,960/Math.max(bitmap.width,bitmap.height))
    const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale))
    canvas.getContext('2d')!.drawImage(bitmap,0,0,canvas.width,canvas.height)
    return canvas.toDataURL('image/jpeg',.72)
  }finally{bitmap?.close()}
}
export function RoomScanPanel({project,edit}:{project:any;edit:(fn:(p:any)=>void)=>void}){
  const room=project.room||{w:6000,h:2800,d:4000},plan=project.settings?.plan2d||{}
  const [wall,Wall]=useState<'A'|'B'|'C'|'D'>('A'),[frames,Frames]=useState<Frame[]>([])
  const [live,Live]=useState(false),[busy,Busy]=useState(false),[message,Message]=useState(''),[error,ErrorText]=useState('')
  const [proposals,Proposals]=useState<any[]>([]),[notes,Notes]=useState<string[]>([])
  const video=useRef<HTMLVideoElement>(null),stream=useRef<MediaStream|null>(null)
  const stop=()=>{stream.current?.getTracks().forEach(track=>track.stop());stream.current=null;if(video.current)video.current.srcObject=null;Live(false)}
  useEffect(()=>()=>{stream.current?.getTracks().forEach(track=>track.stop())},[])
  async function camera(){
    ErrorText('')
    try{
      if(!navigator.mediaDevices?.getUserMedia)throw Error('Kamera mavjud emas. Surat yuklashdan foydalaning.')
      const media=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'},audio:false})
      stream.current=media;if(video.current){video.current.srcObject=media;await video.current.play()}Live(true)
    }catch(e){ErrorText(String((e as Error).message||e));stop()}
  }
  function addFrame(image:string){Frames(old=>[...old.filter(v=>v.wall!==wall),{wall,image}]);Proposals([]);Message(`${wall} devor surati saqlandi.`)}
  async function take(){if(!video.current||!video.current.videoWidth)return;try{addFrame(await photoData(video.current))}catch(e){ErrorText(String((e as Error).message||e))}}
  async function upload(file?:File){if(!file)return;ErrorText('');if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>20*1024*1024){ErrorText('20 MB gacha JPG, PNG yoki WebP suratini tanlang.');return}try{addFrame(await photoData(file))}catch(e){ErrorText(String((e as Error).message||e))}}
  async function analyze(){
    Busy(true);ErrorText('');Message('')
    try{
      const input={mode:'scan',prompt:`Xona devorlari suratlari. Xona uchun kiritilgan o‘lchamlar: A ${wallLength('A',room,plan)} mm, B ${wallLength('B',room,plan)} mm, C ${wallLength('C',room,plan)} mm, D ${wallLength('D',room,plan)} mm, shift ${room.h} mm. Buyumlarni faqat taxminiy nisbatlarda belgilang.`,images:frames,context:JSON.stringify({room,shape:plan.shape||'straight'})}
      const desktop=(window as any).studio?.assistant
      let result:any
      if(desktop)result=await desktop.ask(input)
      else{const response=await fetch('/api/assistant',{method:'POST',headers:await assistantHeaders(),body:JSON.stringify(input)});result=await response.json().catch(()=>null);if(!response.ok||!result)throw Error(result?.error||'AI xona skanini bajarmadi.')}
      const proposals=scanProposals(result.scan,room,plan)
      Proposals(proposals);Notes(Array.isArray(result.scan?.notes)?result.scan.notes.slice(0,8).map(String):[])
      Message(proposals.length?`${proposals.length} ta buyum topildi. O‘lchamlarini tekshirib, keyin saqlang.`:'Buyum topilmadi. Boshqa rakursdan suratga oling.')
    }catch(e){ErrorText(String((e as Error).message||e))}finally{Busy(false)}
  }
  function save(){
    ErrorText('');const selected=proposals.filter(v=>v.include)
    if(!selected.length)return
    if((project.settings?.obstacles?.length||0)+selected.length>100){ErrorText('Buyumlar soni 100 tadan oshmasligi kerak.');return}
    for(const item of selected){const issue=validatePlanFeature(item,room,plan);if(issue){ErrorText(`${item.name}: ${issue}`);return}}
    edit(p=>{p.settings.obstacles=[...(p.settings.obstacles||[]),...selected.map(({include,index,confidence,source,...item})=>({...item,confidence,source}))];p.settings.siteSurvey={...(p.settings.siteSurvey||{}),scanNotes:notes,updatedAt:Date.now()}})
    Proposals([]);Message(`${selected.length} ta tasdiqlangan buyum 2D chizmaga qo‘shildi.`)
  }
  const change=(id:string,key:string,value:any)=>Proposals(rows=>rows.map(row=>row.id===id?{...row,[key]:value}:row))
  return <details className="room2d-card room2d-scan"><summary>Telefon bilan xonani skanerlash</summary>
    <p>Har bir devorni alohida suratga oling. AI ko‘rinib turgan buyumlarni taxminan belgilaydi; aniq millimetrlarni joyida o‘lchab tasdiqlang.</p>
    <div className="room2d-scan-walls" role="group" aria-label="Suratga olinadigan devor">{(Object.keys(wallLabels) as Array<keyof typeof wallLabels>).map(key=><button key={key} type="button" aria-pressed={wall===key} onClick={()=>Wall(key)}>{wallLabels[key]}{frames.some(frame=>frame.wall===key)?' ✓':''}</button>)}</div>
    <video ref={video} className="room2d-camera" playsInline muted hidden={!live}/>
    <div className="room2d-feature-actions"><button type="button" onClick={live?stop:camera}>{live?'Kamerani to‘xtatish':'Kamerani ochish'}</button>{live&&<button type="button" onClick={take}>{wall} devorni suratga olish</button>}<label className="room2d-upload">Surat yuklash<input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={e=>{void upload(e.target.files?.[0]);e.target.value=''}}/></label></div>
    {!!frames.length&&<div className="room2d-frame-list">{frames.map(frame=><div key={frame.wall}><img src={frame.image} alt={`${frame.wall} devor surati`}/><button type="button" onClick={()=>Frames(rows=>rows.filter(row=>row.wall!==frame.wall))}>{frame.wall} suratni olib tashlash</button></div>)}</div>}
    <button type="button" className="room2d-primary" disabled={!frames.length||busy} onClick={analyze}>{busy?'Tahlil qilinmoqda…':'AI bilan devorlarni tahlil qilish'}</button>
    {!!proposals.length&&<div className="room2d-scan-results"><h4>Topilgan buyumlar · o‘lchamlarni tekshiring</h4>{proposals.map(item=><div key={item.id} className="room2d-scan-item"><label><input type="checkbox" checked={item.include} onChange={e=>change(item.id,'include',e.target.checked)}/>{item.wall} · {item.name} · {item.confidence}</label><div className="room2d-fields">{[['offset','Devor boshidan'],['width','Eni'],['y','Poldan'],['h','Balandligi']].map(([key,label])=><label key={key}>{label}, mm<input type="number" min="0" value={item[key]} onChange={e=>change(item.id,key,Number(e.target.value))}/></label>)}</div></div>)}<button type="button" className="room2d-primary" onClick={save}>Tasdiqlanganlarni 2D chizmaga qo‘shish</button></div>}
    {!!notes.length&&<ul>{notes.map((note,i)=><li key={i}>{note}</li>)}</ul>}{message&&<p role="status">{message}</p>}{error&&<p role="alert">{error}</p>}
  </details>
}

