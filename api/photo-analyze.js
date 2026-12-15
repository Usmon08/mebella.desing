import {createClient} from '@supabase/supabase-js'

const MODEL='@cf/moondream/moondream3.1-9B-A2B'
const QUESTION=`Describe this kitchen photo as five lines only. Use exactly yes or no after each colon. Mark yes only when clearly visible. Do not infer hidden appliances.\nsink: yes/no\noven: yes/no\nfridge: yes/no\ndrawers: yes/no\nupper: yes/no`
const FEATURES=['sink','oven','fridge','drawers','upper']

function normalizeAnswer(answer){
  const plain=answer.replace(/\*/g,'')
  const lines=[]
  for(const key of FEATURES){
    const match=plain.match(new RegExp(`(?:^|\\n)\\s*-?\\s*${key}\\s*:\\s*(yes|no)\\b`,'i'))
    if(!match)return null
    lines.push(`${key}: ${match[1].toLowerCase()}`)
  }
  return lines.join('\n')
}

function modelAnswer(payload){
  const candidates=[payload?.result,payload?.result?.answer,payload?.result?.response,payload?.answer,
    payload?.response,payload?.result?.output?.[0]?.content?.[0]?.text]
  return candidates.find(value=>typeof value==='string' && value.trim())||null
}

function captionAnswer(payload){
  const candidates=[payload?.result?.caption,payload?.caption,payload?.result]
  return candidates.find(value=>typeof value==='string' && value.trim())||null
}

function featuresFromCaption(caption){
  const text=caption.toLowerCase()
  const visible=(pattern)=>pattern.test(text)
  const features={
    sink:visible(/\b(sink|faucet|tap)\b/),
    oven:visible(/\b(oven|stove|cooktop|hob)\b/),
    fridge:visible(/\b(fridge|refrigerator)\b/),
    drawers:visible(/\b(drawer|drawers)\b/),
    upper:visible(/\b(upper|overhead|wall.mounted)\s+(cabinets?|cupboards?)\b|\b(cabinets?|cupboards?)\s+above\b/)
  }
  if(!Object.values(features).some(Boolean))return null
  return FEATURES.map(key=>`${key}: ${features[key]?'yes':'no'}`).join('\n')
}

function accessActive(row){
  const now=Date.parse(row?.server_now)
  const trial=Date.parse(row?.trial_ends_at)
  const subscription=row?.subscription_ends_at==='infinity'
    ? Infinity : Date.parse(row?.subscription_ends_at||'')
  return Number.isFinite(now) && (trial>now || subscription>now)
}

export function makePhotoHandler({clientFactory=createClient,aiFetch=fetch}={}){
return async function handler(req,res){
  res.setHeader('Cache-Control','no-store')
  if(req.method!=='POST')return res.status(405).json({error:'Faqat POST so‘rovi qabul qilinadi.'})
  const token=String(req.headers.authorization||'').match(/^Bearer ([A-Za-z0-9._-]+)$/)?.[1]
  if(!token)return res.status(401).json({error:'Avval hisobingizga kiring.'})
  const image=req.body?.image
  if(typeof image!=='string'||image.length>1800000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(image)){
    return res.status(400).json({error:'Kichikroq JPG surat tanlang.'})
  }
  const supabaseUrl=process.env.SUPABASE_URL
  const supabaseKey=process.env.SUPABASE_PUBLISHABLE_KEY
  if(!supabaseUrl||!supabaseKey)return res.status(503).json({error:'Hisobni tekshirish sozlanmagan.'})
  try{
    const cloud=clientFactory(supabaseUrl,supabaseKey,{
      global:{headers:{Authorization:`Bearer ${token}`}},
      auth:{persistSession:false,autoRefreshToken:false}
    })
    const {data:userData,error:userError}=await cloud.auth.getUser(token)
    if(userError||!userData.user)return res.status(401).json({error:'Sessiya tugagan. Qayta kiring.'})
    const {data:access,error:accessError}=await cloud.rpc('mebella_access_status').single()
    if(accessError||!access)return res.status(503).json({error:'Obuna holatini tekshirib bo‘lmadi.'})
    if(!accessActive(access))return res.status(403).json({error:'Sinov yoki obuna muddati tugagan.'})

    const accountId=process.env.CLOUDFLARE_ACCOUNT_ID
    const apiToken=process.env.CLOUDFLARE_AI_TOKEN
    if(!accountId||!apiToken)return res.status(503).json({error:'Bulutli surat tahlili hali sozlanmagan.'})
    const endpoint=`https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${MODEL}`
    const run=body=>aiFetch(endpoint,{
      method:'POST',
      headers:{Authorization:`Bearer ${apiToken}`,'Content-Type':'application/json'},
      body:JSON.stringify(body),
      signal:AbortSignal.timeout(25000)
    })
    const response=await run({task:'query',image,question:QUESTION})
    if(response.status===429)return res.status(429).json({error:'Bepul kunlik limit tugagan. Ertaga qayta urinib ko‘ring.'})
    if(!response.ok)return res.status(502).json({error:'Rasm tahlili vaqtincha ishlamayapti.'})
    const payload=await response.json()
    const answer=modelAnswer(payload)
    const parsed=answer&&answer.length<=4000?normalizeAnswer(answer):null
    if(parsed)return res.status(200).json({text:parsed})

    const captionResponse=await run({task:'caption',image,caption_length:'long'})
    if(captionResponse.status===429)return res.status(429).json({error:'Bepul kunlik limit tugagan. Ertaga qayta urinib ko‘ring.'})
    const captionPayload=captionResponse.ok?await captionResponse.json():null
    const caption=captionAnswer(captionPayload)
    const captionFeatures=caption&&caption.length<=4000?featuresFromCaption(caption):null
    if(captionFeatures)return res.status(200).json({text:captionFeatures})

    {
      console.warn('photo-ai unexpected response shape',{
        success:payload?.success,
        topKeys:payload&&typeof payload==='object'?Object.keys(payload):[],
        resultType:typeof payload?.result,
        resultIsNull:payload?.result===null,
        resultIsArray:Array.isArray(payload?.result),
        resultKeys:payload?.result&&typeof payload.result==='object'?Object.keys(payload.result):[],
        errorCodes:Array.isArray(payload?.errors)?payload.errors.map(item=>item?.code):[],
        captionSuccess:captionPayload?.success,
        captionResultType:typeof captionPayload?.result,
        captionResultIsNull:captionPayload?.result===null,
        captionResultKeys:captionPayload?.result&&typeof captionPayload.result==='object'?Object.keys(captionPayload.result):[]
      })
      return res.status(502).json({error:'Cloudflare model javob bermadi. Xatolik qayd etildi.'})
    }
  }catch(error){
    if(error?.name==='TimeoutError')return res.status(504).json({error:'Tahlil vaqti tugadi. Qayta urinib ko‘ring.'})
    return res.status(502).json({error:'Tarmoq xatosi. Qayta urinib ko‘ring.'})
  }
}
}

export default makePhotoHandler()

