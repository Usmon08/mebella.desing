import {tr} from '../i18n'
import React,{useState,useEffect,useLayoutEffect} from 'react'
import {installationChecks,showChecks} from '../scene/installation.js'
export function InstallPanel({project,scene,edit,close}){
 const [results,R]=useState(null),[hit,H]=useState(null)
 useEffect(()=>{R(null);H(null)},[project])
 useLayoutEffect(()=>scene?showChecks(scene,project,hit):undefined,[scene,project,hit])
 const list=project.settings.obstacles||[]
 const survey=project.settings.siteSurvey||{}
 const wall=survey.wall||{}
 const saveSurvey=(field,value)=>edit(p=>{p.settings.siteSurvey={...(p.settings.siteSurvey||{}),wall:{...(p.settings.siteSurvey?.wall||{}),[field]:value},updatedAt:Date.now()}})
 const widthValues=['floor','middle','ceiling'].map(k=>Number(wall[k])).filter(v=>v>0)
 const narrowest=widthValues.length?Math.min(...widthValues):0
 const cabinetWidth=project.modules.filter(m=>m.kind!=='countertop').reduce((sum,m)=>sum+(Number(m.w)||0),0)
 return <aside className="workshop-panel workshop-form"><button className="outline" onClick={close}>{tr("Yopish")}</button><h2>Montaj tekshiruvi</h2>
 <h3>Joyida o‘lchash dalolatnomasi</h3>
 <p>Devor enini pol, o‘rta va shift balandligida o‘lchang. Diagonallar qiyshiqlikni aniqlashga yordam beradi. Millimetrda kiriting.</p>
 <div className="work-fields">{[['floor','Pol yonida'],['middle','O‘rtada'],['ceiling','Shift yonida'],['diagonalA','Diagonal 1'],['diagonalB','Diagonal 2']].map(([key,label])=><label key={key}>{label}<input aria-label={label} type="number" min="0" max="100000" value={wall[key]??''} onChange={e=>saveSurvey(key,e.target.value===''?'':Number(e.target.value))}/></label>)}</div>
 <label>O‘lchagan usta<input value={survey.measuredBy||''} maxLength={80} onChange={e=>edit(p=>{p.settings.siteSurvey={...(p.settings.siteSurvey||{}),measuredBy:e.target.value,updatedAt:Date.now()}})}/></label>
 <label>Izoh va kommunikatsiyalar<textarea value={survey.notes||''} maxLength={1000} onChange={e=>edit(p=>{p.settings.siteSurvey={...(p.settings.siteSurvey||{}),notes:e.target.value,updatedAt:Date.now()}})} placeholder="Suv, gaz, elektr, ventilyatsiya va montaj cheklovlari"/></label>
 {narrowest>0&&<p role="status">Eng tor o‘lchov: {narrowest} mm. {cabinetWidth>narrowest?'Modullar jami eni bundan katta; joylashuvni tekshiring.':'Modullar jami eni: '+cabinetWidth+' mm.'} {Number(wall.diagonalA)>0&&Number(wall.diagonalB)>0?'Diagonallar farqi: '+Math.abs(wall.diagonalA-wall.diagonalB)+' mm.':''}</p>}
 <p>To‘siqning boshlanish nuqtasi va o‘lchamlarini millimetrda kiriting. X — o‘ngga, Y — yuqoriga, Z — oldinga.</p>
 <form onSubmit={e=>{e.preventDefault();const data=new FormData(e.currentTarget),o={id:crypto.randomUUID(),name:data.get('name')};for(const k of ['x','y','z','w','h','d'])o[k]=Number(data.get(k));edit(p=>{p.settings.obstacles=[...(p.settings.obstacles||[]),o]})}}>
 <label>To‘siq nomi<input name="name" required maxLength={80} defaultValue="Quvur"/></label>
 <div className="work-fields">{[['x','X',0],['y','Y',0],['z','Z',600],['w','Eni',50],['h','Balandligi',700],['d','Chuqurligi',50]].map(([k,n,v],i)=><label key={k}>{n}<input name={k} type="number" defaultValue={v} min={i<3?-100000:1} max={100000} required/></label>)}</div>
 <button disabled={list.length>=100}>To‘siq qo‘shish</button></form>
 {list.map(o=><p key={o.id}>{o.name} · {o.w} × {o.h} × {o.d} mm <button onClick={()=>edit(p=>p.settings.obstacles=p.settings.obstacles.filter(v=>v.id!==o.id))}>Olib tashlash</button></p>)}
 <button className="primary" onClick={()=>{const rows=installationChecks(scene,project);R(rows);H(rows[0]||null)}}>Ochilishni tekshirish</button>
 {results&&<div role="status"><h3>{results.length} ta ehtimoliy to‘qnashuv</h3>{results.map((r,i)=><button key={i} className={'check-row '+(hit===r?'on':'')} onClick={()=>{H(r);scene.focusModule(r.id)}}>{r.module} · {r.front} → {r.obstacle}</button>)}<p>Tekshiruv to‘rtburchak hajmlar va ochilish yo‘lidagi 61 holat bo‘yicha bajarildi.</p></div>}</aside>
}

