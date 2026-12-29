import React,{useEffect,useRef,useState} from 'react'
type Axis='w'|'h'|'d'
type Request={id:string;axis:Axis;seq:number}|null
const fields:Axis[]=['w','h','d']
const labels={w:'Eni',h:'Balandligi',d:'Chuqurligi'}
export function SceneQuickDimensions({module,request,commit,consume}:{module:any;request:Request;commit:(id:string,patch:any)=>boolean;consume:()=>void}){
 const [open,setOpen]=useState(false),[draft,setDraft]=useState<Record<Axis,string>>({w:String(module.w),h:String(module.h),d:String(module.d)})
 const [error,setError]=useState('')
 const inputs=useRef<Partial<Record<Axis,HTMLInputElement|null>>>({})
 const reset=()=>{setDraft({w:String(module.w),h:String(module.h),d:String(module.d)});setError('')}
 useEffect(reset,[module.id,module.w,module.h,module.d])
 useEffect(()=>{if(request?.id===module.id){setOpen(true);setError('')}},[request,module.id])
 useEffect(()=>{if(open&&request?.id===module.id){inputs.current[request.axis]?.focus();inputs.current[request.axis]?.select();consume()}},[open,request,module.id])
 const apply=(e:React.FormEvent)=>{
   e.preventDefault()
   const patch:Partial<Record<Axis,number>>={}
   for(const axis of fields){
     const value=Number(draft[axis])
     const min=axis==='w'?(module.kind==='panel'?10:50):axis==='h'?10:module.kind==='panel'?3:5
     const max=axis==='d'?(module.kind==='panel'?80:6000):10000
     if(!draft[axis].trim()||!Number.isFinite(value)||value<min||value>max){setError((axis==='d'&&module.kind==='panel'?'Qalinligi':labels[axis])+': '+min+'–'+max+' mm kiriting.');return}
     if(Math.round(value)!==module[axis])patch[axis]=Math.round(value)
   }
   if(Object.keys(patch).length&&!commit(module.id,patch)){setError('O‘lcham sig‘maydi. Modulni siljiting yoki kichikroq qiymat kiriting.');return}
   setOpen(false);setError('')
 }
 return <div className="scene-quick-dimensions" onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();reset();setOpen(false)}}}>
 {!open?<button type="button" className="quick-dim-trigger" aria-label="3D tezkor o‘lchamlar" title="Tanlangan modul o‘lchamini shu yerda tahrirlash" onClick={()=>{reset();setOpen(true)}}>{module.w}×{module.h}×{module.d} <small>mm ✎</small></button>:
 <form className="quick-dim-editor" aria-label="3D o‘lcham tahriri" onSubmit={apply} noValidate>
   <header><b>Modul o‘lchami (mm)</b><button type="button" aria-label="3D o‘lchamni yopish" onClick={()=>{reset();setOpen(false)}}>✕</button></header>
   <div className="quick-dim-fields">{fields.map(axis=><label key={axis}>{axis==='d'&&module.kind==='panel'?'Qalinligi':labels[axis]}<input ref={el=>{inputs.current[axis]=el}} aria-label={'3D '+(axis==='d'&&module.kind==='panel'?'Qalinligi':labels[axis])} type="number" inputMode="numeric" step="1" value={draft[axis]} onChange={e=>{setDraft(v=>({...v,[axis]:e.target.value}));setError('')}}/></label>)}</div>
   {error&&<p role="alert">{error}</p>}
   <button className="quick-dim-apply" type="submit">Qo‘llash</button>
 </form>}
 </div>
}
