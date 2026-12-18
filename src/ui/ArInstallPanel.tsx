import React,{useEffect,useRef,useState} from 'react'
import {wallLength} from '../core/roomPlan2d.js'

const walls=['A','B','C','D'] as const
function onWall(module:any,wall:string,room:any){
  if(wall==='A')return Number(module.z||0)<900
  if(wall==='D')return Number(module.z||0)>room.d-900
  if(wall==='B')return Number(module.x||0)<900
  return Number(module.x||0)>room.w-900
}
export function ArInstallPanel({project}:{project:any}){
  const room=project.room||{w:6000,h:2800,d:4000},plan=project.settings?.plan2d||{}
  const [wall,Wall]=useState<typeof walls[number]>('A'),[live,Live]=useState(false),[image,Image]=useState(''),[error,ErrorText]=useState('')
  const [scale,Scale]=useState(80),[shiftX,ShiftX]=useState(0),[shiftY,ShiftY]=useState(0),[opacity,Opacity]=useState(70)
  const video=useRef<HTMLVideoElement>(null),stream=useRef<MediaStream|null>(null)
  const stop=()=>{stream.current?.getTracks().forEach(track=>track.stop());stream.current=null;if(video.current)video.current.srcObject=null;Live(false)}
  useEffect(()=>()=>{stream.current?.getTracks().forEach(track=>track.stop())},[])
  async function start(){ErrorText('');try{if(!navigator.mediaDevices?.getUserMedia)throw Error('Kamera mavjud emas. Xona suratini yuklang.');const media=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'},audio:false});stream.current=media;if(video.current){video.current.srcObject=media;await video.current.play()}Live(true)}catch(e){ErrorText(String((e as Error).message||e));stop()}}
  async function loadPhoto(file?:File){if(!file)return;if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>20*1024*1024){ErrorText('20 MB gacha rasm tanlang.');return}const reader=new FileReader();reader.onload=()=>{Image(String(reader.result||''));stop()};reader.onerror=()=>ErrorText('Suratni ochib bo‘lmadi.');reader.readAsDataURL(file)}
  const width=wallLength(wall,room,plan),modules=(project.modules||[]).filter((m:any)=>m.kind!=='countertop'&&onWall(m,wall,room))
  return <details className="room2d-card room2d-ar"><summary>Kamera orqali montaj ko‘rinishi</summary>
    <p>Telefon kamerasi yoki xona suratida mebelning old ko‘rinishini joylashtiring. Chizmani devor o‘lchamiga qarab qo‘lda moslang; bu montaj uchun yakuniy o‘lchov emas.</p>
    <div className="room2d-scan-walls" role="group" aria-label="Montaj devori">{walls.map(key=><button type="button" key={key} aria-pressed={wall===key} onClick={()=>Wall(key)}>{key} devor</button>)}</div>
    <div className="room2d-feature-actions"><button type="button" onClick={live?stop:start}>{live?'Kamerani to‘xtatish':'Kamerani ochish'}</button><label className="room2d-upload">Xona suratini yuklash<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{void loadPhoto(e.target.files?.[0]);e.target.value=''}}/></label></div>
    <div className="room2d-ar-stage"><video ref={video} playsInline muted hidden={!live}/>{!live&&image&&<img src={image} alt="Montaj qilinadigan devor"/>}{!live&&!image&&<div className="room2d-ar-placeholder">Kamerani oching yoki devor suratini yuklang</div>}
      <svg className="room2d-ar-overlay" viewBox={`0 0 ${width} ${room.h}`} style={{width:`${scale}%`,left:`calc(50% + ${shiftX}px)`,top:`calc(50% + ${shiftY}px)`,opacity:opacity/100}} aria-label={`${wall} devordagi mebel montaj ko‘rinishi`}>
        <rect x="0" y="0" width={width} height={room.h} fill="none" stroke="#ffe08a" strokeWidth="15" strokeDasharray="45 28"/>
        {modules.map((m:any)=>{const x=wall==='A'||wall==='D'?Number(m.x||0):Number(m.z||0),w=wall==='A'||wall==='D'?Number(m.w||0):Number(m.d||0),y=room.h-Number(m.y||0)-Number(m.h||0),h=Number(m.h||0),upper=Number(m.y||0)>1000;return <g key={m.id}><rect x={x} y={y} width={w} height={h} fill={upper?'#7bc2ff55':'#ffe08a55'} stroke={upper?'#47b2ff':'#ffe08a'} strokeWidth="10"/><text x={x+w/2} y={y+h/2} textAnchor="middle" fill="white" fontSize="60" fontWeight="700">{String(m.name||'Modul').slice(0,16)}</text>{upper&&[x+Math.min(80,w/4),x+w-Math.min(80,w/4)].map((dot,i)=><circle key={i} cx={dot} cy={y+Math.min(90,h/4)} r="27" fill="#ff5b50" stroke="white" strokeWidth="8"/>)}</g>})}
      </svg>
    </div>
    <div className="room2d-ar-sliders"><label>Chizma kattaligi · {scale}%<input type="range" min="25" max="160" value={scale} onChange={e=>Scale(Number(e.target.value))}/></label><label>Chap/o‘ng · {shiftX}px<input type="range" min="-300" max="300" value={shiftX} onChange={e=>ShiftX(Number(e.target.value))}/></label><label>Yuqori/past · {shiftY}px<input type="range" min="-300" max="300" value={shiftY} onChange={e=>ShiftY(Number(e.target.value))}/></label><label>Shaffoflik · {opacity}%<input type="range" min="20" max="100" value={opacity} onChange={e=>Opacity(Number(e.target.value))}/></label></div>
    <small>{modules.length} ta modul ko‘rsatilmoqda. Qizil nuqtalar osma modullar uchun taxminiy mahkamlash joylari; devor turi va furnitura bo‘yicha joyida tekshiring.</small>{error&&<p role="alert">{error}</p>}
  </details>
}

