import {catalog,createModule,materials} from '../core/catalog.js'
import {analyze} from '../core/index.js'
import {placementIssue} from '../scene/placement.js'
import {makeProject} from './project'

export function assistantCatalog(){
  return 'Templates [ID, name, kind, w, h, d, doors, drawers, install height]:\n'+
    JSON.stringify(catalog.map(t=>[t.id,t.name,t.kind,t.w,t.h,t.d,t.doors,t.drawers,t.installHeight]))+
    '\nMaterials [ID, name]:\n'+JSON.stringify(materials.filter(m=>m.type!=='Shisha').map(m=>[m.id,m.name]))
}
function within(n:unknown,min:number,max:number):n is number{
  return typeof n==='number'&&Number.isInteger(n)&&n>=min&&n<=max
}
export function assistantProject(draft:any){
  if (!Array.isArray(draft?.modules)||draft.modules.length<1||draft.modules.length>40||
      !['w','h','d'].every(axis=>within(draft.room?.[axis],500,15000))) {
    throw Error('AI yaroqli xona yoki modullar bermadi. Xona o‘lchamini yozib qayta urinib ko‘ring.')
  }
  const room={w:draft.room.w,h:draft.room.h,d:draft.room.d}
  const modules=draft.modules.map((item:any,i:number)=>{
    const template=catalog.find(t=>t.id===item?.templateId)
    if (!template||!['w','h','d'].every(axis=>within(item[axis],30,8000))||
        !['x','y','z'].every(axis=>within(item[axis],0,15000))||
        ![0,90,180,270].includes(item.rotation)) throw Error((i+1)+'-modulning o‘lchami yoki andozasi yaroqsiz.')
    const m=createModule(template)
    const finish=(id:string,fallback:string)=>materials.some(row=>row.id===id&&row.type!=='Shisha')?id:fallback
    return {...m,name:String(item.name||m.name).slice(0,120),w:item.w,h:item.h,d:item.d,
      x:item.x,y:item.y,z:item.z,rotation:item.rotation,front:finish(item.front,m.front),body:finish(item.body,m.body),
      glassFront:m.kind==='wall'&&item.glassFront===true,hasHob:item.hasHob===true}
  })
  const issues=[...new Set<string>(modules.map(m=>placementIssue(m,modules,room)?.message).filter(Boolean))]
  if(issues.length)throw Error('Modullar joylashuvi xato: '+issues[0])
  const project={...makeProject(String(draft.name||'AI mebel loyihasi').slice(0,120),modules,false),room}
  const warnings:string[]=[]
  const production=analyze(project)
  if(production.unplaced.length)warnings.push(production.unplaced.length+' detal listga sig‘madi. O‘lcham va materialni tekshiring.')
  for(const upper of modules.filter(m=>m.category==='Yuqori modul')){
    const lower=modules.filter(m=>m.category==='Pastki modul'&&m.rotation===upper.rotation&&
      Math.min(m.x+m.w,upper.x+upper.w)-Math.max(m.x,upper.x)>50)
    if(lower.some(m=>upper.y-m.y-m.h<450))warnings.push(upper.name+' ostidagi ish maydoni 450 mm dan kam. Balandlikni tekshiring.')
  }
  const notes=Array.isArray(draft.notes)?draft.notes.filter((n:any)=>typeof n==='string').slice(0,12).map((n:string)=>n.slice(0,350)):[]
  if(!notes.length)notes.push('Ishlab chiqarishdan oldin xona, kommunikatsiya va jihoz o‘lchamlarini joyida tekshiring.')
  return {project,warnings:[...new Set(warnings)],notes}
}

export function assistantContext(project:any){
  if(!project||!Array.isArray(project.modules))return ''
  const room=project.room||project.settings?.room
  const modules=project.modules.slice(0,60).map((m:any)=>({
    name:String(m.name||'').slice(0,100),kind:m.kind,w:m.w,h:m.h,d:m.d,
    x:m.x,y:m.y,z:m.z,rotation:m.rotation,
    doors:m.doors,drawers:m.drawers,front:m.front,body:m.body,
    glassFront:Boolean(m.glassFront),hasHob:Boolean(m.hasHob)
  }))
  return JSON.stringify({name:String(project.name||'').slice(0,120),room,modules})
}

