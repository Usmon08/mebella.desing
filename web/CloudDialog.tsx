import {tr,useLanguage,LanguagePicker} from '../src/i18n'
import React,{useEffect,useState} from 'react'
import {account,cloud,listProjects,loadProject,type ProjectToken} from './cloud'

type PreviewModule = {id?:string;x?:number;z?:number;w?:number;d?:number;rotation?:number;kind?:string;front?:string;body?:string}
type CloudItem = {id:string;name:string;updated_at:string;document?:{room?:{w?:number;d?:number};modules?:PreviewModule[];sample?:{layout?:string}}}
type Props = {
  close:()=>void; importFile:()=>void; downloadFile:()=>void
  onOpen:(project:{content:string;token:ProjectToken})=>void
  authOnly?:boolean
}

export function CloudDialog({close,importFile,downloadFile,onOpen,authOnly=false}:Props){
  useLanguage()
  const [rows,setRows]=useState<CloudItem[]>([])
  const [loading,setLoading]=useState(Boolean(account))
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [notice,setNotice]=useState('')
  const [register,setRegister]=useState(false)
  const [email,setEmail]=useState('')
  const [search,setSearch]=useState('')
  const [layout,setLayout]=useState('Hammasi')
  useEffect(()=>{
    if(!account)return
    let live=true
    listProjects().then(items=>{if(live)setRows(items)}).catch(reason=>{if(live)setError(reason.message)})
      .finally(()=>{if(live)setLoading(false)})
    return ()=>{live=false}
  },[])

  const layoutOptions=['Hammasi',...new Set(rows.map(row=>row.document?.sample?.layout).filter((value):value is string=>Boolean(value)))]
  const visibleRows=rows.filter(row=>(layout==='Hammasi'||row.document?.sample?.layout===layout)&&
    (row.name+' '+(row.document?.sample?.layout||'')).toLocaleLowerCase('uz-UZ').includes(search.trim().toLocaleLowerCase('uz-UZ')))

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
    <header><h2 id="cloud-title">{tr(authOnly?'MEBELLA3D hisobiga kirish':'Bulutdagi loyihalar')}</h2><LanguagePicker/>{!authOnly&&<button type="button" disabled={busy} onClick={close}>{tr("Yopish")}</button>}</header>
    <div className="dialog-body">
      {authOnly&&<p className="muted">{tr("Davom etish uchun hisobingizga kiring yoki ro‘yxatdan o‘ting.")}</p>}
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
            })}>{tr("Hisobdan chiqish")}</button></div>
          {loading ? <p className="muted">Loyihalar yuklanmoqda…</p> : !rows.length&&!error ? <p className="muted">Bulutda saqlangan loyiha yo‘q.</p> :
            <div className="cloud-gallery">
              <div className="cloud-gallery-tools">
                <label className="cloud-search"><span className="sr-only">Loyihani qidirish</span>
                  <input type="search" placeholder="Oshxona loyihasini qidirish…" value={search} onChange={event=>setSearch(event.target.value)} />
                </label>
                <span className="cloud-result-count">{visibleRows.length} / {rows.length} loyiha</span>
              </div>
              {layoutOptions.length>1&&<div className="cloud-layout-filters" role="group" aria-label="Joylashuv turi">
                {layoutOptions.map(option=><button key={option} type="button" className={layout===option?'selected':''}
                  aria-pressed={layout===option} onClick={()=>setLayout(option)}>{option}</button>)}
              </div>}
              {visibleRows.length?<div className="cloud-projects">{visibleRows.map(row=><button key={row.id} className="cloud-project-card" disabled={busy}
                onClick={()=>void run(async()=>onOpen(await loadProject(row.id)))}>
                <KitchenPreview row={row}/>
                <span className="cloud-card-content"><strong>{row.name}</strong>
                  <span>{row.document?.sample?.layout||'Mening loyiham'} · {row.document?.modules?.length||0} modul</span>
                  <small>{new Date(row.updated_at).toLocaleDateString('uz-UZ')}</small>
                </span>
              </button>)}</div>:<p className="muted">Qidiruvga mos loyiha topilmadi.</p>}
            </div>}
        </> : <>
          {notice&&<p role="status" className="share-message">{notice}</p>}
          <form key={register?'register':'login'} className="cloud-form" onSubmit={event=>{
            event.preventDefault()
            const fields=new FormData(event.currentTarget)
            setNotice('')
            void run(()=>submitAuth(fields))
          }}>
            <label>{tr("Email")}<input type="email" name="email" autoComplete="username" value={email} onChange={event=>setEmail(event.target.value)} disabled={busy} required /></label>
            <label>{tr(register?'Parol (kamida 8 belgi)':'Parol')}<input type="password" name="password" autoComplete={register?'new-password':'current-password'} minLength={register?8:undefined} disabled={busy} required /></label>
            {register&&<label>{tr("Parolni takrorlang")}<input type="password" name="confirmPassword" autoComplete="new-password" minLength={8} disabled={busy} required /></label>}
            <div className="cloud-auth-actions">
              <button className="primary" type="submit" disabled={busy}>{tr(register?'Hisob yaratish':'Hisobga kirish')}</button>
              <button className="outline" type="button" disabled={busy} onClick={()=>{
                setRegister(!register)
                setError('')
                setNotice('')
              }}>{tr(register?'Kirishga qaytish':'Ro‘yxatdan o‘tish')}</button>
            </div>
          </form>
          <div className="cloud-social-login">
            <span className="cloud-or">{tr("yoki")}</span>
            <button className="outline cloud-google-button" type="button" disabled={busy} onClick={()=>void run(signInWithGoogle)}>
              <span className="cloud-google-mark" aria-hidden="true">G</span>{tr("Google orqali kirish")}
            </button>
          </div>
        </>}
      {error&&<p role="alert" className="share-error">{error}</p>}
    </div>
  </section></div>
}


const materialColors:Record<string,string>={
  oak:'#ba865d',sonoma:'#c6a782',honey:'#d7a56c',graywood:'#a4a299',walnut:'#825b43',
  vintage:'#9b7459',white:'#f4f1e9',cream:'#e5d4bc',gray:'#a9aaae',graphite:'#4d535b',
  wenge:'#4e3831',concrete:'#a6a39b',mdf0:'#f3f0e8',mdf1:'#373b3e',mdf2:'#c9b6a7',
  mdf3:'#747c64',mdf4:'#597389',mdf5:'#855a5b',mdf6:'#d8c2a2',mdf7:'#9ca7ab',
  egger0:'#ad7c55',egger1:'#957054',egger2:'#c49c71',egger3:'#9d785c',egger4:'#79553f',
  egger5:'#714e39',krono0:'#bd8f62',krono1:'#a67d5d',krono2:'#8c735b',krono3:'#c7a47e',
  krono4:'#765440',krono5:'#c7c3ac'
}

function KitchenPreview({row}:{row:CloudItem}){
  const modules=(row.document?.modules||[]).filter(module=>module.kind!=='wall'&&
    ['x','z','w','d'].every(key=>Number.isFinite(Number(module[key as keyof PreviewModule]))))
  const footprint=(module:PreviewModule)=>{
    const turned=Math.abs(Math.round((module.rotation||0)/90))%2===1
    return {w:turned?module.d||0:module.w||0,d:turned?module.w||0:module.d||0}
  }
  const minX=Math.min(0,...modules.map(module=>module.x||0))
  const minZ=Math.min(0,...modules.map(module=>module.z||0))
  const width=Math.max(2400,(row.document?.room?.w||0)-minX,...modules.map(module=>(module.x||0)+footprint(module).w-minX))
  const depth=Math.max(1800,(row.document?.room?.d||0)-minZ,...modules.map(module=>(module.z||0)+footprint(module).d-minZ))
  const scale=Math.min(406/width,246/depth)
  const left=(480-width*scale)/2,top=(320-depth*scale)/2
  return <span className="cloud-project-image" aria-hidden="true">
    <svg viewBox="0 0 480 320" preserveAspectRatio="xMidYMid meet">
      <rect width="480" height="320" fill="#e8e5de"/>
      <rect x={left} y={top} width={width*scale} height={depth*scale} rx="4" fill="#f7f2e8" stroke="#c6c0b4" strokeWidth="4"/>
      <path d={`M ${left} ${top+depth*scale} H ${left+width*scale} M ${left} ${top} V ${top+depth*scale}`} fill="none" stroke="#8d8980" strokeWidth="8" strokeLinecap="round"/>
      {modules.map((module,index)=>{
        const size=footprint(module),x=left+((module.x||0)-minX)*scale,y=top+((module.z||0)-minZ)*scale
        const w=Math.max(3,size.w*scale),d=Math.max(3,size.d*scale)
        const fill=materialColors[module.front||'']||materialColors[module.body||'']||'#c8a988'
        return <g key={module.id||index}>
          <rect x={x} y={y+3} width={w} height={d} rx="2" fill="#554b42" opacity=".2"/>
          <rect x={x} y={y} width={w} height={d} rx="2" fill={fill} stroke="#6a6258" strokeWidth="1.5"/>
          {module.kind==='sink'?<><rect x={x+w*.19} y={y+d*.15} width={w*.62} height={d*.65} rx="7" fill="#d4d7d3" stroke="#818b8b" strokeWidth="2"/><circle cx={x+w*.72} cy={y+d*.5} r="3" fill="#697575"/></>:
           module.kind==='oven'?<>{[.32,.68].map((f,i)=><circle key={i} cx={x+w*f} cy={y+d*.5} r={Math.min(w,d)*.14} fill="none" stroke="#494747" strokeWidth="2"/>)}</>:
           module.kind==='fridge'?<path d={`M ${x+w*.52} ${y+4} V ${y+d-4}`} stroke="#7b7d7d" strokeWidth="2"/>:
           module.kind==='drawer'?<path d={`M ${x+5} ${y+d*.36} H ${x+w-5} M ${x+5} ${y+d*.66} H ${x+w-5}`} stroke="#71695f" strokeOpacity=".6"/>:null}
        </g>
      })}
      {!modules.length&&<text x="240" y="166" textAnchor="middle" fill="#77716b" fontSize="17">Loyiha ko‘rinishi</text>}
    </svg>
  </span>
}
