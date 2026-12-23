const assert=require('node:assert/strict')
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'../../mebella-web-qa/node_modules/playwright')
const {createServer}=require('node:http')
const fs=require('node:fs'),path=require('node:path')
const {pathToFileURL}=require('node:url')
const root=path.resolve(__dirname,'..'),dist=path.join(root,'dist')
const server=createServer((req,res)=>{try{const p=path.resolve(dist,'.'+(req.url==='/'?'/index.html':new URL(req.url,'http://local').pathname));assert(p.startsWith(dist+path.sep));res.setHeader('Content-Type',p.endsWith('.js')?'text/javascript':p.endsWith('.css')?'text/css':'text/html');res.end(fs.readFileSync(p))}catch{res.writeHead(404).end()}})
;(async()=>{
 const {createModule,defaultSettings}=await import(pathToFileURL(path.join(root,'src/core/index.js')))
 const mod=createModule('mod5'),project={format:'Mebel3D',version:2,jobId:'fixture-project',name:'Warehouse QA',modules:[mod],settings:defaultSettings,room:{w:6000,h:2800,d:4000},customCatalog:[]}
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port
 const browser=await chromium.launch({executablePath:process.env.EDGE_PATH||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
 const db=new Map(),errors=[];let fail=false
 async function device(id,legacy=false){
  const user={id,email:id+'@example.invalid',aud:'authenticated',role:'authenticated'},ctx=await browser.newContext()
  await ctx.addInitScript(({user,project,mod,legacy})=>{if(localStorage.getItem('qa'))return;localStorage.setItem('qa','1');localStorage.setItem('sb-workshop-test-auth-token',JSON.stringify({access_token:'local-fixture',refresh_token:'local-fixture',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:'bearer',user}));localStorage.setItem('mebel3d.workspace.2.'+user.id,JSON.stringify({index:0,tabs:[{project,selected:mod.id,dirty:false,token:null}]}));if(legacy){localStorage.setItem('mebel3d.hardwareStock.1.'+user.id,JSON.stringify({hinge:23}));localStorage.setItem('mebel3d.workshop.stock.v1.'+user.id,JSON.stringify({rev:4,pieces:[{id:'piece',material:'oak',t:16,w:1000,h:800}],cuts:[]}))}}, {user,project,mod,legacy})
  await ctx.route('https://workshop-test.invalid/**',async route=>{
   const req=route.request(),url=new URL(req.url())
   if(url.pathname.includes('/auth/v1/user'))return route.fulfill({json:user})
   if(url.pathname.includes('mebella_access_status'))return route.fulfill({json:{server_now:new Date().toISOString(),trial_ends_at:new Date(Date.now()+86400000).toISOString(),subscription_ends_at:null}})
   if(url.pathname.endsWith('/mebella_warehouse'))return route.fulfill({json:db.get(id+':'+url.searchParams.get('kind').slice(3))||null})
   if(url.pathname.endsWith('/mebella_save_warehouse')){
    if(fail)return route.fulfill({status:503,json:{message:'Test network failure'}})
    const p=req.postDataJSON(),key=id+':'+p.p_kind,old=db.get(key)
    if((old?.revision||0)!==p.p_expected_revision)return route.fulfill({status:400,json:{code:'P0001',message:'WAREHOUSE_CONFLICT'}})
    const row={owner_id:id,kind:p.p_kind,revision:(old?.revision||0)+1,document:p.p_document};db.set(key,row);return route.fulfill({json:row})
   }
   return route.fulfill({json:[]})
  })
  const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto(origin)
  await page.getByRole('button',{name:'Ustaxona PRO',exact:true}).click({timeout:30000})
  const panel=page.getByRole('dialog',{name:'Ustaxona PRO'});await panel.getByRole('button',{name:'Material ombori',exact:true}).click()
  return {ctx,page,panel,qty:panel.locator('input[aria-label$=" qoldiq"]').first(),save:async()=>{await panel.getByRole('button',{name:'Qoldiqlarni saqlash',exact:true}).click();await panel.locator('fieldset[disabled]').waitFor({state:'detached'})},refresh:async()=>{const button=panel.getByRole('button',{name:'Yangilash',exact:true});await button.click();await button.waitFor({state:'visible'});await page.waitForFunction(()=>{const b=[...document.querySelectorAll('[role="dialog"] button')].find(b=>b.textContent==='Yangilash');return b?.disabled});await page.waitForFunction(()=>{const b=[...document.querySelectorAll('[role="dialog"] button')].find(b=>b.textContent==='Yangilash');return b&&!b.disabled})}}
 }
 try{
  const empty=await device('account-a');assert.equal(db.size,0,'Empty device must not preempt legacy import');await empty.ctx.close()
  const a=await device('account-a',true);assert.equal(db.get('account-a:hardware').document.hinge,23);assert.equal(db.get('account-a:offcuts').document.pieces.length,1)
  await a.qty.fill('123');await a.save();assert.equal(await a.qty.inputValue(),'123')
  const b=await device('account-a');assert.equal(await b.qty.inputValue(),'123')
  const cached=await b.page.evaluate(()=>Object.entries(localStorage).filter(([k])=>k.includes('warehouse.cache')).map(([k,v])=>JSON.parse(v)))
  assert.equal(cached.find(r=>r.kind==='hardware').document.hinge,23);assert.equal(cached.find(r=>r.kind==='offcuts').document.pieces[0].w,1000)
  await b.qty.fill('200');await a.qty.fill('150');await a.save();await b.save();assert((await b.panel.textContent()).includes('yuborilmadi'))
  await b.refresh();assert.equal(await b.qty.inputValue(),'150')
  fail=true;await b.qty.fill('999');await b.save();assert((await b.panel.textContent()).includes('Test network failure'));fail=false
  await b.refresh();assert.equal(await b.qty.inputValue(),'150')
  await b.qty.fill('175');await b.save();await a.refresh();assert.equal(await a.qty.inputValue(),'175')
  const c=await device('account-b');assert.equal(await c.qty.inputValue(),'0');assert.equal(db.has('account-b:materials'),false)
  await b.ctx.close();const reopened=await device('account-a');assert.equal(await reopened.qty.inputValue(),'175')
  assert.equal(await a.page.evaluate(()=>JSON.parse(localStorage.getItem('mebel3d.workshop.stock.v1.account-a')).rev),4)
  assert.deepEqual(errors,[]);console.log(JSON.stringify({passed:true,migration:true,twoDevices:true,accountIsolation:true,conflict:true,failedSave:true,reopen:true,errors}))
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())
