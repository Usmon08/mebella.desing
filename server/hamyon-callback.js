import {configured,onlyPost,bodyOf,signedCallback,paymentEvent,uuid} from './hamyon.js';

export async function handleHamyonCallback(req,res,phase){
  res.setHeader('Cache-Control','no-store');
  if(!onlyPost(req,res))return;
  if(!configured())return res.status(503).json({error:'Payment receiver unavailable'});
  const data=bodyOf(req);
  if(!signedCallback(data))return res.status(401).json({error:'Invalid signature'});
  if(!uuid(data.order_id))return res.status(400).json({error:'Invalid order'});
  const providerStatus=String(data.status||'').toLowerCase();
  let event;
  if(phase==='prepare'){
    if(providerStatus && !['prepare','pending'].includes(providerStatus))
      return res.status(400).json({error:'Invalid prepare status'});
    event='pending';
  }else{
    if(providerStatus==='paid')event='paid';
    else if(providerStatus==='cancel')event='cancelled';
    else return res.status(400).json({error:'Invalid complete status'});
  }
  try{
    const status=await paymentEvent({
      p_order_id:data.order_id,
      p_payment_id:String(data.payment_id),
      p_amount:Number(data.amount),
      p_event:event,
      p_card:null
    });
    return res.status(200).json({ok:true,status});
  }catch{
    // Hamyon retries non-200 callbacks. Do not acknowledge an uncommitted payment.
    return res.status(500).json({error:'Payment not recorded'});
  }
}
