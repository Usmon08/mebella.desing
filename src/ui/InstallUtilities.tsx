import React,{useState} from 'react'
import {utilityError,utilityPosition,utilityTypes,utilityWalls} from '../core/installationPlan.js'

export function InstallUtilities({project,room,edit,exportPdf}:any){
  const [message,Message]=useState('')
  const points=project.settings?.utilities||[]
  return <section className="room2d-card"><h3>Montaj nuqtalari</h3>
    <form onSubmit={e=>{
      e.preventDefault()
      const data=new FormData(e.currentTarget),type=String(data.get('type')),wall=String(data.get('wall'))
      const point={type,wall,id:crypto.randomUUID(),name:utilityTypes[type],offset:Number(data.get('offset')),y:Number(data.get('height'))}
      const error=utilityError(point,room)
      Message(error)
      if(!error)edit(p=>{p.settings.utilities=[...(p.settings.utilities||[]),utilityPosition(point,room)]})
    }}>
      <div className="room2d-fields">
        <label>Nuqta turi<select name="type" aria-label="Nuqta turi">{Object.entries(utilityTypes).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
        <label>Montaj devori<select name="wall" aria-label="Montaj devori">{Object.entries(utilityWalls).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
        <label>Devordan masofa, mm<input name="offset" aria-label="Montaj masofasi" type="number" min="0" defaultValue="300" required/></label>
        <label>Poldan balandlik, mm<input name="height" aria-label="Montaj balandligi" type="number" min="0" defaultValue="600" required/></label>
      </div>
      {message&&<p role="alert">{message}</p>}
      <button className="room2d-primary" disabled={points.length>=100}>Montaj nuqtasini qo‘shish</button>
    </form>
    {points.map((point:any,i:number)=><div className="room2d-result" key={point.id}>
      <span>{i+1}. {point.name} · {point.wall?point.wall+' / '+point.offset+' mm':'X '+point.x+' / Z '+point.z+' mm'} · poldan {point.y} mm</span>
      <button type="button" onClick={()=>edit(p=>{p.settings.utilities=p.settings.utilities.filter(v=>v.id!==point.id)})}>Olib tashlash</button>
    </div>)}
    <button className="room2d-primary" type="button" onClick={()=>void exportPdf()}>Montaj chizmasini PDF saqlash</button>
  </section>
}
