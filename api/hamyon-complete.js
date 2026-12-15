import {createHash,timingSafeEqual} from 'node:crypto'
import {createClient} from '@supabase/supabase-js'

function bodyOf(req){
  if(req.body&&typeof req.body==='object')return req.body
  if(typeof req.body==='string')return Object.fromEntries(new URLSearchParams(req.body))
  return {}
}
function secureEqual(a,b){
  const left=Buffer.from(String(a))
  const right=Buffer.from(String(b))
  return left.length===right.length&&timingSafeEqual(left,right)
}

export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store')
  if(req.method!=='POST')return res.status(405).json({error:'Faqat POST so‘rovi qabul qilinadi.'})

  const body=bodyOf(req)
  const shopId=process.env.HAMYON_SHOP_ID
  const shopKey=process.env.HAMYON_SHOP_KEY
  const url=process.env.SUPABASE_URL
  const publishable=process.env.SUPABASE_PUBLISHABLE_KEY
  const rpcSecret=process.env.MEBELLA_PAYMENT_RPC_SECRET
  if(!shopId||!shopKey||!url||!publishable||!rpcSecret)
    return res.status(503).json({error:'Webhook sozlamalari to‘liq emas.'})

  const gotShop=String(body.shop_id||'')
  const paymentId=String(body.payment_id||'')
  const orderId=String(body.order_id||body.merchant_order_id||'')
  const amountText=String(body.amount||'')
  const signature=String(body.sign||'').toLowerCase()
  const status=String(body.status||'').toLowerCase()

  if(gotShop!==shopId||!paymentId||paymentId.length>200||!orderId||orderId.length>200||
     !/^\\d+$/.test(amountText)||!['paid','cancel'].includes(status))
    return res.status(400).json({error:'Webhook ma’lumotlari noto‘g‘ri.'})

  const expected=createHash('md5').update(gotShop+paymentId+amountText+shopKey,'utf8').digest('hex')
  if(!secureEqual(signature,expected))return res.status(401).json({error:'Imzo tasdiqlanmadi.'})

  const amount=Number(amountText)
  if(!Number.isSafeInteger(amount))return res.status(400).json({error:'To‘lov summasi noto‘g‘ri.'})

  try{
    const cloud=createClient(url,publishable,{auth:{persistSession:false,autoRefreshToken:false}})
    const {data,error}=await cloud.rpc('mebella_hamyon_payment_event',{
      p_secret:rpcSecret,
      p_order_id:orderId,
      p_payment_id:paymentId,
      p_amount:amount,
      p_status:status,
      p_card:String(body.card||body.card_number||'').slice(0,40)||null
    })
    if(error)return res.status(400).json({error:'Buyurtma to‘lov ma’lumotlariga mos kelmadi.'})
    return res.status(200).json({ok:true,status:data})
  }catch{
    return res.status(503).json({error:'To‘lov holatini saqlab bo‘lmadi.'})
  }
}
