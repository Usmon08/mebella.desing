// Run against a clean, local Postgres-in-WASM. No Supabase or merchant account needed.
import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {makePaynetHandler,makeBillingHandler,paynetConfig,vercelPaynetSource} from '../server/billing.mjs'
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
const invoke=async (fn,args)=>fn==='mebella_paynet_uws'
  ? one('select public.mebella_paynet_uws($1,$2,$3,$4,$5,$6,$7) as data',Object.values(args))
  : one('select public.mebella_billing_session($1,$2) as data',[args.p_user,args.p_offer])
const config=()=>paynetConfig({PAYNET_UWS_MODE:'test',PAYNET_SERVICE_ID:'2345',PAYNET_UWS_USERNAME:'synthetic',PAYNET_UWS_PASSWORD:'synthetic-password-only',PAYNET_LISTING_READY:'true'})
const billing=makeBillingHandler({rpc:invoke,config,getUser:async token=>token==='valid-token'?{id:user}:token==='anonymous'?{id:other,is_anonymous:true}:null})
const paynet=makePaynetHandler({rpc:invoke,config,source:req=>vercelPaynetSource(req,{VERCEL:'1'})})
const bill=(method='GET',auth='Bearer valid-token')=>billing(new Request('https://example.test/api/billing',{method,headers:{Authorization:auth}}))
const key='Basic '+Buffer.from('synthetic:synthetic-password-only').toString('base64')
const send=(body,authorization=key,source='213.230.106.112')=>paynet(new Request('https://example.test/api/uws',{
  method:'POST',headers:{Authorization:authorization,'Content-Type':'application/json','x-vercel-forwarded-for':source,'x-forwarded-for':'213.230.106.113'},
  body:typeof body==='string'?body:JSON.stringify(body)
}))
const rpcReq=(method,params)=>send({jsonrpc:'2.0',id:17,method,params:{serviceId:2345,...params}})
const merchant=(method,params)=>rpcReq(method,params).then(r=>r.json())
const asUser=async(id,fn)=>{
  await db.exec(`set role authenticated; set request.jwt.claim.sub='${id}';`)
  try{return await fn()}finally{await db.exec('reset role; reset request.jwt.claim.sub;')}
}
assert.equal((await (await bill()).json()).status,'off')
assert.equal((await bill('GET','Bearer anonymous')).status,401)
assert.equal((await bill('GET','Bearer fake')).status,401)
await q('insert into public.mebella_projects(owner_id,name,document) values($1,$2,$3)',[user,'Saved sample','{}'])
assert.equal(await asUser(user,()=>one('select count(*)::int as data from mebella_projects')),1)
await q('update mebella_billing_config set enabled=true')
const trial=await (await bill()).json()
assert.equal(trial.status,'trial')
assert.ok(Math.abs(Date.parse(trial.until)-Date.now()-604800000)<10000)
assert.equal((await (await bill()).json()).until,trial.until)
assert.equal((await (await bill('POST')).json()).order,undefined)
assert.equal(await asUser(user,()=>one('select count(*)::int as data from mebella_projects')),1)
await assert.rejects(asUser(user,()=>q('update mebella_trials set starts_at=now()')))
await assert.rejects(asUser(user,()=>q("select mebella_paynet_uws('GetStatement',2345,null,null,null,null,null)")))
assert.equal(await asUser(other,()=>one('select count(*)::int as data from mebella_projects')),0)
await q("update mebella_trials set starts_at=now()-interval '168 hours'")
assert.equal((await (await bill()).json()).status,'expired')
assert.equal(await asUser(user,()=>one('select count(*)::int as data from mebella_projects')),0)
await assert.rejects(asUser(user,()=>q('insert into public.mebella_projects(owner_id,name,document) values($1,$2,$3)',[user,'blocked','{}'])))
const offer=await (await bill('POST')).json()
assert.equal(offer.status,'expired');assert.equal(offer.order.amount,5000000)
assert.match(offer.order.code,/^[1-9]\d{11}$/)
assert.equal((await (await bill('POST')).json()).order.code,offer.order.code)
const fields={client_id:offer.order.code}, timestamp='Mon Jun 16 06:12:41 UZT 2021'
const cancelStamp='2026-12-13 12:00:00'
const bigid='922337203685477599', transactionId=JSON.rawJSON(bigid)
const payment={amount:5000000,fields,transactionId}
assert.equal((await send({},'Basic wrong')).status,401)
assert.equal((await send({},key,'213.230.106.128')).status,403)
assert.equal((await send({},key,'213.230.65.79')).status,403)
assert.equal((await send('{',key,'213.230.65.95').then(x=>x.json())).error.code,-32700)
assert.equal((await merchant('GetInformation',{fields,serviceId:1})).error.code,305)
assert.equal((await merchant('GetInformation',{fields:{client_id:'100000000001'}})).error.code,302)
const info=await merchant('GetInformation',{fields})
assert.equal(info.result.status,0)
assert.equal(info.result.fields.client_id,fields.client_id)
assert.equal((await merchant('PerformTransaction',{...payment,amount:50000})).error.code,413)
assert.equal((await merchant('PerformTransaction',{...payment,transactionId:{raw:bigid}})).error.code,-32602)
assert.equal((await merchant('CheckTransaction',{transactionId,timestamp})).result.transactionState,3)
assert.equal((await merchant('CheckTransaction',{transactionId,timestamp:'2026-02-31 18:00:00'})).error.code,414)
const paid=await merchant('PerformTransaction',payment)
assert.equal(paid.jsonrpc,'2.0')
assert.ok(Number.isInteger(paid.result.providerTrnId))
assert.equal((await merchant('PerformTransaction',payment)).error.code,201)
assert.equal((await merchant('PerformTransaction',{...payment,transactionId:1})).error.code,302)
assert.equal((await merchant('CheckTransaction',{transactionId,timestamp})).result.transactionState,1)
assert.equal((await (await bill()).json()).status,'paid')
assert.equal(await asUser(user,()=>one('select count(*)::int as data from mebella_projects')),1)
assert.equal(await asUser(other,()=>one('select count(*)::int as data from mebella_projects')),0)
const year=new Date().getUTCFullYear()
const period={dateFrom:(year-1)+'-01-01 00:00:00',dateTo:(year+1)+'-12-31 23:59:59'}
const report=await rpcReq('GetStatement',period).then(r=>r.text())
assert.equal(JSON.parse(report).result.statements.length,1)
assert.ok(report.includes('"transactionId":'+bigid))
assert.equal((await merchant('CancelTransaction',{transactionId,timestamp:cancelStamp})).result.transactionState,2)
assert.equal((await merchant('CancelTransaction',{transactionId,timestamp:cancelStamp})).error.code,202)
assert.equal((await merchant('GetStatement',period)).result.statements.length,0)
assert.equal((await (await bill()).json()).status,'expired')
assert.equal((await merchant('CheckTransaction',{transactionId,timestamp})).result.transactionState,2)
const order2=(await (await bill('POST')).json()).order
assert.notEqual(order2.code,offer.order.code)
assert.ok((await merchant('PerformTransaction',{...payment,transactionId:2,fields:{client_id:order2.code}})).result)
await q("update mebella_paynet_transactions set paid_until=now() where transaction_id='2'")
assert.equal((await (await bill()).json()).status,'expired')
await q('update mebella_billing_config set enabled=false')
assert.equal(await asUser(user,()=>one('select count(*)::int as data from mebella_projects')),1)
assert.equal((await (await bill('POST')).json()).order,undefined)
await db.close()
console.log('PASS: Paynet UWS five methods, int64 IDs, duplicate and refund, auth/IP, settlement; 7-day trial, client isolation, 50,000 UZS and expiry')
