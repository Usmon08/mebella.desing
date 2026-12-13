import {createClient} from '@supabase/supabase-js'
import {randomInt,timingSafeEqual} from 'node:crypto'

const headers={'Cache-Control':'no-store','Content-Type':'application/json; charset=utf-8'}
const reply=(data,status=200,extra={})=>new Response(JSON.stringify(data),{status,headers:{...headers,...extra}})
let client
function db(){
  if(!process.env.SUPABASE_SECRET_KEY || !process.env.SUPABASE_URL)throw Error('Billing not configured')
  return client??=createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SECRET_KEY,{auth:{autoRefreshToken:false,persistSession:false}})
}
async function rpc(name,args){
  const {data,error}=await db().rpc(name,args)
  if(error)throw Error('Billing database error')
  return data
}
export function paynetConfig(env=process.env){
  const mode=env.PAYNET_UWS_MODE
  if(!['test','live'].includes(mode)||(mode==='live')!==(env.VERCEL_ENV==='production'))return null
  const serviceId=Number(env.PAYNET_SERVICE_ID)
  const username=env.PAYNET_UWS_USERNAME,password=env.PAYNET_UWS_PASSWORD
  if(!/^[1-9]\d{0,9}$/.test(env.PAYNET_SERVICE_ID??'')||serviceId>2147483647 || !username || username.includes(':') || !password || password.length<16)return null
  return {serviceId,username,password,listingReady:env.PAYNET_LISTING_READY==='true'}
}
export function makeBillingHandler({rpc:run=rpc,getUser=async token=>(await db().auth.getUser(token)).data.user,config=paynetConfig}={}){
  return async req=>{
    if(!['GET','POST'].includes(req.method))return reply({error:'method'},405)
    try{
      const token=/^Bearer ([\w.-]+)$/.exec(req.headers.get('authorization')??'')?.[1]
      const user=token && await getUser(token)
      if(!user || user.is_anonymous)return reply({error:'sign_in'},401)
      const paynet=config()
      if(req.method==='POST'&&!paynet)return reply({error:'checkout_unavailable'},503)
      const data=await run('mebella_billing_session',{
        p_user:user.id,p_offer:req.method==='POST'&&paynet?.listingReady?String(randomInt(100000000000,1000000000000)):null
      })
      return reply({...data,checkout_ready:!!paynet?.listingReady})
    }catch{return reply({error:'billing_unavailable'},503)}
  }
}
const methods=new Set(['GetInformation','PerformTransaction','CheckTransaction','CancelTransaction','GetStatement'])
const err=(code,message)=>({error:{code,message}})
const rawNumber=value=>{
  if(typeof value!=='string' || !/^\d{1,19}$/.test(value) || BigInt(value)>9223372036854775807n)throw Error('Unexpected numeric field')
  return JSON.rawJSON(value)
}
export function vercelPaynetSource(req,env=process.env){
  // Vercel sets this header itself. Never trust client-supplied X-Forwarded-For.
  if(env.VERCEL!=='1')return false
  const source=req.headers.get('x-vercel-forwarded-for')??''
  const match=/^213\.230\.(106|65)\.(0|[1-9]\d{0,2})$/.exec(source)
  if(!match)return false
  const end=Number(match[2])
  return match[1]==='106'?end>=112&&end<=127:end>=80&&end<=95
}
function authorized(header,config){
  if(!header || !header.startsWith('Basic '))return false
  const expected=Buffer.from(Buffer.from(config.username+':'+config.password).toString('base64'))
  const actual=Buffer.from(header.slice(6))
  return actual.length===expected.length && timingSafeEqual(actual,expected)
}
async function readBody(req){
  const reader=req.body?.getReader()
  if(!reader)return ''
  let size=0
  const chunks=[]
  for(;;){
    const {done,value}=await reader.read()
    if(done)return Buffer.concat(chunks).toString('utf8')
    size+=value.byteLength
    if(size>16384){await reader.cancel();throw new SyntaxError('Too large')}
    chunks.push(value)
  }
}
class RawInteger { constructor(raw){this.raw=raw} }
function parse(text){
  return JSON.parse(text,(key,value,context)=>{
    if((key==='id'||key==='transactionId')&&typeof value==='number'&&!Number.isSafeInteger(value))
      return new RawInteger(context.source)
    return value
  })
}
function timestamp(input,legacy=false){
  if(typeof input!=='string')return null
  if(legacy){
    const m=/^(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d{2}) (\d{2}:\d{2}:\d{2}) (?:UZT|UZST|GMT|UTC) (\d{4})$/.exec(input)
    if(!m)return null
    const mon=String('JanFebMarAprMayJunJulAugSepOctNovDec'.indexOf(m[1])/3+1).padStart(2,'0')
    input=m[4]+'-'+mon+'-'+m[2]+' '+m[3]
  }
  if(!/^20\d{2}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(input))return null
  const iso=input.replace(' ','T')+'Z'
  const t=new Date(iso)
  return Number.isFinite(+t)&&t.toISOString().slice(0,19)===iso.slice(0,19)?input:null
}
export function makePaynetHandler({rpc:run=rpc,config=paynetConfig,source=vercelPaynetSource}={}){
  return async req=>{
    const conf=config()
    if(!conf)return reply({error:'unavailable'},503)
    if(!source(req))return reply({error:'denied'},403)
    if(!authorized(req.headers.get('authorization'),conf))
      return reply({error:'unauthorized'},401,{'WWW-Authenticate':'Basic realm="Paynet UWS"'})
    let id=null
    const respond=data=>reply({jsonrpc:'2.0',id,...data})
    if(req.method!=='POST')return respond(err(-32300,'POST required'))
    try{
      let body
      try{body=parse(await readBody(req))}catch{return respond(err(-32700,'Invalid JSON'))}
      if(typeof body?.id==='string' || Number.isSafeInteger(body?.id))id=body.id
      else if(body?.id instanceof RawInteger && /^-?\d{1,19}$/.test(body.id.raw)&&BigInt(body.id.raw)>=-9223372036854775808n&&BigInt(body.id.raw)<=9223372036854775807n)id=JSON.rawJSON(body.id.raw)
      if(body?.jsonrpc!=='2.0'||id===null||typeof body.method!=='string')return respond(err(-32600,'Invalid request'))
      if(!methods.has(body.method))return respond(err(-32601,'Method not found'))
      const method=body.method,p=body.params
      if(!p||typeof p!=='object'||Array.isArray(p))return respond(err(-32602,'Invalid params'))
      if(p.serviceId!==conf.serviceId)return respond(err(305,'Service not found'))
      let txn=null,code=null,amount=null,from=null,to=null
      if(method==='GetInformation'||method==='PerformTransaction'){
        const field=p.fields?.client_id
        code=typeof field==='string'?field:Number.isSafeInteger(field)?String(field):null
        if(!/^[1-9]\d{11}$/.test(code??''))return respond(err(302,'Account not found'))
      }
      if(['PerformTransaction','CancelTransaction','CheckTransaction'].includes(method)){
        txn=Number.isSafeInteger(p.transactionId)?String(p.transactionId):p.transactionId instanceof RawInteger?p.transactionId.raw:null
        if(!/^[1-9]\d{0,18}$/.test(txn??'')||BigInt(txn)>9223372036854775807n)return respond(err(-32602,'Invalid transactionId'))
      }
      if(method==='PerformTransaction'){
        if(p.amount!==5000000)return respond(err(413,'Incorrect amount'))
        amount=p.amount
      }
      if(method==='GetStatement'){
        from=timestamp(p.dateFrom);to=timestamp(p.dateTo)
        if(!from||!to||from>to)return respond(err(414,'Invalid date'))
      }
      if((method==='CheckTransaction'||method==='CancelTransaction')&&!timestamp(p.timestamp,method==='CheckTransaction'))
        return respond(err(414,'Invalid date'))
      const response=await run('mebella_paynet_uws',{p_method:method,p_service:conf.serviceId,p_txn:txn??null,p_code:code,p_amount:amount,p_from:from,p_to:to})
      if(response?.result?.statements)for(const row of response.result.statements)row.transactionId=rawNumber(row.transactionId)
      return respond(response)
    }catch{return respond(err(102,'Temporarily unavailable'))}
  }
}
