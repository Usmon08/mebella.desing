import assert from 'node:assert/strict'
import {createAssistantHandler} from '../api/assistant.ts'
process.env.SUPABASE_URL='https://example.supabase.co'
process.env.SUPABASE_PUBLISHABLE_KEY='sb_publishable_fixture'
process.env.OPENAI_API_KEY='fixture-key'
let asked=0,claim=true,state='active'
const make=()=>({auth:{getUser:async()=>state==='invalid'?{error:{message:'Invalid token'}}:{data:{user:{id:'test-user'}}}},rpc:(name)=>name==='mebella_access_status'?{single:async()=>({data:{server_now:'2026-12-28T00:00:00Z',trial_ends_at:state==='expired'?'2026-12-27T00:00:00Z':'2026-12-29T00:00:00Z',subscription_ends_at:null}})}:Promise.resolve({data:claim})})
const handler=createAssistantHandler({clientFactory:make,ask:async()=>{asked++;return {answer:'Fixture',sources:[]}}})
async function run(headers){let code,body;const res={setHeader(){},status(n){code=n;return this},json(v){body=v;return this}};await handler({method:'POST',headers,body:{mode:'advice',prompt:'test'}},res);return {code,body}}
assert.equal((await run({})).code,401);assert.equal(asked,0)
state='invalid';assert.equal((await run({authorization:'Bearer fake.token'})).code,401)
state='expired';assert.equal((await run({authorization:'Bearer fake.token'})).code,403)
state='active';claim=false;assert.equal((await run({authorization:'Bearer fake.token'})).code,429)
claim=true;assert.equal((await run({authorization:'Bearer fake.token'})).code,200);assert.equal(asked,1)
console.log('PASS invalid/expired/limited sessions never call paid AI; active account succeeds')
