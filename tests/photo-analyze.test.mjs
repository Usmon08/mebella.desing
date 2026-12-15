import assert from 'node:assert/strict'
import test from 'node:test'
import {makePhotoHandler} from '../api/photo-analyze.js'

const image='data:image/jpeg;base64,'+'A'.repeat(100)
function response(){
  return {statusCode:200,headers:{},setHeader(key,value){this.headers[key]=value;return this},
    status(code){this.statusCode=code;return this},json(body){this.body=body;return this}}
}
function client({active=true}={}){
  return {
    auth:{getUser:async()=>({data:{user:{id:'user-1'}},error:null})},
    rpc:()=>({single:async()=>({data:{server_now:'2026-12-15T00:00:00Z',
      trial_ends_at:active?'2026-12-16T00:00:00Z':'2026-12-14T00:00:00Z',
      subscription_ends_at:null},error:null})})
  }
}
function run(handler,body={image},authorization='Bearer valid-token'){
  const res=response()
  return Promise.resolve(handler({method:'POST',headers:{authorization},body},res)).then(()=>res)
}

test('rejects anonymous users and malformed images before calling AI',async()=>{
  let calls=0
  const handler=makePhotoHandler({clientFactory:()=>{calls++;return client()},aiFetch:()=>{calls++;throw Error('unexpected')}})
  assert.equal((await run(handler,{image},'')).statusCode,401)
  assert.equal((await run(handler,{image:'data:text/html;base64,AAAA'})).statusCode,400)
  assert.equal(calls,0)
})

test('rejects expired access and keeps the token on the server',async()=>{
  process.env.SUPABASE_URL='https://example.supabase.co'
  process.env.SUPABASE_PUBLISHABLE_KEY='sb_publishable_test'
  process.env.CLOUDFLARE_ACCOUNT_ID='account-id'
  process.env.CLOUDFLARE_AI_TOKEN='private-test-token'
  let calls=0
  const handler=makePhotoHandler({clientFactory:()=>client({active:false}),aiFetch:()=>{calls++;throw Error('unexpected')}})
  const res=await run(handler)
  assert.equal(res.statusCode,403)
  assert.equal(calls,0)
  assert(!JSON.stringify(res.body).includes('private-test-token'))
})

test('normalizes model output for the existing project parser',async()=>{
  const handler=makePhotoHandler({clientFactory:()=>client(),aiFetch:async(url,options)=>{
    assert.match(url,/moondream3\.1-9B-A2B$/)
    assert.equal(options.headers.Authorization,'Bearer private-test-token')
    assert.equal(JSON.parse(options.body).image,image)
    return {ok:true,json:async()=>({result:{answer:'**sink:** yes\n**oven:** no\nfridge: no\ndrawers: yes\nupper: yes'}})}
  }})
  const res=await run(handler)
  assert.equal(res.statusCode,200)
  assert.equal(res.body.text,'sink: yes\noven: no\nfridge: no\ndrawers: yes\nupper: yes')
  assert(!JSON.stringify(res.body).includes('private-test-token'))
})

test('reports free tier exhaustion without exposing provider details',async()=>{
  const handler=makePhotoHandler({clientFactory:()=>client(),aiFetch:async()=>({status:429,ok:false})})
  const res=await run(handler)
  assert.equal(res.statusCode,429)
  assert.match(res.body.error,/limit/)
})

test('accepts alternative Cloudflare response field',async()=>{
  const handler=makePhotoHandler({clientFactory:()=>client(),aiFetch:async()=>({ok:true,json:async()=>({
    success:true,result:{response:'sink: yes\noven: no\nfridge: no\ndrawers: yes\nupper: yes'}
  })})})
  const res=await run(handler)
  assert.equal(res.statusCode,200)
  assert.match(res.body.text,/^sink: yes/)
})

test('accepts Cloudflare string result',async()=>{
  const handler=makePhotoHandler({clientFactory:()=>client(),aiFetch:async()=>({ok:true,json:async()=>({
    success:true,result:'sink: yes\noven: no\nfridge: no\ndrawers: yes\nupper: yes'
  })})})
  const res=await run(handler)
  assert.equal(res.statusCode,200)
  assert.match(res.body.text,/^sink: yes/)
})

test('falls back to visible fixtures in caption when query result is empty',async()=>{
  const tasks=[]
  const handler=makePhotoHandler({clientFactory:()=>client(),aiFetch:async(_url,options)=>{
    const task=JSON.parse(options.body).task
    tasks.push(task)
    return {ok:true,json:async()=>task==='query'
      ? {success:true,result:{}}
      : {success:true,result:{caption:'White upper cabinets, a sink, drawers and an oven are visible.'}}}
  }})
  const res=await run(handler)
  assert.equal(res.statusCode,200)
  assert.deepEqual(tasks,['query','caption'])
  assert.equal(res.body.text,'sink: yes\noven: yes\nfridge: no\ndrawers: yes\nupper: yes')
})

