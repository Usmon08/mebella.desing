import React,{useEffect,useState} from 'react'
import {cloud} from './cloud'

type Plan={code:string;title:string;duration_days:number;amount_uzs:number}
type Payment={order_id:string;payment_id:string;amount_uzs:number;card_number:string|null;expires_at:string}
const money=(value:number)=>Number(value).toLocaleString('uz-UZ')+' so‘m'

export function SubscriptionCheckout({onClose}:{onClose:()=>void}){
  const [plans,Plans]=useState<Plan[]>([])
  const [payment,Payment]=useState<Payment|null>(null)
  const [busy,Busy]=useState(false)
  const [available,Available]=useState<boolean|null>(null)
  const [error,Error]=useState('')
  const [status,Status]=useState('')
  useEffect(()=>{
    let live=true
    fetch('/api/hamyon-status',{cache:'no-store'})
      .then(response=>response.ok?response.json():null)
      .then(data=>{if(live)Available(data?.available===true)})
      .catch(()=>{if(live)Available(false)})
    return ()=>{live=false}
  },[])
  useEffect(()=>{
    let live=true
    if(!cloud){Error('Bulut sozlanmagan.');return}
    cloud.from('mebella_plans').select('code,title,duration_days,amount_uzs')
      .eq('enabled',true).order('duration_days')
      .then(({data,error})=>{
        if(!live)return
        if(error)Error('Tariflarni yuklab bo‘lmadi.')
        else Plans((data||[]) as Plan[])
      })
    cloud.from('mebella_payment_orders')
      .select('id,provider_payment_id,amount_uzs,destination_card,expires_at')
      .eq('status','pending').order('created_at',{ascending:false}).limit(1).maybeSingle()
      .then(({data})=>{
        if(!live||!data?.provider_payment_id)return
        Payment({order_id:data.id,payment_id:data.provider_payment_id,
          amount_uzs:data.amount_uzs,card_number:data.destination_card,
          expires_at:data.expires_at})
      })
    return ()=>{live=false}
  },[])
  useEffect(()=>{
    if(!payment||!cloud)return
    let live=true
    async function check(){
      const {data,error}=await cloud!.from('mebella_payment_orders')
        .select('status').eq('id',payment!.order_id).single()
      if(!live||error)return
      if(data?.status==='paid'){
        Status('To‘lov tasdiqlandi. Obuna faollashtirildi.')
        window.setTimeout(()=>location.reload(),1200)
      }else if(['cancelled','expired','failed'].includes(data?.status||'')){
        Status('To‘lov yakunlanmadi. Yangi buyurtma yaratishingiz mumkin.')
        Payment(null)
      }else Status('To‘lov kutilmoqda. O‘tkazma summasini aniq kiriting.')
    }
    void check()
    const timer=window.setInterval(()=>void check(),5000)
    return ()=>{live=false;window.clearInterval(timer)}
  },[payment])
  async function buy(plan:Plan){
    if(!cloud||available!==true)return
    Busy(true);Error('');Status('')
    try{
      const {data,error}=await cloud.auth.getSession()
      if(error||!data.session?.access_token)throw Error('Hisobga qayta kiring.')
      const response=await fetch('/api/hamyon-create',{
        method:'POST',
        headers:{'Content-Type':'application/json',
          Authorization:'Bearer '+data.session.access_token},
        body:JSON.stringify({plan_code:plan.code})
      })
      const result=await response.json()
      if(!response.ok)throw Error(result?.error||'To‘lov yaratilmadi.')
      Payment(result as Payment)
      Status('Ko‘rsatilgan summani ko‘rsatilgan kartaga 5 daqiqa ichida o‘tkazing.')
    }catch(cause:any){Error(String(cause?.message||'To‘lovni yaratib bo‘lmadi.'))}
    finally{Busy(false)}
  }
  return <div className="scrim" onMouseDown={event=>{if(event.target===event.currentTarget)onClose()}}>
    <section className="dialog subscription-dialog" role="dialog" aria-modal="true" aria-label="Obuna sotib olish">
      <header><h2>Obuna sotib olish</h2><button type="button" onClick={onClose}>Yopish</button></header>
      <div className="dialog-body subscription-body">
        <p>HUMO yoki UZCARD orqali kartaga o‘tkazma qiling. HamyonAPI to‘lovni tasdiqlagach, obuna avtomatik yoqiladi.</p>
        {available===false&&<p role="alert" className="subscription-error">Onlayn to‘lov hozircha sozlanmagan. Hozir pul o‘tkazmang.</p>}
        {available===null&&<p role="status">To‘lov xizmati tekshirilmoqda…</p>}
        {!payment?<div className="subscription-plans">
          {plans.map(plan=><article key={plan.code}>
            <div><b>{plan.title}</b><small>{plan.duration_days} kun · {money(plan.amount_uzs)}</small></div>
            <button type="button" className="primary" disabled={busy||available!==true} onClick={()=>void buy(plan)}>
              {busy?'Kutilmoqda…':'Tanlash'}
            </button>
          </article>)}
          {!plans.length&&!error&&<p>Tariflar yuklanmoqda…</p>}
        </div>:<div className="subscription-payment">
          <p>Buyurtma: <code>{payment.order_id}</code></p>
          {payment.card_number?<p>Karta: <strong>{payment.card_number}</strong>
            <button type="button" className="outline" onClick={()=>void navigator.clipboard.writeText(payment.card_number||'')}>Nusxalash</button></p>
            :<p role="alert">Karta raqami qaytmadi. To‘lov yubormang; administratorga buyurtma ID sini ayting.</p>}
          <p>To‘lanadigan aniq summa: <strong>{money(payment.amount_uzs)}</strong></p>
          <small>Bir vaqtdagi to‘lovlarni ajratish uchun tarif narxiga 0–99 so‘m qo‘shilishi mumkin. Aynan ko‘rsatilgan summani yuboring.</small>
          <small>Buyurtma muddati: {new Date(payment.expires_at).toLocaleString('uz-UZ')}</small>
          <p>To‘lov ID: <code>{payment.payment_id}</code></p>
        </div>}
        {status&&<p role="status" className="subscription-status">{status}</p>}
        {error&&<p role="alert" className="subscription-error">{error}</p>}
      </div>
    </section>
  </div>
}
