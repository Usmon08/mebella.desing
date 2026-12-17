import React from 'react'
import {
  AppWindow, ArrowLeft, ArrowRight, Archive, Box, DoorClosed, Maximize2,
  Monitor, PanelTop, PanelsTopLeft, Plus, RectangleHorizontal, Refrigerator, Search, Wrench, X
} from 'lucide-react'
import {catalog, categories, hardwareCatalog} from '../core/index.js'
import {isOrderConsumable} from '../core/orderConsumables.js'
import type {Hardware, ModuleTemplate} from '../core/types'
import {money} from '../store/project'
import {referenceKitchens} from '../store/referenceKitchens.js'

const categoryIcons = [Archive,PanelTop,PanelsTopLeft,DoorClosed,Monitor,Refrigerator,RectangleHorizontal,AppWindow]
const pages = ['Modullar','Loyihalar','Furnitura'] as const
const presets = [
  ...referenceKitchens.map(item=>({...item,icon:PanelsTopLeft,thumb:item.file})),
  {name:'Oshxona loyihasi',icon:PanelsTopLeft,thumb:'mod19'},
  {name:'Shkaf-kupe',icon:DoorClosed,thumb:'mod30'},
  {name:'TV zona',icon:Monitor,thumb:'mod36'},
]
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
  custom:()=>void
  hardware:(item:Hardware)=>void
  navigate:()=>void
  isFull?:boolean
}

function thumbnailId(module: ModuleTemplate) {
  if(module.thumb)return module.thumb
  if(stockIds.has(module.id)) return module.id
  const sameKind = catalog.filter(item => item.kind===module.kind && item.category===module.category)
  const matches = sameKind.filter(item => item.doors===module.doors && item.drawers===module.drawers)
  const candidates = matches.length ? matches : sameKind
  return [...candidates].sort((a,b)=>Math.abs(a.w-module.w)-Math.abs(b.w-module.w))[0]?.id
}

function ModuleCard({module,selected,onAdd}: {module:ModuleTemplate;selected:boolean;onAdd:()=>void}) {
  const dimensions = [module.w,module.h,module.d].join(' × ') + ' mm'
  const thumb = thumbnailId(module)
  return <button type="button" className={'library-module-card'+(selected?' is-selected':'')}
    title={module.name+' · '+dimensions+' · Loyihaga qo‘shish'} onClick={onAdd}>
    <span className="library-media">
      {thumb ? <img loading="lazy" decoding="async" src={'./assets/catalog-thumbs/'+thumb+'.webp'} alt=""/> : <Box size={39} strokeWidth={1.25}/>}
      <span className="library-add" aria-hidden="true"><Plus size={15}/></span>
    </span>
    <span className="library-card-info">
      <strong>{module.name}</strong>
      <span className="library-dimensions">{dimensions}</span>
    </span>
  </button>
}

function orderModules(modules: ModuleTemplate[]) {
  const featured = new Map<string,ModuleTemplate>()
  for(const item of [...modules].sort((a,b)=>Math.abs(a.w-600)-Math.abs(b.w-600))){
    const mechanism = [item.kind,item.drawers,item.liftType,item.cornerStyle,item.hasOven,item.sliding].join('/')
    if(!featured.has(mechanism)) featured.set(mechanism,item)
  }
  const first = new Set(featured.values())
  return [...first,...modules.filter(item=>!first.has(item))]
}

export function Catalog({project,selected,library,setLibrary,add,preset,custom,hardware,navigate,isFull=false}: CatalogProps) {
  const {page,category,query} = library
  const term = searchable(query)
  const all = [...catalog,...(project.customCatalog || [])]
  const groups = (term ? categories : [category]).map(title=>({
    title,
    modules:orderModules(all.filter(item=>item.category===title && searchable(item.name+' '+item.category+' '+item.id).includes(term)))
  })).filter(group=>group.modules.length)
  const fixtures = hardwareCatalog.filter(item=>!isOrderConsumable(item.id)&&searchable(item.name+' '+item.id).includes(term))
  const projects = presets.filter(item=>searchable(item.name).includes(term))
  const count = page==='Modullar' ? groups.reduce((sum,group)=>sum+group.modules.length,0) : page==='Loyihalar' ? projects.length : fixtures.length
  const setPage = (value: LibraryView['page'])=>setLibrary({...library,page:value,query:''})
  const setQuery = (value: string)=>setLibrary({...library,query:value})
  const setCategory = (value: string)=>setLibrary({...library,category:value,query:''})
  const heading = term ? 'Qidiruv natijalari' : page==='Modullar' ? category : page==='Loyihalar' ? 'Namunaviy loyihalar' : 'Furnitura'
  const size = page==='Modullar' ? 'modul' : page==='Loyihalar' ? 'loyiha' : 'tur'

  return <section className={'library'+(isFull?' library-full':' library-sidebar')} aria-label="Mebel kutubxonasi">
    <header className="library-header">
      <div className="library-title">
        {isFull && <button type="button" className="library-icon" onClick={navigate} title="Konstruktorga qaytish" aria-label="Konstruktorga qaytish"><ArrowLeft size={19}/></button>}
        <h2>Mebel kutubxonasi</h2>
        {!isFull && <button type="button" className="library-icon" onClick={navigate} title="To‘liq katalog" aria-label="To‘liq katalog"><Maximize2 size={16}/></button>}
      </div>
      <div className="library-header-actions">
        <label className="library-search">
          <Search size={16}/>
          <input type="search" value={query} onChange={event=>setQuery(event.target.value)}
            placeholder="Katalogdan qidiring" aria-label="Katalogdan qidirish"/>
          {query && <button type="button" onClick={()=>setQuery('')} title="Qidiruvni tozalash" aria-label="Qidiruvni tozalash"><X size={15}/></button>}
        </label>
        {isFull && <button className="primary library-new" type="button" onClick={custom}><Plus size={16}/>Yangi modul</button>}
      </div>
    </header>
    <nav className="library-tabs" aria-label="Kutubxona turlari">
      {pages.map(pageName=><button key={pageName} type="button" aria-pressed={page===pageName} onClick={()=>setPage(pageName)}>{pageName}</button>)}
    </nav>
    <div className={'library-layout'+(page==='Modullar'?' with-categories':'')}>
      {page==='Modullar' && <nav className="library-categories" aria-label="Modul bo‘limlari">
        {isFull && <h3>Bo‘limlar</h3>}
        {categories.map((item,index)=>{
          const Icon = categoryIcons[index]
          return <button key={item} type="button" aria-pressed={!term&&category===item} onClick={()=>setCategory(item)}>
            <Icon size={16} strokeWidth={1.6}/><span>{item}</span>
            {isFull && <small>{all.filter(def=>def.category===item).length}</small>}
          </button>
        })}
      </nav>}
      <div className="library-content" key={page+'|'+category}>
        <div className="library-results"><h3>{heading}</h3><small>{count} {size}</small></div>
        {page==='Modullar' && groups.map(group=><section className="library-group" key={group.title}>
          {term && <h4>{group.title}</h4>}
          <div className="library-grid">
            {group.modules.map(item=><ModuleCard key={item.id} module={item} selected={selected?.templateId===item.id} onAdd={()=>add(item)}/>)}
          </div>
        </section>)}
        {page==='Loyihalar' && <div className="library-preset-grid">
          {projects.map(item=><button type="button" className="library-preset" key={item.name} onClick={()=>preset(item.name)}>
            {isFull && item.thumb && <span className="library-media"><img src={'./assets/catalog-thumbs/'+item.thumb+'.webp'} alt=""/></span>}
            <span className="library-preset-caption"><item.icon size={18} strokeWidth={1.6}/><span>
              <strong>{item.name}</strong>
              {'size' in item && <small className="library-dimensions">{item.size}</small>}
            </span><ArrowRight size={15}/></span>
          </button>)}
        </div>}
        {page==='Furnitura' && <div className="library-fixture-grid">
          {fixtures.map(item=><button type="button" className="library-fixture" key={item.id} onClick={()=>hardware(item)}>
            <span className="library-fixture-icon"><Wrench size={17} strokeWidth={1.65}/></span>
            <span><strong>{item.name}</strong><small>{money(item.price)} / {item.unit}</small></span>
            <Plus size={15}/>
          </button>)}
        </div>}
        {!count && <div className="library-empty"><Search size={23} strokeWidth={1.6}/><p>Qidiruv natijasi topilmadi.</p></div>}
      </div>
    </div>
    {!isFull && <footer className="library-footer"><button className="outline" type="button" onClick={custom}><Plus size={16}/>Yangi modul</button></footer>}
  </section>
}

