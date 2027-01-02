import React,{useState} from 'react'
import {installationChecks} from '../scene/installation.js'

export function OpeningCheck({scene,project,close,highlight}:any){
  const [rows,Rows]=useState<ReturnType<typeof installationChecks>|null>(null),[busy,Busy]=useState(false)
  return <div className="scrim"><section className="dialog wide" role="dialog" aria-modal="true" aria-label="Eshik va tortma ochilishini tekshirish">
    <header><h2>Eshik va tortma ochilishini tekshirish</h2><button onClick={close}>Yopish</button></header>
    <div className="dialog-body">
      <p>Devorlar, shkaflar va ochilayotgan fasadlar orasidagi kesishuvni tekshiradi. Harakat 61 holatda hisoblanadi.</p>
      <div className="rp-actions">
        <button className="rp-btn rp-primary" disabled={!scene||busy||!project.modules.length} onClick={()=>{
          Busy(true)
          setTimeout(()=>{try{Rows(installationChecks(scene,project))}finally{Busy(false)}},0)
        }}>{busy?'Tekshirilmoqda…':'Ochilishni tekshirish'}</button>
        {!!rows?.length&&<button className="rp-btn" onClick={()=>highlight(rows)}>Hammasini 3D’da belgilash</button>}
      </div>
      {rows&&<p role="status">{rows.length?rows.length+' ta ehtimoliy to‘qnashuv':'Tekshirilgan harakatlarda to‘qnashuv topilmadi.'}</p>}
      {rows?.map((row,i)=><section className="property-set" key={i}>
        <h3>{row.module} · {row.front}</h3><p>To‘siq: {row.obstacle}</p>
        <button className="rp-btn" onClick={()=>highlight([row],row.id)}>3D’da ko‘rsatish</button>
      </section>)}
    </div>
  </section></div>
}
