import React,{useEffect,useState} from 'react'
import {cloud} from './cloud'
import {SubscriptionCheckout} from './SubscriptionCheckout'

type AccessStatus = {
  trial_ends_at:string
  subscription_ends_at:string|null
  server_now:string
}

function countdown(endsAt:string,now:number){
  const remaining=Math.ceil((Date.parse(endsAt)-now)/1000)
  if(!Number.isFinite(remaining))return '—'
  if(remaining<=0)return 'Tugagan'
  const days=Math.floor(remaining/86400)
  const hours=Math.floor(remaining%86400/3600)
  const minutes=Math.floor(remaining%3600/60)
  const seconds=remaining%60
  const clock=[hours,minutes,seconds].map(value=>String(value).padStart(2,'0')).join(':')
  return days ? days+' kun '+clock : clock
}

export function AccessClock(){
  const [status,setStatus]=useState<AccessStatus|null>(null)
  const [serverOffset,setServerOffset]=useState(0)
  const [now,setNow]=useState(Date.now())
  const [error,setError]=useState('')
  const [checkout,Checkout]=useState(false)

  useEffect(()=>{
    let mounted=true
    async function refresh(){
      if(!cloud){if(mounted)setError('Sozlanmagan');return}
      const {data,error}=await cloud.rpc('mebella_access_status').single()
      if(!mounted)return
      if(error || !data || !Number.isFinite(Date.parse(data.trial_ends_at)) || !Number.isFinite(Date.parse(data.server_now))){
        setError('Yuklanmadi')
        return
      }
      setServerOffset(Date.parse(data.server_now)-Date.now())
      setStatus(data as AccessStatus)
      setError('')
    }
    void refresh()
    const ticker=window.setInterval(()=>setNow(Date.now()),1000)
    const updater=window.setInterval(()=>void refresh(),300000)
    const onVisible=()=>{if(document.visibilityState==='visible')void refresh()}
    document.addEventListener('visibilitychange',onVisible)
    return ()=>{
      mounted=false
      clearInterval(ticker)
      clearInterval(updater)
      document.removeEventListener('visibilitychange',onVisible)
    }
  },[])

  const serverNow=now+serverOffset
  const trial=status ? countdown(status.trial_ends_at,serverNow) : error||'Yuklanmoqda'
  const subscription=status?.subscription_ends_at==='infinity'
    ? 'Umrbod'
    : status?.subscription_ends_at
      ? countdown(status.subscription_ends_at,serverNow)
      : status ? 'Obuna yo‘q' : error||'Yuklanmoqda'

  return <><aside className="access-clock" aria-label="Sinov va obuna muddatlari" title="Sinov ro‘yxatdan o‘tgan kundan 7 kun. Obuna muddati serverda tasdiqlangan sanadan olinadi.">
    <span><small>Sinov</small><strong className={trial==='Tugagan'?'ended':''}>{trial}</strong></span>
    <span><small>Obuna</small><strong className={subscription==='Tugagan'?'ended':''}>{subscription}</strong></span>
    <button className="access-buy" type="button" onClick={()=>Checkout(true)}>Obuna olish</button>
  </aside>{checkout&&<SubscriptionCheckout onClose={()=>Checkout(false)}/>}</>
}
