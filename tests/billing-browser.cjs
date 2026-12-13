const assert=require('node:assert/strict')
const path=require('node:path')
const {readFile,readdir}=require('node:fs/promises')
const {pathToFileURL}=require('node:url')
const {chromium}=require(process.env.ORBIT_PLAYWRIGHT_PATH||'playwright-core')
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.ico':'image/x-icon'}
;(async()=>{
  const browser=await chromium.launch({...process.env.MEBELLA_CHROMIUM?{executablePath:process.env.MEBELLA_CHROMIUM}:{channel:'msedge'},args:['--enable-unsafe-swiftshader','--no-sandbox']})
  let database
  try{
    // Optional full-story run with the real API handlers and a fresh local database.
    let actual
    if(process.env.PGLITE_ENTRY){
      const {PGlite}=await import(pathToFileURL(path.resolve(process.env.PGLITE_ENTRY)).href)
      const {makeBillingHandler,makePaynetHandler}=await import('../server/billing.mjs')
      database=new PGlite()
      const user='00000000-0000-4000-8000-000000000001'
      await database.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;
        create table auth.users(id uuid primary key);
        create function auth.uid() returns uuid language sql as $$select null::uuid$$;
        insert into auth.users values('${user}');`)
      for(const file of (await readdir('supabase/migrations')).filter(f=>f.endsWith('.sql')).sort())
        await database.exec(await readFile('supabase/migrations/'+file,'utf8'))
      await database.exec(`update mebella_billing_config set enabled=true;
        insert into mebella_trials(owner_id,starts_at) values('${user}',now()-interval '8 days');`)
      const rpc=async(name,args)=>{
        const signatures={mebella_billing_session:'$1,$2',mebella_paynet_uws:'$1,$2,$3,$4,$5,$6,$7'}
        return (await database.query('select '+name+'('+signatures[name]+') as result',Object.values(args))).rows[0].result
      }
      const config=()=>({serviceId:2356,username:'test',password:'test-only-secret',listingReady:true})
      const handler=makeBillingHandler({rpc,config,getUser:async token=>token==='test-browser-token'?{id:user}:null})
      const paynet=makePaynetHandler({rpc,config,source:()=>true})
      actual={handler,pay:async client_id=>{
        const res=await paynet(new Request('https://mebel.test/api/uws',{method:'POST',
          headers:{Authorization:'Basic '+Buffer.from('test:test-only-secret').toString('base64')},
          body:JSON.stringify({jsonrpc:'2.0',id:1,method:'PerformTransaction',params:{serviceId:2356,amount:5000000,transactionId:87654,fields:{client_id}}})}))
        assert.ok((await res.json()).result.providerTrnId)
      }}
    }
    for(const [width,status] of [[320,'expired'],[390,'trial'],[1320,'unavailable']]){
      const page=await browser.newPage({viewport:{width,height:760}})
      let state=status, orders=0
      const errors=[]
      page.on('pageerror',e=>errors.push(e.message))
      await page.addInitScript(()=>{
        if(localStorage.getItem('sb-example-auth-token'))return
        localStorage.setItem('sb-example-auth-token',JSON.stringify({access_token:'test-browser-token',refresh_token:'test',expires_at:Math.floor(Date.now()/1000)+3600,user:{id:'00000000-0000-4000-8000-000000000001',email:'sample@example.test'}}))
      })
      await page.route('**/*',async route=>{
        const u=new URL(route.request().url())
        if(u.hostname!=='mebel.test')return route.abort()
        if(u.pathname==='/api/billing'){
          assert.equal(route.request().headers().authorization,'Bearer test-browser-token')
          if(actual && status==='expired'){
            const method=route.request().method()
            if(method==='POST')orders++
            const res=await actual.handler(new Request(u,{method,headers:route.request().headers()}))
            return route.fulfill({status:res.status,json:await res.json()})
          }
          if(route.request().method()==='POST'){orders++;return route.fulfill({json:{status:'expired',order:{code:'132456789012',amount:5000000}}})}
          if(state==='unavailable')return route.fulfill({status:503,json:{error:'unavailable'}})
          return route.fulfill({json:{status:state,checkout_ready:true,until:new Date(Date.now()+86400000).toISOString()}})
        }
        const file=path.join('dist',u.pathname==='/'?'index.html':u.pathname)
        return route.fulfill({path:file,contentType:types[path.extname(file)]})
      })
      await page.goto('https://mebel.test')
      if(status==='trial'){
        await page.locator('.studio').waitFor()
        assert.match(await page.locator('.billing-badge').textContent(),/Bepul sinov/)
      }else if(status==='expired'){
        await page.getByRole('heading',{name:'Bepul sinov muddati tugadi'}).waitFor()
        assert.equal(await page.locator('.studio').count(),0)
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth),true)
        await page.getByRole('button',{name:'Paynet to‘lov kodini olish'}).click()
        const code=page.locator('.billing-code')
        await code.waitFor()
        assert.match(await code.textContent(),/^[1-9]\d{11}$/)
        assert.equal(orders,1)
        const billCode=await code.textContent()
        assert.match(await page.locator('.billing-instructions').textContent(),/qayta to‘lamang/)
        // Reproduce the page lifecycle of a cached browser return, without a real charge.
        await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true})))
        if(actual)await actual.pay(billCode)
        else state='paid'
        const recheck=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/billing'&&r.request().method()==='GET',{timeout:5000})
        await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})))
        await recheck
        await page.locator('.studio').waitFor()
        assert.equal(orders,1)
        assert.match(await page.locator('.billing-badge').textContent(),/Obuna/)
      }else{
        await page.getByRole('heading',{name:'Obuna holati tekshirilmadi'}).waitFor()
        assert.equal(await page.locator('.studio').count(),0)
      }
      assert.deepEqual(errors,[])
      await page.close()
    }
    console.log('PASS: narrow-mobile payment wall, automatic unlock on restored-page event after verified provider status, active trial, paid editor, and outage UI')
  }finally{await browser.close();await database?.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
