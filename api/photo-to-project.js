import {createClient} from '@supabase/supabase-js'

const MODEL='gpt-6.2-sol'
const COLORS=['white','cream','oak','walnut','gray','graphite','green','blue']
const BASE_KINDS=['base','drawer','sink','oven','fridge','tall']
const MODULE_SCHEMA={
  type:'object',
  properties:{
    kind:{type:'string',enum:BASE_KINDS},
    width_mm:{type:'integer'},
    color:{type:'string',enum:COLORS}
  },
  required:['kind','width_mm','color'],
  additionalProperties:false
}
const WALL_SCHEMA={
  type:'object',
  properties:{
    kind:{type:'string',enum:['wall','hood']},
    width_mm:{type:'integer'},
    color:{type:'string',enum:COLORS}
  },
  required:['kind','width_mm','color'],
  additionalProperties:false
}
const SCHEMA={
  type:'object',properties:{
    baseModules:{type:'array',items:MODULE_SCHEMA},
    wallModules:{type:'array',items:WALL_SCHEMA},
    observation:{type:'string'},
    confidence:{type:'string',enum:['past','o‘rta','yuqori']}
  },required:['baseModules','wallModules','observation','confidence'],additionalProperties:false
}

function hasAccess(row){
  const now=Date.parse(row?.server_now)
  const trial=Date.parse(row?.trial_ends_at)
  const subscription=row?.subscription_ends_at==='infinity'?Infinity:Date.parse(row?.subscription_ends_at||'')
  return Number.isFinite(now)&&(trial>now||subscription>now)
}
function validModule(row,kinds){
  return row&&kinds.includes(row.kind)&&Number.isInteger(row.width_mm)&&row.width_mm>=300&&row.width_mm<=1500&&COLORS.includes(row.color)
}

export function createPhotoProjectHandler({clientFactory=createClient,aiFetch=fetch}={}){
  return async function handler(req,res){
    res.setHeader('Cache-Control','no-store')
    if(req.method!=='POST')return res.status(405).json({error:'Faqat POST so‘rovi qabul qilinadi.'})
    const accessToken=String(req.headers.authorization||'').match(/^Bearer ([A-Za-z0-9._-]+)$/)?.[1]
    if(!accessToken)return res.status(401).json({error:'Avval hisobingizga kiring.'})
    const image=req.body?.image
    const wallWidth=Number(req.body?.wallWidth)
    if(typeof image!=='string'||image.length>1800000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(image))
      return res.status(400).json({error:'Kichikroq JPG surat tanlang (1.3 MB gacha).'} )
    if(!Number.isInteger(wallWidth)||wallWidth<1800||wallWidth>6000)
      return res.status(400).json({error:'Devor uzunligini 1800–6000 mm oralig‘ida kiriting.'})
    const supabaseUrl=process.env.SUPABASE_URL
    const supabaseKey=process.env.SUPABASE_PUBLISHABLE_KEY
    const rpcSecret=process.env.MEBELLA_PAYMENT_RPC_SECRET
    if(!supabaseUrl||!supabaseKey)return res.status(503).json({error:'Hisobni tekshirish sozlanmagan.'})
    if(!process.env.OPENAI_API_KEY)return res.status(503).json({error:'OpenAI kaliti Vercel’da sozlanmagan.'})
    if(!rpcSecret)return res.status(503).json({error:'AI foydalanish limiti sozlanmagan.'})

    let reservationId=''
    let finalized=false
    try{
      const userCloud=clientFactory(supabaseUrl,supabaseKey,{
        global:{headers:{Authorization:`Bearer ${accessToken}`}},auth:{persistSession:false,autoRefreshToken:false}
      })
      const {data:user,error:userError}=await userCloud.auth.getUser(accessToken)
      if(userError||!user?.user)return res.status(401).json({error:'Sessiya tugagan. Qayta kiring.'})
      const {data:access,error:accessError}=await userCloud.rpc('mebella_access_status').single()
      if(accessError||!access)return res.status(503).json({error:'Obuna holatini tekshirib bo‘lmadi.'})
      if(!hasAccess(access))return res.status(403).json({error:'Sinov muddati tugagan. Davom etish uchun obuna oling.'})
      const {data:reservation,error:reserveError}=await userCloud.rpc('mebella_photo_reserve').single()
      if(reserveError||!reservation?.reservation_id)return res.status(403).json({error:reserveError?.message||'Suratdan loyiha limiti tugagan.'})
      reservationId=reservation.reservation_id

      const response=await aiFetch('https://api.openai.com/v1/chat/completions',{
        method:'POST',headers:{Authorization:`Bearer ${process.env.OPENAI_API_KEY}`,'Content-Type':'application/json'},
        body:JSON.stringify({
          model:MODEL,reasoning_effort:'low',max_completion_tokens:2200,
          response_format:{type:'json_schema',json_schema:{name:'kitchen_project_draft',strict:true,schema:SCHEMA}},
          messages:[
            {role:'system',content:'You inspect one photo of a fitted kitchen and produce an approximate, editable cabinet layout draft for a furniture constructor. Only include cabinets clearly visible in the photo. Preserve the left-to-right order. Use baseModules for floor cabinets and wallModules for upper cabinets. Return a visible sink as sink, oven cabinet as oven, refrigerator enclosure as fridge, drawer fronts as drawer, tall pantry as tall, and ordinary lower cabinets as base. Use nominal widths in millimeters that fit the supplied wall width. Do not invent precise measurements from pixels; the wall width is the only user-measured dimension. Select the dominant visible cabinet finish from the allowed color list. observation must be short Uzbek Latin text and mention that measurements are approximate.'},
            {role:'user',content:[
              {type:'text',text:`Create an ordered approximate cabinet layout from this kitchen photo. User-measured main wall width: ${wallWidth} mm. Include only clearly visible modules; choose realistic nominal widths and keep the base run within that total. If the image is not a kitchen or no cabinet modules can be identified, return empty arrays.`},
              {type:'image_url',image_url:{url:image,detail:'high'}}
            ]}
          ]
        }),signal:AbortSignal.timeout(45000)
      })
      if(response.status===429)return res.status(429).json({error:'OpenAI API limiti yoki krediti tugagan. Billing va limitni tekshiring.'})
      if(response.status===401||response.status===403)return res.status(502).json({error:'OpenAI kaliti yaroqsiz yoki GPT‑6.2 Sol modeli uchun ruxsat yo‘q.'})
      if(!response.ok)return res.status(502).json({error:'OpenAI surat tahlilini hozir bajara olmadi. Keyinroq qayta urinib ko‘ring.'})
      const payload=await response.json()
      const content=payload?.choices?.[0]?.message?.content
      let draft
      try{draft=JSON.parse(content)}catch{return res.status(502).json({error:'AI javobini loyiha modullariga aylantirib bo‘lmadi. Qayta urinib ko‘ring.'})}
      const base=Array.isArray(draft?.baseModules)?draft.baseModules.slice(0,18):[]
      const wall=Array.isArray(draft?.wallModules)?draft.wallModules.slice(0,18):[]
      if(base.some((row)=>!validModule(row,BASE_KINDS))||wall.some((row)=>!validModule(row,['wall','hood']))||!base.length)
        return res.status(502).json({error:'Suratda oshxona modullarini ajratib bo‘lmadi. Old tomondan olingan aniqroq suratni tanlang.'})
      const normalized={baseModules:base,wallModules:wall,observation:String(draft.observation||'').slice(0,600),confidence:draft.confidence}
      const serverCloud=clientFactory(supabaseUrl,supabaseKey,{auth:{persistSession:false,autoRefreshToken:false}})
      const {error:finalizeError}=await serverCloud.rpc('mebella_photo_finalize',{
        p_secret:rpcSecret,p_reservation_id:reservationId,p_success:true
      })
      if(finalizeError)return res.status(503).json({error:'Loyiha tayyor, lekin foydalanish limiti saqlanmadi. Yordamga murojaat qiling.'})
      finalized=true
      return res.status(200).json({draft:normalized,model:MODEL})
    }catch(error){
      if(error?.name==='TimeoutError')return res.status(504).json({error:'Surat tahlili 45 soniyada tugamadi. Qayta urinib ko‘ring.'})
      return res.status(502).json({error:'Tarmoqdagi xatolik sabab surat tahlili bajarilmadi.'})
    }finally{
      if(reservationId&&!finalized){
        try{
          const serverCloud=clientFactory(supabaseUrl,supabaseKey,{auth:{persistSession:false,autoRefreshToken:false}})
          await serverCloud.rpc('mebella_photo_finalize',{p_secret:rpcSecret,p_reservation_id:reservationId,p_success:false})
        }catch{}
      }
    }
  }
}

export default createPhotoProjectHandler()

