import assistant from '../src/assistant.cjs';
import {createClient} from '@supabase/supabase-js';

export function createAssistantHandler({clientFactory=createClient,ask=assistant.askAssistant}={}){
 return async function handler(req,res) {
 res.setHeader('Cache-Control','no-store');
 if(req.method==='GET')return res.status(200).json({configured:Boolean(process.env.OPENAI_API_KEY)});
 if(req.method!=='POST'){res.setHeader('Allow','GET, POST');return res.status(405).json({error:'Method not allowed'});}
 const token=String(req.headers.authorization||'').match(/^Bearer ([A-Za-z0-9._-]+)$/)?.[1];
 if(!token)return res.status(401).json({error:'Avval hisobingizga kiring.'});
 if(!process.env.OPENAI_API_KEY)return res.status(503).json({error:'Sayt AI kaliti Vercel’da sozlanmagan.'});
 const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_PUBLISHABLE_KEY;
 if(!url||!key)return res.status(503).json({error:'Hisobni tekshirish sozlanmagan.'});
 try {
   const client=clientFactory(url,key,{global:{headers:{Authorization:'Bearer '+token}},auth:{persistSession:false,autoRefreshToken:false}});
   const {data,error}=await client.auth.getUser(token);
   if(error||!data?.user)return res.status(401).json({error:'Sessiya tugagan. Qayta kiring.'});
   const access=await client.rpc('mebella_access_status').single();
   if(access.error||!access.data)return res.status(503).json({error:'Obuna holati tekshirilmadi.'});
   const now=Date.parse(access.data.server_now),trial=Date.parse(access.data.trial_ends_at);
   const end=access.data.subscription_ends_at==='infinity'?Infinity:Date.parse(access.data.subscription_ends_at||'');
   if(!Number.isFinite(now)||!(trial>now||end>now))return res.status(403).json({error:'Sinov yoki obuna muddati tugagan.'});
   const claim=await client.rpc('mebella_claim_assistant_request');
   if(claim.error)return res.status(503).json({error:'AI foydalanish limiti tekshirilmadi.'});
   if(claim.data!==true)return res.status(429).json({error:'Bir daqiqada so‘rovlar soni oshdi. Keyinroq urinib ko‘ring.'});
 }catch{return res.status(503).json({error:'Hisobni tekshirib bo‘lmadi. Qayta urinib ko‘ring.'});}
 if(!process.env.OPENAI_API_KEY)return res.status(503).json({error:'Sayt AI kaliti Vercel’da sozlanmagan.'});
 let input=req.body;
 if(Buffer.isBuffer(input))input=input.toString('utf8');
 if(typeof input==='string'){if(Buffer.byteLength(input)>3400000)return res.status(413).json({error:'Surat hajmi katta.'});try{input=JSON.parse(input)}catch{return res.status(400).json({error:'JSON so‘rov yaroqsiz.'})}}
 if(!input||typeof input!=='object'||Buffer.byteLength(JSON.stringify(input))>3400000)return res.status(413).json({error:'So‘rov hajmi katta.'});
 try{return res.status(200).json(await ask(process.env.OPENAI_API_KEY,input))}
 catch(error){const message=String(error?.message||'AI so‘rovi bajarilmadi.');const status=message.includes('limiti')?429:message.includes('format')||message.includes('belgi')?400:502;return res.status(status).json({error:message})}
}

}
export default createAssistantHandler();
