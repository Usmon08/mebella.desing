import React,{useEffect,useState} from 'react'
import {account,cloud,listProjects,loadProject,type ProjectToken} from './cloud'

type CloudItem = {id:string;name:string;updated_at:string}
type Props = {
  close:()=>void; importFile:()=>void; downloadFile:()=>void
  onOpen:(project:{content:string;token:ProjectToken})=>void
  authOnly?:boolean
}

export function CloudDialog({close,importFile,downloadFile,onOpen,authOnly=false}:Props){
  const [rows,setRows]=useState<CloudItem[]>([])
  const [loading,setLoading]=useState(Boolean(account))
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [notice,setNotice]=useState('')
  const [register,setRegister]=useState(false)
  const [email,setEmail]=useState('')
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

  async function submitAuth(fields:FormData){
    if(!cloud)return
    const address=email.trim()
    const password=String(fields.get('password'))
    if(register){
      if(password!==fields.get('confirmPassword'))throw Error('Parollar bir xil bo‘lishi kerak.')
      const {data,error}=await cloud.auth.signUp({
        email:address,password,
        options:{emailRedirectTo:new URL('/',location.origin).href}
      })
      if(error){
        if(error.code==='weak_password')throw Error('Uzunroq yoki murakkabroq parol tanlang.')
        if(error.status===429)throw Error('So‘rovlar soni chegaraga yetdi. Birozdan keyin qayta urinib ko‘ring.')
        if(error.code==='email_address_not_authorized'||error.code==='over_email_send_rate_limit'){
          throw Error('Tasdiqlash xatini yuborib bo‘lmadi. Administrator bilan bog‘laning.')
        }
        throw Error('Ro‘yxatdan o‘tib bo‘lmadi. Email manzilini tekshiring yoki keyinroq qayta urinib ko‘ring.')
      }
      if(!data.session){
        setRegister(false)
        setNotice('Emailingizdagi tasdiqlash havolasini oching. Hisobni tasdiqlagach, email va parolingiz bilan kiring.')
        return
      }
    }else{
      const {error}=await cloud.auth.signInWithPassword({email:address,password})
      if(error?.code==='email_not_confirmed')throw Error('Avval emailingizdagi havola orqali hisobni tasdiqlang.')
      if(error)throw Error('Hisobga kirib bo‘lmadi. Email va parolni tekshiring.')
    }
    location.reload()
  }

  async function signInWithGoogle(){
    if(!cloud)throw Error('Google orqali kirish hozircha sozlanmagan.')
    const {error}=await cloud.auth.signInWithOAuth({
      provider:'google',
      options:{redirectTo:new URL('/',location.origin).href}
    })
    if(error)throw Error('Google orqali kirib bo‘lmadi. Keyinroq qayta urinib ko‘ring.')
  }

  return <div className="scrim"><section className="dialog web-cloud-dialog" role="dialog" aria-modal="true" aria-labelledby="cloud-title">
    <header><h2 id="cloud-title">{authOnly?'MEBELLA3D hisobiga kirish':'Bulutdagi loyihalar'}</h2>{!authOnly&&<button type="button" disabled={busy} onClick={close}>Yopish</button>}</header>
    <div className="dialog-body">
      {authOnly&&<p className="muted">Davom etish uchun hisobingizga kiring yoki ro‘yxatdan o‘ting.</p>}
      {!authOnly&&<div className="cloud-file-actions">
        <button className="outline" disabled={busy} onClick={importFile}>.m3d faylini ochish</button>
        <button className="outline" disabled={busy} onClick={downloadFile}>.m3d nusxasini yuklab olish</button>
      </div>}
      {!cloud ? <p className="muted">{authOnly?'Kirish hozircha sozlanmagan. Sayt administratori bilan bog‘laning.':'Bu manzilda bulut sozlanmagan. Loyihalarni .m3d fayli orqali ochish va saqlash mumkin.'}</p>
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
        </> : <>
          {notice&&<p role="status" className="share-message">{notice}</p>}
          <form key={register?'register':'login'} className="cloud-form" onSubmit={event=>{
            event.preventDefault()
            const fields=new FormData(event.currentTarget)
            setNotice('')
            void run(()=>submitAuth(fields))
          }}>
            <label>Email<input type="email" name="email" autoComplete="username" value={email} onChange={event=>setEmail(event.target.value)} disabled={busy} required /></label>
            <label>{register?'Parol (kamida 8 belgi)':'Parol'}<input type="password" name="password" autoComplete={register?'new-password':'current-password'} minLength={register?8:undefined} disabled={busy} required /></label>
            {register&&<label>Parolni takrorlang<input type="password" name="confirmPassword" autoComplete="new-password" minLength={8} disabled={busy} required /></label>}
            <div className="cloud-auth-actions">
              <button className="primary" type="submit" disabled={busy}>{register?'Hisob yaratish':'Hisobga kirish'}</button>
              <button className="outline" type="button" disabled={busy} onClick={()=>{
                setRegister(!register)
                setError('')
                setNotice('')
              }}>{register?'Kirishga qaytish':'Ro‘yxatdan o‘tish'}</button>
            </div>
          </form>
          <div className="cloud-social-login">
            <span className="cloud-or">yoki</span>
            <button className="outline cloud-google-button" type="button" disabled={busy} onClick={()=>void run(signInWithGoogle)}>
              <span className="cloud-google-mark" aria-hidden="true">G</span>Google orqali kirish
            </button>
          </div>
        </>}
      {error&&<p role="alert" className="share-error">{error}</p>}
    </div>
  </section></div>
}

