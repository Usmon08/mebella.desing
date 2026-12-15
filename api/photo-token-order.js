import {createClient} from '@supabase/supabase-js'

const json=(res,status,body)=>res.status(status).json(body)

export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store')
  if(req.method!=='POST')return json(res,405,{error:'Faqat POST so‘rovi qabul qilinadi.'})
  const token=String(req.headers.authorization||'').match(/^Bearer ([A-Za-z0-9._-]+)$/)?.[1]
  if(!token)return json(res,401,{error:'Avval hisobingizga kiring.'})
  const pack=String(req.body?.pack||'')
  if(!['photo_1','photo_5','photo_10'].includes(pack))return json(res,400,{error:'Token paketi noto‘g‘ri.'})
  const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_PUBLISHABLE_KEY
  const shopId=process.env.HAMYON_SHOP_ID,shopKey=process.env.HAMYON_SHOP_KEY
  const rpcSecret=process.env.MEBELLA_PAYMENT_RPC_SECRET
  if(!url||!key||!shopId||!shopKey||!rpcSecret)return json(res,503,{error:'To‘lov sozlamalari to‘liq emas.'})
  const userCloud=createClient(url,key,{global:{headers:{Authorization:`Bearer ${token}`}},auth:{persistSession:false,autoRefreshToken:false}})
  const {data:user,error:userError}=await userCloud.auth.getUser(token)
  if(userError||!user?.user)return json(res,401,{error:'Sessiya tugagan. Qayta kiring.'})
  let order
  const {data:created,error:createError}=await userCloud.rpc('mebella_create_photo_token_order',{p_pack_code:pack}).single()
  if(createError||!created)return json(res,400,{error:createError?.message||'Buyurtma yaratilmadi.'})
  order=created
  try{
    const response=await fetch('https://hamyon-api.uz/payment/create',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({shop_id:shopId,shop_key:shopKey,amount:order.amount_uzs,order_id:order.order_id}),
      signal:AbortSignal.timeout(15000)
    })
    const payload=await response.json().catch(()=>({}))
    const data=payload?.data||payload
    const paymentId=String(data?.payment_id||payload?.payment_id||'')
    const card=String(data?.card_number||data?.card||data?.card_num||payload?.card_number||payload?.card||'')
    const payUrl=String(data?.pay_url||payload?.pay_url||'')
    if(!response.ok||payload?.success===false||!paymentId)throw new Error('HamyonAPI order failed')
    const expires=Date.parse(data?.expires_at||payload?.expires_at||'')
    const serverCloud=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}})
    const {error:attachError}=await serverCloud.rpc('mebella_photo_attach_payment',{
      p_secret:rpcSecret,p_order_id:order.order_id,p_payment_id:paymentId,
      p_expires_at:Number.isFinite(expires)?new Date(expires).toISOString():null
    })
    if(attachError)throw new Error('Could not attach payment')
    return json(res,200,{
      order_id:order.order_id,payment_id:paymentId,amount_uzs:order.amount_uzs,
      token_count:order.token_count,card_number:card||null,pay_url:payUrl||null,
      expires_at:Number.isFinite(expires)?new Date(expires).toISOString():order.expires_at
    })
  }catch{
    const serverCloud=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}})
    await serverCloud.rpc('mebella_photo_fail_order',{p_secret:rpcSecret,p_order_id:order.order_id}).catch(()=>{})
    return json(res,502,{error:'HamyonAPI’da to‘lov ochilmadi. Birozdan keyin qayta urinib ko‘ring.'})
  }
}
