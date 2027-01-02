import {projectCarcassThickness} from '../core/projectCarcass.js'
import {wardrobeSetByName} from '../core/wardrobeCollection.js'
import {assemblyTemplate,normalizeManualParts,normalizeDetailDimensions,normalizeDetailMaterials} from '../core/manualAssembly.js';
import {storageKey as accountStorageKey,account,cloud} from '../../web/cloud'
import {loadAccountDocument,saveAccountDocument,type AccountDocument} from '../../web/accountDocuments'
import {catalog,categories,materials,createModule,defaultSettings,blankPanelTemplate} from '../core/index.js'

import {isLowerCabinet,lowerCabinetDimensions,LOWER_CABINET_WALL_GAP} from '../core/lowerCabinet.js'

import {applyCabinetPreset} from '../core/cabinetPresets.js'
import {referenceKitchen} from './referenceKitchens.js'
import {collectionKitchen} from './kitchenProjects.js'
import {withRememberedSheetProfiles} from './sheetProfileDefaults'

export const uuid=()=>crypto.randomUUID()
export const money=(v:number)=>Math.round(v||0).toLocaleString('ru-RU')+' so‘m'
const number=(v:any,lo:number,hi:number,d:number)=>Number.isFinite(Number(v))?Math.min(hi,Math.max(lo,Number(v))):d
type RailDepths={frontRailDepth:number;rearRailDepth:number}
const railPreferenceKey='mebel3d.lowerCabinetRailDepths'
const validRailDepths=(v:any):v is RailDepths=>Number.isFinite(v?.frontRailDepth) && v.frontRailDepth>0 &&
  Number.isFinite(v?.rearRailDepth) && v.rearRailDepth>0
let recentRails:RailDepths|undefined
let railDocument:AccountDocument<RailDepths|Record<string,never>>|undefined
export async function restoreCloudRailDefaults(){
  if(!account||!cloud)return
  const local=rememberedRailDepths()
  railDocument=await loadAccountDocument('rail-defaults',local||{})
  if(validRailDepths(railDocument.document))recentRails=railDocument.document as RailDepths
}

function rememberedRailDepths(){
  if(recentRails)return recentRails
  try{
    const saved=JSON.parse(localStorage.getItem(accountStorageKey(railPreferenceKey))||'null')
    if(validRailDepths(saved))recentRails=saved
  }catch{}
  return recentRails
}

export function rememberRailDepths(rails:RailDepths){
  if(!validRailDepths(rails))return
  recentRails=rails
  try{localStorage.setItem(accountStorageKey(railPreferenceKey),JSON.stringify(rails))}catch{}
}
export async function saveCloudRailDefaults(rails:RailDepths){
  if(!validRailDepths(rails)||!account||!cloud)return
  if(!railDocument)await restoreCloudRailDefaults()
  if(!railDocument)throw Error('Planka andozasi bulutdan yuklanmadi.')
  railDocument=await saveAccountDocument(railDocument,rails)
}

type StandardCarcassThickness=16|18
const carcassPreferenceKey='mebel3d.carcassThickness'
const carcassDocumentKey='carcass-defaults'
type CarcassPreference={thickness?:StandardCarcassThickness}
let carcassSaveQueue=Promise.resolve()
const recentCarcassThicknesses=new Map<string,StandardCarcassThickness>()
function rememberedCarcassThickness():StandardCarcassThickness|null{
  const key=accountStorageKey(carcassPreferenceKey)
  const temporary=recentCarcassThicknesses.get(key)
  if(temporary)return temporary
  try{
    const value=localStorage.getItem(key)
    if(value==='16'||value==='18')return Number(value) as StandardCarcassThickness
  }catch{}
  return null
}
export function rememberCarcassThickness(thickness:StandardCarcassThickness){
  if(thickness!==16&&thickness!==18)return
  const key=accountStorageKey(carcassPreferenceKey)
  try{
    localStorage.setItem(key,String(thickness))
    recentCarcassThicknesses.delete(key)
  }catch{recentCarcassThicknesses.set(key,thickness)}
}
function workspaceCarcassThickness():StandardCarcassThickness|null{
  try{
    const workspace=JSON.parse(localStorage.getItem(accountStorageKey('mebel3d.workspace.2'))||'null')
    return projectCarcassThickness(workspace?.tabs?.[workspace.index]?.project?.settings)
  }catch{return null}
}
export async function restoreCloudCarcassDefaults(){
  if(!account||!cloud)return
  const local=rememberedCarcassThickness()??workspaceCarcassThickness()
  const row=await loadAccountDocument<CarcassPreference>(carcassDocumentKey,local?{thickness:local}:{})
  const thickness=projectCarcassThickness({carcassThickness:row.document.thickness})
  if(thickness)rememberCarcassThickness(thickness)
}

export function saveCloudCarcassThickness(thickness:StandardCarcassThickness):Promise<void>{
  const owner=account?.id
  if(!owner||!cloud)return Promise.reject(Error('Bulut uchun hisobga kiring.'))
  const save=async ()=>{
    if(account?.id!==owner)throw Error('Hisob o‘zgardi.')
    const attempt=async ()=>{
      const row=await loadAccountDocument<CarcassPreference>(carcassDocumentKey,{},false)
      if(row.owner_id!==owner)throw Error('Hisob o‘zgardi.')
      if(row.document.thickness!==thickness)await saveAccountDocument(row,{thickness})
    }
    try{await attempt()}
    catch(error){
      if(!(error instanceof Error)||!error.message.startsWith('Boshqa qurilmada ma’lumot yangilangan.'))throw error
      await attempt()
    }
  }
  const saved=carcassSaveQueue.then(save)
  carcassSaveQueue=saved.catch(()=>{})
  return saved
}
export function withRememberedCarcassThickness<T extends {settings?:any}>(project:T):T{
  const thickness=rememberedCarcassThickness()
  if(!thickness||projectCarcassThickness(project.settings))return project
  return {...project,settings:{...project.settings,carcassThickness:thickness}}
}

export function makeProject(name:string,modules:any[]=[],useRememberedDefaults=true){
  const rails=useRememberedDefaults?rememberedRailDepths():undefined
  const project={
    format:'Mebel3D',version:2,jobId:uuid(),name,
    modules:rails?modules.map(module=>isLowerCabinet(module)?{...module,...rails}:module):modules,
    settings:{...defaultSettings,algorithm:'panelSaw',lowerCabinetLayout:1,sinkFrontWorktopLayout:1,...(rails ? {lowerCabinetRailDepths:rails} : {})},
    customCatalog:[],
  }
  return useRememberedDefaults?withRememberedSheetProfiles(withRememberedCarcassThickness(project)):project
}
function projectRailDefaults(project:any){
  const saved=project.settings?.lowerCabinetRailDepths
  if(validRailDepths(saved))return {frontRailDepth:saved.frontRailDepth,rearRailDepth:saved.rearRailDepth}
  // Older projects stored the bulk setting on each cabinet.
  const cabinets=project.modules.filter(isLowerCabinet)
  const first=cabinets[0]
  if(validRailDepths(first) && cabinets.every((m:any)=>m.frontRailDepth===first.frontRailDepth && m.rearRailDepth===first.rearRailDepth)){
    return {frontRailDepth:first.frontRailDepth,rearRailDepth:first.rearRailDepth}
  }
}
export function createProjectModule(def:any,project:any){
  const module=createModule(def)
  return isLowerCabinet(module) ? {...applyCabinetPreset(module,project.settings?.lowerCabinetPreset),...projectRailDefaults(project)} : module
}
function stock(id:string){const d=catalog.find((d:any)=>d.id===id);if(!d)throw Error('Andoza topilmadi: '+id);return createModule(d)}
export function makeKitchenProject(name:string,kitchen:NonNullable<ReturnType<typeof collectionKitchen>>,title=name){
  const project=makeProject(title,kitchen.modules)
  return {...project,room:kitchen.room,settings:{...project.settings,kitchenTemplate:name,kitchenFitRuns:{
    leftDepth:kitchen.leftDepth,rightDepth:kitchen.rightDepth
  },plan2d:{shape:kitchen.shape}}}
}
export function example(name='Oshxona loyihasi'){
  const wardrobe=wardrobeSetByName(name)
  if(wardrobe){
    let x=0
    const modules=wardrobe.modules.map(def=>{
      const module={...createModule(def),x}
      x+=module.w
      return module
    })
    return makeProject(name,modules)
  }
  const kitchen=collectionKitchen(name)
  if(kitchen)return makeKitchenProject(name,kitchen)
  const reference=referenceKitchen(name)
  if(reference)return withRememberedSheetProfiles(withRememberedCarcassThickness({...reference,settings:{...reference.settings,algorithm:'panelSaw'}}))
  const layouts:Record<string,[string,number,number][]> = {
    'Oshxona loyihasi':[['mod19',0,0],['mod10',800,0],['mod18',1400,0],['mod5',2000,0],['mod16',0,1450],['mod69',800,1450],['mod15',1400,1450],['mod15',2000,1450]],
    'Modulli garderob':[
      ['garderob-shoes-450',0,0],['garderob-shelves-450',0,600],['garderob-top-450',0,1800],
      ['garderob-drawers-600',450,0],['garderob-open-rod-600',450,600],['garderob-top-600',450,1800],
      ['garderob-shoes-600',1050,0],['garderob-door-rod-600',1050,600],['garderob-top-600',1050,1800],
    ],
    'Shkaf-kupe':[['mod22',0,0],['mod30',600,0],['mod23',2200,0]],
    'TV zona':catalog.filter((d:any)=>d.category==='TV zona').slice(0,2).map((d:any,i:number)=>[d.id,i*1650,0])
  }
  return makeProject(name,(layouts[name]||[]).map(([id,x,y])=>{const m=stock(id);return {...m,x,y,body:'oak',front:'oak',worktop:m.category===categories[0]?'worktop':m.worktop}}))
}
function lowerKeys(obj:any){
  if(!obj||typeof obj!=='object')return {}
  return Object.fromEntries(Object.entries(obj).filter(([k])=>!['__proto__','constructor','prototype'].includes(k)).map(([k,v])=>[k.charAt(0).toLowerCase()+k.slice(1),v]))
}
function normalizeMaterial(raw:any){
  const r=lowerKeys(raw)
  return {...r,w:r.w??r.width??r.sheetW,h:r.h??r.height??r.sheetH,price:r.price??r.sheetPrice,thickness:r.thickness??r.t}
}
const inferred=(s:string)=>/tortma|drawer/i.test(s)?'drawer':/rakovina|moyka/i.test(s)?'sink':/yuqori|upper/i.test(s)?'wall':/burchak|corner/i.test(s)?'corner':/penal|tall/i.test(s)?'tall':/pech|oven/i.test(s)?'oven':'base'
export function parseProject(text:string){
  const v=lowerKeys(JSON.parse(text.replace(/^\uFEFF/,'')))
  if(!Array.isArray(v.modules)||v.modules.length>500)throw Error('Loyiha tarkibida 0–500 ta modul bo‘lishi kerak.')
  const p:any=makeProject(String(v.name||'Import qilingan loyiha').slice(0,160),[],false)
  if(typeof v.jobId==='string' && /^[a-f0-9-]{36}$/i.test(v.jobId))p.jobId=v.jobId
  p.settings={...defaultSettings,...lowerKeys(v.settings)}
  const storedLibrary=(v.customCatalog??v.library??[])
  p.customCatalog=(Array.isArray(storedLibrary)?storedLibrary:[]).map(lowerKeys).filter((d:any)=>d.id&&!catalog.some((x:any)=>x.id===d.id)).slice(0,600)
  if(Array.isArray(v.materials))p.materials=v.materials.map(normalizeMaterial)
  if(Array.isArray(v.hardwareCatalog??v.hardware))p.hardwareCatalog=(v.hardwareCatalog??v.hardware).map(lowerKeys)
  const normalizeRoom=(r:any)=>Object.fromEntries(['w','h','d'].map(k=>[k,number(r[k],500,50000,3000)]))
  if(v.room)p.room=normalizeRoom(lowerKeys(v.room))
  if(p.settings.room)p.settings.room=normalizeRoom(lowerKeys(p.settings.room))
  p.settings.obstacles=(Array.isArray(p.settings.obstacles)?p.settings.obstacles:[]).slice(0,100).filter((o:any)=>o&&((['A','B','C','D'].includes(o.wall)&&['offset','width','y','h','depth'].every(k=>Number.isFinite(o[k])&&o[k]>=0&&o[k]<=100000)&&o.width>0&&o.h>0&&o.depth>0)||['x','y','z','w','h','d'].every((k,i)=>Number.isFinite(o[k])&&Math.abs(o[k])<=100000&&(i<3||o[k]>0)))).map((o:any)=>({...o,id:String(o.id||uuid()),name:String(o.name||'To‘siq').slice(0,80)}))
  const seen=new Set<string>(),all=[...catalog,blankPanelTemplate,assemblyTemplate,...p.customCatalog]
  let nextX=0
  p.modules=v.modules.map((record:any,i:number)=>{
    const r=lowerKeys(record),kind=r.kind||inferred(String(r.type||r.name||'')), key=r.templateId||r.defId
    const def=all.find((x:any)=>x.id===key)||all.find((x:any)=>x.kind===kind)||all[0],base=createModule(def)
    const m:any={...base,...r,templateId:key||def.id,kind:r.kind||def.kind,category:r.category||def.category}
    m.id=typeof r.id==='string'&&r.id.length>0&&!seen.has(r.id)?r.id:uuid();seen.add(m.id)
    m.name=String(m.name||'Modul '+(i+1)).slice(0,160)
    for(const k of ['w','h','d'])m[k]=number(m[k],m.kind==='custom'||m.kind==='panel'?1:10,15000,base[k])
    m.thickness=number(r.thickness??r.t??base.thickness,3,80,16)
    for(const k of ['shelves','doors','drawers'])m[k]=Math.floor(number(m[k],0,24,base[k]||0))
    // Old catalog sinks were created with both the doors and worktop missing.
    if(p.settings.sinkFrontWorktopLayout!==1 && m.kind==='sink' &&
      /^mbl-(17|18|19|20|21)$/.test(m.templateId) && m.doors===0 && !m.worktop){
      m.doors=base.doors
      m.worktop=base.worktop
    }
    m.x=number(r.x??nextX,-100000,100000,0);m.y=number(r.y??base.y,-100000,100000,0);m.z=number(r.z??(isLowerCabinet(m)?LOWER_CABINET_WALL_GAP:0),-100000,100000,0);m.rotation=number(r.rotation??0,-3600,3600,0);nextX=m.x+m.w
    if(p.settings.lowerCabinetLayout!==1 && isLowerCabinet(m)){
      Object.assign(m,lowerCabinetDimensions(m))
      if(Math.abs(m.rotation%360)<.01 && m.z>=0 && m.z<LOWER_CABINET_WALL_GAP)m.z=LOWER_CABINET_WALL_GAP
    }
    if(Array.isArray(r.hardware)&&!r.hardwareOverride)m.hardwareOverride=r.hardware.map((h:any)=>{const a=lowerKeys(h);return {id:a.id,qty:a.qty??a.count}})
    if(Array.isArray(r.holes))m.holes=r.holes.map(lowerKeys)
    if(Array.isArray(r.overrides))m.overrides=r.overrides.map(lowerKeys)
    if(r.partDimensions)m.partDimensions=normalizeDetailDimensions(r.partDimensions)
    if(r.partMaterials)m.partMaterials=normalizeDetailMaterials(r.partMaterials)
    if(r.manualParts)m.manualParts=normalizeManualParts(r.manualParts)
    if(m.kind==='custom'&&!m.manualParts?.length)m.manualParts=structuredClone(assemblyTemplate.manualParts)
    return m
  })
  p.settings.lowerCabinetLayout=1
  p.settings.sinkFrontWorktopLayout=1
  const rails=projectRailDefaults(p)
  if(rails)p.settings.lowerCabinetRailDepths=rails
  else delete p.settings.lowerCabinetRailDepths
  return p
}
export function projectMaterials(project:any){
  const data=new Map(materials.map((m:any)=>[m.id,m]))
  for(const m of project.materials||[]) data.set(m.id,{...(data.get(m.id)||{}),...Object.fromEntries(Object.entries(m).filter(([,v])=>v!==undefined))})
  return [...data.values()] as any[]
}
export function session(project:any,dirty=false){
  return {id:uuid(),project,past:[] as any[],future:[] as any[],saved:dirty?null:JSON.stringify(project),token:null,selected:project.modules[1]?.id??project.modules[0]?.id??null}
}
export function changed(s:any){return JSON.stringify(s.project)!==s.saved}
export function editSession(s:any,fn:(p:any)=>void){
  const p=structuredClone(s.project);fn(p);if(JSON.stringify(p)===JSON.stringify(s.project))return s
  return {...s,project:p,past:[...s.past.slice(-49),s.project],future:[]}
}
export function history(s:any,forward:boolean){
  const from=forward?'future':'past', to=forward?'past':'future'
  if(!s[from].length)return s
  const project=s[from].at(-1)
  return {...s,project,[from]:s[from].slice(0,-1),[to]:[...s[to],s.project],selected:project.modules.some((m:any)=>m.id===s.selected)?s.selected:project.modules[0]?.id??null}
}
export function nextPosition(modules:any[],m:any){
  const y=m.y??m.installHeight??0
  const relevant=modules.filter((other:any)=>Math.abs(other.y-y)<60 && Math.abs(other.z-(m.z||0))<80)
  return {x:Math.max(0,...relevant.map((o:any)=>o.x+(Math.abs(Math.cos((o.rotation||0)*Math.PI/180))*o.w+Math.abs(Math.sin((o.rotation||0)*Math.PI/180))*o.d))),y,z:m.z||0}
}
export function restore(){
 try{
   const data=JSON.parse(localStorage.getItem(accountStorageKey('mebel3d.workspace.2'))||'null')
   if(data && Array.isArray(data.tabs)&&data.tabs.length){
     const tabs=data.tabs.map((item:any)=>({...session(parseProject(JSON.stringify(item.project)),item.dirty),selected:item.selected,token:item.token||null}))
     const index=Math.min(Math.max(0,data.index||0),tabs.length-1)
     if(!rememberedRailDepths()){
       const rails=projectRailDefaults(tabs[index].project)
       if(rails)rememberRailDepths(rails)
     }
     if(!rememberedCarcassThickness()){
       const thickness=projectCarcassThickness(tabs[index].project.settings)
       if(thickness)rememberCarcassThickness(thickness)
     }
     return {tabs,index}
   }
 }catch{}
 return {tabs:[session(example())],index:0}
}
