import {createClient} from '@supabase/supabase-js'

const MODEL='gpt-6.2-sol'
const KEYS=['sink','oven','fridge','drawers','upper']
const SCHEMA={type:'object',properties:Object.fromEntries(KEYS.map(key=>[key,{type:'boolean'}])),required:KEYS,additionalProperties:false}

function hasAccess(row){
  const now=Date.parse(row?.server_now)
  const trial=Date.parse(row?.trial_ends_at)
  const subscription=row?.subscription_ends_at==='infinity'?Infinity:Date.parse(row?.subscription_ends_at||'')
  return Number.isFinite(now)&&(trial>now||subscription>now)
}

export function createHandler({clientFactory=createClient,aiFetch=fetch}={}){
  return async function handler(req,res){
    res.setHeader('Cache-Control','no-store')
    if(req.method!=='POST')return res.status(405).json({error:'Faqat POST so‘rovi qabul qilinadi.'})
    const accessToken=String(req.headers.authorization||'').match(/^Bearer ([A-Za-z0-9._-]+)$/)?.[1]
    if(!accessToken)return res.status(401).json({error:'Avval hisobingizga kiring.'})
    const image=req.body?.image
    if(typeof image!=='string'||image.length>1800000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(image))
      return res.status(400).json({error:'Kichikroq JPG surat tanlang.'})
    const supabaseUrl=process.env.SUPABASE_URL
    const supabaseKey=process.env.SUPABASE_PUBLISHABLE_KEY
    if(!supabaseUrl||!supabaseKey)return res.status(503).json({error:'Hisobni tekshirish sozlanmagan.'})
    if(!process.env.OPENAI_API_KEY)return res.status(503).json({error:'OpenAI kaliti Vercel’da sozlanmagan.'})
    if(!process.env.MEBELLA_PAYMENT_RPC_SECRET)return res.status(503).json({error:'AI foydalanish hisoblagichi sozlanmagan.'})
    let reservationId=''
    let finalized=false
    try{
      const cloud=clientFactory(supabaseUrl,supabaseKey,{global:{headers:{Authorization:`Bearer ${accessToken}`}},auth:{persistSession:false,autoRefreshToken:false}})
      const {data:user,error:userError}=await cloud.auth.getUser(accessToken)
      if(userError||!user?.user)return res.status(401).json({error:'Sessiya tugagan. Qayta kiring.'})
      const {data:access,error:accessError}=await cloud.rpc('mebella_access_status').single()
      if(accessError||!access)return res.status(503).json({error:'Obuna holatini tekshirib bo‘lmadi.'})
      if(!hasAccess(access))return res.status(403).json({error:'Sinov yoki obuna muddati tugagan.'})
      const {data:reservation,error:reserveError}=await cloud.rpc('mebella_photo_reserve').single()
      if(reserveError||!reservation?.reservation_id)
        return res.status(403).json({error:reserveError?.message||'Suratdan loyiha limiti tugagan.'})
      reservationId=reservation.reservation_id

      const response=await aiFetch('https://api.openai.com/v1/chat/completions',{
        method:'POST',headers:{Authorization:`Bearer ${process.env.OPENAI_API_KEY}`,'Content-Type':'application/json'},
        body:JSON.stringify({model:MODEL,reasoning_effort:'low',max_completion_tokens:600,response_format:{type:'json_schema',json_schema:{name:'kitchen_fixtures',strict:true,schema:SCHEMA}},messages:[
          {role:'system',content:'Inspect the kitchen photo. Return booleans only for clearly visible fixtures. Do not infer hidden objects, dimensions, or layout. upper means wall-mounted cabinets.'},
          {role:'user',content:[{type:'text',text:'Identify visible sink, oven, fridge, drawers, and upper cabinets.'},{type:'image_url',image_url:{url:image,detail:'low'}}]}
        ]}),signal:AbortSignal.timeout(30000)
      })
      if(response.status===429)return res.status(429).json({error:'OpenAI API limiti yoki krediti tugagan. API billing va limits sahifasini tekshiring.'})
      if(response.status===401||response.status===403)return res.status(502).json({error:'OpenAI kaliti yaroqsiz yoki ushbu modelga ruxsati yo‘q.'})
      if(!response.ok)return res.status(502).json({error:'OpenAI surat tahlili vaqtincha bajarilmadi.'})
      const payload=await response.json()
      const content=payload?.choices?.[0]?.message?.content
      let features
      try{features=JSON.parse(content)}catch{return res.status(502).json({error:'Model tushunarli natija qaytarmadi.'})}
      if(!features||!KEYS.every(key=>typeof features[key]==='boolean'))return res.status(502).json({error:'Model natijasi tekshiruvdan o‘tmadi.'})
      const text=KEYS.map(key=>`${key}: ${features[key]?'yes':'no'}`).join('\\n')
      const serverCloud=clientFactory(supabaseUrl,supabaseKey,{auth:{persistSession:false,autoRefreshToken:false}})
      const {error:finalizeError}=await serverCloud.rpc('mebella_photo_finalize',{
        p_secret:process.env.MEBELLA_PAYMENT_RPC_SECRET,p_reservation_id:reservationId,p_success:true
      })
      if(finalizeError)return res.status(503).json({error:'Tahlil bajarildi, ammo foydalanish limiti saqlanmadi. Qayta urinib ko‘ring.'})
      finalized=true
      return res.status(200).json({text,model:MODEL})
    }catch(error){
      if(error?.name==='TimeoutError')return res.status(504).json({error:'Surat tahlili vaqti tugadi. Qayta urinib ko‘ring.'})
      return res.status(502).json({error:'Tarmoq xatosi. Qayta urinib ko‘ring.'})
    }finally{
      if(reservationId&&!finalized){
        try{
          const serverCloud=clientFactory(supabaseUrl,supabaseKey,{auth:{persistSession:false,autoRefreshToken:false}})
          await serverCloud.rpc('mebella_photo_finalize',{
            p_secret:process.env.MEBELLA_PAYMENT_RPC_SECRET,p_reservation_id:reservationId,p_success:false
          })
        }catch{}
      }
    }
  }
}

export default createHandler()

