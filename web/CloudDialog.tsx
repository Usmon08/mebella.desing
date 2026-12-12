import React,{useEffect,useState} from 'react'
import {account,cloud,listProjects,loadProject,type ProjectToken} from './cloud'

type CloudItem = {id:string;name:string;updated_at:string}
type Props = {
  close:()=>void; importFile:()=>void; downloadFile:()=>void
  onOpen:(project:{content:string;token:ProjectToken})=>void
}

export function CloudDialog({close,importFile,downloadFile,onOpen}:Props){
  const [rows,setRows]=useState<CloudItem[]>([])
  const [loading,setLoading]=useState(Boolean(account))
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  useEffect(()=>{
    if(!account)return
    let live=true
    listProjects().then(items=>{if(live)setRows(items)}).catch(reason=>{if(live)setError(reason.message)})
      .finally(()=>{if(live)setLoading(false)})
    return ()=>{live=false}
  },[])

  async function run(action:()=>Promise<void>){
    setBusy(true)
    setError('')
    try {await action()}
    catch (reason:any) {setError(reason?.message||'Amal bajarilmadi.')}
    finally {setBusy(false)}
  }

  return <div className="scrim"><section className="dialog web-cloud-dialog" role="dialog" aria-modal="true" aria-labelledby="cloud-title">
    <header><h2 id="cloud-title">Bulutdagi loyihalar</h2><button type="button" disabled={busy} onClick={close}>Yopish</button></header>
    <div className="dialog-body">
      <div className="cloud-file-actions">
        <button className="outline" disabled={busy} onClick={importFile}>.m3d faylini ochish</button>
        <button className="outline" disabled={busy} onClick={downloadFile}>.m3d nusxasini yuklab olish</button>
      </div>
      {!cloud ? <p className="muted">Bu manzilda bulut sozlanmagan. Loyihalarni .m3d fayli orqali ochish va saqlash mumkin.</p>
        : account ? <>
          <div className="cloud-file-actions"><span>{account.email}</span>
            <button className="outline" disabled={busy} onClick={()=>void run(async()=>{
              const {error}=await cloud.auth.signOut({scope:'local'})
              if(error)throw error
              location.reload()
            })}>Hisobdan chiqish</button></div>
          {loading ? <p className="muted">Loyihalar yuklanmoqda…</p> : !rows.length&&!error ? <p className="muted">Bulutda saqlangan loyiha yo‘q.</p> :
            <div className="cloud-projects">{rows.map(row=><button key={row.id} className="list-row" disabled={busy}
              onClick={()=>void run(async()=>onOpen(await loadProject(row.id)))}>
              <span>{row.name}<small>{new Date(row.updated_at).toLocaleString('uz-UZ')}</small></span><span>Ochish</span>
            </button>)}</div>}
        </> : <form className="cloud-form" onSubmit={event=>{
          event.preventDefault()
          const fields=new FormData(event.currentTarget)
          void run(async()=>{
            const {error}=await cloud.auth.signInWithPassword({email:String(fields.get('email')).trim(),password:String(fields.get('password'))})
            if(error)throw Error('Hisobga kirib bo‘lmadi. Email va parolni tekshiring.')
            location.reload()
          })
        }}>
          <label>Email<input type="email" name="email" autoComplete="username" required /></label>
          <label>Parol<input type="password" name="password" autoComplete="current-password" required /></label>
          <button className="primary" disabled={busy}>Hisobga kirish</button>
        </form>}
      {error&&<p role="alert" className="share-error">{error}</p>}
    </div>
  </section></div>
}
