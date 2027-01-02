import {tr,useLanguage,LanguagePicker} from './i18n'
import {rememberSheetProfiles,restoreCloudSheetProfiles,saveCloudSheetProfiles,withRememberedSheetProfiles} from './store/sheetProfileDefaults'
import {carcassSizeFits,projectCarcassThickness} from './core/projectCarcass.js'
import React,{useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {Box,PanelTop,BookOpen,Layers3,ScanLine,Scissors,ReceiptText,FileSpreadsheet,PanelsTopLeft,Settings2,Plus,X,House,Save,FolderOpen,ChevronDown,ChevronRight,Check,CheckCheck,MousePointer2,Move,RotateCw,DoorOpen,Ruler,Copy,Trash2,Maximize,Grid2X2,ZoomIn,ZoomOut,Undo2,Redo2,Sparkles,Keyboard,Magnet,LayoutGrid,FileBox,Diamond,Package,PanelLeftClose,AlignStartVertical,Monitor,Printer,SlidersHorizontal,MoreVertical,Factory} from 'lucide-react'
import {catalog,partsForModule,blankPanelTemplate} from './core/index.js'
import {applyCabinetPreset,cabinetPreset} from './core/cabinetPresets.js'
import {ProductionTools} from './ui/ProductionTools'
import {ProductionWorkflow} from './ui/ProductionWorkflow'
import {productionManifest,saveProductionRelease} from './core/productionWorkflow.js'
import {productionZip} from './views/archive.js'
import {workshopLabelsDocument} from './views/productionPrint.js'
import {isLowerCabinet} from './core/lowerCabinet.js'
import {translatePart} from './core/partPositions.js'
import {assemblyTemplate} from './core/manualAssembly.js'
import {detailMutation} from './core/detailMutation.js'
import {parseWorkshopVoice,thicknessAxis} from './core/voiceWorkshop.js'
import {VoiceWorkshop} from './ui/VoiceWorkshop'
import {makeVoiceModule} from './core/liveVoice.js'
import {setPartEdgeBands,edgeSegments,edgeThicknessAt} from './core/edgebandEngine.js'
import type {EdgeSide} from './core/types'
import {FurnitureScene} from './scene/index.js'
import {placementIssue,placementChangeIssue,placementSetIssue,freeModulePosition} from './scene/placement.js'
import {resizeWardrobeNeighbors,seatWardrobeSection} from './scene/wardrobePlacement.js'
import {SceneQuickDimensions} from './ui/SceneQuickDimensions'
import {KitchenFit} from './ui/KitchenFit'
import {OpeningCheck} from './ui/OpeningCheck'
import {FacadeComparison} from './ui/FacadeComparison'
import {showChecks} from './scene/installation.js'
import {focusReportPart,renderReport,stageProjectPrint,stageAssemblyCards,stagePartLabels,stageReplacementCard,stageMountingPlan} from './views/index.js'
import {makeProject,makeKitchenProject,example,session,restore,editSession,history,changed,nextPosition,parseProject,money,uuid,createProjectModule,rememberRailDepths,saveCloudRailDefaults,rememberCarcassThickness,saveCloudCarcassThickness,withRememberedCarcassThickness} from './store/project'
import {Inspector,Palette,IconBtn} from './ui/Panels'
import {Catalog,initialLibraryView} from './ui/Catalog'
import {PartInspector} from './ui/PartInspector'
import {Dialog} from './ui/Dialog'
import {ShareDialog} from './ui/ShareDialog'
import {BusinessCenter} from './ui/BusinessCenter'
import {StockPanel} from './ui/StockPanel'
import {Room2DPanel} from './ui/Room2DPanel'
import {readStock,analyzeWithStock} from './core/offcuts.js'
import {EyeOff,Upload} from 'lucide-react'
import {AssistantDialog} from './ui/AssistantDialog'
import {commitAssistantAction,previewAssistantAction} from './core/assistantActions.js'
import {instantiatePersonalTemplate} from './core/personalTemplates.js'
import {UstaRobot,type RobotMood} from './ui/UstaRobot'
import {PortfolioDialog} from './ui/PortfolioDialog'
import {portfolio,deviceLink,clearDeviceLink,takeSellerModel} from '../web/portfolio'
import {SellerImportDialog} from './ui/SellerImportDialog'
import {freshSellerProject,insertSellerModel} from './core/sellerModelImport.js'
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
 const uiLanguage=useLanguage()
 const initial=useMemo(restore,[]),[tabs,Tabs]=useState<any[]>(initial.tabs),[index,I]=useState(initial.index)
 const active=tabs[index]||tabs[0],p=active.project,m=p.modules.find((v:any)=>v.id===active.selected)
 const [mode,Mode]=useState('design'),[dialog,D]=useState(''),[menu,Menu]=useState(''),[tool,Tool]=useState('select'),[view,V]=useState('3d'),[target,Target]=useState('front')
 const [opening,Opening]=useState<{project:any;rows:any[]}|null>(null)
 const [fitTemplate,FitTemplate]=useState('')
 const [portfolioDevice,setPortfolioDevice]=useState(deviceLink)
 const [sellerModel,setSellerModel]=useState(takeSellerModel)
 useEffect(()=>{if(sellerModel)D('sellerImport')},[sellerModel])
 useEffect(()=>{if(portfolioDevice)D('portfolio')},[portfolioDevice])
 const [allMaterials,AllMaterials]=useState(false)
 const [facadesHidden,setFacadesHidden]=useState(false)
 const [assistantPrompt,setAssistantPrompt]=useState('')
 const [quickDimension,setQuickDimension]=useState<{id:string;axis:'w'|'h'|'d';seq:number}|null>(null)
 const [robotMood,setRobotMood]=useState<RobotMood>('help')
 const robotTimer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined)
 const reactRobot=(mood:RobotMood)=>{clearTimeout(robotTimer.current);setRobotMood(mood);robotTimer.current=setTimeout(()=>setRobotMood('help'),4200)}
 const chooseRobot=(mood:RobotMood)=>{clearTimeout(robotTimer.current);setRobotMood(mood)}
 useEffect(()=>()=>clearTimeout(robotTimer.current),[])
 const [grid,G]=useState(true),[dims,H]=useState(true),[snap,N]=useState(true),[note,Note]=useState(''),[revision,Rev]=useState(0)
 const [phonePanel,PhonePanel]=useState<'scene'|'properties'|'materials'>('scene')
 const [mobileMenu,MobileMenu]=useState('')
 const [isMobile,IsMobile]=useState(()=>window.matchMedia('(max-width:820px)').matches)
 useEffect(()=>{const media=window.matchMedia('(max-width:820px)');const change=()=>{IsMobile(media.matches);MobileMenu('')};media.addEventListener('change',change);return()=>media.removeEventListener('change',change)},[])
 const [collapsed,C]=useState(false),[error,E]=useState('')
 const [library,setLibrary]=useState(initialLibraryView)
 const [partId,setPartId]=useState('')
 const [exploded,setExploded]=useState(true)
 const pendingPanelFocus=useRef(''),liveFit=useRef(false)
 const pendingReportPart=useRef('')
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
 function placementStocks(){return new Map<string,any>((a.materials||[]).map((record:any)=>[record.id,record]))}
 const corpusThickness=projectCarcassThickness(p.settings)
 const carcassSaveVersion=useRef(0)
 function fitsCarcass(module:any,thickness:number){
   const top=module.worktop&&module.kind!=='countertop'?(placementStocks().get(module.worktop)?.thickness||38):0
   return carcassSizeFits(module,thickness,top)
 }
 function chooseCarcassThickness(value:string){
   const thickness=value==='16'?16:value==='18'?18:null
   const tooSmall=thickness&&p.modules.find((module:any)=>!fitsCarcass(module,thickness))
   if(tooSmall){toast(tooSmall.name+': korpus uchun '+thickness+' mm plita sig‘maydi.');return false}
   edit(project=>{if(thickness)project.settings.carcassThickness=thickness;else delete project.settings.carcassThickness})
   const version=++carcassSaveVersion.current
   if(thickness){
     rememberCarcassThickness(thickness)
     toast('Loyiha korpusi '+thickness+' mm. Bulutga saqlanmoqda…')
     void saveCloudCarcassThickness(thickness).then(()=>{
       if(version===carcassSaveVersion.current)toast('Standart korpus qalinligi bulutga saqlandi: '+thickness+' mm.')
     }).catch(()=>{
       if(version===carcassSaveVersion.current)toast('Qalinlik qurilmada saqlandi. Bulutga saqlanmadi.')
     })
   }else toast('Har modulning o‘z qalinligi qo‘llanadi.')
   return true
 }
 function update(id:string,patch:any,checkedPath=false){
   const before=p.modules.find((v:any)=>v.id===id)
   if(!before)return false
   if(corpusThickness&&!fitsCarcass({...before,...patch},corpusThickness)){toast('Bu o‘lchamga loyiha korpus plitasi sig‘maydi.');return false}
   if(before.kind==='custom'&&['w','h','d','thickness'].some(k=>k in patch)){toast('Erkin modul o‘lchami detallardan hisoblanadi. Detalni tahrirlang.');return false}
   const room=p.room||p.settings?.room, stocks=placementStocks()
   const neighbors=snap?resizeWardrobeNeighbors(before,patch,p.modules):new Map()
   const apply=(module:any)=>module.id===id?{...module,...patch}:neighbors.has(module.id)?{...module,...neighbors.get(module.id)}:module
   const issue=neighbors.size
     ?placementSetIssue(p.modules,p.modules.map(apply),room,stocks)
     :placementChangeIssue(before,patch,p.modules,room,stocks,checkedPath)
   if(issue){toast(issue.message);return false}
   if(['w','h','d','thickness','x','y','z'].some(k=>k in patch))reactRobot('measure')
   edit(project=>{project.modules=project.modules.map(apply)})
   return true
 }
 function guardedPlacementEdit(fn:(draft:any)=>void,raise=false){
   const draft=structuredClone(p)
   fn(draft)
   const issue=placementSetIssue(p.modules,draft.modules,draft.room||draft.settings?.room,placementStocks())
   if(issue){
     if(raise)throw Error(issue.message)
     toast(issue.message);return false
   }
   edit(project=>Object.assign(project,draft))
   return true
 }
 function workshopEdit(fn:(draft:any)=>void){return guardedPlacementEdit(fn,true)}
 function placeNew(v:any){
   if(corpusThickness&&!fitsCarcass(v,corpusThickness)){toast('Bu modulga loyiha korpus plitasi sig‘maydi.');return false}
   const pos=freeModulePosition(v,p.modules,p.room||p.settings?.room,placementStocks())
   if(!pos){toast('Modul uchun bo‘sh joy topilmadi. Xona o‘lchami yoki joylashuvni tekshiring.');return false}
   Object.assign(v,pos);return true
 }
 function applyRailsToLowerCabinets(frontRailDepth:number,rearRailDepth:number){
   const lowerCabinets=p.modules.filter(isLowerCabinet)
   if(!lowerCabinets.length || !Number.isFinite(frontRailDepth) || !Number.isFinite(rearRailDepth))return
   const rails={frontRailDepth,rearRailDepth}
   rememberRailDepths(rails)
   void saveCloudRailDefaults(rails).catch(()=>toast('Planka andozasi qurilmaga saqlandi; bulutga yozilmadi.'))
   edit(project=>{
     project.settings.lowerCabinetRailDepths=rails
     for(const module of project.modules){
       if(isLowerCabinet(module))Object.assign(module,rails)
     }
   })
   toast(lowerCabinets.length+' ta pastki shkafga planka sozlamalari qo‘llandi. O‘lchamlar yangi loyihalar uchun ham eslab qolindi.')
 }
 function mutateDetail(id:string,action:any){
   const original=p.modules.find((v:any)=>v.id===id)
   if(!original){toast('Avval modul tanlang.');return false}
   try{
     const result=detailMutation(original,p,action)
     if(result.module.kind==='custom'){
       const issue=placementChangeIssue(original,result.module,p.modules,p.room||p.settings?.room,placementStocks())
       if(issue)throw Error(issue.message)
     }else{
       // Keep the original parametric envelope unchanged; only changed protruding
       // details are checked outside it. Joints inside a module remain editable.
       const previous=new Map(result.previous.map((part:any)=>[part.id,part]))
       for(const part of result.parts){
         const old:any=previous.get(part.id)
         if(old&&['x','y','z','sx','sy','sz'].every(k=>old[k]===part[k]))continue
         if(part.x>=-1&&part.y>=-1&&part.z>=-1&&part.x+part.sx<=original.w+1&&part.y+part.sy<=original.h+1&&part.z+part.sz<=original.d+1)continue
         const rad=(original.rotation||0)*Math.PI/180
         const proxy={id:original.id,kind:'panel',name:original.name+' / '+part.name,x:(original.x||0)+part.x*Math.cos(rad)+part.z*Math.sin(rad),y:(original.y||0)+part.y,z:(original.z||0)-part.x*Math.sin(rad)+part.z*Math.cos(rad),w:part.sx,h:part.sy,d:part.sz,rotation:original.rotation||0}
         const hit=placementIssue(proxy,p.modules,p.room||p.settings?.room,placementStocks())
         if(hit)throw Error(hit.message)
       }
     }
     edit(project=>{const index=project.modules.findIndex((v:any)=>v.id===id);if(index>=0)project.modules[index]=result.module})
     if(result.partId)setPartId(result.partId)
     reactRobot('measure');return true
   }catch(error:any){toast(error?.message||'Detal o‘zgarmadi.');return false}
 }
 function updatePart(id:string,partId:string,delta:Partial<Record<'x'|'y'|'z',number>>|null){
   return mutateDetail(id,{kind:'move',partId,delta})
 }
 function resizeDetail(patch:any){return m&&selectedPart?mutateDetail(m.id,{kind:'resize',partId:selectedPart.id,patch}):false}
 function addDetail(plane:string){return m?mutateDetail(m.id,{kind:'append',plane}):false}
 function changeDetailMaterial(material:string){return m&&selectedPart&&a.materials.some((v:any)=>v.id===material)?mutateDetail(m.id,{kind:'material',partId:selectedPart.id,material}):false}
 function removeDetail(){return m&&selectedPart?mutateDetail(m.id,{kind:'remove',partId:selectedPart.id}):false}
 function changePartEdges(patch:Partial<Record<EdgeSide,number>>|null){
   if(!m||!selectedPart)return
   edit(project=>{
     const module=project.modules.find((item:any)=>item.id===m.id)
     if(module)setPartEdgeBands(module,selectedPart.id,patch)
   })
 }
 function openPartEditor(id:string,partId=''){
   select(id);setPartId(partId);Tool('parts');switchMode('design');if(isMobile)PhonePanel('properties')
 }
 function exitPartEditor(){if(tool==='parts'){Tool('select');if(isMobile)PhonePanel('scene')}}
 function switchMode(k:string){Mode(k);Menu('');MobileMenu('');PhonePanel('scene')}
 function newTab(pr:any,dirty=true,token:any=null){const newS={...session(pr,dirty),token};Tabs(ss=>[...ss,newS]);I(tabs.length);switchMode('design')}
 function add(def:any){
   if(p.modules.length>=500){toast('Bir loyihada 500 tagacha modul bo‘ladi.');return false}
   const v=createProjectModule(def,p)
   const joined=snap&&seatWardrobeSection(v,m,p.modules,p.room||p.settings?.room)
   Object.assign(v,joined||nextPosition(p.modules,v))
   if(v.kind==='panel'){
     if(p.modules.length)v.x+=100
     pendingPanelFocus.current=v.id
     Tool('select')
   }
   if(!placeNew(v))return false
   if(window.matchMedia('(max-width:820px)').matches){pendingPanelFocus.current=v.id;Tool('select')}
   mapTab(s=>({...editSession(s,p=>p.modules.push(v)),selected:v.id}))
   switchMode('design')
   if(v.kind==='custom'){Tool('parts');setPartId(v.id+'/manual1');if(isMobile)PhonePanel('properties')}
   reactRobot('cabinet');toast(v.name+' qo‘shildi');return true
 }
 function addSeller(raw:any){
   const result=insertSellerModel(raw,p)
   mapTab(s=>({...editSession(s,project=>{project.materials=result.materials;project.modules.push(...result.modules)}),selected:result.modules[0].id}))
   pendingPanelFocus.current=result.modules[0].id;Tool('select');switchMode('design');toast(result.modules.length+' ta Seller moduli qo‘shildi');return true
 }
 function newSeller(raw:any){newTab(freshSellerProject(raw));Tool('select');toast('Seller modeli yangi loyiha sifatida ochildi')}
 function addPersonal(entry:any){
   try{const result=instantiatePersonalTemplate(entry,p,nextPosition)
     mapTab(s=>({...editSession(s,project=>{project.materials=result.materials;project.hardwareCatalog=result.hardwareCatalog;project.modules.push(result.module)}),selected:result.module.id}))
     pendingPanelFocus.current=result.module.id;Tool('select');switchMode('design');reactRobot('cabinet');toast(entry.name+' qo‘shildi');return true
   }catch(error:any){toast(error?.message||'Andoza qo‘shilmadi.');return false}
 }
 function applyAssistantAction(preview:any){
   try{
     const result=commitAssistantAction(preview,p,m?.id,createProjectModule,nextPosition)
     mapTab(s=>({...editSession(s,project=>{project.modules=result.modules}),selected:result.selectedId}))
     pendingPanelFocus.current=result.selectedId;Tool('select');switchMode('design');D('');reactRobot('ready');toast(result.label);return true
   }catch(error:any){toast(error?.message||'Amal bajarilmadi.');return false}
 }
 function executeLiveVoice(action:any){
   if(action.kind==='new'){newTab(makeProject('Ovozli loyiha'));Tool('select');V('3d');return 'Yangi bo‘sh loyiha ochildi.'}
   if(action.kind==='selectModule'){
     const item=action.index===-1?p.modules.at(-1):p.modules[action.index-1]
     if(!item)throw Error('Bunday tartibdagi modul yo‘q.')
     select(item.id);Tool('select');switchMode('design');return item.name+' tanlandi.'
   }
   if(action.kind==='removeSelected'){
     const item=action.last?p.modules.at(-1):m;if(!item)throw Error('Olib tashlash uchun modul tanlanmagan.')
     mapTab(s=>({...editSession(s,project=>project.modules=project.modules.filter((v:any)=>v.id!==item.id)),selected:null}))
     liveFit.current=true;switchMode('design');return item.name+' olib tashlandi. Orqaga qaytarish mumkin.'
   }
   if(action.kind==='view'){Tool('select');switchMode('design');V('3d');requestAnimationFrame(()=>sc.current?.resetView());return 'Butun loyiha ko‘rsatildi.'}
   if(action.kind==='roomSize'){
     const room={...(p.room||p.settings?.room||{w:6000,h:2800,d:4000}),[action.axis]:action.value}
     if(!guardedPlacementEdit(draft=>{draft.room=room;draft.settings.room=room}))throw Error('Xona o‘lchami o‘zgarmadi; modullarni tekshiring.')
     liveFit.current=true;return 'Xona: '+room.w+' × '+room.h+' × '+room.d+' mm.'
   }
   if(action.kind==='moveModule'||action.kind==='rotateModule'){
     if(!m)throw Error('Avval modulni tanlang.')
     if(!update(m.id,action.kind==='moveModule'?{[action.axis]:action.value}:{rotation:action.value}))throw Error('Modul joyi o‘zgarmadi.')
     return m.name+' joylashuvi o‘zgardi.'
   }
   if(action.kind==='addModule'){
     const item=makeVoiceModule(action,p,m,catalog,createProjectModule,nextPosition,placementStocks())
     if(corpusThickness&&!fitsCarcass(item,corpusThickness))throw Error('Korpus qalinligi bu o‘lchamga sig‘maydi.')
     liveFit.current=true;Tool('select');V('3d');switchMode('design')
     mapTab(s=>({...editSession(s,project=>project.modules.push(item)),selected:item.id}))
     reactRobot('cabinet');return item.name+' qo‘shildi · '+item.w+' × '+item.h+' × '+item.d+' mm.'
   }
   if(action.kind==='legacy')return executeVoice(action.text)
   throw Error('Bu amal qo‘llanmaydi.')
 }
 function executeVoice(text:string){
   const action:any=parseWorkshopVoice(text)
   if(action.kind==='undo'||action.kind==='redo'){
     const forward=action.kind==='redo';if(!(forward?active.future:active.past).length)throw Error('Qaytariladigan amal yo‘q.')
     mapTab(s=>history(s,forward));return forward?'Amal takrorlandi.':'Oxirgi amal qaytarildi.'
   }
   if(action.kind==='assembly'){if(!add(assemblyTemplate))throw Error('Yangi modulga joy topilmadi.');return 'Erkin modul yaratildi.'}
   if(action.kind==='selectPart'){
     if(!m)throw Error('Avval modulni tanlang.')
     const parts=partsForModule(m,p);const item=parts[action.index-1]
     if(!item)throw Error('Bunday tartib raqamli detal yo‘q.')
     openPartEditor(m.id,item.id);return item.name+' tanlandi.'
   }
   if(action.kind==='append'){if(!m)throw Error('Avval modulni tanlang.');if(!addDetail(action.plane))throw Error('Detal qo‘shilmadi. Joylashuvni tekshiring.');Tool('parts');if(isMobile)PhonePanel('properties');return 'Detal qo‘shildi.'}
   if(action.kind==='resize'){
     if(!m)throw Error('Avval modulni tanlang.')
     if(action.explicitPart||partMode||m.kind==='custom'||m.kind==='panel'){
       const parts=partsForModule(m,p),part=parts.find((q:any)=>q.id===partId)||((partMode||m.kind==='panel')?parts[0]:null)
       if(!part)throw Error('Avval detalni tanlang. Masalan: “detal 1 ni tanla”.')
       const axis=action.axis==='thickness'?thicknessAxis(part):action.axis
       const value=action.relative?part[axis]+action.relative*action.value:action.value
       if(!mutateDetail(m.id,{kind:'resize',partId:part.id,patch:{[axis]:value}}))throw Error('O‘lcham o‘zgarmadi. Joylashuvni tekshiring.')
       Tool('parts');if(isMobile)PhonePanel('properties');return part.name+' — '+value+' mm.'
     }
     const axis=({sx:'w',sy:'h',sz:'d',thickness:m.kind==='panel'?'d':'thickness'} as any)[action.axis]
     const value=action.relative?m[axis]+action.relative*action.value:action.value
     if(!Number.isFinite(value)||value<1||value>15000||!update(m.id,{[axis]:value}))throw Error('Modul o‘lchami o‘zgarmadi.')
     return m.name+' — '+value+' mm.'
   }
   if(action.kind==='movePart'){
     const part=m&&partsForModule(m,p).find((q:any)=>q.id===partId)
     if(!part)throw Error('Avval kerakli detalni tanlang.')
     const delta=action.relative?action.value:action.value-part[action.axis]
     if(!mutateDetail(m.id,{kind:'move',partId:part.id,delta:{[action.axis]:delta}}))throw Error('Detal siljitilmadi.')
     return part.name+' siljitildi.'
   }
   const command=action.kind==='catalog'?action.width+' mm '+action.name+" qo'sh":action.command
   const preview=previewAssistantAction(command,p,m?.id,createProjectModule,nextPosition)
   if(preview.error)throw Error(preview.error)
   const result=commitAssistantAction(preview,p,m?.id,createProjectModule,nextPosition)
   mapTab(s=>({...editSession(s,project=>{project.modules=result.modules}),selected:result.selectedId}))
   pendingPanelFocus.current=result.selectedId;Tool('select');switchMode('design');reactRobot('ready');return result.label
 }
 function remove(){if(!m)return;mapTab(s=>{const r=editSession(s,p=>p.modules=p.modules.filter((v:any)=>v.id!==m.id));return {...r,selected:r.project.modules[0]?.id??null}})}
 function duplicate(){if(!m)return;if(p.modules.length>=500){toast('Modul soni chegaraga yetdi.');return}const v={...structuredClone(m),id:uuid(),...nextPosition(p.modules,m)};if(!placeNew(v))return;mapTab(s=>({...editSession(s,p=>p.modules.push(v)),selected:v.id}));toast('Nusxa qo‘shildi')}
 function align(){
   if(!m)return
   const next=structuredClone(p.modules),group=next.filter((v:any)=>Math.abs(v.y-m.y)<50).sort((a:any,b:any)=>a.x-b.x)
   let cursor=Math.min(...group.map((v:any)=>v.x))
   for(const v of group){v.x=cursor;v.z=m.z;v.rotation=0;cursor+=v.w}
   const stocks=placementStocks()
   for(const v of group){const issue=placementIssue(v,next,p.room||p.settings?.room,stocks);if(issue){toast('Qator tekislanmadi: '+issue.message);return}}
   edit(project=>{project.modules=next});toast('Qator tekislandi')
 }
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
   try{const saved=JSON.stringify(p);const r=await browserStudio.save({token:active.token,name:p.name,content:JSON.stringify(p,null,2),saveAs:as});mapTab(s=>({...s,token:r.token,saved}),active.id);reactRobot('ready');toast((account?'Bulutga saqlandi · ':'Fayl yuklandi · ')+r.name)}catch(e){fail(e)}finally{saving.current.delete(active.id)}
 }
 function downloadProject(){download(p.name+'.m3d',JSON.stringify(p,null,2))}
 const api=useMemo(()=>({
  saveFile:async(name:string,data:any)=>{try{const r=await browserStudio.exportFile(name,data);if(r)actions.current.toast('Eksport qilindi · '+r);return r}catch(e){actions.current.fail(e);return null}},
  inventory:()=>D('stock'),compareFacades:()=>D('facadeComparison'),print:async()=>browserStudio.print(),select:(id:string)=>{actions.current.exitPartEditor();actions.current.select(id);actions.current.mode('design')},
  editPart:(id:string,partId:string)=>actions.current.openPartEditor(id,partId),
  changeSettings:(patch:any)=>actions.current.changeReportSettings(patch),updateModule:(id:string,patch:any)=>actions.current.update(id,patch)
 }),[])
 function changeReportSettings(patch:any){
   edit(project=>Object.assign(project.settings,patch))
   if(!Object.hasOwn(patch,'sheetProfiles'))return
   const profiles=rememberSheetProfiles(patch.sheetProfiles)
   const owner=account?.id
   if(!owner)return
   void saveCloudSheetProfiles(profiles).then(()=>{
     if(account?.id===owner)toast('List sozlamalari hisobingizga saqlandi.')
   }).catch(()=>{
     if(account?.id===owner)toast('List sozlamalari qurilmada saqlandi. Bulutga yozish uchun yana Qo‘llash tugmasini bosing.')
   })
 }
 function openNewDraft(create:()=>any){
   const owner=account?.id
   void restoreCloudSheetProfiles().catch(()=>{
     if(account?.id===owner)toast('List sozlamalari qurilmadagi oxirgi qiymatlardan olindi.')
   }).then(()=>{
     if(account?.id===owner)actions.current.newTab(withRememberedSheetProfiles(create()))
   })
 }
 function closeTab(id:string){
  const pos=tabs.findIndex(s=>s.id===id),rest=tabs.filter(s=>s.id!==id)
  if(!rest.length){Tabs([session(makeProject('Yangi loyiha'))]);I(0)}else{Tabs(rest);I(Math.max(0,Math.min(rest.length-1,pos<index?index-1:index)))}
 }
 function askClose(id:string){if(changed(tabs.find(s=>s.id===id))){closing.current=id;D('close')}else closeTab(id)}
 function accept(value:any){
  if(dialog==='close')closeTab(closing.current)
  if(dialog==='new')openNewDraft(()=>makeProject(value))
  if(dialog==='rename')edit(p=>p.name=value)
  if(dialog==='materials')material(value)
  if(dialog==='layout')openNewDraft(()=>makeProject('Matndan tuzilgan loyiha',value))
  if(dialog==='settings')edit(p=>{p.room=value.room;p.settings.kitchenStyle=value.kitchenStyle})
  if(dialog==='custom'){if(p.modules.length>=500){toast('Modul soni chegaraga yetdi.');return}const v=createProjectModule(value,p);Object.assign(v,nextPosition(p.modules,v));if(!placeNew(v))return;mapTab(s=>({...editSession(s,p=>{p.customCatalog??=[];p.customCatalog.push(value);p.modules.push(v)}),selected:v.id}));switchMode('design')}
  D('')
 }
 async function print(){
   let paper:HTMLElement|undefined
   try{paper=stageProjectPrint(p,a);await browserStudio.print()}catch(e){fail(e)}finally{paper?.remove()}
 }
 async function exportMountingPdf(){
   const paper=stageMountingPlan(p)
   try{await browserStudio.printPdf(p.name+' · Montaj')}catch(e){fail(e)}finally{paper.remove()}
 }
 function useCabinetPreset(value:any,all:boolean){
   const preset=cabinetPreset(value)
   if(!preset)return
   const targetId=m?.id
   const rails={frontRailDepth:preset.frontRailDepth,rearRailDepth:preset.rearRailDepth}
   if(!guardedPlacementEdit(project=>{
     project.modules=project.modules.map((mod:any)=>(all || mod.id===targetId)?applyCabinetPreset(mod,preset):mod)
     if(all){
       project.settings.lowerCabinetPreset=preset
       project.settings.lowerCabinetRailDepths=rails
     }
   }))return
   if(all){rememberRailDepths(rails);void saveCloudRailDefaults(rails).catch(()=>toast('Planka andozasi qurilmaga saqlandi; bulutga yozilmadi.'))}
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
   if(!guardedPlacementEdit(project=>{
     for(const mod of project.modules){
       if(positions.has(mod.id))mod.x=positions.get(mod.id)
     }
     if(plan.filler)project.modules.push(plan.filler)
   }))return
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
     extras.push({name:'sex-qr-etiketkalar.html',data:workshopLabelsDocument(release,location.origin)})
     const packageBytes=productionZip(p,a,extras)
     if(packageBytes.byteLength>128*1024*1024)throw Error('Ishlab chiqarish ZIP hajmi 128 MB dan oshdi.')
     return await saveProductionRelease(release,packageBytes)
   }finally{paper?.remove()}
 }
 function applyInnovation(plan:any){
   if(plan.type==='resize'&&!update(plan.id,{w:plan.width}))return false
   if(plan.type==='add'){
     const issue=placementSetIssue(p.modules,[...p.modules,plan.module],p.room||p.settings?.room,placementStocks())
     if(issue){toast(issue.message);return false}
     if(p.modules.length>=500){toast('Modul soni chegaraga yetdi.');return false}
     mapTab(s=>({...editSession(s,p=>p.modules.push(plan.module)),selected:plan.module.id}))
   }
   toast(plan.label||'Loyiha yangilandi.')
   return true
 }
 function fit(){sc.current?.resetView()}
 function fitPreset(name:string){FitTemplate(name);D('kitchenFit');Menu('')}
 function highlightOpenings(rows:any[],id?:string){
   D('');Installation(false);Tool('select');switchMode('design');Opening({project:p,rows})
   if(id){select(id);sc.current?.focusModule(id)}
 }
 const commands:any={
  new:()=>D('new'),open:()=>D('cloud'),save:()=>save(),saveAs:()=>save(true),rename:()=>D('rename'),undo:()=>mapTab(s=>history(s,false)),redo:()=>mapTab(s=>history(s,true)),
  copy:()=>!partMode&&duplicate(),delete:()=>!partMode&&remove(),align:()=>!partMode&&align(),
  rotate:()=>!partMode&&m&&update(m.id,{rotation:((m.rotation||0)+90)%360}),fit,grid:()=>G(!grid),dims:()=>H(!dims),snap:()=>N(!snap),settings:()=>D('settings'),help:()=>D('commands'),print,material:()=>D('materials'),
  editParts:()=>m?openPartEditor(m.id):toast('Avval modul tanlang'),
  presets:()=>D('presets'),batch:()=>D('batch'),review:()=>D('review'),assembly:()=>D('assembly'),
  wall:()=>D('wall'),releases:()=>D('releases'),remake:()=>D('remake'),
  kitchenFit:()=>fitPreset(p.settings?.kitchenTemplate||p.name),openings:()=>D('openings'),
  facadeComparison:()=>D('facadeComparison'),mountingPdf:()=>void exportMountingPdf(),
  hardwareStock:()=>D('hardwareStock'),partLabels:()=>D('partLabels'),
  stockfit:()=>D('stockfit'),usage:()=>D('usage'),market:()=>D('market'),voice:()=>D('voice-workshop'),layout:()=>D('layout'),
   inventory:()=>D('stock'),installation:()=>{Tool('select');switchMode('design');Installation(true);PhonePanel('properties')},shareCustomer:()=>D('share'),businessCenter:()=>D('business')
 }
 const menus:any={
  'Loyiha':[['Yangi loyiha','new','Ctrl+N'],['Ochish…','open','Ctrl+O'],['Saqlash','save','Ctrl+S'],[account?'Bulutga nusxa saqlash':'Faylga nusxa saqlash','saveAs'],['Nomini o‘zgartirish','rename'],['Oshxonani xonaga moslash','kitchenFit'],['Korpus andozalari','presets'],['Ishlab chiqarish versiyalari','releases'],['Hamjamiyat shablonlari','market'],['Matndan loyiha','layout']],
  'Tahrirlash':[['Qaytarish','undo','Ctrl+Z'],['Takrorlash','redo','Ctrl+Y'],['Modul detallarini siljitish','editParts'],['Guruhlab tahrirlash','batch'],['Nusxa olish','copy','Ctrl+D'],['90° burish','rotate'],['Qatorni tekislash','align'],['Modullarni devorga moslash','wall'],['O‘chirish','delete','Del']],
  'Ko‘rinish':[['Sahnaga sig‘dirish','fit'],['O‘lcham chiziqlari','dims'],['Kataklar','grid'],['Magnit bog‘lash','snap'],['Xona o‘lchamlari','settings'],['Boshqaruv tugmalari','help']],
  'Hisob-kitob':[['Loyiha ish markazi','businessCenter'],['2D','installation'],['Eshik va tortma ochilishini tekshirish','openings'],['Ishlab chiqarish tekshiruvi','review'],['Qoldiq plitalar ombori','inventory'],['Furnitura qoldig‘i','hardwareStock'],['Detallar jadvali','parts'],['Presadka','drilling'],['Raskroy xaritasi','nesting'],['Stoleshnitsa','worktop'],['Loyiha smetasi','estimate'],['Fasad narxlarini solishtirish','facadeComparison'],['Qoldiqdan loyihalash','stockfit'],['Foydalanish sinovi','usage']],
  'Eksport':[['Mijozga 3D yuborish','shareCustomer'],['GibLab .project','giblab'],['Teshiklar DXF','drilling'],['Smeta va ishlab chiqarish paketi','estimate'],['A4 loyiha hisoboti','print'],['Montaj chizmasi PDF','mountingPdf'],['Yig‘ish kartasi PDF','assembly'],['Detal etiketkalari','partLabels'],['Detalni qayta ishlab chiqarish','remake']]
 }
 actions.current={edit,select,update,newTab,changeReportSettings,updatePart,openPartEditor,exitPartEditor,mode:switchMode,toast,fail,commands}
 useLayoutEffect(()=>{
  if(!mount.current)return
  const scene=new FurnitureScene(mount.current,{
    onSelect:(id:string)=>actions.current.select(id),
    onTransform:(id:string,patch:any)=>actions.current.update(id,patch,true),
    onDimensionEdit:(id:string,axis:'w'|'h'|'d')=>setQuickDimension({id,axis,seq:Date.now()}),
    onPartSelect:setPartId,
    onPartTransform:(id:string,partId:string,delta:any)=>actions.current.updatePart(id,partId,delta),
    onNotice:(message:string)=>actions.current.toast(message),
    onFront:()=>Rev(x=>x+1)
  })
  sc.current=scene;Rev(x=>x+1);return ()=>scene.dispose?.()
 },[])
 useLayoutEffect(()=>{if(sc.current){sc.current.update(p,active.selected);if(lastTab.current!==active.id||liveFit.current){lastTab.current=active.id;liveFit.current=false;sc.current.resetView()}Rev(x=>x+1)}},[p,active.id,active.selected])
 useLayoutEffect(()=>{if(opening?.project===p&&mode==='design'&&!installation&&sc.current)return showChecks(sc.current,p,opening.rows,false)},[opening,p,mode,installation])
 useLayoutEffect(()=>{
   sc.current?.setPartEditor(partMode&&editableParts.length?m:null,editableParts,exploded,selectedPart?.id)
   if(m?.id===pendingPanelFocus.current){
     sc.current?.focusModule(m.id)
     pendingPanelFocus.current=''
   }
 },[partMode,m,editableParts,exploded,selectedPart?.id])
 useEffect(()=>{sc.current?.setTool(tool)},[tool])
 useEffect(()=>{sc.current?.setView(view)},[view])
 useEffect(()=>{sc.current?.setDisplay?.({grid,dimensions:dims,snap})},[grid,dims,snap,p])
 useLayoutEffect(()=>{sc.current?.setFacadesHidden(facadesHidden)},[facadesHidden])
 useEffect(()=>{if(mode==='design'){const id=requestAnimationFrame(()=>sc.current?.resize());return ()=>cancelAnimationFrame(id)}},[mode,collapsed,phonePanel])
 useLayoutEffect(()=>{if(report.current && mode!=='design' && mode!=='catalog'){if(mode==='drilling'&&pendingReportPart.current){focusReportPart(report.current,pendingReportPart.current);pendingReportPart.current=''}renderReport(report.current,mode,p,a,api)}},[mode,p,a,api,uiLanguage])
 useEffect(()=>{
  try{localStorage.setItem(storageKey('mebel3d.workspace.2'),JSON.stringify({index,tabs:tabs.map(s=>({project:s.project,selected:s.selected,dirty:changed(s),token:s.token}))}));cacheWarned.current=false}
  catch{if(!cacheWarned.current){toast('Mahalliy tiklash joyi to‘ldi. Loyihani Ctrl+S bilan saqlang.');cacheWarned.current=true}}
  const before=(e:any)=>{if(tabs.some(changed)){e.preventDefault();e.returnValue=false}}
  window.addEventListener('beforeunload',before);return ()=>window.removeEventListener('beforeunload',before)
 },[tabs,index])
 useEffect(()=>{const handler=(e:KeyboardEvent)=>{
  if(e.key==='Escape'){D('');Menu('');MobileMenu('');E('');if(!dialog&&!error)actions.current.exitPartEditor();return}if(dialog||error)return
  const isInput=['INPUT','TEXTAREA','SELECT'].includes((e.target as HTMLElement)?.tagName)
  const k=e.key.toLowerCase(),ctrl=e.ctrlKey||e.metaKey
  if(isInput&&!(ctrl&&['s','o'].includes(k)))return
  const cmd=ctrl?({s:e.shiftKey?'saveAs':'save',o:'open',n:'new',z:e.shiftKey?'redo':'undo',y:'redo',d:'copy',p:'print'} as any)[k]:k==='delete'?'delete':null
  if(cmd){e.preventDefault();actions.current.commands[cmd]()}
 };window.addEventListener('keydown',handler);return ()=>window.removeEventListener('keydown',handler)},[dialog,error])
 const catProps={project:p,selected:m,library,setLibrary,add,addPersonal,openSeller:()=>{setSellerModel(undefined);D('sellerImport')},preset:(s:string)=>openNewDraft(()=>example(s)),fitPreset,custom:()=>D('custom'),hardware:extra}
 const openAssistant=()=>{switchMode('design');MobileMenu('');setAssistantPrompt('');chooseRobot('help');D('voice-workshop')}
 const robotOnScene=mode==='design'&&!installation&&phonePanel==='scene'&&!partMode
 const mobileScene=()=>{Installation(false);switchMode('design');Tool('select');PhonePanel('scene')}
 const mobilePanel=(kind:'properties'|'materials')=>{const close=mode==='design'&&!installation&&phonePanel===kind;Installation(false);switchMode('design');if(kind==='properties'&&!partMode){Tool('select');reactRobot('measure');}PhonePanel(close?'scene':kind)}
 const mobileAction=(cmd:string)=>{MobileMenu('');if(commands[cmd])commands[cmd]();else switchMode(cmd)}
 const productionEntries=[['Detallar','parts',Layers3],['Presadka','drilling',ScanLine],['Raskroy','nesting',Scissors],['Smeta','estimate',ReceiptText],['Stoleshnitsa','worktop',PanelsTopLeft],['GibLab','giblab',FileSpreadsheet],['Tayyorlik','review',CheckCheck],['Ustaxona PRO','workshopPro',Factory]] as const
 const moreEntries=[['Loyiha',menus['Loyiha'].filter(([,k]:any)=>!['save','new','open'].includes(k))],['Tahrirlash',menus['Tahrirlash'].filter(([,k]:any)=>!['rotate','copy','undo'].includes(k))],['Ko‘rinish',menus['Ko‘rinish'].filter(([,k]:any)=>k!=='fit')],['Hisob va hujjatlar',menus['Hisob-kitob'].filter(([,k]:any)=>!['installation','review','parts','drilling','nesting','worktop','estimate'].includes(k))],['Eksport',menus['Eksport'].filter(([,k]:any)=>!['giblab','drilling','estimate'].includes(k))]]
 return <div className="studio mobile-v5">
 <header className="mobile-v5-head" data-robot-on-scene={robotOnScene} aria-label={tr("Mobil loyiha sarlavhasi")}>
  <div className="v5-brand"><img src="./assets/brand-mark.png" alt=""/><b>{tr("Mebel")}<span>3D</span></b><small>PRO</small></div>
  <button className="v5-project" title={p.name} aria-label={tr("Loyihalar")} aria-expanded={mobileMenu==='projects'} onClick={()=>MobileMenu(mobileMenu==='projects'?'':'projects')}><span>{p.name.split(' · ')[0]}</span><ChevronDown size={13}/></button>
  <button className="v5-ai-head" aria-label={tr("AI yordamchi")} onClick={openAssistant}><UstaRobot mood={robotMood} decorative/><span>AI</span></button>
  <button className="v5-save" onClick={()=>save()} aria-label={tr("Saqlash")}><Save size={16}/><span>{tr("Saqlash")}</span></button>
  <button className="v5-more" aria-label={tr("Asosiy menyu")} aria-expanded={mobileMenu==='more'} onClick={()=>MobileMenu(mobileMenu==='more'?'':'more')}><MoreVertical size={20}/></button>
 </header>
 <nav className="v5-nav" aria-label={tr("Mobil konstruktor")}>
  <div className="v5-views"><button aria-label="2D" aria-pressed={installation} onClick={()=>{MobileMenu('');commands.installation()}}>2D</button><button aria-label="3D" aria-pressed={mode==='design'&&!installation&&phonePanel==='scene'} onClick={mobileScene}>3D</button></div>
  <button aria-label={tr("Kutubxona")} aria-pressed={mode==='catalog'} onClick={()=>{Installation(false);switchMode('catalog')}}><BookOpen size={17}/><span>{tr("Kutubxona")}</span></button>
  <button aria-label={tr("Tahrirlash")} aria-pressed={mode==='design'&&phonePanel==='properties'} onClick={()=>mobilePanel('properties')}><SlidersHorizontal size={17}/><span>{tr("Tahrirlash")}</span></button>
  <button aria-label={tr("Materiallar")} aria-pressed={mode==='design'&&phonePanel==='materials'} onClick={()=>mobilePanel('materials')}><Layers3 size={17}/><span>{tr("Materiallar")}</span></button>
  <button className="v5-production" aria-label="Ishlab chiqarish" aria-expanded={mobileMenu==='production'} onClick={()=>MobileMenu(mobileMenu==='production'?'':'production')}><Factory size={17}/><span>Ishlab <br/>chiqarish</span><ChevronDown size={12}/></button>
 </nav>
 {mobileMenu&&<><button className="v5-menu-scrim" aria-label="Menyuni yopish" onClick={()=>MobileMenu('')}/><section className={'v5-popup '+mobileMenu} aria-label={mobileMenu==='production'?'Ishlab chiqarish menyusi':'Loyiha va asboblar menyusi'}>
 {mobileMenu==='production'?productionEntries.map(([label,cmd,Icon])=><button key={cmd} onClick={()=>{if(cmd==='workshopPro'){MobileMenu('');D('workshopPro')}else mobileAction(cmd)}}><Icon size={18}/>{tr(label)}</button>):mobileMenu==='account'?<><h3>{tr("Hisob va obuna")}</h3><p className="v5-account-email">{account?.email||'Hisob'}</p><button onClick={()=>mobileAction('open')}><FolderOpen size={18}/>Bulutdagi loyihalar / hisobdan chiqish</button></>:mobileMenu==='projects'?<><h3>{tr("Loyihalar")}</h3>{tabs.map((tab,idx)=><div className="v5-project-row" key={tab.id}><button onClick={()=>{I(idx);mobileScene()}}>{idx===index&&<Check size={15}/>} {tab.project.name}{changed(tab)?' •':''}</button><button aria-label={tab.project.name+' tabini yopish'} onClick={()=>{MobileMenu('');askClose(tab.id)}}><X size={17}/></button></div>)}<button onClick={()=>mobileAction('open')}><FolderOpen size={18}/>Bulut / faylni ochish</button><button onClick={()=>mobileAction('new')}><Plus size={17}/>{tr("Yangi loyiha")}</button><button onClick={()=>{setLibrary({...library,page:'Loyihalar',query:''});switchMode('catalog')}}><House size={17}/>{tr("Namunaviy loyihalar")}</button></>:<><h3>{tr("Asboblar")}</h3><LanguagePicker/><button onClick={()=>{MobileMenu('account')}}><ReceiptText size={18}/>{tr("Hisob va obuna")}</button><button onClick={()=>{MobileMenu('');D('portfolio')}}><Upload size={18}/>{tr("Portfolioga joylash")}</button><button onClick={()=>{MobileMenu('');if(partMode)exitPartEditor();setFacadesHidden(v=>!v)}}><EyeOff size={17}/>{tr(facadesHidden?'Fasadlarni ko‘rsatish':'Fasadsiz ko‘rish')}</button><button onClick={()=>{MobileMenu('');add(blankPanelTemplate)}}><Plus size={17}/>{tr("Detal qo‘shish")}</button><button onClick={()=>{MobileMenu('');add(assemblyTemplate)}}><Layers3 size={18}/>{tr("Erkin modul yaratish")}</button><label className="v5-kitchen">{tr("Oshxona turi")}<select aria-label={tr("Oshxona turi")} value={p.settings?.kitchenStyle||'handles'} onChange={e=>{const value=e.target.value;edit(pr=>{pr.settings.kitchenStyle=value});MobileMenu('')}}><option value="handles">{tr("Ruchkali")}</option><option value="gola">{tr("Gola profilli")}</option></select></label>{moreEntries.map(([group,rows]:any)=><details key={group}><summary>{tr(group)}</summary>{rows.map(([label,cmd]:any)=><button key={cmd} onClick={()=>mobileAction(cmd)}>{tr(label)}</button>)}</details>)}</>}
 </section></>}
 {isMobile&&<div className="v5-mobile-account" hidden={mobileMenu!=='account'}><AccessClock/></div>}

 <header className="titlebar"><div className="brand"><span className="brand-mark"><img src="./assets/brand-mark.png" width={38} height={26} alt=""/></span><strong>{tr("Mebel")}<span>3D</span></strong><small>PRO</small></div>
 <nav className="menus">{Object.keys(menus).map(k=><div key={k}><button onClick={()=>Menu(menu===k?'':k)} className={menu===k?'open':''}>{tr(k)}</button>{menu===k&&<div className="flyout">{menus[k].map(([label,cmd,hint]:any)=><button key={cmd} onClick={()=>{Menu('');if(commands[cmd])commands[cmd]();else switchMode(cmd)}}><span>{tr(label)}</span><kbd>{hint}</kbd></button>)}</div>}</div>)}</nav>
 <LanguagePicker/><button className="pro-entry" onClick={()=>D('workshopPro')}>{tr("Ustaxona PRO")}</button>
 <button className="assistant-btn v5-desktop-ai" aria-label={tr("AI yordamchi")} onClick={openAssistant}><UstaRobot mood={robotMood} decorative/><span>{tr("AI yordamchi")}</span></button>{!isMobile&&<AccessClock/>}</header>
 {menu&&<div className="dismiss-menu" onClick={()=>Menu('')}/>}
 {dialog==='cloud'&&<CloudDialog close={()=>D('')} importFile={()=>{D('');void open()}} downloadFile={downloadProject}
  onOpen={v=>{newTab(parseProject(v.content),false,v.token);D('');toast('Bulutdagi loyiha ochildi')}}/>}
 <div className="projectbar"><IconBtn label={tr("Namunaviy loyihalar")} icon={House} onClick={()=>{setLibrary({...library,page:'Loyihalar',query:''});switchMode('catalog')}}/><div className="project-tabs">{tabs.map((s,idx)=><div key={s.id} className={'project-tab '+(idx===index?'on':'')}><button title={s.project.name} onClick={()=>I(idx)}>{s.project.name}{changed(s)?' •':''}</button><button aria-label={s.project.name+' tabini yopish'} onClick={()=>askClose(s.id)}><X size={12}/></button></div>)}</div><IconBtn icon={Plus} label={tr("Yangi loyiha")} onClick={commands.new}/><div className="fill"/><span className={'saved '+(changed(active)?'modified':'')}><span/>{tr(changed(active)?'O‘zgartirilgan':active.token?'Saqlangan':'Mahalliy loyiha')}</span><IconBtn icon={Upload} label={tr("Portfolioga joylash")} className="icon-btn portfolio-open" onClick={()=>D('portfolio')}><span>{tr("Portfolioga joylash")}</span></IconBtn><button className="primary save" onClick={()=>save()}><Save size={15}/>{tr("Saqlash")} <kbd>Ctrl S</kbd></button></div>
 <div className={'workspace '+(collapsed?'collapsed':'')}><aside className="rail"><div><button data-mode="room2d" className={installation?'on':''} onClick={commands.installation}><Grid2X2 size={21} strokeWidth={1.55}/><span>2D</span></button>{modes.map(([k,label,Icon])=><button data-mode={k} className={mode===k?'on':''} key={k} onClick={()=>switchMode(k)}><Icon size={21} strokeWidth={1.55}/><span>{tr(label)}</span></button>)}</div><button onClick={()=>D('settings')}><Settings2 size={19}/><span>{tr("Sozlamalar")}</span></button></aside>
 <div className="design-container" data-phone-panel={phonePanel} data-installation={installation} data-part-mode={partMode} hidden={mode!=='design'}>
 <nav className="phone-panels" aria-label={tr("Mobil konstruktor")}>
   <button type="button" aria-pressed={phonePanel==='scene'} onClick={()=>PhonePanel('scene')}><Box size={17}/>3D</button>
   <button type="button" onClick={commands.installation}><Grid2X2 size={17}/>2D</button>
   <button type="button" onClick={()=>switchMode('catalog')}><BookOpen size={17}/>{tr("Kutubxona")}</button>
   <button type="button" aria-pressed={phonePanel==='properties'} onClick={()=>PhonePanel('properties')}><SlidersHorizontal size={17}/>{tr("Xususiyatlar")}</button>
   <button type="button" aria-pressed={phonePanel==='materials'} onClick={()=>PhonePanel('materials')}><Layers3 size={17}/>{tr("Materiallar")}</button>
 </nav>{!collapsed&&<Catalog {...catProps} active={mode==='design'&&!isMobile} navigate={()=>switchMode('catalog')}/>}<main className="design">
 <div className="kitchen-style-bar"><label>{tr("Oshxona turi")} <select aria-label={tr("Oshxona turi")} value={p.settings?.kitchenStyle||'handles'} onChange={e=>{const value=e.target.value;edit(project=>{project.settings.kitchenStyle=value});}}><option value="handles">{tr("Ruchkali oshxona")}</option><option value="gola">{tr("Gola profilli oshxona")}</option></select></label><small>{p.settings?.kitchenStyle==='gola'?'Pastki: Gola profil · Tepa fasad: korpusdan 20 mm pastga chiqadi':'Oddiy ruchkalar bilan'}</small></div>
 <div className="toolbar">
   <IconBtn icon={PanelLeftClose} label={tr("Kutubxonani yig‘ish yoki ochish")} data-desktop-library="" active={collapsed} onClick={()=>C(!collapsed)}/>
   <i/><IconBtn icon={MousePointer2} label={tr("Tanlash")} active={tool==='select'} onClick={()=>Tool('select')}><span>{tr("Tanlash")}</span></IconBtn>
   <IconBtn icon={EyeOff} label={tr("Fasadsiz")} active={facadesHidden} aria-pressed={facadesHidden} onClick={()=>{
     if(partMode)exitPartEditor()
     setFacadesHidden(hidden=>!hidden)
   }}><span>{tr("Fasadsiz")}</span></IconBtn>
   <IconBtn icon={Plus} label={tr("Detal qo‘shish")} className="icon-btn add-panel-btn" onClick={()=>add(blankPanelTemplate)}><span>{tr("Detal qo‘shish")}</span></IconBtn>
   <IconBtn icon={Layers3} label={tr("Erkin modul yaratish")} onClick={()=>add(assemblyTemplate)}><span>{tr("Erkin modul")}</span></IconBtn>
   {[[Move,'move','Siljitish'],[DoorOpen,'open','Ochish']].map(([Icon,k,label]:any)=>
     <IconBtn key={k} icon={Icon} label={label} active={tool===k} onClick={()=>Tool(k)}><span>{tr(label)}</span></IconBtn>)}
   <IconBtn icon={Layers3} label={tr("Modul detallarini siljitish")} active={partMode} disabled={!m} onClick={partMode?exitPartEditor:commands.editParts}><span>{tr("Detallar")}</span></IconBtn>
   <i/><IconBtn icon={RotateCw} label={tr("90° burish")} disabled={!m||partMode} onClick={commands.rotate}/>
   <IconBtn icon={Copy} label={tr("Nusxa olish")} disabled={!m||partMode} onClick={commands.copy}/>
   <IconBtn icon={Trash2} label={tr("O‘chirish")} disabled={!m||partMode} onClick={commands.delete}/>
   <div className="fill"/><IconBtn icon={Undo2} label={tr("Qaytarish")} disabled={!active.past.length} onClick={commands.undo}/>
   <IconBtn icon={Redo2} label={tr("Takrorlash")} disabled={!active.future.length} onClick={commands.redo}/>
 </div>
 <section className="canvas-wrap"><div className="scene-host" ref={mount}/>{m&&!partMode&&!installation&&mode==='design'&&<SceneQuickDimensions key={m.id} module={m} request={quickDimension} commit={update} consume={()=>setQuickDimension(null)}/>}{robotOnScene&&<button type="button" className="v5-ai-robot" onClick={openAssistant} aria-label={tr("AI yordamchi")}><UstaRobot mood={robotMood} decorative bubble/><span>AI usta</span></button>}<div className="v5-zoom"><button aria-label="Yaqinlashtirish" onClick={()=>sc.current?.zoom(1.2)}><Plus size={21}/></button><button aria-label="Uzoqlashtirish" onClick={()=>sc.current?.zoom(1/1.2)}><ZoomOut size={20}/></button></div><span className="v5-gesture-tip">{tool==='move'?'Modulni barmoq bilan suring':tool==='open'?'Fasadga bosing':partMode?'Detalni tanlang va suring':'Bir barmoq: aylantirish · ikki barmoq: masshtab'}</span><button className="v5-fit" aria-label={tr("Sahnaga sig‘dirish")} onClick={fit}><Maximize size={19}/></button><div className="view-picker"><Box size={14}/><select aria-label="Sahna ko‘rinishi" value={view} onChange={e=>V(e.target.value)}>{Object.entries(camNames).map(([k,v]:any)=><option key={k} value={k}>{v}</option>)}</select></div><div className="scene-controls">{[[ZoomIn,'Yaqinlashtirish',()=>sc.current?.zoom(1.2)],[ZoomOut,'Uzoqlashtirish',()=>sc.current?.zoom(1/1.2)],[Maximize,'Sahnaga sig‘dirish',fit],[Grid2X2,'Kataklar',commands.grid,grid],[Ruler,'O‘lchamlar',commands.dims,dims],[Magnet,'Magnit bog‘lash',commands.snap,snap]].map(([Icon,label,fn,on]:any)=><IconBtn key={label} icon={Icon} label={label} active={on} onClick={fn}/>)}</div></section>
 <div className="v5-edit-dock" aria-label="Tezkor chizish asboblari">
  <div className="v5-selection"><select aria-label="Chizmadagi modulni tanlash" value={m?.id||''} onChange={e=>{select(e.target.value);if(e.target.value)sc.current?.focusModule(e.target.value);Tool('select')}}><option value="">Modulni tanlang</option>{p.modules.map((v:any,i:number)=><option key={v.id} value={v.id}>{i+1}. {v.name} · {v.w} mm</option>)}</select><span>{m? [m.w,m.h,m.d].join(' × ')+' mm':'Modul yo‘q'}</span></div>
  <div className="v5-edit-tools">
   <button aria-label={tr("Tanlash")} aria-pressed={tool==='select'} onClick={()=>Tool('select')}><MousePointer2 size={19}/>{tr("Tanlash")}</button>
   <button aria-label={tr("Siljitish")} aria-pressed={tool==='move'} disabled={!m||partMode} onClick={()=>Tool(tool==='move'?'select':'move')}><Move size={19}/>{tr("Siljitish")}</button>
   <button aria-label={tr("90° burish")} disabled={!m||partMode} onClick={commands.rotate}><RotateCw size={19}/>Burish</button>
   <button aria-label="Eshikni ochish" aria-pressed={tool==='open'} disabled={!m||partMode} onClick={()=>Tool(tool==='open'?'select':'open')}><DoorOpen size={19}/>{tr("Ochish")}</button>
   <button aria-label={tr("Nusxa olish")} disabled={!m||partMode} onClick={commands.copy}><Copy size={19}/>Nusxa</button>
   <button aria-label={tr("Qaytarish")} disabled={!active.past.length} onClick={commands.undo}><Undo2 size={19}/>{tr("Qaytarish")}</button>
  </div>
 </div>
 <Palette a={a} m={m} target={!allMaterials&&m?.kind==='panel'?'front':target} setTarget={Target} all={allMaterials} setAll={AllMaterials} apply={material} expand={()=>D('materials')}/></main>
 {installation?<Room2DPanel project={p} scene={sc.current} edit={edit} exportMountingPdf={exportMountingPdf} close={()=>{Installation(false);PhonePanel('scene')}}/>:partMode
   ? <PartInspector module={m} parts={editableParts} part={selectedPart} exploded={exploded} setExploded={setExploded}
       select={setPartId} move={delta=>selectedPart&&updatePart(m.id,selectedPart.id,delta)} resize={resizeDetail} append={addDetail} removeManual={removeDetail} startVoice={()=>D('voice-workshop')} materials={a.materials} changeMaterial={changeDetailMaterial} changeEdges={changePartEdges} close={exitPartEditor}/>
   : <Inspector p={p} m={m} a={a} scene={sc.current} update={update} chooseCarcassThickness={chooseCarcassThickness} resizePanel={(id:string,partId:string,patch:any)=>mutateDetail(id,{kind:'resize',partId,patch})} applyRailsToLowerCabinets={applyRailsToLowerCabinets} mode={switchMode} removeExtra={(id:string)=>extra({id},-1)} materialDialog={(k:string)=>{Target(k);D('materials')}}/>}
 </div>
 {mode==='catalog'&&<div className="catalog-page"><Catalog {...catProps} navigate={()=>switchMode('design')} isFull/></div>}
 {mode!=='catalog'&&mode!=='design'&&<main className="report-page" ref={report}/>}</div>
 <footer className="status"><span><FileBox size={14}/>{p.name}</span><span>{p.modules.length} modul</span><span>{a.parts.length} detal</span><span>{a.sheets.length} list</span>{a.unplaced?.length>0&&<button onClick={()=>switchMode('nesting')}>{a.unplaced.length} detal sig‘madi</button>}<div className="fill"/><span>{tr("Jami narx")}</span><strong>{money(a.totals.total)}</strong></footer>
 {note&&<div role="status" className="toast"><Check size={16}/>{note}</div>}
 {opening?.project===p&&mode==='design'&&!installation&&<button type="button" className="outline opening-overlay-dismiss" onClick={()=>Opening(null)}>To‘qnashuv belgilarini yashirish ({opening.rows.length})</button>}
 {dialog==='kitchenFit'&&<KitchenFit key={fitTemplate} template={fitTemplate}
   room={fitTemplate===(p.settings?.kitchenTemplate||p.name)?p.room:undefined} runs={fitTemplate===p.settings?.kitchenTemplate?p.settings?.kitchenFitRuns:undefined}
   close={()=>D('')} apply={(kitchen:any)=>{
     const title=fitTemplate.replace(/ · \d+ mm · /,' · '+kitchen.room.w+' mm · ')+' · moslangan'
     D('');Installation(false);openNewDraft(()=>makeKitchenProject(fitTemplate,kitchen,title))
   }}/>}
 {dialog==='openings'&&<OpeningCheck scene={sc.current} project={p} close={()=>D('')} highlight={highlightOpenings}/>}
 {dialog==='facadeComparison'&&<FacadeComparison project={p} analysis={a} stock={stock} close={()=>D('')}/>}
 {dialog==='voice-workshop'?<VoiceWorkshop module={m} part={partMode?selectedPart:undefined} execute={executeLiveVoice} close={()=>D('')} otherAI={()=>D('assistant')}/>:dialog==='workshopPro'?<WorkshopPro project={p} analysis={a} selected={m} edit={workshopEdit} close={()=>D('')} scene={sc.current} openAI={(prompt:string)=>{setAssistantPrompt(prompt);D('assistant')}}/>:dialog==='business'?<BusinessCenter key={p.jobId} project={p} projectKey={active.token?.id||p.jobId} analysis={a} close={()=>D('')} updateProject={edit} createFromVoice={(modules:any[])=>{try{if(!Array.isArray(modules)||!modules.length)throw Error('Natijada loyiha modullari topilmadi. Matnni o‘zgartiring va qayta urinib ko‘ring.');const project=makeProject('Ovozdan tuzilgan loyiha',modules);if(project.modules.length!==modules.length)throw Error('Modullar loyihaga qo‘shilmadi. Qayta urinib ko‘ring.');openNewDraft(()=>project);D('');toast('Yangi loyiha yaratildi — yuqoridagi loyiha tabiga o‘tdim.')}catch(error:any){toast(error?.message||'Loyiha yaratilmadi.');return false}return true}}/>:['wall','releases','remake','hardwareStock','partLabels'].includes(dialog)?<ProductionWorkflow key={dialog}
   type={dialog} project={p} selected={m} analysis={a} close={()=>D('')} applyWall={applyWallPlan}
   exportPdf={exportProductionPdf} approve={approveRelease} saveFile={api.saveFile} edit={edit}/>:['presets','batch','review','assembly'].includes(dialog)?<ProductionTools key={dialog} type={dialog} project={p}
   module={m} analysis={a} close={()=>D('')} applyPreset={useCabinetPreset} applyBatch={applyModuleBatch}
   focus={(id:string)=>{D('');Tool('select');switchMode('design');select(id);sc.current?.focusModule(id)}}
   openPart={(id:string,partId:string)=>{D('');Installation(false);openPartEditor(id,partId)}}
   openHardware={()=>D('hardwareStock')}
   openReport={(kind:string,id?:string)=>{D('');Tool('select');if(mode===kind&&report.current){if(id)focusReportPart(report.current,id);renderReport(report.current,kind,p,a,api)}else{pendingReportPart.current=id||'';switchMode(kind)}}}
   saveCard={saveAssemblyCard}/>:['stockfit','usage','market','voice'].includes(dialog)?<InnovationHub type={dialog} project={p} selected={m} analysis={a}
    stock={stock} scene={sc.current} close={()=>D('')} apply={applyInnovation}
    onClone={(copy:any)=>{newTab(parseProject(copy.content),false,copy.token);toast('Shablon nusxasi bulutga saqlandi.')}}
    onPhotoCreate={(draft:any)=>{openNewDraft(()=>withRememberedCarcassThickness(parseProject(JSON.stringify(draft))));D('');toast('Suratdan qoralama ochildi. O‘lchamlarni tekshiring.')}}/>
    :dialog==='stock'?<div className="scrim"><section className="dialog workshop-stock"><header><h2>{tr("Qoldiq plitalar ombori")}</h2><button onClick={()=>D('')}>{tr("Yopish")}</button></header><div className="dialog-body workshop-form"><StockPanel project={p} state={stock} signature={signature} cut={cut} analysis={a}/></div></section></div>:dialog==='assistant'?<AssistantDialog selectedId={m?.id} onApplyAction={applyAssistantAction} robotMood={robotMood} onRobotMood={chooseRobot} close={()=>{D('');reactRobot(robotMood)}} project={p} initialMode='advice' initialPrompt={assistantPrompt} onCreate={(project:any,keepOpen?:boolean)=>{openNewDraft(()=>withRememberedCarcassThickness(parseProject(JSON.stringify(project))));if(!keepOpen)D('');reactRobot('ready');toast('AI qoralamasi ochildi')}}/>:dialog==='sellerImport'?<SellerImportDialog initialId={sellerModel} api={portfolio} openFile={()=>browserStudio.open()} add={addSeller} newProject={newSeller} close={()=>{setSellerModel(undefined);D('')}}/>:dialog==='portfolio'?<PortfolioDialog project={p} close={()=>D('')} api={portfolio} connectionCode={portfolioDevice} onConnected={()=>{clearDeviceLink();setPortfolioDevice(undefined)}}/>:dialog==='share'?<ShareDialog project={p} projectKey={active.token?.id||p.jobId} price={a.totals.total} close={()=>D('')}/>:dialog&&!['cloud','kitchenFit','openings','facadeComparison'].includes(dialog)&&<Dialog key={dialog} type={dialog} quit={()=>D('')} ok={accept} p={dialog==='close'?tabs.find(s=>s.id===closing.current)?.project||p:p} m={m} a={a} target={!allMaterials&&m?.kind==='panel'?'front':target} allMaterials={allMaterials} setAllMaterials={AllMaterials} setMaterialTarget={Target}/> }
 {error&&<div className="scrim"><section className="dialog"><header><h2>Amalni bajarib bo‘lmadi</h2></header><div className="dialog-body"><p>{error}</p><button className="primary" onClick={()=>E('')}>{tr("Yopish")}</button></div></section></div>}
 </div>
}
createRoot(document.getElementById('root')!).render(<App/>)

