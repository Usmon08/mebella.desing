import {configured,onlyPost,bodyOf,rpc,paymentEvent} from '../server/hamyon.js';

export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  if(!onlyPost(req,res))return;
  if(!configured())return res.status(503).json({error:'Hamyon to‘lovi hali sozlanmagan.'});
  const token=String(req.headers.authorization||'').match(/^Bearer\s+([A-Za-z0-9._-]{20,5000})$/i)?.[1];
  if(!token)return res.status(401).json({error:'Hisobga kiring.'});
  const planCode=String(bodyOf(req).plan_code||'');
  if(!/^[a-z0-9_-]{1,40}$/.test(planCode))return res.status(400).json({error:'Tarif noto‘g‘ri.'});
  let order;
  try{
    order=await rpc('mebella_create_payment_order',{p_plan_code:planCode},token);
  }catch(error){
    return res.status(400).json({error:String(error?.message||'Buyurtma yaratilmadi.').slice(0,180)});
  }
  if(!order?.order_id||!Number.isInteger(Number(order.amount_uzs)))
    return res.status(502).json({error:'Buyurtma javobi noto‘g‘ri.'});

  let response,data;
  try{
    response=await fetch('https://hamyon-api.uz/payment/create',{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({
        shop_id:process.env.HAMYON_SHOP_ID,
        shop_key:process.env.HAMYON_SHOP_KEY,
        amount:Number(order.amount_uzs),
        order_id:order.order_id
      }),
      signal:AbortSignal.timeout(15000)
    });
    data=await response.json();
  }catch{
    return res.status(502).json({error:'Hamyon javob bermadi. Buyurtma holatini keyinroq tekshiring.'});
  }
  const item=data?.data&&typeof data.data==='object'?data.data:data;
  const paymentId=String(item?.payment_id||data?.payment_id||'');
  if(!response.ok||!paymentId)
    return res.status(502).json({error:'Hamyon to‘lovni yaratmadi. Birozdan keyin qayta urinib ko‘ring.'});
  const cardValue=item?.card_number??item?.card?.number??item?.card??item?.pan??null;
  const card=typeof cardValue==='string'?cardValue:null;
  try{
    await paymentEvent({p_order_id:order.order_id,p_payment_id:paymentId,
      p_amount:Number(order.amount_uzs),p_event:'pending',p_card:card});
  }catch{
    return res.status(502).json({error:'To‘lovni bazaga bog‘lab bo‘lmadi. Administratorga buyurtma ID sini yuboring.',order_id:order.order_id});
  }
  return res.status(200).json({
    order_id:order.order_id,payment_id:paymentId,
    amount_uzs:Number(order.amount_uzs),card_number:card,
    expires_at:order.expires_at
  });
}
