import React,{useState} from 'react'
import {cloud} from './cloud'
import {SubscriptionCheckout} from './SubscriptionCheckout'

type Props = {reason:'expired'|'unavailable'}

export function AccessWall({reason}:Props){
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [checkout,Checkout]=useState(reason==='expired')
  const expired=reason==='expired'

  async function signOut(){
    if(!cloud)return
    setBusy(true)
    setError('')
    const {error}=await cloud.auth.signOut({scope:'local'})
    if(error){setError('Hisobdan chiqib bo‘lmadi. Qayta urinib ko‘ring.');setBusy(false);return}
    location.reload()
  }

  return <main className="access-wall">
    <section className="access-wall-card" aria-labelledby="access-wall-title">
      <span className="access-wall-brand">MEBELLA3D</span>
      <h1 id="access-wall-title">{expired?'Bepul sinov muddati tugadi':'Muddatni tekshirib bo‘lmadi'}</h1>
      <p>{expired
        ? 'Ilovadan foydalanishni davom ettirish uchun faol obuna kerak. Obuna faollashtirilgach, qayta tekshiring.'
        : 'Hozir sinov va obuna holatini serverdan tekshira olmadik. Internet aloqasini tekshirib, qayta urinib ko‘ring.'}</p>
      <div className="access-wall-actions">
        {expired&&<button type="button" className="primary" onClick={()=>Checkout(true)}>Obuna sotib olish</button>}
        <button type="button" className="primary" onClick={()=>location.reload()}>Qayta tekshirish</button>
        <button type="button" className="outline" disabled={busy} onClick={()=>void signOut()}>Hisobdan chiqish</button>
      </div>
      {error&&<p role="alert" className="share-error">{error}</p>}
      {checkout&&<SubscriptionCheckout onClose={()=>Checkout(false)}/> }
    </section>
  </main>
}
