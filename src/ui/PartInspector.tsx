import {tr} from '../i18n'
import React from 'react'
import {ArrowLeft,Layers3,RotateCcw} from 'lucide-react'
import type {EdgeSide,Module,Part} from '../core/types'
import {partAxes,partOffset,PART_MOVEMENT_LIMIT} from '../core/partPositions.js'
import {edgeCodes,edgeSegments,edgeThicknessAt,partEdgeBands} from '../core/edgebandEngine.js'
import {BoardSizeFields,Field} from './Panels'
import {detailDimensions,DETAIL_MIN,DETAIL_MAX} from '../core/manualAssembly.js'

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
  move:(delta:PartMove|null)=>any
  resize:(delta:Partial<Record<'sx'|'sy'|'sz',number>>|null)=>any
  append:(plane:'xy'|'xz'|'zy')=>any
  removeManual:()=>any
  startVoice:()=>void
  materials:{id:string;name:string;thickness:number}[]
  changeMaterial:(id:string)=>any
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

export function PartInspector({module,parts,part,exploded,setExploded,select,move,resize,append,removeManual,startVoice,materials,changeMaterial,changeEdges,close}:PartInspectorProps) {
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
      <div className="property-set">
        <h3>Modulga detal qo‘shish</h3>
        <div className="detail-add-controls">
          <button className="outline" type="button" onClick={()=>append('xy')}>Tik</button>
          <button className="outline" type="button" onClick={()=>append('xz')}>Yotiq</button>
          <button className="outline" type="button" onClick={()=>append('zy')}>{tr("Yon")}</button>
        </div>
        <button type="button" className="outline part-reset" onClick={startVoice}>🎙 Ovozli boshqaruv</button>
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
        <div className="property-set" key={part.id+'-sizes'} aria-label="Detal o‘lchamlari">
          <h3>Erkin o‘lchamlar</h3>
          {part.role==='panel'?<BoardSizeFields part={part} resize={resize}/>:([['sx','Eni (X)'],['sy','Bo‘yi (Y)'],['sz','Chuqurligi (Z)']] as const).map(([axis,label])=><Field key={axis} label={label} value={part[axis]} min={DETAIL_MIN} max={DETAIL_MAX} step={.01} onCommit={(value:number)=>resize({[axis]:value})}/>)} 
          <label className="part-choice">Detal materiali<select aria-label="Detal materiali" value={part.material} onChange={e=>changeMaterial(e.target.value)}>{materials.map(mat=><option key={mat.id} value={mat.id}>{mat.name} · {mat.thickness} mm</option>)}</select></label>
          <small>Kesim: {part.w} × {part.h} × {part.t} mm. Boshqa detallar o‘zgarmaydi.</small>
          <button type="button" className="outline part-reset" disabled={!Object.keys(detailDimensions(module,part.id)).length} onClick={()=>resize(null)}><RotateCcw size={14}/>Andoza o‘lchamlariga qaytish</button>
          {part.manualAssembly&&<button type="button" className="outline part-reset" onClick={removeManual}>Qo‘shilgan detalni olib tashlash</button>}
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
