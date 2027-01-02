import {tr,catalogLabel} from '../i18n'
import {wardrobeCollection,wardrobeSetByModule,wardrobeInterior,wardrobeShelfFraction,wardrobeRodFractions,wardrobeDrawerHeight} from '../core/wardrobeCollection.js'
import React from 'react'
import {partsForModule} from '../core/parametricEngine.js'
import {materials} from '../core/catalog.js'
import {
  AppWindow, ArrowLeft, ArrowRight, Archive, Box, DoorClosed, Maximize2,
  Monitor, PanelTop, PanelsTopLeft, Plus, RectangleHorizontal, Refrigerator, Search, Wrench, X
} from 'lucide-react'
import {catalog, categories, hardwareCatalog} from '../core/index.js'
import {isOrderConsumable} from '../core/orderConsumables.js'
import type {Hardware, ModuleTemplate} from '../core/types'
import {example,money} from '../store/project'
import {referenceKitchens} from '../store/referenceKitchens.js'
import {kitchenFeatures,kitchenPlanPreview,kitchenProjects,kitchenShapes} from '../store/kitchenProjects.js'
import {analyze} from '../core/index.js'
import {PersonalTemplates} from './PersonalTemplates'

const categoryIcons = [Archive,PanelTop,PanelsTopLeft,DoorClosed,Monitor,Refrigerator,RectangleHorizontal,AppWindow]
const pages = ['Modullar','Loyihalar','Furnitura','Andozalar'] as const
const presets = [
  ...kitchenProjects.map(item=>({...item,icon:PanelsTopLeft,plan:item})),
  ...referenceKitchens.map(item=>({...item,icon:PanelsTopLeft,thumb:item.file})),
  {name:'Oshxona loyihasi',icon:PanelsTopLeft,thumb:'mod19'},
  {name:'Modulli garderob',icon:DoorClosed,thumb:'mod25'},
  {name:'Shkaf-kupe',icon:DoorClosed,thumb:'mod30'},
  {name:'TV zona',icon:Monitor,thumb:'mod36'},
]
const isWardrobeSection = (module:ModuleTemplate) => module.id.startsWith('garderob-')
const stockIds = new Set(catalog.map(item => item.id))
const searchable = (value: string) => value.toLowerCase().replace(/[’‘ʼ'ʻ]/g,'').trim()

export type LibraryView = {page:typeof pages[number];category:string;query:string}
export const initialLibraryView: LibraryView = {page:'Modullar',category:categories[0],query:''}

interface CatalogProps {
  project:{customCatalog?:ModuleTemplate[]}
  selected?:{templateId?:string}
  library:LibraryView
  setLibrary:(library:LibraryView)=>void
  add:(definition:ModuleTemplate)=>void
  preset:(name:string)=>void
  fitPreset:(name:string)=>void
  custom:()=>void
  hardware:(item:Hardware)=>void
  navigate:()=>void
  isFull?:boolean
  active?:boolean
  addPersonal:(entry:any)=>boolean
  openSeller:()=>void
}

function thumbnailId(module: ModuleTemplate) {
  if(module.thumb)return module.thumb
  if(stockIds.has(module.id)) return module.id
  const sameKind = catalog.filter(item => item.kind===module.kind && item.category===module.category)
  const matches = sameKind.filter(item => item.doors===module.doors && item.drawers===module.drawers)
  const candidates = matches.length ? matches : sameKind
  return [...candidates].sort((a,b)=>Math.abs(a.w-module.w)-Math.abs(b.w-module.w))[0]?.id
}
function TvPreview({module}:{module:any}){
 const scale=Math.min(220/module.w,136/module.h),parts=partsForModule(module).sort((a,b)=>a.z-b.z);
 const colors=new Map(materials.map(m=>[m.id,m.color]));
 return <svg className="library-structure" viewBox="0 0 240 150" aria-hidden="true"><g transform={`translate(${(240-module.w*scale)/2} ${(150-module.h*scale)/2}) scale(${scale})`}>
 {parts.map(p=><rect key={p.id} x={p.x} y={module.h-p.y-p.sy} width={p.sx} height={p.sy} fill={colors.get(p.material)||'#877969'} stroke="#544b43" strokeWidth={3}/>)}
 {module.tvSpec.components.filter(c=>c.type==='screen').map((c,i)=><rect key={i} x={c.x} y={module.h-c.y-c.h} width={c.w} height={c.h} fill="#17191a"/>)}</g></svg>
}

function CollectionPreview({module}:{module:ModuleTemplate}){
  const interior=wardrobeInterior(module)
  if(!interior)return null
  const x=84,y=11,w=72,h=128
  const drawerH=wardrobeDrawerHeight(module.drawers,module.h)/module.h*h
  return <svg className="library-structure" viewBox="0 0 240 150" aria-hidden="true">
    <rect x={x} y={y} width={w} height={h} fill="#eee9df" stroke="#765f4e" strokeWidth="2"/>
    {Array.from({length:module.shelves},(_,i)=>{
      const sy=y+h-drawerH-(h-drawerH)*wardrobeShelfFraction(interior,i+1,module.shelves)
      return <line key={i} x1={x+3} x2={x+w-3} y1={sy} y2={sy} stroke="#8c694a" strokeWidth="2"/>
    })}
    {Array.from({length:module.drawers},(_,i)=>{
      const step=drawerH/module.drawers
      return <rect key={i} x={x+3} y={y+h-step*(i+1)} width={w-6} height={step-1} fill="#d5b899" stroke="#765f4e"/>
    })}
    {wardrobeRodFractions(interior).map(f=><line key={f} x1={x+5} x2={x+w-5} y1={y+h*(1-f)} y2={y+h*(1-f)} stroke="#596273" strokeWidth="3"/>)}
  </svg>
}

function StructurePreview({module}:{module:ModuleTemplate}){
  const bays=module.layoutSpec?.bays||[{width:module.w,shelves:module.shelves,drawers:module.drawers,doors:module.doors,rod:isWardrobeSection(module)&&module.kind==='wardrobe'}]
  const scale=Math.min(214/module.w,124/module.h),width=module.w*scale,height=module.h*scale,x0=(240-width)/2,y0=(150-height)/2
  const total=bays.reduce((sum,b)=>sum+b.width,0)||1
  let at=x0
  return <svg className="library-structure" viewBox="0 0 240 150" aria-hidden="true">
    <rect x={x0} y={y0} width={width} height={height} fill="#eee9df" stroke="#765f4e" strokeWidth="2"/>
    {bays.map((bay,i)=>{
      const x=at,bw=width*bay.width/total;at+=bw
      const drawers=Math.max(0,bay.drawers||0),shelves=Math.max(0,bay.shelves||0),drawerH=Math.min(height*.14,height*.58/Math.max(1,drawers)),top=height-drawers*drawerH
      return <g key={i}>
        {i>0&&<line x1={x} y1={y0} x2={x} y2={y0+height} stroke="#765f4e" strokeWidth="2"/>}
        {Array.from({length:drawers},(_,j)=><rect key={'d'+j} x={x+2} y={y0+height-(j+1)*drawerH+1} width={Math.max(1,bw-4)} height={drawerH-2} fill="#d5b899" stroke="#765f4e" strokeWidth=".8"/>)}
        {Array.from({length:shelves},(_,j)=><line key={'s'+j} x1={x+2} x2={x+bw-2} y1={y0+top*(j+1)/(shelves+1)} y2={y0+top*(j+1)/(shelves+1)} stroke="#8c694a" strokeWidth="2"/>)}
        {bay.rod&&<line x1={x+bw*.13} x2={x+bw*.87} y1={y0+height*.22} y2={y0+height*.22} stroke="#596273" strokeWidth="2"/>}
        {(bay.doors||bay.glass||bay.sliding)&&<rect x={x+2} y={y0+2} width={Math.max(1,bw-4)} height={Math.max(1,top-3)} fill={bay.glass?'#a9cbdc99':'#d1bda6bb'} stroke="#765f4e" strokeWidth="1"/>}
      </g>
    })}
  </svg>
}

function ModuleCard({module,selected,onAdd}: {module:ModuleTemplate;selected:boolean;onAdd:()=>void}) {
  const dimensions = [module.w,module.h,module.d].join(' × ') + ' mm'
  const set = wardrobeSetByModule(module.id)
  const label = stockIds.has(module.id)?catalogLabel(set ? module.name.split(' · ')[1] : module.name):module.name
  const thumb = set ? undefined : thumbnailId(module)
  return <button type="button" className={'library-module-card'+(selected?' is-selected':'')}
    title={label+' · '+dimensions+' · '+tr('Loyihaga qo‘shish')} onClick={onAdd}>
    <span className="library-media">
      {set ? <CollectionPreview module={module}/> : module.tvSpec ? <TvPreview module={module}/> : module.layoutSpec||isWardrobeSection(module)||module.id.startsWith('extra-') ? <StructurePreview module={module}/> : thumb ? <img loading="lazy" decoding="async" src={'./assets/catalog-thumbs/'+thumb+'.webp'} alt=""/> : <Box size={39} strokeWidth={1.25}/>}
      <span className="library-add" aria-hidden="true"><Plus size={15}/></span>
    </span>
    <span className="library-card-info">
      <strong>{label}</strong>
      <span className="library-dimensions">{set ? `${module.shelves} tokcha · ${module.drawers} tortma · ${wardrobeRodFractions(wardrobeInterior(module)).length} quvur` : dimensions}</span>
      {module.tvSpec&&<span className="library-dimensions">{module.tvSpec.measured?"Suratdagi asosiy o‘lchamlar":"Surat asosida · taxminiy o‘lchamlar"}</span>}
    </span>
  </button>
}

function orderModules(modules: ModuleTemplate[]) {
  const wardrobe = modules.filter(isWardrobeSection)
  const other = modules.filter(module=>!isWardrobeSection(module))
  const featured = new Map<string,ModuleTemplate>()
  for(const item of [...other].sort((a,b)=>Math.abs(a.w-600)-Math.abs(b.w-600))){
    const mechanism = [item.kind,item.drawers,item.liftType,item.cornerStyle,item.hasOven,item.sliding].join('/')
    if(!featured.has(mechanism)) featured.set(mechanism,item)
  }
  const first = new Set(featured.values())
  return [...wardrobe,...other.filter(item=>item.tvSpec),...first,...other.filter(item=>!first.has(item))].filter((item,index,all)=>all.indexOf(item)===index)
}

function KitchenPlan({plan}:{plan:(typeof kitchenProjects)[number]}){
  const {ratio,blocks}=kitchenPlanPreview(plan)
  return <span className="library-media kitchen-plan-media" aria-hidden="true">
    <span className="library-kitchen-plan" style={{aspectRatio:ratio}}>
      {blocks.map(({x,z,w,d,color},index)=><span key={index} style={{
        left:x+'%',top:z+'%',width:w+'%',height:d+'%',backgroundColor:color
      }}/>)}
    </span>
  </span>
}

export function Catalog({project,selected,library,setLibrary,add,preset,fitPreset,custom,hardware,navigate,isFull=false,active=true,addPersonal,openSeller}: CatalogProps) {
  const {page,category,query} = library
  const [collectionPage,setCollectionPage] = React.useState(0)
  const [projectPage,setProjectPage] = React.useState(0)
  const [projectShape,setProjectShape] = React.useState('')
  const [projectLevels,setProjectLevels] = React.useState('')
  const [projectExtra,setProjectExtra] = React.useState({minWidth:'',maxWidth:'',sink:'',pantry:'',minPrice:'',maxPrice:''})
  const [priceResults,PriceResults] = React.useState<{key:string;values:Map<string,number>}|null>(null)
  const term = searchable(query)
  const all = [...catalog,...(project.customCatalog || [])]
  const groups = (term ? categories : [category]).map(title=>({
    title,
    modules:orderModules(all.filter(item=>item.category===title && searchable(item.name+' '+(stockIds.has(item.id)?catalogLabel(item.name):'')+' '+item.category+' '+tr(item.category)+' '+item.id).includes(term)))
  })).filter(group=>group.modules.length)
  const matchingWardrobes=new Set(groups.flatMap(group=>group.modules.filter(module=>wardrobeSetByModule(module.id)).map(module=>module.id)))
  const sets=wardrobeCollection.filter(set=>set.modules.some(module=>matchingWardrobes.has(module.id)))
  const pageSize=8, lastPage=Math.max(0,Math.ceil(sets.length/pageSize)-1)
  const currentPage=Math.min(collectionPage,lastPage)
  const shownSets=sets.slice(currentPage*pageSize,(currentPage+1)*pageSize)
  const fixtures = hardwareCatalog.filter(item=>!isOrderConsumable(item.id)&&searchable(item.name+' '+item.id).includes(term))
  const projectCandidates = presets.filter(item=>{
    const plan='plan' in item?item.plan:undefined
    if(projectShape && plan?.shape!==projectShape || projectLevels && String(plan?.levels)!==projectLevels)return false
    if(projectExtra.minWidth&&(!plan||plan.width<Number(projectExtra.minWidth)))return false
    if(projectExtra.maxWidth&&(!plan||plan.width>Number(projectExtra.maxWidth)))return false
    if(projectExtra.sink||projectExtra.pantry){
      if(!plan)return false
      const features=kitchenFeatures(plan)
      if(projectExtra.sink&&features.sink!==projectExtra.sink)return false
      if(projectExtra.pantry&&features.pantry!==(projectExtra.pantry==='yes'))return false
    }
    const size='size' in item?item.size:''
    const shapeWords=plan?.shape==='u'?' U shakli P shakli Pe shakli':''
    return searchable(item.name+' '+catalogLabel(item.name)+' '+size+shapeWords).includes(term)
  })
  const priceActive=Boolean(projectExtra.minPrice||projectExtra.maxPrice)
  const priceKey=page==='Loyihalar'&&priceActive?projectCandidates.filter(item=>'plan' in item).map(item=>item.name).join('\n'):''
  React.useEffect(()=>{
    if(!priceKey)return
    const names=priceKey.split('\n'),values=new Map<string,number>()
    let i=0,timer:number
    const calculate=()=>{
      const name=names[i++]
      const estimate=analyze(example(name))
      if(!estimate.unplaced.length)values.set(name,estimate.totals.total)
      if(i<names.length)timer=window.setTimeout(calculate,0)
      else PriceResults({key:priceKey,values})
    }
    timer=window.setTimeout(calculate,0)
    return ()=>clearTimeout(timer)
  },[priceKey])
  const priceMap=priceResults?.key===priceKey?priceResults.values:undefined
  const pricing=Boolean(priceKey&&!priceMap)
  const projects=priceActive?projectCandidates.filter(item=>{
    const value=priceMap?.get(item.name)
    return value!==undefined&&value>=Number(projectExtra.minPrice||0)&&value<=Number(projectExtra.maxPrice||Infinity)
  }):projectCandidates
  const changeProjectExtra=(key:keyof typeof projectExtra,value:string)=>{
    setProjectPage(0);setProjectExtra(prev=>({...prev,[key]:value}))
  }
  const projectsPerPage=12
  const maxProjectPage=Math.max(0,Math.ceil(projects.length/projectsPerPage)-1)
  const visibleProjectPage=Math.min(projectPage,maxProjectPage)
  const shownProjects=projects.slice(visibleProjectPage*projectsPerPage,(visibleProjectPage+1)*projectsPerPage)
  const count = page==='Modullar' ? groups.reduce((sum,group)=>sum+group.modules.length,0) : page==='Loyihalar' ? projects.length : fixtures.length
  const setPage = (value: LibraryView['page'])=>setLibrary({...library,page:value,query:''})
  const setQuery = (value: string)=>{setCollectionPage(0);setProjectPage(0);setLibrary({...library,query:value})}
  const setCategory = (value: string)=>setLibrary({...library,category:value,query:''})
  const heading = term ? 'Qidiruv natijalari' : page==='Modullar' ? category : page==='Loyihalar' ? 'Namunaviy loyihalar' : 'Furnitura'
  const size = page==='Modullar' ? 'modul' : page==='Loyihalar' ? 'loyiha' : 'tur'

  return <section className={'library'+(isFull?' library-full':' library-sidebar')} aria-label={tr("Mebel kutubxonasi")}>
    <header className="library-header">
      <div className="library-title">
        {isFull && <button type="button" className="library-icon" onClick={navigate} title={tr("Konstruktorga qaytish")} aria-label={tr("Konstruktorga qaytish")}><ArrowLeft size={19}/></button>}
        <h2>{tr("Mebel kutubxonasi")}</h2>
        {!isFull && <button type="button" className="library-icon" onClick={navigate} title={tr("To‘liq katalog")} aria-label={tr("To‘liq katalog")}><Maximize2 size={16}/></button>}
      </div>
      <div className="library-header-actions">
        <label className="library-search">
          <Search size={16}/>
          <input type="search" value={query} onChange={event=>setQuery(event.target.value)}
            placeholder={tr("Katalogdan qidiring")} aria-label={tr("Katalogdan qidirish")}/>
          {query && <button type="button" onClick={()=>setQuery('')} title={tr("Qidiruvni tozalash")} aria-label={tr("Qidiruvni tozalash")}><X size={15}/></button>}
        </label>
        {isFull && <button className="primary library-new" type="button" onClick={custom}><Plus size={16}/>{tr("Yangi modul")}</button>}
      </div>
    </header>
    <button type="button" className="outline" style={{margin:'6px 10px'}} onClick={openSeller}><Plus size={15}/> {tr("Seller’dan model qo‘shish")}</button>
    <nav className="library-tabs" aria-label={tr("Kutubxona turlari")}>
      {pages.map(pageName=><button key={pageName} type="button" aria-pressed={page===pageName} onClick={()=>setPage(pageName)}>{tr(pageName)}</button>)}
    </nav>
    <div className={'library-layout'+(page==='Modullar'?' with-categories':'')}>
      {page==='Modullar' && isFull && <label className="v5-library-category"><span>{tr("Bo‘lim")}</span><select aria-label={tr("Modul bo‘limini tanlash")} value={term?'':category} onChange={e=>setCategory(e.target.value)}>{term&&<option value="">{tr("Barcha bo‘limlarda qidiruv")}</option>}{categories.map(item=><option key={item} value={item}>{tr(item)} ({all.filter(def=>def.category===item).length})</option>)}</select></label>}
      {page==='Modullar' && <nav className="library-categories" aria-label={tr("Modul bo‘limlari")}>
        {isFull && <h3>{tr("Bo‘limlar")}</h3>}
        {categories.map((item,index)=>{
          const Icon = categoryIcons[index]
          return <button key={item} type="button" aria-pressed={!term&&category===item} onClick={()=>setCategory(item)}>
            <Icon size={16} strokeWidth={1.6}/><span>{tr(item)}</span>
            {isFull && <small>{all.filter(def=>def.category===item).length}</small>}
          </button>
        })}
      </nav>}
      <div className="library-content" key={page+'|'+category}>
        {page==='Andozalar'&&active&&<PersonalTemplates project={project} selected={selected} query={query} onAdd={addPersonal}/>}
        {page!=='Andozalar'&&<div className="library-results"><h3>{tr(heading)}</h3><small>{count} {size}</small></div>}
        {page==='Modullar' && shownSets.map(set=><section className="library-group" key={set.number}>
          <div className="library-results"><h3>{set.name}</h3><button type="button" className="library-icon" title="To‘rt modulni bir loyihada ochish" aria-label={set.name+' · to‘rt modulni ochish'} onClick={()=>preset(set.name)}><ArrowRight size={15}/></button></div>
          <p className="library-dimensions">4 × 600 mm · Tokcha oldi: {set.recess} mm</p>
          <div className="library-grid">{set.modules.filter(item=>matchingWardrobes.has(item.id)).map(item=><ModuleCard key={item.id} module={item} selected={selected?.templateId===item.id} onAdd={()=>add(item)}/>)}</div>
        </section>)}
        {page==='Modullar' && lastPage>0 && <div className="library-results" aria-label="Shkaf andozalari sahifalari">
          <button type="button" className="library-icon" aria-label="Oldingi shkaf andozalari" disabled={currentPage===0} onClick={()=>setCollectionPage(currentPage-1)}><ArrowLeft size={15}/></button>
          <small>{currentPage+1} / {lastPage+1}</small>
          <button type="button" className="library-icon" aria-label="Keyingi shkaf andozalari" disabled={currentPage===lastPage} onClick={()=>setCollectionPage(currentPage+1)}><ArrowRight size={15}/></button>
        </div>}
        {page==='Modullar' && groups.filter(group=>group.modules.some(item=>!wardrobeSetByModule(item.id))).map(group=><section className="library-group" key={group.title}>
          {term && <h4>{tr(group.title)}</h4>}
          <div className="library-grid">
            {group.modules.filter(item=>!wardrobeSetByModule(item.id)).map(item=><ModuleCard key={item.id} module={item} selected={selected?.templateId===item.id} onAdd={()=>add(item)}/>)}
          </div>
        </section>)}
        {page==='Loyihalar' && <>
          <div className="library-project-filters">
            <label>{tr("Shakl")}<select aria-label={tr("Shakl")} value={projectShape} onChange={event=>{setProjectShape(event.target.value);setProjectPage(0)}}>
              <option value="">{tr("Barcha shakllar")}</option>
              {Object.entries(kitchenShapes).map(([shape,label])=><option value={shape} key={shape}>{tr(label)}</option>)}
            </select></label>
            <label>{tr("Qavat")}<select aria-label={tr("Qavat")} value={projectLevels} onChange={event=>{setProjectLevels(event.target.value);setProjectPage(0)}}>
              <option value="">{tr("Barcha qavatlar")}</option><option value="2">{tr("2 qavatli")}</option><option value="3">{tr("3 qavatli")}</option>
            </select></label>
          </div>
          <details className="library-project-more">
            <summary>En, moyka, penal va narx</summary>
            <div className="library-project-filters">
              {([['minWidth','Eng kichik en (mm)'],['maxWidth','Eng katta en (mm)'],['minPrice','Narx kamida (so‘m)'],['maxPrice','Narx ko‘pi bilan (so‘m)']] as const).map(([key,label])=>
                <label key={key}>{label}<input aria-label={label} type="number" min="0" value={projectExtra[key]} onChange={e=>changeProjectExtra(key,e.target.value)}/></label>)}
              <label>Moyka tomoni<select aria-label="Moyka tomoni" value={projectExtra.sink} onChange={e=>changeProjectExtra('sink',e.target.value)}>
                <option value="">Ikkala tomon</option><option value="left">Chap</option><option value="right">O‘ng</option></select></label>
              <label>Penal<select aria-label="Penal" value={projectExtra.pantry} onChange={e=>changeProjectExtra('pantry',e.target.value)}>
                <option value="">Barchasi</option><option value="yes">Bor</option><option value="no">Yo‘q</option></select></label>
            </div>
            <small>Narxlar ombor qoldig‘isiz hisoblanadi.</small>
          </details>
          {pricing&&<p role="status">Loyiha narxlari hisoblanmoqda…</p>}
          <div className="library-preset-grid">
          {shownProjects.map(item=><div className="library-project-entry" key={item.name}>
          <button type="button" className="library-preset" onClick={()=>preset(item.name)}>
            {isFull && ('plan' in item && item.plan ? <KitchenPlan plan={item.plan}/> :
              'thumb' in item && item.thumb && <span className="library-media"><img src={'./assets/catalog-thumbs/'+item.thumb+'.webp'} alt="" loading="lazy"/></span>)}
            <span className="library-preset-caption"><item.icon size={18} strokeWidth={1.6}/><span>
              <strong>{catalogLabel(item.name)}</strong>
              {'size' in item && <small className="library-dimensions">{item.size}</small>}
              {priceActive&&priceMap?.has(item.name)&&<small className="library-dimensions">{money(priceMap.get(item.name)!)}</small>}
            </span><ArrowRight size={15}/></span>
          </button>
          {'plan' in item&&<button type="button" className="outline" onClick={()=>fitPreset(item.name)}>Xonaga moslash</button>}
          </div>)}
          </div>
          {maxProjectPage>0&&<nav className="library-project-pages" aria-label="Namunaviy loyiha sahifalari">
            <button className="library-icon" type="button" disabled={visibleProjectPage===0} aria-label="Oldingi loyihalar" onClick={()=>setProjectPage(visibleProjectPage-1)}><ArrowLeft size={15}/></button>
            <small>{visibleProjectPage+1} / {maxProjectPage+1}</small>
            <button className="library-icon" type="button" disabled={visibleProjectPage===maxProjectPage} aria-label="Keyingi loyihalar" onClick={()=>setProjectPage(visibleProjectPage+1)}><ArrowRight size={15}/></button>
          </nav>}
        </>}
        {page==='Furnitura' && <div className="library-fixture-grid">
          {fixtures.map(item=><button type="button" className="library-fixture" key={item.id} onClick={()=>hardware(item)}>
            <span className="library-fixture-icon"><Wrench size={17} strokeWidth={1.65}/></span>
            <span><strong>{tr(item.name)}</strong><small>{money(item.price)} / {item.unit}</small></span>
            <Plus size={15}/>
          </button>)}
        </div>}
        {page!=='Andozalar'&&!count&&!(page==='Loyihalar'&&pricing) && <div className="library-empty"><Search size={23} strokeWidth={1.6}/><p>Qidiruv natijasi topilmadi.</p></div>}
      </div>
    </div>
    {!isFull && <footer className="library-footer"><button className="outline" type="button" onClick={custom}><Plus size={16}/>{tr("Yangi modul")}</button></footer>}
  </section>
}

