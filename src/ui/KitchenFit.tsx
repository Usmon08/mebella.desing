import React,{useState} from 'react'
import {collectionKitchen,kitchenTemplate} from '../store/kitchenProjects.js'
import {placementIssue} from '../scene/placement.js'

export function KitchenFit({template,room,runs,close,apply}:any){
  const source=kitchenTemplate(template)
  const [size,Size]=useState(()=>({
    width:room?.w??source?.width,height:room?.h??2850,
    depth:room?.d??Math.max(source?.leftDepth||0,source?.rightDepth||0,1950)+650,
    leftDepth:runs?.leftDepth??source?.leftDepth,rightDepth:runs?.rightDepth??source?.rightDepth
  }))
  const [locks,Locks]=useState<string[]>(['sink'])
  const [preview,Preview]=useState<ReturnType<typeof collectionKitchen>>(null),[error,ErrorText]=useState('')
  const fields=[['width','Asosiy devor eni'],['depth','Xona chuqurligi'],['height','Shift balandligi'],
    ...(source?.leftDepth?[['leftDepth','Chap qator uzunligi']]:[]),...(source?.rightDepth?[['rightDepth','O‘ng qator uzunligi']]:[])]
  function calculate(){
    Preview(null);ErrorText('')
    try{
      const result=collectionKitchen(template,{...size,locks})
      if(!result)return
      const issue=result.modules.map(m=>placementIssue(m,result.modules,result.room)).find(Boolean)
      if(issue)throw Error(issue.message)
      Preview(result)
    }catch(e:any){ErrorText(e.message||'O‘lchamni hisoblab bo‘lmadi.')}
  }
  return <div className="scrim"><section className="dialog wide" role="dialog" aria-modal="true" aria-label="Oshxonani xonaga moslash">
    <header><h2>Oshxonani xonaga moslash</h2><button onClick={close}>Yopish</button></header>
    <div className="dialog-body">
      {source?<form onSubmit={e=>{e.preventDefault();calculate()}}>
        <p>{source.name}</p>
        {fields.map(([key,label])=><label className="form-row" key={key}>{label}, mm<input aria-label={label} type="number" required step="1" min="1"
          value={Number.isFinite(size[key])?size[key]:''} onChange={e=>{Size({...size,[key]:e.target.valueAsNumber});Preview(null)}}/></label>)}
        <fieldset><legend>Devordagi joyi va eni saqlanadigan modullar</legend>
          {[['sink','Moyka'],['oven','Pech va plita'],...(source.layout===1||source.layout===4&&source.width>=3300?[['fridge','Sovutgich']]:[])].map(([key,label])=>
            <label key={key} style={{display:'block'}}><input type="checkbox" checked={locks.includes(key)}
              onChange={()=>{Locks(locks.includes(key)?locks.filter(x=>x!==key):[...locks,key]);Preview(null)}}/> {label}</label>)}
        </fieldset>
        <p className="rp-note">Hisoblash tanlangan andozadan boshlanadi. Natija alohida loyiha tabida ochiladi.</p>
        {error&&<p role="alert">{error}</p>}
        {preview&&<p role="status">{preview.room.w} × {preview.room.d} × {preview.room.h} mm · {preview.modules.length} modul</p>}
        <div className="rp-actions"><button className="rp-btn" type="submit">Mos variantni hisoblash</button>
          <button className="rp-btn rp-primary" type="button" disabled={!preview} onClick={()=>apply(preview)}>Yangi loyiha sifatida ochish</button></div>
      </form>:<p>Avval “Namunaviy loyihalar” bo‘limidan moslanadigan oshxonani oching.</p>}
    </div>
  </section></div>
}
