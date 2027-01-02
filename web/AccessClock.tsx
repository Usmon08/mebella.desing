import {tr} from '../src/i18n'
import React,{useCallback,useEffect,useRef,useState} from 'react'
import {cloud} from './cloud'

type AccessStatus={
  trial_ends_at:string
  subscription_ends_at:string|null
  server_now:string
}
type PhotoStatus={
  trial_remaining:number
  monthly_remaining:number
  token_balance:number
  trial_active:boolean
  subscription_active:boolean
  server_now:string
}
type TokenOrder={
  order_id:string
  payment_id:string
  amount_uzs:number
  token_count:number
  card_number:string|null
  pay_url:string|null
  expires_at:string
  status?:'pending'|'paid'|'cancelled'|'failed'|'expired'
}
const tokenPacks=[
  {code:'photo_1',tokens:1,price:4990},
  {code:'photo_5',tokens:5,price:20990},
  {code:'photo_10',tokens:10,price:34990}
]
const money=(value:number)=>new Intl.NumberFormat('uz-UZ').format(value)+' so‘m'
function countdown(endsAt:string,now:number){
  const remaining=Math.ceil((Date.parse(endsAt)-now)/1000)
  if(!Number.isFinite(remaining))return '—'
  if(remaining<=0)return 'Tugagan'
  const days=Math.floor(remaining/86400)
  const hours=Math.floor(remaining%86400/3600)
  const minutes=Math.floor(remaining%3600/60)
  const seconds=remaining%60
  const clock=[hours,minutes,seconds].map(value=>String(value).padStart(2,'0')).join(':')
  return days?days+' kun '+clock:clock
}

export function AccessClock(){
  const [status,setStatus]=useState<AccessStatus|null>(null)
  const [photo,setPhoto]=useState<PhotoStatus|null>(null)
  const [serverOffset,setServerOffset]=useState(0)
  const [now,setNow]=useState(Date.now())
  const [error,setError]=useState('')
  const [photoError,setPhotoError]=useState('')
  const [photoNotice,setPhotoNotice]=useState('')
  const [panelOpen,setPanelOpen]=useState(false)
  const [busy,setBusy]=useState(false)
  const [order,setOrder]=useState<TokenOrder|null>(null)
  const settled=useRef('')

  const refresh=useCallback(async()=>{
    if(!cloud){setError('Sozlanmagan');return}
    const {data,error}=await cloud.rpc('mebella_access_status').single()
    if(error||!data||!Number.isFinite(Date.parse(data.trial_ends_at))||!Number.isFinite(Date.parse(data.server_now))){
      setError('Yuklanmadi');return
    }
    setServerOffset(Date.parse(data.server_now)-Date.now())
    setStatus(data as AccessStatus)
    setError('')
  },[])
  const refreshPhoto=useCallback(async()=>{
    if(!cloud)return
    const {data,error}=await cloud.rpc('mebella_photo_usage_status').single()
    if(!error&&data)setPhoto(data as PhotoStatus)
  },[])

  useEffect(()=>{
    void refresh();void refreshPhoto()
    const ticker=window.setInterval(()=>setNow(Date.now()),1000)
    const updater=window.setInterval(()=>{void refresh();void refreshPhoto()},60000)
    const onVisible=()=>{if(document.visibilityState==='visible'){void refresh();void refreshPhoto()}}
    document.addEventListener('visibilitychange',onVisible)
    return ()=>{
      clearInterval(ticker);clearInterval(updater)
      document.removeEventListener('visibilitychange',onVisible)
    }
  },[refresh,refreshPhoto])

  useEffect(()=>{
    if(!order||order.status!=='pending'||!cloud)return
    let live=true
    const poll=async()=>{
      const {data,error}=await cloud.from('mebella_photo_token_orders').select('status').eq('id',order.order_id).maybeSingle()
      if(!live||error||!data)return
      if(data.status!==order.status){
        setOrder(current=>current?{...current,status:data.status}:current)
        if(data.status==='paid'&&settled.current!==order.order_id){
          settled.current=order.order_id
          setPhotoNotice(`${order.token_count} ta token hisobingizga qo‘shildi.`)
          await refreshPhoto()
        }else if(data.status==='cancelled'||data.status==='expired'||data.status==='failed'){
          setPhotoError('To‘lov yakunlanmadi. Yangi buyurtma ochishingiz mumkin.')
        }
      }
      if(Date.parse(order.expires_at)<=Date.now()){
        setOrder(current=>current?.order_id===order.order_id?{...current,status:'expired'}:current)
      }
    }
    void poll()
    const timer=window.setInterval(()=>void poll(),4000)
    return ()=>{live=false;clearInterval(timer)}
  },[order,refreshPhoto])

  const serverNow=now+serverOffset
  const trial=status?countdown(status.trial_ends_at,serverNow):error||'Yuklanmoqda'
  const subscription=status?.subscription_ends_at==='infinity'
    ?'Umrbod'
    :status?.subscription_ends_at
      ?countdown(status.subscription_ends_at,serverNow)
      :status?'Obuna yo‘q':error||'Yuklanmoqda'

  async function buyTokens(pack:string){
    if(!cloud||busy)return
    setBusy(true);setPhotoError('');setPhotoNotice('')
    try{
      const {data,error}=await cloud.auth.getSession()
      if(error||!data.session?.access_token)throw Error('Avval hisobingizga kiring.')
      const response=await fetch('/api/photo-token-order',{
        method:'POST',
        headers:{'Content-Type':'application/json',Authorization:`Bearer ${data.session.access_token}`},
        body:JSON.stringify({pack})
      })
      const payload=await response.json().catch(()=>({}))
      if(!response.ok)throw Error(String(payload.error||'To‘lov buyurtmasi ochilmadi.'))
      setOrder({...payload,status:'pending'})
      setPhotoNotice('To‘lov buyurtmasi ochildi. Ko‘rsatilgan summani kartaga o‘tkazing.')
    }catch(reason:any){setPhotoError(reason?.message||'To‘lov buyurtmasi ochilmadi.')}
    finally{setBusy(false)}
  }

  async function copyCard(){
    if(!order?.card_number)return
    try{await navigator.clipboard.writeText(order.card_number);setPhotoNotice('Karta raqami nusxalandi.')}
    catch{setPhotoError('Karta raqamini avtomatik nusxalab bo‘lmadi.')}
  }

  return <aside className="access-clock" aria-label="Sinov va obuna muddatlari">
    <span><small>Sinov</small><strong className={trial==='Tugagan'?'ended':''}>{trial}</strong></span>
    <span><small>Obuna</small><strong className={subscription==='Tugagan'?'ended':''}>{subscription}</strong></span>
    <button type="button" className="photo-token-toggle" aria-expanded={panelOpen} onClick={()=>setPanelOpen(open=>!open)}>
      Surat AI · {photo?.token_balance??'…'} token
    </button>
    {panelOpen&&<section className="photo-token-panel" aria-label="Surat AI tokenlari">
      <header><b>Suratdan loyiha</b><button type="button" onClick={()=>setPanelOpen(false)}>{tr("Yopish")}</button></header>
      <p className="photo-token-count">Sinov: <b>{photo?.trial_active?(photo.trial_remaining?'1 ta bepul tahlil qoldi':'1/1 ishlatildi'):'yakunlangan'}</b></p>
      <p className="photo-token-count">Obuna bonusi: <b>{photo?.subscription_active?`${photo.monthly_remaining}/5 · 30 kunlik`:'faol obuna yo‘q'}</b></p>
      <p className="photo-token-count">Token balansi: <b>{photo?.token_balance??'—'}</b> · 1 token = 1 tahlil</p>
      {!photo?.subscription_active&&<p className="photo-token-hint">Token paketlarini xarid qilish uchun faol obuna kerak. Sinovda surat tahlili faqat bir marta ishlaydi.</p>}
      {photo?.subscription_active&&<div className="photo-token-packs">
        {tokenPacks.map(pack=><button type="button" key={pack.code} disabled={busy||order?.status==='pending'}
          onClick={()=>void buyTokens(pack.code)}>
          <span>{pack.tokens} token{pack.tokens>1?'':' '}</span><b>{money(pack.price)}</b>
        </button>)}
      </div>}
      {busy&&<p className="photo-token-hint" role="status">To‘lov buyurtmasi ochilmoqda…</p>}
      {photoNotice&&<p className="photo-token-notice" role="status">{photoNotice}</p>}
      {photoError&&<p className="photo-token-error" role="alert">{photoError}</p>}
      {order&&<div className="photo-token-order">
        <b>{order.status==='paid'?'To‘lov tasdiqlandi':order.status==='pending'?'To‘lov kutilmoqda':'Buyurtma yopildi'}</b>
        <span>{order.token_count} token · {money(order.amount_uzs)}</span>
        {order.card_number&&order.status==='pending'&&<div className="photo-token-card"><code>{order.card_number}</code><button type="button" onClick={()=>void copyCard()}>Nusxalash</button></div>}
        {order.pay_url&&order.status==='pending'&&<a href={order.pay_url} target="_blank" rel="noreferrer">Hamyon to‘lov sahifasini ochish</a>}
        {order.status==='pending'&&<small>HamyonAPI tasdiqlashi bilan tokenlar avtomatik qo‘shiladi. Buyurtma muddati 5 daqiqa.</small>}
      </div>}
      <small className="photo-token-footnote">Sun’iy intellekt rasmga qarab taxminiy qoralama tuzadi; o‘lcham va joylashuvni tekshiring.</small>
    </section>}
  </aside>
}
