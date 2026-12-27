import React,{forwardRef,useImperativeHandle,useMemo,useRef} from 'react'
import {download} from '../../web/browser'

type Module={id:string;name:string;x:number;z:number;w:number;d:number;rotation?:number}
type Project={name:string;modules:Module[];room?:{w?:number;d?:number}}
export type PlanExport={save:(format:'svg'|'png'|'dxf')=>Promise<void>}

export function planGeometry(project:Project,includeRoom=true){
 const modules=(project.modules||[]).map(m=>{
  const x=Number(m.x)||0,z=Number(m.z)||0,w=Math.max(0,Number(m.w)||0),d=Math.max(0,Number(m.d)||0)
  const a=(Number(m.rotation)||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a)
  const points=[[0,0],[w,0],[w,d],[0,d]].map(([dx,dz])=>[x+dx*c+dz*s,z-dx*s+dz*c])
  return {...m,x,z,w,d,points}
 })
 const xs=modules.flatMap(m=>m.points.map(p=>p[0])),zs=modules.flatMap(m=>m.points.map(p=>p[1]))
 const minX=Math.min(0,...xs),minZ=Math.min(0,...zs)
 const maxX=Math.max(includeRoom?Number(project.room?.w)||0:0,...xs,includeRoom?3000:600),maxZ=Math.max(includeRoom?Number(project.room?.d)||0:0,...zs,includeRoom?1800:500)
 const span=Math.max(maxX-minX,maxZ-minZ,includeRoom?1800:600),pad=Math.max(includeRoom?230:100,span*.075)
 const titleSpace=includeRoom?Math.max(380,span*.12):0
 return {modules,viewBox:[minX-pad,minZ-pad-titleSpace,maxX-minX+pad*2,maxZ-minZ+pad*2+titleSpace],font:Math.max(65,span/52)}
}

export function planDxf(project:Project){
 const {modules}=planGeometry(project)
 const lines=['0','SECTION','2','ENTITIES']
 const line=(x1:number,y1:number,x2:number,y2:number)=>lines.push('0','LINE','8','MEBELLA_MODULLAR','10',String(x1),'20',String(-y1),'30','0','11',String(x2),'21',String(-y2),'31','0')
 for(const m of modules)for(let i=0;i<4;i++)line(m.points[i][0],m.points[i][1],m.points[(i+1)%4][0],m.points[(i+1)%4][1])
 lines.push('0','ENDSEC','0','EOF')
 return lines.join('\n')+'\n'
}

function Dimension({a,b,value,font}:{a:number[];b:number[];value:number;font:number}){
 const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy)||1
 const nx=dy/length,ny=-dx/length,offset=font*1.7
 const x1=a[0]+nx*offset,y1=a[1]+ny*offset,x2=b[0]+nx*offset,y2=b[1]+ny*offset
 const midX=(x1+x2)/2+nx*font*.35,midY=(y1+y2)/2+ny*font*.35
 let angle=Math.atan2(dy,dx)*180/Math.PI
 if(angle>90)angle-=180;if(angle< -90)angle+=180
 return <g fill="none" stroke="#89ddea" strokeWidth="5" pointerEvents="none">
  <line x1={x1} y1={y1} x2={x2} y2={y2}/>
  {[a,b].map((p,i)=><line key={i} x1={p[0]+nx*offset-nx*font*.25} y1={p[1]+ny*offset-ny*font*.25} x2={p[0]+nx*offset+nx*font*.25} y2={p[1]+ny*offset+ny*font*.25}/>)}
  <text x={midX} y={midY} transform={`rotate(${angle} ${midX} ${midY})`} fill="#b7f0f8" stroke="none" textAnchor="middle" fontFamily="Arial,sans-serif" fontSize={font*.85}>{value} mm</text>
 </g>
}

export const TopPlan=forwardRef<PlanExport,{project:Project;selected?:string;onSelect:(id:string)=>void;cad:boolean;onExpand:()=>void}>(function TopPlan({project,selected,onSelect,cad,onExpand},ref){
 const svg=useRef<SVGSVGElement>(null)
 const geometry=useMemo(()=>planGeometry(project,cad),[project,cad])
 const [vx,vy,vw,vh]=geometry.viewBox,fs=geometry.font
 useImperativeHandle(ref,()=>({save:async format=>{
  const name=project.name||'MEBELLA3D reja'
  if(format==='dxf'){download(name+' - yuqori reja.dxf',planDxf(project));return}
  if(!svg.current)throw Error('Chizma hali yuklanmagan.')
  const source=new XMLSerializer().serializeToString(svg.current)
  if(format==='svg'){download(name+' - yuqori reja.svg',new Blob([source],{type:'image/svg+xml;charset=utf-8'}));return}
  const url=URL.createObjectURL(new Blob([source],{type:'image/svg+xml;charset=utf-8'}))
  try{
   const image=new Image()
   await new Promise<void>((resolve,reject)=>{image.onload=()=>resolve();image.onerror=()=>reject(Error('PNG chizib bo‘lmadi.'));image.src=url})
   const canvas=document.createElement('canvas');canvas.width=1600;canvas.height=Math.max(900,Math.round(1600*vh/vw))
   canvas.getContext('2d')!.drawImage(image,0,0,canvas.width,canvas.height)
   const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('PNG saqlanmadi.')),'image/png'))
   download(name+' - yuqori reja.png',blob)
  }finally{URL.revokeObjectURL(url)}
 }}),[project,vw,vh])
 return <div className={'top-plan '+(cad?'top-plan-large':'top-plan-mini')}>
  <header className="top-plan-header"><span><b>02</b> Yuqori reja <small>· {project.modules.length} modul</small></span>{!cad&&<button type="button" onClick={onExpand} aria-label="CAD chizmani ochish">Kattalashtirish ↗</button>}</header>
  <svg ref={svg} xmlns="http://www.w3.org/2000/svg" viewBox={`${vx} ${vy} ${vw} ${vh}`} role="group" aria-label="Loyihaning yuqoridan 2D rejasi">
   <rect x={vx} y={vy} width={vw} height={vh} fill={cad?'#0b1820':'#e3e0d8'}/>
   <defs><pattern id="plan-grid" width="200" height="200" patternUnits="userSpaceOnUse"><path d="M 200 0 L 0 0 0 200" fill="none" stroke={cad?'#29404b':'#c9c5bc'} strokeWidth="3"/></pattern></defs>
   <rect x={vx} y={vy} width={vw} height={vh} fill="url(#plan-grid)"/>
   {cad&&<path d={`M 0 0 H ${project.room?.w||3000} V ${project.room?.d||1800} H 0 Z`} fill="none" stroke="#577682" strokeWidth="10"/>}
   {geometry.modules.map((m,i)=>{const points=m.points.map(p=>p.join(',')).join(' '),chosen=m.id===selected
    return <g key={m.id} tabIndex={0} role="button" onClick={()=>onSelect(m.id)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelect(m.id)}}} style={{cursor:'pointer'}} aria-label={m.name+' '+m.w+' × '+m.d+' mm'}>
     <polygon points={points} fill={cad?(chosen?'#1d5060':'#112b36'):(chosen?'#c99c58':'#857b6c')} fillOpacity={cad?.82:.74} stroke={cad?(chosen?'#a4f3fb':'#59d8e8'):(chosen?'#86551d':'#48433d')} strokeWidth={chosen?12:8}/>
     <text pointerEvents="none" x={(m.points[0][0]+m.points[2][0])/2} y={(m.points[0][1]+m.points[2][1])/2} textAnchor="middle" dominantBaseline="middle" fontFamily="Arial,sans-serif" fontSize={fs} fontWeight="700" fill={cad?'#d4faff':'#25282a'}>{i+1}</text>
     {cad&&<text pointerEvents="none" x={(m.points[0][0]+m.points[2][0])/2} y={(m.points[0][1]+m.points[2][1])/2+fs*1.05} textAnchor="middle" fontFamily="Arial,sans-serif" fontSize={fs*.69} fill="#97c5d0">{m.w} × {m.d} mm</text>}
    </g>})}
   {cad&&selected&&geometry.modules.filter(m=>m.id===selected).map(m=><g key={'dim-'+m.id}>
    <Dimension a={m.points[0]} b={m.points[1]} value={m.w} font={fs}/>
    <Dimension a={m.points[1]} b={m.points[2]} value={m.d} font={fs}/>
   </g>)}
  </svg>
  <footer>{cad?'Chizma · millimetr':'Yuqoridan ko‘rinish'} <span>mm</span></footer>
 </div>
})
