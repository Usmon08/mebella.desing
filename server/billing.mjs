import {createClient} from '@supabase/supabase-js'
import {timingSafeEqual} from 'node:crypto'

const headers = {'Cache-Control':'no-store', 'Content-Type':'application/json; charset=utf-8'}
const send = (res, status, data) => res.writeHead(status, headers).end(JSON.stringify(data))
let client
function db(){
  if (!process.env.SUPABASE_SECRET_KEY || !process.env.SUPABASE_URL) throw Error('Billing database not configured')
  return client ??= createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SECRET_KEY,{auth:{autoRefreshToken:false,persistSession:false}})
}
async function rpc(name,args){
  const {data,error}=await db().rpc(name,args)
  if(error)throw Error('Billing database error')
  return data
}
export function checkoutConfig(env=process.env){
  const id=env.PAYME_MERCHANT_ID
  const mode=env.PAYME_MODE
  if(!/^[a-zA-Z0-9_-]{5,64}$/.test(id??'') || !env.PAYME_KEY || !['test','live'].includes(mode))return null
  if((mode==='live') !== (env.VERCEL_ENV==='production'))return null
  let site
  try { site=new URL(env.MEBELLA_SITE_URL) } catch {return null}
  if(site.protocol!=='https:' || site.username || site.password || site.pathname!=='/' || site.search || site.hash)return null
  return {id,site,host:mode==='live'?'https://checkout.paycom.uz':'https://checkout.test.paycom.uz'}
}
export function checkoutUrl(config,order){
  if(!/^[0-9a-f-]{36}$/.test(order.id) || order.amount!==5000000)throw Error('Invalid order')
  const params='m='+config.id+';ac.order_id='+order.id+';a='+order.amount+';l=uz;c='+config.site.origin+'/'
  return config.host+'/'+Buffer.from(params).toString('base64')
}
async function body(req){
  const value=req.body
  if(typeof value==='string' || Buffer.isBuffer(value)){
    if(Buffer.byteLength(value)>65536)throw SyntaxError('Too large')
    return JSON.parse(value.toString())
  }
  if(value!==undefined)return value
  const chunks=[]
  let size=0
  for await(const part of req){
    const chunk=Buffer.from(part)
    size+=chunk.length
    if(size>65536)throw SyntaxError('Too large')
    chunks.push(chunk)
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}
export function makeBillingHandler({rpc:run=rpc,getUser=async token=>(await db().auth.getUser(token)).data.user, config=checkoutConfig}={}){
  return async (req,res)=>{
    if(req.method!=='GET' && req.method!=='POST')return send(res,405,{error:'method'})
    try{
      const token=/^Bearer ([\w.-]+)$/.exec(req.headers.authorization??'')?.[1]
      const user=token && await getUser(token)
      if(!user || user.is_anonymous)return send(res,401,{error:'sign_in'})
      const payment=config()
      if(req.method==='POST' && !payment)return send(res,503,{error:'checkout_unavailable'})
      const data=await run('mebella_billing_session',{p_user:user.id,p_checkout:req.method==='POST'})
      return send(res,200,{...data,checkout_ready:!!payment,...(data.order && payment?{url:checkoutUrl(payment,data.order)}:{})})
    } catch {return send(res,503,{error:'billing_unavailable'})}
  }
}
const methods=new Set(['CheckPerformTransaction','CreateTransaction','PerformTransaction','CancelTransaction','CheckTransaction','GetStatement'])
const rpcError=(code,message,data)=>({error:{code,message,...(data?{data}:{})}})
function authorized(header,key){
  if(!key || typeof header!=='string')return false
  const actual=Buffer.from(header), expected=Buffer.from('Basic '+Buffer.from('Paycom:'+key).toString('base64'))
  return actual.length===expected.length && timingSafeEqual(actual,expected)
}
export function makePaymeHandler({rpc:run=rpc,key=()=>process.env.PAYME_KEY,config=checkoutConfig}={}){
  return async (req,res)=>{
    let id=null, result
    try{
      if(req.method!=='POST')return send(res,200,{id,...rpcError(-32300,'POST required')})
      const request=await body(req)
      if(Number.isSafeInteger(request?.id) || typeof request?.id==='string')id=request.id
      if(!config() || !authorized(req.headers.authorization,key()))result=rpcError(-32504,'Authorization failed')
      else if(!methods.has(request?.method))result=rpcError(-32601,'Method not found')
      else if(!request.params || typeof request.params!=='object' || Array.isArray(request.params))result=rpcError(-32602,'Invalid params')
      else result=await run('mebella_payme',{p_method:request.method,p_params:request.params})
    } catch(error){result=error instanceof SyntaxError?rpcError(-32700,'Invalid JSON'):rpcError(-32400,'Service unavailable')}
    return send(res,200,{id,...result})
  }
}
