// Run against a clean, local Postgres-in-WASM. No Supabase or merchant account needed.
import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {makePaymeHandler,makeBillingHandler,checkoutConfig} from '../server/billing.mjs'
const {PGlite}=await import(process.env.PGLITE_ENTRY ? pathToFileURL(resolve(process.env.PGLITE_ENTRY)).href : '@electric-sql/pglite')
const db=new PGlite()
const user='b691b088-f92a-45ec-bee9-47cbcaa61a44', other='62a4b18d-69b6-43bb-bb0a-62936d08e00f'
const q=(sql,p)=>db.query(sql,p)
const one=async (sql,p)=>(await q(sql,p)).rows[0]?.data
await db.exec(`create schema auth; create role anon; create role authenticated; create role service_role bypassrls;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
grant usage on schema auth to authenticated,service_role;
insert into auth.users values('${user}'),('${other}');`)
const migrations=await readdir(new URL('../supabase/migrations/',import.meta.url))
for(const file of migrations.filter(f=>f.endsWith('.sql')).sort())await db.exec(await readFile(new URL('../supabase/migrations/'+file,import.meta.url),'utf8'))
const invoke=async (fn,args)=>fn==='mebella_payme'
  ? one('select public.mebella_payme($1,$2) as data',[args.p_method,JSON.stringify(args.p_params)])
  : one('select public.mebella_billing_session($1,$2) as data',[args.p_user,args.p_checkout])
const config=()=>checkoutConfig({PAYME_MODE:'test',PAYME_KEY:'synthetic-key',PAYME_MERCHANT_ID:'fake-merchant',MEBELLA_SITE_URL:'https://example.test/'})
function call(handler,method,authorization,body){
  let status,headers
  const res={writeHead(s,h){status=s;headers=h;return this},end(payload){this.result={status,headers,json:JSON.parse(payload)}}}
  return handler({method,headers:{authorization},body},res).then(()=>res.result)
}
const billing=makeBillingHandler({rpc:invoke,config,getUser:async token=>token==='valid-token'?{id:user}:token==='anonymous'?{id:other,is_anonymous:true}:null})
const payme=makePaymeHandler({rpc:invoke,config,key:()=> 'synthetic-key'})
const auth='Bearer valid-token'
const key='Basic '+Buffer.from('Paycom:synthetic-key').toString('base64')
const merchant=(method,params,authorization=key)=>call(payme,'POST',authorization,{id:42,method,params}).then(r=>r.json)
const asUser=async(id,fn)=>{
  await db.exec(`set role authenticated; set request.jwt.claim.sub='${id}';`)
  try{return await fn()}finally{await db.exec('reset role; reset request.jwt.claim.sub;')}
}
assert.equal((await call(billing,'GET',auth)).json.status,'off')
assert.equal((await call(billing,'GET','Bearer anonymous')).status,401)
assert.equal((await call(billing,'GET','Bearer fake')).status,401)
await q('insert into public.mebella_projects(owner_id,name,document) values($1,$2,$3)',[user,'Saved sample','{}'])
assert.equal(await asUser(user,()=>one('select count(*)::int as data from mebella_projects')),1)
await q('update mebella_billing_config set enabled=true')
const trial=(await call(billing,'GET',auth)).json
assert.equal(trial.status,'trial');assert.ok(Math.abs(Date.parse(trial.until)-Date.now()-604800000)<10000)
assert.equal((await call(billing,'GET',auth)).json.until,trial.until)
assert.equal((await call(billing,'POST',auth)).json.url,undefined)
assert.equal(await asUser(user,()=>one('select count(*)::int as data from mebella_projects')),1)
await assert.rejects(asUser(user,()=>q('update mebella_trials set starts_at=now()')))
await assert.rejects(asUser(user,()=>q("select mebella_payme('GetStatement','{}'::jsonb)")))
assert.equal(await asUser(other,()=>one('select count(*)::int as data from mebella_projects')),0)
await q("update mebella_trials set starts_at=now()-interval '168 hours'")
assert.equal((await call(billing,'GET',auth)).json.status,'expired')
assert.equal(await asUser(user,()=>one('select count(*)::int as data from mebella_projects')),0)
assert.equal(await asUser(user,()=>q("update mebella_projects set name='changed'")).then(r=>r.affectedRows),0)
await assert.rejects(asUser(user,()=>q('insert into public.mebella_projects(owner_id,name,document) values($1,$2,$3)',[user,'blocked','{}'])))
const bill=(await call(billing,'POST',auth)).json
assert.equal(bill.status,'expired');assert.equal(bill.order.amount,5000000)
assert.equal(new URL(bill.url).origin,'https://checkout.test.paycom.uz')
assert.equal((await call(billing,'POST',auth)).json.order.id,bill.order.id)
const params={amount:5000000,account:{order_id:bill.order.id},time:Date.now(),id:'synthetic-payment'}
assert.equal((await merchant('CheckPerformTransaction',params,'wrong')).error.code,-32504)
assert.equal((await merchant('CheckPerformTransaction',{...params,amount:50000})).error.code,-31001)
assert.equal((await merchant('CheckPerformTransaction',{...params,account:{order_id:other}})).error.code,-31050)
assert.equal((await merchant('CheckPerformTransaction',params)).result.allow,true)
const created=await merchant('CreateTransaction',params)
assert.equal(created.result.state,1)
assert.deepEqual(await merchant('CreateTransaction',params),created)
assert.equal((await merchant('CreateTransaction',{...params,id:'competing'})).error.code,-31008)
assert.equal((await call(billing,'GET',auth)).json.status,'expired')
const paid=await merchant('PerformTransaction',params)
assert.equal(paid.result.state,2)
assert.deepEqual(await merchant('PerformTransaction',params),paid)
assert.equal((await merchant('CreateTransaction',{...params,id:'duplicate'})).error.code,-31008)
assert.equal((await call(billing,'GET',auth)).json.status,'paid')
assert.equal(await asUser(user,()=>one('select count(*)::int as data from mebella_projects')),1)
assert.equal(await asUser(other,()=>one('select count(*)::int as data from mebella_projects')),0)
assert.equal((await merchant('GetStatement',{from:0,to:Date.now()+1000})).result.transactions.length,1)
const cancel=await merchant('CancelTransaction',{...params,reason:5})
assert.equal(cancel.result.state,-2)
assert.deepEqual(await merchant('CancelTransaction',{...params,reason:5}),cancel)
assert.equal((await call(billing,'GET',auth)).json.status,'expired')
assert.equal((await merchant('PerformTransaction',params)).error.code,-31008)
const order2=(await call(billing,'POST',auth)).json.order
assert.notEqual(order2.id,bill.order.id)
const params2={...params,account:{order_id:order2.id},id:'expired-attempt'}
assert.equal((await merchant('CreateTransaction',params2)).result.state,1)
await q("update mebella_payme_transactions set time = 0 where id='expired-attempt'")
assert.equal((await merchant('PerformTransaction',params2)).error.code,-31008)
assert.equal((await merchant('CheckTransaction',params2)).result.state,-1)
const params3={...params2,id:'replacement'}
assert.equal((await merchant('CreateTransaction',params3)).result.state,1)
assert.equal((await merchant('PerformTransaction',params3)).result.state,2)
await q("update mebella_payme_transactions set paid_until=now() where id='replacement'")
assert.equal((await call(billing,'GET',auth)).json.status,'expired')
await q('update mebella_billing_config set enabled=false')
assert.equal(await asUser(user,()=>one('select count(*)::int as data from mebella_projects')),1)
assert.equal((await call(billing,'POST',auth)).json.url,undefined)
assert.equal(checkoutConfig({PAYME_MODE:'live',PAYME_KEY:'x',PAYME_MERCHANT_ID:'fake-merchant',MEBELLA_SITE_URL:'https://example.test/'}),null)
await db.close()
console.log('PASS: fresh SQL, 7-day trial, price, account isolation, checkout, signed Payme lifecycle, timeout, refund, expiry, rollback')
