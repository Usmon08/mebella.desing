import React,{useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {Box,PanelTop,BookOpen,Layers3,ScanLine,Scissors,ReceiptText,FileSpreadsheet,PanelsTopLeft,Settings2,Plus,X,House,Save,FolderOpen,ChevronDown,ChevronRight,Check,CheckCheck,MousePointer2,Move,RotateCw,DoorOpen,Ruler,Copy,Trash2,Maximize,Grid2X2,ZoomIn,ZoomOut,Undo2,Redo2,Sparkles,Keyboard,Magnet,LayoutGrid,FileBox,Diamond,Package,PanelLeftClose,AlignStartVertical,Monitor,Printer,SlidersHorizontal} from 'lucide-react'
import {catalog,partsForModule,blankPanelTemplate} from './core/index.js'
import {applyCabinetPreset,cabinetPreset} from './core/cabinetPresets.js'
import {ProductionTools} from './ui/ProductionTools'
import {ProductionWorkflow} from './ui/ProductionWorkflow'
import {productionManifest,saveProductionRelease} from './core/productionWorkflow.js'
import {productionZip} from './views/archive.js'
import {isLowerCabinet} from './core/lowerCabinet.js'
import {translatePart} from './core/partPositions.js'
import {setPartEdgeBands,edgeSegments,edgeThicknessAt} from './core/edgebandEngine.js'
import type {EdgeSide} from './core/types'
import {FurnitureScene} from './scene/index.js'
import {renderReport,stageProjectPrint,stageAssemblyCards,stagePartLabels,stageReplacementCard} from './views/index.js'
import {makeProject,example,session,restore,editSession,history,changed,nextPosition,parseProject,money,uuid,createProjectModule,rememberRailDepths} from './store/project'
import {Inspector,Palette,IconBtn} from './ui/Panels'
import {Catalog,initialLibraryView} from './ui/Catalog'
import {TopPlan} from './ui/TopPlan'
import type {PlanExport} from './ui/TopPlan'
import {PartInspector} from './ui/PartInspector'
import {Dialog} from './ui/Dialog'
import {ShareDialog} from './ui/ShareDialog'
import {BusinessCenter} from './ui/BusinessCenter'
import {StockPanel} from './ui/StockPanel'
import {Room2DPanel} from './ui/Room2DPanel'
import {readStock,analyzeWithStock} from './core/offcuts.js'
import {EyeOff,Upload} from 'lucide-react'
import {AssistantDialog} from './ui/AssistantDialog'
import {PortfolioDialog} from './ui/PortfolioDialog'
import {portfolio,deviceLink,clearDeviceLink} from '../web/portfolio'
import {CloudDialog} from '../web/CloudDialog'
import {InnovationHub} from './ui/InnovationHub'
import {AccessClock} from '../web/AccessClock'
import {account,cloud,storageKey} from '../web/cloud'
import {assemblyLink,assemblySnapshot} from './core/assemblyGuide.js'
import {WorkshopPro} from './ui/WorkshopPro'
import {browserStudio, download} from '../web/browser'
const modes=[['design','Konstruktor',Box],['catalog','Katalog',BookOpen],['parts','Detallar',Layers3],['drilling','Presadka',ScanLine],['nesting','Raskroy',Scissors],['worktop','Stoleshnitsa',PanelsTopLeft],['estimate','Smeta',ReceiptText],['giblab','GibLab',FileSpreadsheet]] as const
const camNames:any={'3d':'Perspektiva',front:'Old',top:'Yuqori',side:'Yon'}
function App(){
 const initial=useMemo(restore,[]),[tabs,Tabs]=useState<any[]>(initial.tabs),[index,I]=useState(initial.index)
 const active=tabs[index]||tabs[0],p=active.project,m=p.modules.find((v:any)=>v.id===active.selected)
 const [mode,Mode]=useState('design'),[dialog,D]=useState(''),[menu,Menu]=useState(''),[tool,Tool]=useState('select'),[view,V]=useState('3d'),[target,Target]=useState('front')
 const [portfolioDevice,setPortfolioDevice]=useState(deviceLink)
 useEffect(()=>{if(portfolioDevice)D('portfolio')},[portfolioDevice])
 const [allMaterials,AllMaterials]=useState(false)
 const [facadesHidden,setFacadesHidden]=useState(false)
 const [assistantPrompt,setAssistantPrompt]=useState('')
 const [grid,G]=useState(true),[dims,H]=useState(true),[snap,N]=useState(true),[note,Note]=useState(''),[revision,Rev]=useState(0)
 const [phonePanel,PhonePanel]=useState<'scene'|'properties'|'materials'>('scene')
 const [collapsed,C]=useState(false),[error,E]=useState('')
 const [rightCollapsed,RightCollapsed]=useState(false),[cad,Cad]=useState(false)
 const planExport=useRef<PlanExport>(null)
 const [library,setLibrary]=useState(initialLibraryView)
 const [partId,setPartId]=useState('')
 const [exploded,setExploded]=useState(true)
 const pendingPanelFocus=useRef('')
 const partMode=tool==='parts'&&mode==='design'&&Boolean(m)
 const editableParts=useMemo(()=>partMode?partsForModule(m,p):[],[partMode,m,p])
 const selectedPart=editableParts.find(part=>part.id===partId)||editableParts[0]
 const sc=useRef<any>(null),mount=useRef<HTMLDivElement>(null),report=useRef<HTMLDivElement>(null),actions=useRef<any>({}),closing=useRef(''),timer=useRef<any>(),lastTab=useRef(''),cacheWarned=useRef(false),saving=useRef(new Set<string>())
 const [stock,Stock]=useState(readStock),[installation,Installation]=useState(false)
 useEffect(()=>{const refresh=()=>Stock(readStock());window.addEventListener('stock-updated',refresh);window.addEventListener('storage',refresh);return ()=>{window.removeEventListener('stock-updated',refresh);window.removeEventListener('storage',refresh)}},[])
 useLayoutEffect(()=>{document.querySelector('.project-tab.on')?.scrollIntoView({block:'nearest',inline:'end',behavior:'smooth'})},[index,tabs.length])
 const {signature,cut,analysis:a}=useMemo(()=>analyzeWithStock(p,stock),[p,stock])
 function toast(v:string){Note(v);clearTimeout(timer.current);timer.current=setTimeout(()=>Note(''),3200)}
 function mapTab(fn:(s:any)=>any,id=active.id){Tabs(ss=>ss.map(t=>t.id===id?fn(t):t))}
 function edit(fn:(p:any)=>void){mapTab(t=>editSession(t,fn))}
 function select(id:string){mapTab(t=>({...t,selected:id}))}
 function update(id:string,patch:any){edit(p=>{const v=p.modules.find((v:any)=>v.id===id);if(v)Object.assign(v,patch)})}
 function applyRailsToLowerCabinets(frontRailDepth:number,rearRailDepth:number){
   const lowerCabinets=p.modules.filter(isLowerCabinet)
   if(!lowerCabinets.length || !Number.isFinite(frontRailDepth) || !Number.isFinite(rearRailDepth))return
   const rails={frontRailDepth,rearRailDepth}
   rememberRailDepths(rails)
   edit(project=>{
     project.settings.lowerCabinetRailDepths=rails
     for(const module of project.modules){
       if(isLowerCabinet(module))Object.assign(module,rails)
     }
   })
   toast(lowerCabinets.length+' ta pastki shkafga planka sozlamalari qo‘llandi. O‘lchamlar yangi loyihalar uchun ham eslab qolindi.')
 }
 function updatePart(id:string,partId:string,delta:Partial<Record<'x'|'y'|'z',number>>|null){
   edit(project=>{
     const module=project.modules.find((item:any)=>item.id===id)
     if(module)translatePart(module,partId,delta)
   })
 }
 function changePartEdges(patch:Partial<Record<EdgeSide,number>>|null){
   if(!m||!selectedPart)return
   edit(project=>{
     const module=project.modules.find((item:any)=>item.id===m.id)
     if(module)setPartEdgeBands(module,selectedPart.id,patch)
   })
 }
 function openPartEditor(id:string,partId=''){
   select(id);setPartId(partId);Tool('parts');switchMode('design')
 }
 function exitPartEditor(){if(tool==='parts')Tool('select')}
 function switchMode(k:string){Mode(k);Menu('');PhonePanel('scene')}
 function newTab(pr:any,dirty=true,token:any=null){const newS={...session(pr,dirty),token};Tabs(ss=>[...ss,newS]);I(tabs.length);switchMode('design')}
 function add(def:any){
   if(p.modules.length>=500){toast('Bir loyihada 500 tagacha modul bo‘ladi.');return}
   const v=createProjectModule(def,p)
   Object.assign(v,nextPosition(p.modules,v))
   if(v.kind==='panel'){
     if(p.modules.length)v.x+=100
     pendingPanelFocus.current=v.id
     Tool('select')
   }
   mapTab(s=>({...editSession(s,p=>p.modules.push(v)),selected:v.id}))
   switchMode('design')
   toast(v.name+' qo‘shildi')
 }
 function remove(){if(!m)return;mapTab(s=>{const r=editSession(s,p=>p.modules=p.modules.filter((v:any)=>v.id!==m.id));return {...r,selected:r.project.modules[0]?.id??null}})}
 function duplicate(){if(!m)return;if(p.modules.length>=500){toast('Modul soni chegaraga yetdi.');return}const v={...structuredClone(m),id:uuid(),...nextPosition(p.modules,m)};mapTab(s=>({...editSession(s,p=>p.modules.push(v)),selected:v.id}));toast('Nusxa qo‘shildi')}
 function align(){if(!m)return;edit(project=>{const group=project.modules.filter((v:any)=>Math.abs(v.y-m.y)<50).sort((a:any,b:any)=>a.x-b.x);let cursor=Math.min(...group.map((v:any)=>v.x));for(const v of group){v.x=cursor;v.z=m.z;v.rotation=0;cursor+=v.w}});toast('Qator tekislandi')}
 function extra(h:any,n=1){if(!m){toast('Avval modul tanlang');return}update(m.id,{extraHardware:{...m.extraHardware,[h.id]:Math.max(0,(m.extraHardware?.[h.id]||0)+n)}});toast(h.name||'Furnitura yangilandi')}
 function material(id:string){
   if(!a.materials.some((mat:any)=>mat.id===id))return
   if(!allMaterials){
     if(m)update(m.id,{[m.kind==='panel'?'front':target]:id})
     else toast('Avval modul tanlang')
     return
   }
   const field=target==='body'?'body':'front'
   const excluded=new Set(['panel','countertop','window','fridge','dishwasher','builtInOven'])
   const ids=new Set<string>(p.modules.filter((module:any)=>{
     if(excluded.has(module.kind))return false
     if(field==='body')return module.kind!=='door'
     return module.facadeStyle!=='facadeless' && !module.facadeless &&
       (module.kind==='door' || module.doors>0 || module.drawers>0 || module.cornerStyle==='blind_panel')
   }).map((module:any)=>module.id))
   if(!ids.size){toast(field==='body'?'Loyihada korpus yo‘q.':'Loyihada fasad yo‘q.');return}
   edit(project=>{
     for(const module of project.modules)if(ids.has(module.id))module[field]=id
   })
   toast(ids.size+(field==='body'?' ta korpusga rang qo‘llandi.':' ta modul fasadiga rang qo‘llandi.'))
 }
 async function open(){
  try{const v=await browserStudio.open();if(v){newTab(parseProject(v.content),false,v.token);toast('Loyiha ochildi')}}catch(e){fail(e)}
 }
 function fail(e:any){E(String(e?.message||e));Menu('')}
 async function save(as=false){
   if(saving.current.has(active.id))return
   saving.current.add(active.id)
   try{const saved=JSON.stringify(p);const r=await browserStudio.save({token:active.token,name:p.name,content:JSON.stringify(p,null,2),saveAs:as});mapTab(s=>({...s,token:r.token,saved}),active.id);toast((account?'Bulutga saqlandi · ':'Fayl yuklandi · ')+r.name)}catch(e){fail(e)}finally{saving.current.delete(active.id)}
 }
 function downloadProject(){download(p.name+'.m3d',JSON.stringify(p,null,2))}
 const api=useMemo(()=>({
  saveFile:async(name:string,data:any)=>{try{const r=await browserStudio.exportFile(name,data);if(r)actions.current.toast('Eksport qilindi · '+r);return r}catch(e){actions.current.fail(e);return null}},
  inventory:()=>D('stock'),print:async()=>browserStudio.print(),select:(id:string)=>{actions.current.exitPartEditor();actions.current.select(id);actions.current.mode('design')},
  editPart:(id:string,partId:string)=>actions.current.openPartEditor(id,partId),
  changeSettings:(patch:any)=>actions.current.edit((p:any)=>Object.assign(p.settings,patch)),updateModule:(id:string,patch:any)=>actions.current.update(id,patch)
 }),[])
 function closeTab(id:string){
  const pos=tabs.findIndex(s=>s.id===id),rest=tabs.filter(s=>s.id!==id)
  if(!rest.length){Tabs([session(makeProject('Yangi loyiha'))]);I(0)}else{Tabs(rest);I(Math.max(0,Math.min(rest.length-1,pos<index?index-1:index)))}
 }
 function askClose(id:string){if(changed(tabs.find(s=>s.id===id))){closing.current=id;D('close')}else closeTab(id)}
 function accept(value:any){
  if(dialog==='close')closeTab(closing.current)
  if(dialog==='new')newTab(makeProject(value))
  if(dialog==='rename')edit(p=>p.name=value)
  if(dialog==='materials')material(value)
  if(dialog==='layout')newTab(makeProject('Matndan tuzilgan loyiha',value))
  if(dialog==='settings')edit(p=>{p.room=value.room;p.settings.kitchenStyle=value.kitchenStyle})
  if(dialog==='custom'){if(p.modules.length>=500){toast('Modul soni chegaraga yetdi.');return}const v=createProjectModule(value,p);Object.assign(v,nextPosition(p.modules,v));mapTab(s=>({...editSession(s,p=>{p.customCatalog??=[];p.customCatalog.push(value);p.modules.push(v)}),selected:v.id}));switchMode('design')}
  D('')
 }
 async function print(){
   let paper:HTMLElement|undefined
   try{paper=stageProjectPrint(p,a);await browserStudio.print()}catch(e){fail(e)}finally{paper?.remove()}
 }
 function useCabinetPreset(value:any,all:boolean){
   const preset=cabinetPreset(value)
   if(!preset)return
   const targetId=m?.id
   const rails={frontRailDepth:preset.frontRailDepth,rearRailDepth:preset.rearRailDepth}
   edit(project=>{
     project.modules=project.modules.map((mod:any)=>(all || mod.id===targetId)?applyCabinetPreset(mod,preset):mod)
     if(all){
       project.settings.lowerCabinetPreset=preset
       project.settings.lowerCabinetRailDepths=rails
     }
   })
   if(all)rememberRailDepths(rails)
   toast(all?'Andoza loyihadagi pastki shkaflarga qo‘llandi.':'Andoza tanlangan shkafga qo‘llandi.')
   D('')
 }
 function applyModuleBatch(ids:string[],values:any){
   const selected=new Set(ids)
   edit(project=>{
     for(const mod of project.modules){
       if(!selected.has(mod.id))continue
       const originalParts=values.edge!==''?partsForModule(mod,project):[]
       if(values.body&&mod.kind!=='panel')mod.body=values.body
       if(values.front)mod.front=values.front
       if(isLowerCabinet(mod)){
         if(values.frontRail!=='')mod.frontRailDepth=Number(values.frontRail)
         if(values.rearRail!=='')mod.rearRailDepth=Number(values.rearRail)
       }
       for(const part of originalParts){
         const edges=Object.fromEntries(edgeSegments(part).filter(({side}:any)=>edgeThicknessAt(part,side)>0)
           .map(({side}:any)=>[side,Number(values.edge)]))
         if(Object.keys(edges).length)setPartEdgeBands(mod,part.id,edges)
       }
     }
   })
   D('')
   toast('Tanlangan modullar yangilandi.')
 }
 async function saveAssemblyCard(id?:string){
   const modules=p.modules.filter((mod:any)=>mod.kind!=='countertop' && (id===undefined || mod.id===id))
   if(!modules.length)return
   let paper:HTMLElement|undefined
   try{
     paper=stageAssemblyCards(p,a,modules)
     const name=id===undefined?p.name+' - yig‘ish kartalari':modules[0].name+' - yig‘ish kartasi'
     const filename=await browserStudio.printPdf(name)
     if(filename)toast('Yig‘ish kartasi saqlandi: '+filename)
   }catch(e){fail(e)}finally{paper?.remove()}
 }
 function applyWallPlan(plan:any){
   if(plan.error)return
   if(plan.filler && p.modules.length>=500){toast('Modul soni chegaraga yetdi.');return}
   const positions=new Map(plan.positions.map((mod:any)=>[mod.id,mod.x]))
   edit(project=>{
     for(const mod of project.modules){
       if(positions.has(mod.id))mod.x=positions.get(mod.id)
     }
     if(plan.filler)project.modules.push(plan.filler)
   })
   D('')
   switchMode('design')
   toast('Modullar devor bo‘ylab joylashtirildi.')
 }
 async function exportProductionPdf(kind:string,id:string){
   const part=a.parts.find((part:any)=>part.id===id)
   const guide=kind==='assemblyQr'
   const allLabels=kind==='allLabels'||guide
   if(!allLabels && !part)return
   let paper:HTMLElement|undefined
   try{
     let guideLink
     if(guide){
       if(!cloud||!account)throw Error('3D yig‘ish etiketkalari uchun hisobga kiring.')
       const {data,error}=await cloud.rpc('mebella_create_client_share',{
         p_project_key:uuid(),p_project_name:p.name,p_snapshot:assemblySnapshot(p,a),p_price_uzs:0
       }).single()
       if(error||!data)throw error||Error('3D yig‘ish havolasi yaratilmadi.')
       guideLink=(labelPart:any)=>assemblyLink(location.origin,data.share_token,labelPart.code)
     }
     paper=kind==='remake'?stageReplacementCard(p,a,part):
       stagePartLabels(p,a,allLabels?a.parts:[part],guideLink)
     await Promise.all(Array.from(paper.querySelectorAll('img'),img=>img.decode()))
     const title=allLabels?p.name+(guide?' - 3D yig‘ish etiketkalari':' - etiketkalar'):
       part.code+(kind==='remake'?' - qayta ishlab chiqarish':' - etiketka')
     const result=await browserStudio.printPdf(title)
     if(result)toast('PDF saqlandi · '+result)
   }catch(e){fail(e)}finally{paper?.remove()}
 }
 async function approveRelease(note:string,number:number,customer:{name:string,approvedAt:number}){
   let paper:HTMLElement|undefined
   try{
     const extras=[]
     const modules=p.modules.filter((mod:any)=>mod.kind!=='countertop')
     if(modules.length){
       paper=stageAssemblyCards(p,a,modules)
       const response=await fetch('/src/views/views.css')
       if(!response.ok)throw Error('Yig‘ish kartalari uslubi yuklanmadi.')
       const printStyle=await response.text()
       const report='<!doctype html><html lang="uz"><meta charset="utf-8"><title>Yig‘ish kartalari</title><style>'+printStyle+
         '\n@media screen{article#report-print{display:block;background:white;color:#20272b} .rp-assembly-content{left:var(--card-left,0px);zoom:var(--card-scale,1)}}</style><body>'+
         paper.outerHTML+'</body></html>'
       extras.push({name:'yigish-kartalari.html',data:report})
       paper.remove()
     }
     const release={id:uuid(),job:p.jobId,projectName:p.name,number,note,customer,at:Date.now(),parts:productionManifest(a)}
     extras.push({name:'mijoz-tasdigi.json',data:JSON.stringify({projectName:p.name,version:number,note,customer,at:release.at,parts:release.parts})})
     const packageBytes=productionZip(p,a,extras)
     if(packageBytes.byteLength>128*1024*1024)throw Error('Ishlab chiqarish ZIP hajmi 128 MB dan oshdi.')
     await saveProductionRelease(release,packageBytes)
     return release
   }finally{paper?.remove()}
 }
 function applyInnovation(plan:any){
   if(plan.type==='resize')update(plan.id,{w:plan.width})
   if(plan.type==='add')mapTab(s=>({...editSession(s,p=>p.modules.push(plan.module)),selected:plan.module.id}))
   toast(plan.label||'Loyiha yangilandi.')
 }
 function fit(){sc.current?.resetView()}
 const commands:any={
  new:()=>D('new'),open:()=>D('cloud'),save:()=>save(),saveAs:()=>save(true),rename:()=>D('rename'),undo:()=>mapTab(s=>history(s,false)),redo:()=>mapTab(s=>history(s,true)),
  copy:()=>!partMode&&duplicate(),delete:()=>!partMode&&remove(),align:()=>!partMode&&align(),
  rotate:()=>!partMode&&m&&update(m.id,{rotation:((m.rotation||0)+90)%360}),fit,grid:()=>G(!grid),dims:()=>H(!dims),snap:()=>N(!snap),settings:()=>D('settings'),help:()=>D('commands'),print,material:()=>D('materials'),
  editParts:()=>m?openPartEditor(m.id):toast('Avval modul tanlang'),
  presets:()=>D('presets'),batch:()=>D('batch'),review:()=>D('review'),assembly:()=>D('assembly'),
  wall:()=>D('wall'),releases:()=>D('releases'),remake:()=>D('remake'),
  hardwareStock:()=>D('hardwareStock'),partLabels:()=>D('partLabels'),
  stockfit:()=>D('stockfit'),usage:()=>D('usage'),market:()=>D('market'),voice:()=>D('voice'),layout:()=>D('layout'),
   inventory:()=>D('stock'),installation:()=>{Tool('select');switchMode('design');Installation(true);PhonePanel('properties')},shareCustomer:()=>D('share'),businessCenter:()=>D('business')
 }
 const menus:any={
  'Loyiha':[['Yangi loyiha','new','Ctrl+N'],['Ochish…','open','Ctrl+O'],['Saqlash','save','Ctrl+S'],[account?'Bulutga nusxa saqlash':'Faylga nusxa saqlash','saveAs'],['Nomini o‘zgartirish','rename'],['Korpus andozalari','presets'],['Ishlab chiqarish versiyalari','releases'],['Hamjamiyat shablonlari','market'],['Matndan loyiha','layout']],
  'Tahrirlash':[['Qaytarish','undo','Ctrl+Z'],['Takrorlash','redo','Ctrl+Y'],['Modul detallarini siljitish','editParts'],['Guruhlab tahrirlash','batch'],['Nusxa olish','copy','Ctrl+D'],['90° burish','rotate'],['Qatorni tekislash','align'],['Modullarni devorga moslash','wall'],['O‘chirish','delete','Del']],
  'Ko‘rinish':[['Sahnaga sig‘dirish','fit'],['O‘lcham chiziqlari','dims'],['Kataklar','grid'],['Magnit bog‘lash','snap'],['Xona o‘lchamlari','settings'],['Boshqaruv tugmalari','help']],
  'Hisob-kitob':[['Loyiha ish markazi','businessCenter'],['2D','installation'],['Ishlab chiqarish tekshiruvi','review'],['Qoldiq plitalar ombori','inventory'],['Furnitura qoldig‘i','hardwareStock'],['Detallar jadvali','parts'],['Presadka','drilling'],['Raskroy xaritasi','nesting'],['Stoleshnitsa','worktop'],['Loyiha smetasi','estimate'],['Qoldiqdan loyihalash','stockfit'],['Foydalanish sinovi','usage']],
  'Eksport':[['Mijozga 3D yuborish','shareCustomer'],['GibLab .project','giblab'],['Teshiklar DXF','drilling'],['Smeta va ishlab chiqarish paketi','estimate'],['A4 loyiha hisoboti','print'],['Yig‘ish kartasi PDF','assembly'],['Detal etiketkalari','partLabels'],['Detalni qayta ishlab chiqarish','remake']]
 }
 actions.current={edit,select,update,updatePart,openPartEditor,exitPartEditor,mode:switchMode,toast,fail,commands}
 useLayoutEffect(()=>{
  if(!mount.current)return
  const scene=new FurnitureScene(mount.current,{
    onSelect:(id:string)=>actions.current.select(id),
    onTransform:(id:string,patch:any)=>actions.current.update(id,patch),
    onPartSelect:setPartId,
    onPartTransform:(id:string,partId:string,delta:any)=>actions.current.updatePart(id,partId,delta),
    onNotice:(message:string)=>actions.current.toast(message),
    onFront:()=>Rev(x=>x+1)
  })
  sc.current=scene;Rev(x=>x+1);return ()=>scene.dispose?.()
 },[])
 useLayoutEffect(()=>{if(sc.current){sc.current.update(p,active.selected);if(lastTab.current!==active.id){lastTab.current=active.id;sc.current.resetView()}Rev(x=>x+1)}},[p,active.id,active.selected])
 useLayoutEffect(()=>{
   sc.current?.setPartEditor(partMode&&editableParts.length?m:null,editableParts,exploded,selectedPart?.id)
   if(m?.id===pendingPanelFocus.current){
     sc.current?.focusModule(m.id)
     pendingPanelFocus.current=''
   }
 },[partMode,m,editableParts,exploded,selectedPart?.id])
 useEffect(()=>{sc.current?.setTool(tool)},[tool])
 useEffect(()=>{sc.current?.setTheme(cad)},[cad])
 useEffect(()=>{sc.current?.setView(view)},[view])
 useEffect(()=>{sc.current?.setDisplay?.({grid,dimensions:dims,snap})},[grid,dims,snap,p])
 useLayoutEffect(()=>{sc.current?.setFacadesHidden(facadesHidden)},[facadesHidden])
 useEffect(()=>{if(mode==='design'){const id=requestAnimationFrame(()=>sc.current?.resize());return ()=>cancelAnimationFrame(id)}},[mode,collapsed,rightCollapsed,cad,phonePanel])
 useLayoutEffect(()=>{if(report.current && mode!=='design' && mode!=='catalog')renderReport(report.current,mode,p,a,api)},[mode,p,a,api])
 useEffect(()=>{
  try{localStorage.setItem(storageKey('mebel3d.workspace.2'),JSON.stringify({index,tabs:tabs.map(s=>({project:s.project,selected:s.selected,dirty:changed(s),token:s.token}))}));cacheWarned.current=false}
  catch{if(!cacheWarned.current){toast('Mahalliy tiklash joyi to‘ldi. Loyihani Ctrl+S bilan saqlang.');cacheWarned.current=true}}
  const before=(e:any)=>{if(tabs.some(changed)){e.preventDefault();e.returnValue=false}}
  window.addEventListener('beforeunload',before);return ()=>window.removeEventListener('beforeunload',before)
 },[tabs,index])
 useEffect(()=>{const handler=(e:KeyboardEvent)=>{
  if(e.key==='Escape'){D('');Menu('');E('');if(!dialog&&!error)actions.current.exitPartEditor();return}if(dialog||error)return
  const isInput=['INPUT','TEXTAREA','SELECT'].includes((e.target as HTMLElement)?.tagName)
  const k=e.key.toLowerCase(),ctrl=e.ctrlKey||e.metaKey
  if(isInput&&!(ctrl&&['s','o'].includes(k)))return
  const cmd=ctrl?({s:e.shiftKey?'saveAs':'save',o:'open',n:'new',z:e.shiftKey?'redo':'undo',y:'redo',d:'copy',p:'print'} as any)[k]:k==='delete'?'delete':null
  if(cmd){e.preventDefault();actions.current.commands[cmd]()}
 };window.addEventListener('keydown',handler);return ()=>window.removeEventListener('keydown',handler)},[dialog,error])
 const catProps={project:p,selected:m,library,setLibrary,add,preset:(s:string)=>newTab(example(s)),custom:()=>D('custom'),hardware:extra}
 async function exportCad(format:'svg'|'png'|'dxf'|'3d'){
  try{
   if(format==='3d'){
    const canvas=sc.current?.renderer?.domElement as HTMLCanvasElement|undefined
    if(!canvas)throw Error('3D sahna yuklanmagan.')
    const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('3D rasm saqlanmadi.')),'image/png'))
    download(p.name+' - 3D.png',blob)
   }else await planExport.current?.save(format)
   toast('Chizma eksport qilindi.')
  }catch(e:any){toast(e.message||'Chizmani eksport qilib bo‘lmadi.')}
 }
 return <div className="studio hybrid-split" data-theme="hybrid-split" data-viewport={cad?'cad-wireframe':'architectural'}>
 <header className="titlebar"><div className="brand"><span className="brand-mark"><img src="./assets/brand-mark.png" width={38} height={26} alt=""/></span><strong>Mebel<span>3D</span></strong><small>PRO</small></div>
 <nav className="menus">{Object.keys(menus).map(k=><div key={k}><button onClick={()=>Menu(menu===k?'':k)} className={menu===k?'open':''}>{k}</button>{menu===k&&<div className="flyout">{menus[k].map(([label,cmd,hint]:any)=><button key={cmd} onClick={()=>{Menu('');if(commands[cmd])commands[cmd]();else switchMode(cmd)}}><span>{label}</span><kbd>{hint}</kbd></button>)}</div>}</div>)}</nav>
 <button className="pro-entry" onClick={()=>D('workshopPro')}>Ustaxona PRO</button>
 <button className="assistant-btn" aria-label="AI yordamchi" onClick={()=>{setAssistantPrompt('');D('assistant')}}><Sparkles size={14}/><span>AI yordamchi</span></button><AccessClock/></header>
 {menu&&<div className="dismiss-menu" onClick={()=>Menu('')}/>}
 {dialog==='cloud'&&<CloudDialog close={()=>D('')} importFile={()=>{D('');void open()}} downloadFile={downloadProject}
  onOpen={v=>{newTab(parseProject(v.content),false,v.token);D('');toast('Bulutdagi loyiha ochildi')}}/>}
 <div className="projectbar"><IconBtn label="Namunaviy loyihalar" icon={House} onClick={()=>{setLibrary({...library,page:'Loyihalar',query:''});switchMode('catalog')}}/><div className="project-tabs">{tabs.map((s,idx)=><div key={s.id} className={'project-tab '+(idx===index?'on':'')}><button title={s.project.name} onClick={()=>I(idx)}>{s.project.name}{changed(s)?' •':''}</button><button aria-label={s.project.name+' tabini yopish'} onClick={()=>askClose(s.id)}><X size={12}/></button></div>)}</div><IconBtn icon={Plus} label="Yangi loyiha" onClick={commands.new}/><div className="fill"/><span className={'saved '+(changed(active)?'modified':'')}><span/>{changed(active)?'O‘zgartirilgan':active.token?'Saqlangan':'Mahalliy loyiha'}</span><IconBtn icon={Upload} label="Portfolioga joylash" className="icon-btn portfolio-open" onClick={()=>D('portfolio')}><span>Portfolioga joylash</span></IconBtn><button className="primary save" onClick={()=>save()}><Save size={15}/>Saqlash <kbd>Ctrl S</kbd></button></div>
 <div className={'workspace '+(collapsed?'collapsed':'')}><aside className="rail"><div><button data-mode="room2d" className={installation?'on':''} onClick={commands.installation}><Grid2X2 size={21} strokeWidth={1.55}/><span>2D</span></button>{modes.map(([k,label,Icon])=><button data-mode={k} className={mode===k?'on':''} key={k} onClick={()=>switchMode(k)}><Icon size={21} strokeWidth={1.55}/><span>{label}</span></button>)}</div><button onClick={()=>D('settings')}><Settings2 size={19}/><span>Sozlamalar</span></button></aside>
 <div className={'design-container'+(rightCollapsed?' right-collapsed':'')} data-phone-panel={phonePanel} hidden={mode!=='design'}>
 <nav className="phone-panels" aria-label="Mobil konstruktor">
   <button type="button" aria-pressed={phonePanel==='scene'} onClick={()=>PhonePanel('scene')}><Box size={17}/>3D</button>
   <button type="button" aria-pressed={cad} onClick={()=>{Cad(v=>!v);PhonePanel('scene')}}><Grid2X2 size={17}/>CAD</button>
   <button type="button" onClick={()=>switchMode('catalog')}><BookOpen size={17}/>Kutubxona</button>
   <button type="button" aria-pressed={phonePanel==='properties'} onClick={()=>{RightCollapsed(false);PhonePanel('properties')}}><SlidersHorizontal size={17}/>Xususiyatlar</button>
   <button type="button" aria-pressed={phonePanel==='materials'} onClick={()=>PhonePanel('materials')}><Layers3 size={17}/>Materiallar</button>
 </nav>{!collapsed&&<Catalog {...catProps} navigate={()=>switchMode('catalog')}/>}<main className="design">
 <div className="kitchen-style-bar"><label>Oshxona turi <select aria-label="Oshxona turi" value={p.settings?.kitchenStyle||'handles'} onChange={e=>{const value=e.target.value;edit(project=>{project.settings.kitchenStyle=value});}}><option value="handles">Ruchkali oshxona</option><option value="gola">Gola profilli oshxona</option></select></label><small>{p.settings?.kitchenStyle==='gola'?'Pastki: Gola profil · Tepa fasad: korpusdan 20 mm pastga chiqadi':'Oddiy ruchkalar bilan'}</small></div>
 <div className="toolbar">
   <IconBtn icon={PanelLeftClose} label="Kutubxonani yig‘ish yoki ochish" data-desktop-library="" active={collapsed} onClick={()=>C(!collapsed)}/>
   <IconBtn icon={SlidersHorizontal} label="Xususiyatlarni yig‘ish yoki ochish" className="icon-btn right-collapse" active={rightCollapsed} onClick={()=>RightCollapsed(v=>!v)}/>
   <button type="button" className={'cad-toggle'+(cad?' on':'')} aria-pressed={cad} onClick={()=>Cad(v=>!v)}><ScanLine size={16}/>{cad?'9-Rejim: 3D':'CAD / Chizma'}</button>
   <i/><IconBtn icon={MousePointer2} label="Tanlash" active={tool==='select'} onClick={()=>Tool('select')}><span>Tanlash</span></IconBtn>
   <IconBtn icon={EyeOff} label="Fasadsiz" active={facadesHidden} aria-pressed={facadesHidden} onClick={()=>{
     if(partMode)exitPartEditor()
     setFacadesHidden(hidden=>!hidden)
   }}><span>Fasadsiz</span></IconBtn>
   <IconBtn icon={Plus} label="Detal qo‘shish" className="icon-btn add-panel-btn" onClick={()=>add(blankPanelTemplate)}><span>Detal qo‘shish</span></IconBtn>
   {[[Move,'move','Siljitish'],[DoorOpen,'open','Ochish']].map(([Icon,k,label]:any)=>
     <IconBtn key={k} icon={Icon} label={label} active={tool===k} onClick={()=>Tool(k)}><span>{label}</span></IconBtn>)}
   <IconBtn icon={Layers3} label="Modul detallarini siljitish" active={partMode} disabled={!m} onClick={partMode?exitPartEditor:commands.editParts}><span>Detallar</span></IconBtn>
   <i/><IconBtn icon={RotateCw} label="90° burish" disabled={!m||partMode} onClick={commands.rotate}/>
   <IconBtn icon={Copy} label="Nusxa olish" disabled={!m||partMode} onClick={commands.copy}/>
   <IconBtn icon={Trash2} label="O‘chirish" disabled={!m||partMode} onClick={commands.delete}/>
   <div className="fill"/><IconBtn icon={Undo2} label="Qaytarish" disabled={!active.past.length} onClick={commands.undo}/>
   <IconBtn icon={Redo2} label="Takrorlash" disabled={!active.future.length} onClick={commands.redo}/>
 </div>
 <section className="canvas-wrap"><div className="scene-host" ref={mount}/>
 <div className="viewport-heading"><span className="viewport-index">01 / LOYIHA SAHNASI</span><strong>{cad?'Muhandislik chizmasi':'Mebel konstruktori'}</strong><small>{cad?'Aniq koordinatalar · mm':'3D sahna + 2D yuqori reja'}</small></div>
 <TopPlan ref={planExport} project={p} selected={active.selected} onSelect={select} cad={cad} onExpand={()=>Cad(true)}/>
 <div className="view-picker"><Box size={14}/><select aria-label="Sahna ko‘rinishi" value={view} onChange={e=>V(e.target.value)}>{Object.entries(camNames).map(([k,v]:any)=><option key={k} value={k}>{v}</option>)}</select></div>
 {cad&&<div className="cad-actions" aria-label="CAD eksport"><button onClick={()=>void exportCad('svg')}>SVG</button><button onClick={()=>void exportCad('dxf')}>DXF</button><button onClick={()=>void exportCad('png')}>2D PNG</button><button onClick={()=>void exportCad('3d')}>3D PNG</button></div>}
 <div className="scene-controls">{[[ZoomIn,'Yaqinlashtirish',()=>sc.current?.zoom(1.2)],[ZoomOut,'Uzoqlashtirish',()=>sc.current?.zoom(1/1.2)],[Maximize,'Sahnaga sig‘dirish',fit],[Grid2X2,'Kataklar',commands.grid,grid],[Ruler,'O‘lchamlar',commands.dims,dims],[Magnet,'Magnit bog‘lash',commands.snap,snap]].map(([Icon,label,fn,on]:any)=><IconBtn key={label} icon={Icon} label={label} active={on} onClick={fn}/>)}</div></section>
 <Palette a={a} m={m} target={!allMaterials&&m?.kind==='panel'?'front':target} setTarget={Target} all={allMaterials} setAll={AllMaterials} apply={material} expand={()=>D('materials')}/></main>
 {!rightCollapsed&&(installation?<Room2DPanel project={p} scene={sc.current} edit={edit} close={()=>Installation(false)}/>:partMode
   ? <PartInspector module={m} parts={editableParts} part={selectedPart} exploded={exploded} setExploded={setExploded}
       select={setPartId} move={delta=>selectedPart&&updatePart(m.id,selectedPart.id,delta)} changeEdges={changePartEdges} close={exitPartEditor}/>
   : <Inspector p={p} m={m} a={a} scene={sc.current} update={update} applyRailsToLowerCabinets={applyRailsToLowerCabinets} mode={switchMode} removeExtra={(id:string)=>extra({id},-1)} materialDialog={(k:string)=>{Target(k);D('materials')}}/>)}
 </div>
 {mode==='catalog'&&<div className="catalog-page"><Catalog {...catProps} navigate={()=>switchMode('design')} isFull/></div>}
 {mode!=='catalog'&&mode!=='design'&&<main className="report-page" ref={report}/>}</div>
 <footer className="status"><span><FileBox size={14}/>{p.name}</span><span>{p.modules.length} modul</span><span>{a.parts.length} detal</span><span>{a.sheets.length} list</span>{a.unplaced?.length>0&&<button onClick={()=>switchMode('nesting')}>{a.unplaced.length} detal sig‘madi</button>}<div className="fill"/><span>Jami narx</span><strong>{money(a.totals.total)}</strong></footer>
 {note&&<div role="status" className="toast"><Check size={16}/>{note}</div>}
 {dialog==='workshopPro'?<WorkshopPro project={p} analysis={a} selected={m} edit={edit} close={()=>D('')} scene={sc.current} openAI={(prompt:string)=>{setAssistantPrompt(prompt);D('assistant')}}/>:dialog==='business'?<BusinessCenter project={p} projectKey={active.token?.id||p.jobId} analysis={a} close={()=>D('')} updateProject={edit} createFromVoice={(modules:any[])=>{try{if(!Array.isArray(modules)||!modules.length)throw Error('Natijada loyiha modullari topilmadi. Matnni o‘zgartiring va qayta urinib ko‘ring.');const project=makeProject('Ovozdan tuzilgan loyiha',modules);if(project.modules.length!==modules.length)throw Error('Modullar loyihaga qo‘shilmadi. Qayta urinib ko‘ring.');newTab(project);D('');toast('Yangi loyiha yaratildi — yuqoridagi loyiha tabiga o‘tdim.')}catch(error:any){toast(error?.message||'Loyiha yaratilmadi.');return false}return true}}/>:['wall','releases','remake','hardwareStock','partLabels'].includes(dialog)?<ProductionWorkflow key={dialog}
   type={dialog} project={p} selected={m} analysis={a} close={()=>D('')} applyWall={applyWallPlan}
   exportPdf={exportProductionPdf} approve={approveRelease} saveFile={api.saveFile} edit={edit}/>:['presets','batch','review','assembly'].includes(dialog)?<ProductionTools key={dialog} type={dialog} project={p}
   module={m} analysis={a} close={()=>D('')} applyPreset={useCabinetPreset} applyBatch={applyModuleBatch}
   focus={(id:string)=>{D('');Tool('select');switchMode('design');select(id);sc.current?.focusModule(id)}}
   saveCard={saveAssemblyCard}/>:['stockfit','usage','market','voice'].includes(dialog)?<InnovationHub type={dialog} project={p} selected={m} analysis={a}
    stock={stock} scene={sc.current} close={()=>D('')} apply={applyInnovation}
    onClone={(copy:any)=>{newTab(parseProject(copy.content),false,copy.token);toast('Shablon nusxasi bulutga saqlandi.')}}
    onPhotoCreate={(draft:any)=>{newTab(parseProject(JSON.stringify(draft)),true,null);D('');toast('Suratdan qoralama ochildi. O‘lchamlarni tekshiring.')}}/>
    :dialog==='stock'?<div className="scrim"><section className="dialog workshop-stock"><header><h2>Qoldiq plitalar ombori</h2><button onClick={()=>D('')}>Yopish</button></header><div className="dialog-body workshop-form"><StockPanel project={p} state={stock} signature={signature} cut={cut} analysis={a}/></div></section></div>:dialog==='assistant'?<AssistantDialog close={()=>D('')} project={p} initialMode='advice' initialPrompt={assistantPrompt} onCreate={(project:any,keepOpen?:boolean)=>{newTab(parseProject(JSON.stringify(project)));if(!keepOpen)D('');toast('AI qoralamasi ochildi')}}/>:dialog==='portfolio'?<PortfolioDialog project={p} close={()=>D('')} api={portfolio} connectionCode={portfolioDevice} onConnected={()=>{clearDeviceLink();setPortfolioDevice(undefined)}}/>:dialog==='share'?<ShareDialog project={p} projectKey={active.token?.id||p.jobId} price={a.totals.total} close={()=>D('')}/>:dialog&&dialog!=='cloud'&&<Dialog key={dialog} type={dialog} quit={()=>D('')} ok={accept} p={dialog==='close'?tabs.find(s=>s.id===closing.current)?.project||p:p} m={m} a={a} target={!allMaterials&&m?.kind==='panel'?'front':target} allMaterials={allMaterials} setAllMaterials={AllMaterials} setMaterialTarget={Target}/> }
 {error&&<div className="scrim"><section className="dialog"><header><h2>Amalni bajarib bo‘lmadi</h2></header><div className="dialog-body"><p>{error}</p><button className="primary" onClick={()=>E('')}>Yopish</button></div></section></div>}
 </div>
}
createRoot(document.getElementById('root')!).render(<App/>)

