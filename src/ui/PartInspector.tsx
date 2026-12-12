import React from 'react'
import {ArrowLeft,Layers3,RotateCcw} from 'lucide-react'
import type {EdgeSide,Module,Part} from '../core/types'
import {partAxes,partOffset,PART_MOVEMENT_LIMIT} from '../core/partPositions.js'
import {edgeCodes,edgeSegments,edgeThicknessAt,partEdgeBands} from '../core/edgebandEngine.js'
import {Field} from './Panels'

type Axis='x'|'y'|'z'
type PartMove=Partial<Record<Axis,number>>
type EdgeChanges=Partial<Record<EdgeSide,number>>|null
const sideNames:Record<EdgeSide,string>={
  top:'Yuqori',bottom:'Pastki',left:'Chap',right:'O‘ng',innerTop:'Ichki uzun',innerRight:'Ichki ko‘ndalang'
}
const bandSizes=[0,.4,.5,.8,1,1.5,2,3]

interface PartInspectorProps {
  module:Module
  parts:Part[]
  part?:Part
  exploded:boolean
  setExploded:(value:boolean)=>void
  select:(id:string)=>void
  move:(delta:PartMove|null)=>void
  changeEdges:(patch:EdgeChanges)=>void
  close:()=>void
}

function PartEdges({module,part,changeEdges}:Pick<PartInspectorProps,'module'|'changeEdges'>&{part:Part}) {
  const edited=Object.keys(partEdgeBands(module,part.id)).length>0
  return <div className="property-set part-edging" aria-label="Detal kromkasi">
    <div className="part-edge-heading">
      <h3>Kromka</h3><small>{part.edgeM.toLocaleString('uz-UZ',{maximumFractionDigits:3})} m</small>
    </div>
    <div className="part-edge-grid">
      {edgeSegments(part).map(({side}: {side:EdgeSide})=>{
        const current=edgeThicknessAt(part,side)
        const sizes=bandSizes.includes(current)?bandSizes:[...bandSizes,current].sort((a,b)=>a-b)
        return <label className="part-edge-choice" key={side}>
          <span><b>{edgeCodes[side]}</b> {sideNames[side]}</span>
          <select data-edge={edgeCodes[side]} value={current} onChange={event=>changeEdges({[side]:Number(event.target.value)})}>
            {sizes.map(value=><option key={value} value={value}>{value?value.toLocaleString('uz-UZ')+' mm':'Kromkasiz'}</option>)}
          </select>
        </label>
      })}
    </div>
    <button className="outline part-reset part-edge-reset" type="button" onClick={()=>changeEdges(null)} disabled={!edited}>
      <RotateCcw size={14}/>Andoza kromkasiga qaytarish
    </button>
  </div>
}

export function PartInspector({module,parts,part,exploded,setExploded,select,move,changeEdges,close}:PartInspectorProps) {
  const offset=part ? partOffset(module,part.id) : null
  const moved=offset && partAxes.some(axis=>offset[axis]!==0)
  return <aside className="inspect pane part-inspector">
    <div className="panel-title"><Layers3 size={19}/><h2>Detal xususiyatlari</h2></div>
    <div className="inspect-scroll">
      <div className="property-set">
        <h3>{module.name}</h3>
        <label className="part-explode">
          <input type="checkbox" checked={exploded} onChange={e=>setExploded(e.target.checked)} disabled={!parts.length}/>
          Ajratilgan ko‘rinish
        </label>
      </div>
      {part ? <>
        <div className="property-set">
          <label className="part-choice">Detal
            <select aria-label="Tahrirlanadigan detal" value={part.id} onChange={e=>select(e.target.value)}>
              {parts.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <small className="part-measure">{part.w} × {part.h} × {part.t} mm</small>
        </div>
        <PartEdges module={module} part={part} changeEdges={changeEdges}/>
        <div className="property-set" key={part.id}>
          <h3>Modulga nisbatan</h3>
          {(['x','y','z'] as Axis[]).map(axis=>{
            const origin=part[axis]-(offset?.[axis]||0)
            return <Field key={axis} label={axis.toUpperCase()} value={part[axis]} step={.01}
              min={origin-PART_MOVEMENT_LIMIT} max={origin+PART_MOVEMENT_LIMIT}
              onCommit={(value:number)=>move({[axis]:value-part[axis]})}/>
          })}
          <button type="button" className="outline part-reset part-position-reset" disabled={!moved} onClick={()=>move(null)}>
            <RotateCcw size={14}/>Andoza joyiga qaytarish
          </button>
        </div>
        <p className="part-help">Siljitish uchun detalni sahnada sudrang. X — en, Y — balandlik, Z — chuqurlik.</p>
      </> : <p className="part-help">Bu modulda siljitiladigan taxta detallari yo‘q.</p>}
    </div>
    <button type="button" className="ins-foot part-close" onClick={close}><ArrowLeft size={16}/>Modulga qaytish</button>
  </aside>
}
