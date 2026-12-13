import {cloud} from './cloud'

declare const __BILLING_ENABLED__: boolean
type Status = {status:'off'|'trial'|'paid'|'expired'|'refresh';until?:string;checkout_ready?:boolean;url?:string}

async function session(method='GET'):Promise<Status>{
  if(!cloud)throw Error('no session')
  const {data}=await cloud.auth.getSession()
  if(!data.session)throw Error('no session')
  const res=await fetch('/api/billing',{
    method,headers:{Authorization:'Bearer '+data.session.access_token},cache:'no-store',
    signal:AbortSignal.timeout(12000)
  })
  if(!res.ok)throw Error('billing request failed')
  const dataFromServer:Status=await res.json()
  if(!['off','trial','paid','expired','refresh'].includes(dataFromServer.status))throw Error('unexpected access state')
  if(['trial','paid'].includes(dataFromServer.status) && !Number.isFinite(Date.parse(dataFromServer.until??'')))throw Error('invalid expiry')
  return dataFromServer
}
function node<K extends keyof HTMLElementTagNameMap>(tag:K, text='', css=''){
  const el=document.createElement(tag);el.textContent=text;el.className=css;return el
}
function mountGate(state:'expired'|'unavailable', checkoutReady=false){
  const root=document.getElementById('root')!
  const panel=node('main','','billing-screen')
  const heading=node('h1',state==='expired'?'Bepul sinov muddati tugadi':'Obuna holati tekshirilmadi')
  const status=node('p','','billing-status')
  status.setAttribute('role','status')
  const card=node('div','','billing-card')
  card.append(node('span','MEBELLA3D','billing-brand'),heading)
  const retry=node('button',state==='expired'?'To‘lovni tekshirish':'Qayta urinish','billing-secondary')
  retry.onclick=()=>location.reload()
  if(state==='expired'){
    card.append(node('p','Konstruktordan foydalanishni davom ettirish uchun obunani faollashtiring. Loyihalaringiz o‘chirilmaydi.'),node('p','50 000 so‘m / oy','billing-price'),node('p','Avtomatik pul yechilmaydi.'))
    if(checkoutReady){
      const pay=node('button','Payme orqali to‘lash','billing-primary')
      pay.onclick=async()=>{
        pay.disabled=true
        status.textContent='To‘lov sahifasi ochilmoqda…'
        try{
          const result=await session('POST')
          if(!result.url){ location.reload(); return }
          const url=new URL(result.url)
          if(!['https://checkout.paycom.uz','https://checkout.test.paycom.uz'].includes(url.origin))throw Error('invalid checkout')
          location.assign(url.href)
        }catch{status.textContent='To‘lov sahifasi ochilmadi. Yana urinib ko‘ring.';pay.disabled=false}
      }
      card.append(pay)
    } else card.append(node('p','To‘lov hozircha mavjud emas. Keyinroq urinib ko‘ring.'))
  } else card.append(node('p','Internet aloqasini tekshirib, yana urinib ko‘ring.'))
  const logout=node('button','Hisobdan chiqish','billing-link')
  logout.onclick=async()=>{
    logout.disabled=true
    try{const result=await cloud?.auth.signOut({scope:'local'});if(result?.error)throw result.error;location.reload()}
    catch{status.textContent='Hisobdan chiqib bo‘lmadi. Yana urinib ko‘ring.';logout.disabled=false}
  }
  card.append(retry,logout,status)
  panel.append(card);root.replaceChildren(panel);heading.tabIndex=-1;heading.focus()
}
export async function allowEditor(){
  if(!__BILLING_ENABLED__)return true
  try{
    const access=await session()
    if(access.status==='expired'){mountGate('expired',access.checkout_ready);return false}
    if(access.status==='refresh')throw Error('unexpected refresh')
    if(access.status!=='off'){
      const date=new Intl.DateTimeFormat('uz-Latn-UZ',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Tashkent'}).format(new Date(access.until!))
      const label=(access.status==='trial'?'Bepul sinov':'Obuna')+' · '+date+' gacha (Toshkent)'
      const badge=node('div',label,'billing-badge');badge.title=access.status==='trial'?label+'. Keyin 50 000 so‘m / oy. Avtomatik to‘lov yo‘q.':label;document.body.append(badge)
    }
    let pending=false
    const check=async()=>{
      if(pending || document.visibilityState!=='visible')return
      pending=true
      try{
        const state=await session()
        if(state.status==='expired')location.reload()
      }catch{ /* A transient failure must not throw away an open local draft. Server still guards cloud storage. */ }
      finally{pending=false}
    }
    if(access.until)window.setTimeout(check,Math.max(1000,Date.parse(access.until)-Date.now()+300))
    window.setInterval(check,60_000)
    document.addEventListener('visibilitychange',check)
    return true
  }catch{mountGate('unavailable');return false}
}
