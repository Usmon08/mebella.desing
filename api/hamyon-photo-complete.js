import {createHash,timingSafeEqual} from 'node:crypto'
import {createClient} from '@supabase/supabase-js'

function bodyOf(req){
  if(req.body&&typeof req.body==='object')return req.body
  if(typeof req.body==='string')return Object.fromEntries(new URLSearchParams(req.body))
  return {}
}
function same(a,b){
  const x=Buffer.from(String(a)),y=Buffer.from(String(b))
  return x.length===y.length&&timingSafeEqual(x,y)
}
export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store')
  if(req.method!=='POST')return res.status(405).json({error:'Faqat POST so‘rovi qabul qilinadi.'})
  const body=bodyOf(req)
  const shopId=process.env.HAMYON_SHOP_ID,shopKey=process.env.HAMYON_SHOP_KEY
  const url=process.env.SUPABASE_URL,publishable=process.env.SUPABASE_PUBLISHABLE_KEY
  const secret=process.env.MEBELLA_PAYMENT_RPC_SECRET
  if(!shopId||!shopKey||!url||!publishable||!secret)return res.status(503).json({error:'Webhook sozlamalari to‘liq emas.'})
  const gotShop=String(body.shop_id||''),paymentId=String(body.payment_id||'')
  const amount=String(body.amount||''),sign=String(body.sign||'')
  const orderId=String(body.order_id||body.merchant_order_id||'')
  const status=String(body.status||'').toLowerCase()
  if(gotShop!==shopId||!paymentId||!/^\d+$/.test(amount)||!orderId||!['paid','cancel'].includes(status))
    return res.status(400).json({error:'Webhook ma’lumotlari noto‘g‘ri.'})
  const expected=createHash('md5').update(gotShop+paymentId+amount+shopKey,'utf8').digest('hex')
  if(!same(sign.toLowerCase(),expected))return res.status(401).json({error:'Imzo tasdiqlanmadi.'})
  const amountNumber=Number(amount)
  if(!Number.isSafeInteger(amountNumber))return res.status(400).json({error:'To‘lov summasi noto‘g‘ri.'})
  const serverCloud=createClient(url,publishable,{auth:{persistSession:false,autoRefreshToken:false}})
  const {data,error}=await serverCloud.rpc('mebella_photo_payment_event',{
    p_secret:secret,p_order_id:orderId,p_payment_id:paymentId,p_amount:amountNumber,p_status:status
  })
  if(error)return res.status(400).json({error:'To‘lov buyurtmaga mos kelmadi.'})
  return res.status(200).json({ok:true,status:data})
}
