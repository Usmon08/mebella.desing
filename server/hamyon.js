import {createHash,timingSafeEqual} from 'node:crypto';

export const configured=()=>Boolean(
  process.env.SUPABASE_URL && process.env.SUPABASE_PUBLISHABLE_KEY &&
  process.env.MEBELLA_PAYMENT_RPC_SECRET &&
  process.env.HAMYON_SHOP_ID && process.env.HAMYON_SHOP_KEY
);
export function onlyPost(req,res){
  if(req.method==='POST')return true;
  res.setHeader('Allow','POST');
  res.status(405).json({error:'POST talab qilinadi.'});
  return false;
}
export function bodyOf(req){
  if(req.body && typeof req.body==='object')return req.body;
  if(typeof req.body!=='string')return {};
  try{return JSON.parse(req.body)}
  catch{return Object.fromEntries(new URLSearchParams(req.body))}
}
export async function rpc(name,args,token){
  const url=String(process.env.SUPABASE_URL||'').replace(/\/$/,'')+
    '/rest/v1/rpc/'+name;
  const headers={'Content-Type':'application/json',
    apikey:process.env.SUPABASE_PUBLISHABLE_KEY,
    ...(token?{Authorization:'Bearer '+token}:{})};
  const response=await fetch(url,{method:'POST',headers,
    body:JSON.stringify(args),signal:AbortSignal.timeout(12000)});
  const data=await response.json().catch(()=>null);
  if(!response.ok)throw Error(data?.message||'Bazaga ulanish amalga oshmadi.');
  return Array.isArray(data)&&data.length===1?data[0]:data;
}
export async function paymentEvent(args){
  return rpc('mebella_payment_event',{
    p_secret:process.env.MEBELLA_PAYMENT_RPC_SECRET,...args
  });
}
export function signedCallback(data){
  const shop=String(data.shop_id??''),id=String(data.payment_id??'');
  const rawAmount=String(data.amount??''),sign=String(data.sign??'').toLowerCase();
  if(shop!==process.env.HAMYON_SHOP_ID||!id||!/^\d{1,9}$/.test(rawAmount)||!/^[a-f0-9]{32}$/.test(sign))return false;
  const expected=createHash('md5').update(
    shop+id+rawAmount+process.env.HAMYON_SHOP_KEY
  ).digest('hex');
  return timingSafeEqual(Buffer.from(expected,'hex'),Buffer.from(sign,'hex'));
}
export const uuid=value=>/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(value||''));
