import {tr} from '../i18n'
import React,{useEffect,useState} from 'react'
import {CheckCircle2,Copy,Download,ExternalLink,X} from 'lucide-react'
import {browserStudio} from '../../web/browser'
import {account,cloud} from '../../web/cloud'
import {customerSnapshot} from '../share/snapshot.js'

type Format='html'|'usdz'|'glb'

export function ShareDialog({project,projectKey,price=0,close}:{project:any;projectKey:string;price?:number;close:()=>void}) {
  const [format,setFormat]=useState<Format>('html')
  const [saved,setSaved]=useState('')
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [share,setShare]=useState<{id:string;token:string;url:string;status:string;note:string;expiresAt?:string}|null>(null)

  useEffect(()=>{
    if(!cloud||!account)return
    let active=true
    const restore=async()=>{
      const {data,error}=await cloud.rpc('mebella_list_client_shares',{p_project_key:projectKey}).maybeSingle()
      if(error){if(active)setError(error.message);return}
      if(data&&active){
        const url=new URL('/',location.origin);url.searchParams.set('share',String(data.share_token))
        setShare({id:String(data.share_id),token:String(data.share_token),url:url.href,status:data.status,note:data.response_note||'',expiresAt:data.expires_at})
      }
    }
    void restore()
    return()=>{active=false}
  },[projectKey])

  useEffect(()=>{
    if(!share||!cloud||!account)return
    let active=true
    const poll=async()=>{
      const {data}=await cloud.from('mebella_shared_projects').select('status,response_note').eq('id',share.id).maybeSingle()
      if(active&&data)setShare(current=>current?{...current,status:data.status,note:data.response_note||''}:current)
    }
    void poll();const timer=window.setInterval(()=>void poll(),7000)
    return()=>{active=false;clearInterval(timer)}
  },[share?.id])

  async function createShare(){
    if(!cloud||!account){setError('Ommaviy ko‘rish havolasini yaratish uchun hisobga kiring.');return}
    setBusy(true);setError('')
    try{
      const {data,error}=await cloud.rpc('mebella_create_client_share',{
        p_project_key:projectKey,p_project_name:project.name,p_snapshot:customerSnapshot(project),p_price_uzs:Math.max(0,Math.round(price))
      }).single()
      if(error||!data)throw error||Error('Ulash havolasi yaratilmadi.')
      const token=String(data.share_token)
      const url=new URL('/',location.origin);url.searchParams.set('share',token)
      const value={id:String(data.share_id),token,url:url.href,status:'pending',note:'',expiresAt:data.expires_at}
      setShare(value)
      try{await navigator.clipboard.writeText(value.url)}catch{}
    }catch(reason:any){setError(reason?.message||'Ulash havolasi yaratilmadi.')}
    finally{setBusy(false)}
  }

  async function revokeShare(){
    if(!share||!cloud)return
    setBusy(true);setError('')
    try{
      const {error}=await cloud.rpc('mebella_revoke_client_share',{p_share_id:share.id})
      if(error)throw error
      setShare({...share,status:'revoked'})
    }catch(reason:any){setError(reason?.message||'Havolani bekor qilib bo‘lmadi.')}
    finally{setBusy(false)}
  }

  async function copyShare(){
    if(!share)return
    try{await navigator.clipboard.writeText(share.url);setError('Havola nusxalandi.')}
    catch{setError('Havolani avtomatik nusxalab bo‘lmadi.')}
  }

  async function saveFile(){
    setBusy(true)
    setError('')
    try{
      const snapshot=customerSnapshot(project)
      if(format==='html')setSaved(await browserStudio.customer.exportHtml(snapshot))
      else{
        const {createModelFile}=await import('../share/modelFiles.js')
        const bytes=await createModelFile(snapshot,format)
        setSaved(await browserStudio.exportFile(snapshot.name.slice(0,100)+'-3D.'+format,bytes))
      }
    }catch(reason:any){setError(reason?.message||'3D fayl tayyorlanmadi.')}
    finally{setBusy(false)}
  }

  return <div className="scrim" onMouseDown={event=>{if(!busy&&event.target===event.currentTarget)close()}}>
    <section role="dialog" aria-modal="true" aria-label={tr("Mijozga 3D yuborish")} className="dialog share-dialog">
      <header><h2>{tr("Mijozga 3D yuborish")}</h2><button type="button" title={tr("Yopish")} aria-label={tr("Yopish")} disabled={busy} onClick={close}><X size={19}/></button></header>
      <div className="dialog-body">
        <p className="share-project">{project.name}</p>
        <section className="client-approval-card">
          <div><strong>Mijozga ko‘rish va tasdiqlash havolasi</strong><small>Faqat soddalashtirilgan 3D ko‘rinish va smeta yuboriladi. 30 kun amal qiladi.</small></div>
          {!share||share.status==='revoked'||(share.expiresAt&&Date.parse(share.expiresAt)<=Date.now())?<button type="button" className="primary" onClick={()=>void createShare()} disabled={busy||!project.modules.length}>{busy?'Havola yaratilmoqda…':'Yangi havola yaratish'}</button>:<>
            <div className="client-share-url"><code>{share.url}</code><button type="button" aria-label="Havolani nusxalash" onClick={()=>void copyShare()}><Copy size={16}/></button></div>
            <div className={'client-approval-status '+(share.status==='approved'?'approved':'')}><CheckCircle2 size={16}/>{share.status==='approved'?'Mijoz tasdiqladi':share.status==='changes_requested'?'Mijoz o‘zgartirish so‘radi':share.status==='revoked'?'Havola bekor qilingan':'Mijoz javobi kutilmoqda'}</div>
            {share.expiresAt&&<small>Amal qilish muddati: {new Date(share.expiresAt).toLocaleDateString('uz-UZ')}</small>}
            {share.note&&<p className="share-detail">Mijoz izohi: {share.note}</p>}
            <button type="button" className="outline" onClick={()=>{if(navigator.share)void navigator.share({title:project.name,text:'MEBELLA3D loyihasini ko‘ring va javob bering',url:share.url}).catch(()=>{})}}>Ulashish…</button>
            {share.status==='pending'&&<button type="button" className="outline" disabled={busy} onClick={()=>void revokeShare()}>Havolani bekor qilish</button>}
          </>}
        </section>
        <label className="form-row">Fayl formati
          <select aria-label="3D fayl formati" value={format} disabled={busy} onChange={event=>setFormat(event.target.value as Format)}>
            <option value="html">HTML · interaktiv brauzer ko‘rinishi</option>
            <option value="usdz">USDZ · iPhone / iPad uchun</option>
            <option value="glb">GLB · mos 3D ko‘ruvchilar uchun</option>
          </select>
        </label>
        <button type="button" className="primary share-action" onClick={saveFile} disabled={busy||!project.modules.length}><Download size={16}/>{busy?'Fayl tayyorlanmoqda…':'3D faylni saqlash'}</button>
        {saved&&<div className="share-result">
          <span className="share-filename">{saved}</span>
          <div className="share-links">
            <button type="button" className="outline" onClick={()=>browserStudio.customer.openMessenger('telegram')}>Telegram <ExternalLink size={13}/></button>
            <button type="button" className="outline" onClick={()=>browserStudio.customer.openMessenger('whatsapp')}>WhatsApp <ExternalLink size={13}/></button>
          </div>
        </div>}
        {!project.modules.length&&<p className="share-detail">3D ko‘rinish tayyorlash uchun loyihaga modul qo‘shing.</p>}
        {error&&<p role="status" className={error.includes('nusxalandi')?'share-message':'share-error'}>{error}</p>}
      </div>
    </section>
  </div>
}

