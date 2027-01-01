// Seller downloads are editable geometry drafts, never an existing customer's job.
import {customerSnapshot} from '../share/snapshot.js'
import {catalog,materials,effectiveCatalog} from './catalog.js'
import {cloneGroup} from './workshopPro.js'
import {partsForModule,isAppliance} from './parametricEngine.js'
import {placementSetIssue,defaultRoom} from '../scene/placement.js'
import {parseProject} from '../store/project.ts'
const kinds=new Set([...catalog.map(x=>x.kind),'panel','custom'])
const idPattern=/^(?:namuna-[1-3]|[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/
export const validSellerModelId=id=>typeof id==='string'&&idPattern.test(id)
const materialFields=['type','color','thickness','w','h','grain']
function safeSource(raw){
 if(!raw||typeof raw!=='object'||!Array.isArray(raw.modules)||!raw.modules.length||raw.modules.length>500||
  raw.modules.some(m=>!m||typeof m.id!=='string'||!m.id||m.id.length>160||!kinds.has(m.kind)||!['w','h','d'].every(k=>Number.isFinite(m[k])&&m[k]>0&&m[k]<=15000)||['x','y','z','rotation'].some(k=>m[k]!=null&&(!Number.isFinite(m[k])||Math.abs(m[k])>100000)))||
  new Set(raw.modules.map(m=>m.id)).size!==raw.modules.length)throw Error('Seller modeli noto‘g‘ri yoki bu konstruktor andozasiga mos emas.')
 const clean=customerSnapshot(raw)
 clean.modules=clean.modules.map((m,i)=>({...m,name:'Modul '+(i+1)}))
 clean.settings={...clean.settings,lowerCabinetLayout:1,sinkFrontWorktopLayout:1}
 return parseProject(JSON.stringify(clean))
}
function partShape(module,project){
 const parts=partsForModule(module,project)
 if(!isAppliance(module)&&(!parts.length||parts.some(p=>!['w','h','t','sx','sy','sz'].every(k=>Number.isFinite(p[k])&&p[k]>0))))throw Error('Model detallari noto‘g‘ri. Katalog andozasi mosligini tekshiring.')
 return JSON.stringify(parts.map(p=>[p.role,p.plane,p.w,p.h,p.t,p.x,p.y,p.z,p.sx,p.sy,p.sz,p.material,p.outline,p.cutouts,p.edges]))
}
function bounds(group){
 const points=group.flatMap(m=>{
  const angle=(m.rotation||0)*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle)
  return [[0,0],[m.w,0],[0,m.d],[m.w,m.d]].map(([x,z])=>[m.x+x*c+z*s,m.z+z*c-x*s])
 })
 if(!points.length)return {minX:0,maxX:0,minZ:0,maxZ:0}
 return {minX:Math.min(...points.map(p=>p[0])),maxX:Math.max(...points.map(p=>p[0])),minZ:Math.min(...points.map(p=>p[1])),maxZ:Math.max(...points.map(p=>p[1]))}
}
function stockDefinitions(source,target){
 const dest=effectiveCatalog(materials,target.materials||[]),prior=structuredClone(target.materials||[])
 for(const row of source.materials||[]){
  if(typeof row.id!=='string'||!row.id||row.id.length>100||['__proto__','constructor','prototype'].includes(row.id))throw Error('Material identifikatori noto‘g‘ri.')
  const known=dest.get(row.id)
  if(known){
   if(materialFields.some(k=>row[k]!==undefined&&row[k]!==known[k]))throw Error('Seller materialining o‘lchami yoki rangi joriy loyiha katalogidan farq qiladi. Yangi loyiha sifatida oching.')
  }else{
   if(!['thickness','w','h'].every(k=>Number.isFinite(row[k])&&row[k]>0))throw Error('Seller materialini avval katalogda sozlang.')
   prior.push({...row,name:row.id,price:0})
  }
 }
 return prior
}
export function readSellerModel(raw){
 const source=safeSource(raw)
 for(const module of source.modules)partShape(module,source)
 return source
}
export function freshSellerProject(raw){
 const source=readSellerModel(raw)
 const prior=source.modules
 source.modules=cloneGroup(prior)
 if(source.settings.worktop){
  const before=prior.findIndex(m=>m.id===source.settings.worktop.moduleId)
  if(before>=0){
   const old=prior[before].id,id=source.modules[before].id,c=source.settings.worktop
   c.moduleId=id;if(typeof c.partId==='string'&&c.partId.startsWith(old+'/'))c.partId=id+c.partId.slice(old.length)
  }else delete source.settings.worktop
 }
 // parseProject generated a fresh job ID; no order, finance or inventory ownership follows.
 return source
}
export function insertSellerModel(raw,target){
 const source=readSellerModel(raw)
 if(target.modules.length+source.modules.length>500)throw Error('Loyiha 500 ta moduldan oshmasligi kerak.')
 const materialRows=stockDefinitions(source,target)
 const shapes=source.modules.map(m=>partShape(m,source))
 // Preserve source settings as module-local attributes, not destination project-wide settings.
 const originals=source.modules.map(m=>({...m,gap:m.gap??source.settings.gap??2,
  facadeStyle:m.facadeStyle??(source.settings.kitchenStyle==='gola'?'gola':'handles'),
  ...(source.settings.worktop?.moduleId===m.id?{personalTemplateSettings:{worktop:source.settings.worktop}}:{})
 }))
 const imported=cloneGroup(originals),next={...target,materials:materialRows}
 for(let i=0;i<imported.length;i++){
  if(partShape(imported[i],next)!==shapes[i])throw Error('Korpus yoki andoza sozlamalari joriy loyihada farq qiladi. Modelni yangi loyiha sifatida oching.')
 }
 const b=bounds(imported),existing=bounds(target.modules),room=target.room||target.settings?.room||defaultRoom,stocks=effectiveCatalog(materials,materialRows)
 const positions=[[0,0],[-b.minX,-b.minZ],[existing.maxX+1-b.minX,-b.minZ],[-b.minX,existing.maxZ+1-b.minZ]]
 // Try a bounded set of real room positions, preserving every relative offset.
 for(const m of target.modules.slice(0,30)){
  const q=bounds([m]);positions.push([q.maxX+1-b.minX,q.minZ-b.minZ],[q.minX-b.minX,q.maxZ+1-b.minZ])
 }
 for(const [dx,dz] of positions){
  const moved=imported.map(m=>({...m,x:m.x+dx,z:m.z+dz}))
  if(!placementSetIssue(target.modules,[...target.modules,...moved],room,stocks))
   return {modules:moved,materials:materialRows}
 }
 throw Error('Model uchun xonada bo‘sh joy topilmadi. Joy oching yoki yangi loyiha sifatida oching.')
}
