import React,{useEffect,useState} from 'react'
import {ExternalLink,X} from 'lucide-react'
import {customerSnapshot} from '../share/snapshot.js'

type Fields={title:string;category:string;description:string}
type Listing=Fields&{id:string;revision:string}
const categories=['Oshxona','Shkaf','Vitrina','Boshqa']

function ListingFields({value,change}:{value:Fields;change:(value:Fields)=>void}) {
  return <>
    <label>Mebel nomi<input required maxLength={100} value={value.title} onChange={e=>change({...value,title:e.target.value})}/></label>
    <label>Turkum<select value={value.category} onChange={e=>change({...value,category:e.target.value})}>
      {categories.map(item=><option key={item}>{item}</option>)}
    </select></label>
    <label>Tavsif<textarea maxLength={400} rows={3} value={value.description} onChange={e=>change({...value,description:e.target.value})}/></label>
  </>
}

export function PortfolioDialog({project,close,api}:{project:any;close:()=>void;api:any}) {
  const [tab,setTab]=useState<'publish'|'manage'>('publish')
  const [draft,setDraft]=useState<Fields>({title:String(project.name||'').slice(0,100),category:'Oshxona',description:''})
  const [rows,setRows]=useState<Listing[]>([])
  const [editing,setEditing]=useState<Listing|null>(null)
  const [replaceModel,setReplaceModel]=useState(false)
  const [confirmRemove,setConfirmRemove]=useState(false)
  const [key,setKey]=useState('')
  const [hasKey,setHasKey]=useState(false)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [notice,setNotice]=useState('')
  const [published,setPublished]=useState('')
  const hasModel=project.modules.length>0

  useEffect(()=>{void api.hasKey().then(setHasKey).catch(()=>{})},[])
  async function run(operation:()=>Promise<void>){
    if(busy)return
    setBusy(true)
    setError('')
    setNotice('')
    try{await operation()}
    catch(error){setError((error as Error).message.replace(/^Error invoking remote method '[^']+': Error: /,''))}
    finally{setBusy(false)}
  }
  function choose(row:Listing|null){
    setEditing(row)
    setConfirmRemove(false)
    setReplaceModel(false)
  }
  function refresh(){
    return run(async()=>{
      const next:Listing[]=await api.list()
      setRows(next)
      choose(editing?next.find(row=>row.id===editing.id)||null:null)
    })
  }
  function setMode(mode:'publish'|'manage'){
    setTab(mode)
    setError('')
    setNotice('')
    if(mode==='manage')void refresh()
  }
  async function saveKeyState(){
    setKey('')
    setHasKey(await api.hasKey().catch(()=>false))
  }
  function submit(event:React.FormEvent){
    event.preventDefault()
    if(tab==='publish'&&(published||!hasModel||!draft.title.trim()))return
    if(tab==='manage'&&(!editing||!editing.title.trim()||(replaceModel&&!hasModel)||confirmRemove))return
    void run(async()=>{
      if(tab==='publish'){
        const id=await api.publish({...draft,project:customerSnapshot(project),key})
        setPublished(id)
      }else if(editing){
        const updated:Listing=await api.update({
          ...editing,key,project:replaceModel?customerSnapshot(project):undefined
        })
        setRows(previous=>previous.map(row=>row.id===updated.id?updated:row))
        choose(updated)
        setNotice('Katalogdagi loyiha yangilandi.')
      }
      await saveKeyState()
    })
  }
  function remove(){
    if(!editing||!confirmRemove)return
    void run(async()=>{
      await api.remove({id:editing.id,revision:editing.revision,key})
      setRows(previous=>previous.filter(row=>row.id!==editing.id))
      if(published===editing.id)setPublished('')
      choose(null)
      setNotice('Loyiha Seller katalogidan olib tashlandi.')
      await saveKeyState()
    })
  }
  async function openCatalog(){
    try{await api.open((tab==='manage'?editing?.id:published)||undefined)}
    catch{setError('Katalogni brauzerda ochib bo‘lmadi.')}
  }
  const keyField=<label>Joylash kaliti<input type="password" autoComplete="off" required={!hasKey}
    placeholder={hasKey?'Saqlangan kalit':'Katalog administratori bergan kalit'} value={key} onChange={e=>setKey(e.target.value)}/></label>

  return <div className="scrim"><section className="dialog share-dialog portfolio-dialog" role="dialog" aria-modal="true" aria-labelledby="portfolio-title">
    <header><h2 id="portfolio-title">Portfolioga joylash</h2><button type="button" aria-label="Yopish" onClick={close} disabled={busy}><X size={16}/></button></header>
    <div className="portfolio-tabs" role="group" aria-label="Portfolio amallari">
      <button type="button" disabled={busy} aria-pressed={tab==='publish'} onClick={()=>setMode('publish')}>Yangi loyiha</button>
      <button type="button" disabled={busy} aria-pressed={tab==='manage'} onClick={()=>setMode('manage')}>Joylangan loyihalar</button>
    </div>
    <form className="dialog-body workshop-form portfolio-form" onSubmit={submit}>
      {tab==='publish'&&published&&<p role="status">Loyiha umumiy 3D katalogga joylandi.</p>}
      {tab==='publish'&&!published&&<>
        <p>Loyiha 3D katalogda hamma uchun ko‘rinadi.</p>
        <ListingFields value={draft} change={setDraft}/>
        {keyField}
        {!hasModel&&<p>Loyihaga kamida bitta modul qo‘shing.</p>}
        <button type="submit" className="primary" disabled={busy||!draft.title.trim()||!hasModel}>Katalogga joylash</button>
      </>}
      {tab==='manage'&&<>
        <div className="portfolio-picker">
          <label>Loyiha<select aria-label="Joylangan loyiha" value={editing?.id||''} disabled={busy} onChange={e=>choose(rows.find(row=>row.id===e.target.value)||null)}>
            <option value="">Loyihani tanlang</option>
            {rows.map(row=><option key={row.id} value={row.id}>{row.title} · {row.category}</option>)}
          </select></label>
          <button type="button" disabled={busy} onClick={refresh}>Yangilash</button>
        </div>
        {!rows.length&&!busy&&!error&&<p>Joylangan loyihalar yo‘q.</p>}
        {editing&&<>
          <ListingFields value={editing} change={fields=>setEditing({...editing,...fields})}/>
          <label className="portfolio-checkbox"><input type="checkbox" disabled={!hasModel||busy}
            checked={replaceModel} onChange={e=>setReplaceModel(e.target.checked)}/>3D modelni ochiq loyiha bilan almashtirish</label>
          {keyField}
          {confirmRemove?<div className="portfolio-confirm" role="group" aria-label="Olib tashlashni tasdiqlash">
            <p>«{rows.find(row=>row.id===editing.id)?.title}» Seller katalogidan olib tashlanadi.</p>
            <button type="button" disabled={busy||(!hasKey&&!key.trim())} onClick={remove}>Ha, katalogdan olib tashlash</button>
            <button type="button" disabled={busy} onClick={()=>setConfirmRemove(false)}>Bekor qilish</button>
          </div>:<div className="portfolio-actions">
            <button type="submit" className="primary" disabled={busy||!editing.title.trim()}>O‘zgarishlarni saqlash</button>
            <button type="button" disabled={busy} onClick={()=>setConfirmRemove(true)}>Katalogdan olib tashlash</button>
          </div>}
        </>}
      </>}
      {busy&&<p role="status">Katalog bilan aloqa…</p>}
      {notice&&<p role="status">{notice}</p>}
      {error&&<p role="alert">{error}</p>}
      <button type="button" disabled={busy} onClick={openCatalog}><ExternalLink size={15}/>
        {(tab==='manage'?editing:published)?'Joylangan modelni ochish':'Katalogni ochish'}</button>
    </form>
  </section></div>
}

