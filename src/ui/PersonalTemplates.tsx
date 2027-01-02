import {tr} from '../i18n'
import React,{useState} from 'react'
import {Box,Plus,Save} from 'lucide-react'
import {account,cloud,storageKey} from '../../web/cloud'
import {useAccountDocument,legacyValue} from '../../web/accountDocuments'
import {capturePersonalTemplate,personalEntries} from '../core/personalTemplates.js'
const key='mebella.moduleGroups.1'
const search=(value:string)=>String(value||'').toLowerCase().replace(/[’‘ʼ'ʻ]/g,'').trim()
type Props={project:any;selected?:any;query:string;onAdd:(entry:any)=>boolean}
type Document={value:any[];ready:boolean;busy:boolean;error:string;commit:(next:any[])=>Promise<any>}
const load=()=>legacyValue<any[]>(key,[])
function CloudPanel(props:Props){
  const doc=useAccountDocument<any[]>('module-groups',load)
  return <TemplatePanel {...props} doc={doc} scope="Hisob kutubxonasi · bulut"/>
}
function LocalPanel(props:Props){
  const [value,Value]=useState<any[]>(load),[busy,Busy]=useState(false),[error,ErrorText]=useState('')
  const commit=async(next:any[])=>{
    Busy(true);ErrorText('')
    try{localStorage.setItem(storageKey(key),JSON.stringify(next));Value(next);return next}
    catch(e:any){ErrorText(e?.message||'Qurilmaga yozilmadi.');throw e}finally{Busy(false)}
  }
  return <TemplatePanel {...props} doc={{value,ready:true,busy,error,commit}} scope="Faqat shu qurilmada · bulut uchun hisobga kiring"/>
}
function TemplatePanel({project,selected,query,onAdd,doc,scope}:Props&{doc:Document;scope:string}){
  const [name,Name]=useState(''),[notice,Notice]=useState(''),[remove,Remove]=useState('')
  const entries=personalEntries(doc.value)
  const shown=entries.filter(entry=>search(entry.name+' '+entry.modules[0].name+' '+entry.modules[0].category+' '+[entry.modules[0].w,entry.modules[0].h,entry.modules[0].d].join(' ')).includes(search(query)))
  async function save(){
    Notice('')
    try{
      if(!Array.isArray(doc.value))throw Error('Kutubxona formati noto‘g‘ri. Eski ma’lumot ustiga yozilmadi.')
      const entry=capturePersonalTemplate(name||selected?.name,selected,project)
      if(entries.some(e=>search(e.name)===search(entry.name)))throw Error('Bu nomdagi andoza bor. Boshqa nom kiriting.')
      const next=[...doc.value,entry]
      if(new TextEncoder().encode(JSON.stringify(next)).length>1800000)throw Error('Kutubxona to‘ldi. Yangi andoza uchun joy bo‘shating.')
      await doc.commit(next);Name('');Notice('Andoza saqlandi.')
    }catch(e:any){Notice(e?.message||'Andoza saqlanmadi.')}
  }
  async function deleteEntry(id:string){
    Notice('')
    try{if(!Array.isArray(doc.value))throw Error('Kutubxona yuklanmadi.');await doc.commit(doc.value.filter(g=>g.id!==id));Remove('');Notice('Andoza olib tashlandi. Loyihadagi nusxalar saqlanadi.')}
    catch(e:any){Notice(e?.message||'Andoza o‘chirilmadi.')}
  }
  return <section className="library-personal" aria-label="Shaxsiy andozalar"><div className="library-results"><h3>Shaxsiy andozalar</h3><small>{shown.length} ta</small></div>
    <p>{doc.error||(!doc.ready?'Kutubxona yuklanmoqda…':scope)}</p>
    <label>Andoza nomi<input aria-label="Andoza nomi" value={name} onChange={e=>Name(e.target.value)} maxLength={80} placeholder={selected?.name||'Avval loyihada modul tanlang'}/></label>
    <button type="button" className="primary" disabled={!doc.ready||doc.busy||!selected} onClick={save}><Save size={16}/>Tanlangan modulni saqlash</button>
    <small>O‘lcham, konstruksiya, material, kromka va qo‘lda tahrirlangan presadka saqlanadi. Qo‘shilganda yangi detal ID'lari yaratiladi.</small>
    {notice&&<p role="status">{notice}</p>}
    {shown.length?<div className="library-grid">{shown.map(entry=><article key={entry.id} className="library-personal-card"><button type="button" disabled={doc.busy} className="library-module-card" title={entry.name+' · Loyihaga qo‘shish'} onClick={()=>onAdd(entry)}>
      <span className="library-media"><Box size={38}/><span className="library-add"><Plus size={15}/></span></span><span className="library-card-info"><strong>{entry.name}</strong><span className="library-dimensions">{[entry.modules[0].w,entry.modules[0].h,entry.modules[0].d].join(' × ')} mm</span></span></button>
      {remove===entry.id?<div><p>Faqat andozani o‘chirish?</p><button disabled={!doc.ready||doc.busy} onClick={()=>deleteEntry(entry.id)}>Ha</button><button onClick={()=>Remove('')}>Yo‘q</button></div>:<button disabled={!doc.ready||doc.busy} onClick={()=>Remove(entry.id)}>{tr("O‘chirish")}</button>}</article>)}</div>:<p>Shaxsiy andoza topilmadi.</p>}
  </section>
}
export function PersonalTemplates(props:Props){return account&&cloud?<CloudPanel {...props}/>:<LocalPanel {...props}/>}
