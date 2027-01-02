import React,{useState} from 'react'
import {compareFacadeMaterials} from '../core/facadeComparison.js'
import {money} from '../store/project'

const types=['MDF','Akril','LDSP']
export function FacadeComparison({project,analysis,stock,close}:any){
  const catalogs=types.map(type=>analysis.materials.filter((material:any)=>material.type===type))
  const [chosen,Choose]=useState(()=>catalogs.map(list=>list[0]?.id||''))
  const [rows,Rows]=useState<ReturnType<typeof compareFacadeMaterials>|null>(null)
  return <div className="scrim"><section className="dialog wide" role="dialog" aria-modal="true" aria-label="Fasad narxlarini solishtirish">
    <header><h2>Fasad narxlarini solishtirish</h2><button onClick={close}>Yopish</button></header>
    <div className="dialog-body">
      <p>Joriy smeta {money(analysis.totals.total)}. Har variant loyiha sozlamalari va ombordagi qoldiqlar asosida hisoblanadi.</p>
      {types.map((type,i)=><label className="form-row" key={type}>{type}<select aria-label={type} value={chosen[i]} onChange={e=>{
        Choose(chosen.map((v,j)=>j===i?e.target.value:v));Rows(null)
      }}>{catalogs[i].map((m:any)=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label>)}
      <button className="rp-btn rp-primary" disabled={chosen.some(x=>!x)} onClick={()=>Rows(compareFacadeMaterials(project,analysis,stock,chosen))}>Uchta variantni hisoblash</button>
      {rows?.length===0&&<p role="status">Loyihada hisoblanadigan fasad yo‘q.</p>}
      {!!rows?.length&&<div className="rp-scroll"><table className="rp-table"><thead><tr>
        {['Material','Fasadlar','Fasadli yangi list','Jami yangi list','Sig‘magan detal','Jami narx','Joriy narxdan farqi'].map(label=><th key={label}>{label}</th>)}
      </tr></thead><tbody>{rows.map((row,i)=><tr key={row.material}>
        <th>{types[i]} · {catalogs[i].find((m:any)=>m.id===row.material)?.name}</th>
        <td>{row.facades}</td><td>{row.facadeSheets}</td><td>{row.sheets}</td><td>{row.unplaced}</td>
        <td>{money(row.total)}</td><td>{row.difference>0?'+':''}{money(row.difference)}</td>
      </tr>)}</tbody></table></div>}
      <p className="rp-note">Qo‘lda material biriktirilgan detallarda o‘sha material hisobga olinadi. Sig‘magan detallar bo‘lsa, variant narxi to‘liq bo‘lmaydi.</p>
    </div>
  </section></div>
}
