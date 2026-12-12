import React,{useState} from 'react'
import {Download,ExternalLink,X} from 'lucide-react'
import {browserStudio} from '../../web/browser'
import {customerSnapshot} from '../share/snapshot.js'

type Format='html'|'usdz'|'glb'

export function ShareDialog({project,close}:{project:any;close:()=>void}) {
  const [format,setFormat]=useState<Format>('html')
  const [saved,setSaved]=useState('')
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')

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
    <section role="dialog" aria-modal="true" aria-label="Mijozga 3D yuborish" className="dialog share-dialog">
      <header><h2>Mijozga 3D yuborish</h2><button type="button" title="Yopish" aria-label="Yopish" disabled={busy} onClick={close}><X size={19}/></button></header>
      <div className="dialog-body">
        <p className="share-project">{project.name}</p>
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
        {error&&<p role="alert" className="share-error">{error}</p>}
      </div>
    </section>
  </div>
}
