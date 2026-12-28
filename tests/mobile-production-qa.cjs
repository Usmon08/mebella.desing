const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright')
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.ico':'image/x-icon','.jpg':'image/jpeg','.svg':'image/svg+xml'}
const project=JSON.parse(fs.readFileSync('.vercel/project.json.fixture','utf8'));project.jobId='00000000-0000-4000-8000-000000000077';project.name='Izolyatsiya QA'
const docs=new Map(),projects=new Map(),warehouse=new Map(),releases=new Map(),zips=new Map(),requests=[],errors=[]
;(async()=>{
 const chrom=process.env.QA_CHROMIUM_MODULE?(await import(process.env.QA_CHROMIUM_MODULE)).default:null
 const browser=await chromium.launch({executablePath:chrom?await chrom.executablePath():process.env.EDGE_PATH,headless:true,args:[...(chrom?.args||[]),'--enable-unsafe-swiftshader']})
 const userA='00000000-0000-4000-8000-000000000001',userB='00000000-0000-4000-8000-000000000002'
 async function device(uid,w=390,authenticated=true){
 const ctx=await browser.newContext({viewport:{width:w,height:780},hasTouch:w<=820,isMobile:w<=820,acceptDownloads:true})
 const user={id:uid,email:'qa@example.invalid',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{},created_at:new Date().toISOString()}
 const session={access_token:'isolated-fixture-'+uid,refresh_token:'local-test-refresh',token_type:'bearer',expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,user}
 await ctx.addInitScript(({authenticated,session,project,uid})=>{if(localStorage.getItem('qa-init'))return;localStorage.setItem('qa-init','1');if(authenticated)localStorage.setItem('sb-example-auth-token',JSON.stringify(session));localStorage.setItem('mebel3d.workspace.2.'+uid,JSON.stringify({index:0,tabs:[{project,selected:project.modules[0].id,dirty:false,token:null}]}))},{authenticated,session,project,uid})
 await ctx.route('**/*',async route=>{
 const req=route.request(),u=new URL(req.url()),method=req.method(),p=u.pathname
 if(u.hostname==='example.supabase.co'){
  requests.push([uid,p,method])
  if(p.includes('/auth/v1/token'))return route.fulfill({status:400,json:{code:'invalid_credentials',message:'Invalid login credentials'}})
  if(p.includes('/auth/v1/user'))return route.fulfill({json:user})
  if(p.includes('mebella_access_status'))return route.fulfill({json:{server_now:new Date().toISOString(),trial_ends_at:new Date(Date.now()+86400000).toISOString(),subscription_ends_at:null}})
  if(p.includes('mebella_photo_usage_status'))return route.fulfill({json:{trial_active:true,trial_remaining:1,subscription_active:false,monthly_remaining:0,token_balance:0}})
  if(p.endsWith('/mebella_warehouse'))return route.fulfill({json:warehouse.get(uid+':'+u.searchParams.get('kind')?.slice(3))||null})
  if(p.endsWith('/mebella_account_documents')){
    if(method==='GET'){const k=uid+':'+u.searchParams.get('document_key').slice(3);return route.fulfill({json:docs.get(k)||null})}
    const data=req.postDataJSON(),key=uid+':'+(data.document_key||u.searchParams.get('document_key').slice(3)),old=docs.get(key)
    if(method==='POST'&&old)return route.fulfill({status:409,json:{code:'23505',message:'conflict'}})
    if(method==='PATCH'&&Number(u.searchParams.get('revision').slice(3))!==old?.revision)return route.fulfill({json:null})
    const result={owner_id:uid,document_key:data.document_key||old.document_key,revision:data.revision,document:data.document};docs.set(key,result);return route.fulfill({json:result})
  }
  if(p.endsWith('/mebella_production_releases')){
   if(method==='GET'){const id=u.searchParams.get('release_id')?.slice(3),rows=[...releases.values()].filter(r=>r.owner_id===uid);return route.fulfill({json:id?rows.find(r=>r.release_id===id)||null:rows})}
   const row=req.postDataJSON();releases.set(uid+':'+row.release_id,row);return route.fulfill({status:201,json:row})
  }
  if(p.includes('/storage/v1/object/')&&p.includes('mebella-production-releases')){const key=p.split('mebella-production-releases/').at(-1);assert(key.startsWith(uid+'/'));if(method==='POST'){zips.set(key,req.postDataBuffer());return route.fulfill({json:{Key:key,Id:'fixture'}})}return route.fulfill({body:zips.get(key),contentType:'application/zip'})}
  if(p.endsWith('/mebella_projects')){
   if(method==='GET')return route.fulfill({json:projects.has(uid)?[projects.get(uid)]:[]})
   const data=req.postDataJSON(),r={id:'00000000-0000-4000-8000-000000000099',owner_id:uid,revision:data.revision||1,name:data.name,document:data.document,updated_at:new Date().toISOString()};projects.set(uid,r);return route.fulfill({json:r})
  }
  return route.fulfill({json:[]})
 }
 if(u.hostname!=='mebel.test')return route.abort()
 if(p==='/api/assistant'){if(method==='GET')return route.fulfill({json:{configured:true}});assert(req.headers().authorization?.startsWith('Bearer isolated-fixture-'));return route.fulfill({json:{answer:'Sinov javobi',sources:[]}})}
 const file=path.join('dist',p==='/'?'index.html':p);if(!fs.existsSync(file)||!fs.statSync(file).isFile())return route.fulfill({status:404,body:'not found'})
 return route.fulfill({path:file,contentType:types[path.extname(file)]||'application/octet-stream'})
 })
 const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(16000);await page.goto('https://mebel.test')
 return {ctx,page}
 }
 async function openRelease(p){
 await p.locator('.v5-more').click();const more=p.locator('.v5-popup.more');await more.getByText('Loyiha',{exact:true}).click();await more.getByRole('button',{name:'Ishlab chiqarish versiyalari',exact:true}).click();return p.getByRole('dialog',{name:'Ishlab chiqarish versiyalari'})
 }
 async function openBusiness(p){
 await p.locator('.v5-more').click();const more=p.locator('.v5-popup.more');await more.getByText('Hisob va hujjatlar',{exact:true}).click();await more.getByRole('button',{name:'Loyiha ish markazi',exact:true}).click();const dlg=p.getByRole('dialog',{name:'Loyiha ish markazi'});await dlg.waitFor();await dlg.getByRole('button',{name:'Buyurtma',exact:true}).click();await dlg.getByRole('textbox',{name:'Mijoz nomi'}).waitFor();return dlg
 }
 try{
  const guest=await device(userA,390,false);await guest.page.getByRole('heading',{name:'MEBELLA3D hisobiga kirish'}).waitFor();assert.equal(await guest.page.locator('.studio').count(),0);await guest.ctx.close()
  const a=await device(userA);let p=a.page;await p.locator('.studio').waitFor();assert(await p.locator('.v5-nav').isVisible());assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390)
  await p.locator('.v5-nav').getByRole('button',{name:'Kutubxona'}).click();const card=p.locator('.catalog-page .library-module-card').first();await card.waitFor();const bounds=await card.boundingBox();assert(bounds.y<720);await card.click()
  await p.locator('.v5-save').click();await p.waitForFunction(()=>document.querySelector('.toast')?.textContent.includes('Bulutga saqlandi'));assert(projects.get(userA).document.modules.length===11)
  await p.locator('.v5-more').click();await p.locator('.v5-popup.more').getByRole('button',{name:'Hisob va obuna'}).click();await p.locator('.v5-mobile-account .access-clock').waitFor();await p.locator('.v5-mobile-account').getByRole('button',{name:/Surat AI/}).click();await p.getByRole('region',{name:'Surat AI tokenlari'}).waitFor();await p.getByRole('region',{name:'Surat AI tokenlari'}).getByRole('button',{name:'Yopish'}).click();await p.getByRole('button',{name:'Menyuni yopish'}).click()
  // Authenticated real assistant interface (simulated server response; no OpenAI spend)
  await p.getByRole('button',{name:'AI yordamchi',exact:true}).click();const ai=p.getByRole('dialog',{name:'Mebel AI yordamchi'});await ai.waitFor();for(const label of ['Yordam','Loyiha','Shkaf','O‘lchash','Tayyor!'])await ai.getByRole('button',{name:label,exact:true}).click();await ai.locator('#assistant-prompt').fill('Sinov uchun savol');await ai.getByRole('button',{name:'So‘rash',exact:true}).click();await ai.getByText('Sinov javobi',{exact:true}).waitFor();await ai.getByRole('button',{name:'Yopish'}).click()
  let d=await openBusiness(p);await d.getByRole('textbox',{name:'Mijoz nomi'}).fill('QA mijoz');await d.getByRole('button',{name:'Buyurtmani saqlash'}).click();await d.getByText('Buyurtma kartasi hisobingizga bulutda saqlandi.').waitFor();assert.equal(docs.get(userA+':business:00000000-0000-4000-8000-000000000077').document.order.customer,'QA mijoz')
  await d.getByRole('button',{name:'Sex oqimi'}).click();const stage=d.locator('select[aria-label$=" ishlab chiqarish holati"]').first();await stage.selectOption('Tekshirildi');await d.getByText('Sex bosqichi bulutga saqlandi.').waitFor();assert.equal(await stage.inputValue(),'Tekshirildi');await d.getByRole('button',{name:'Yopish'}).click()
  const rel=await openRelease(p);await rel.getByRole('textbox',{name:'Mijoz ismi'}).fill('QA mijoz');await rel.getByRole('checkbox').check();await rel.getByRole('button',{name:'Ishlab chiqarishga tasdiqlash'}).click();await rel.getByText('Versiya qurilma va xususiy bulutga saqlandi.').waitFor();assert.equal(releases.size,1);assert.equal(zips.size,1);await rel.getByRole('button',{name:'Yopish'}).click();
  const b=await device(userA);await b.page.locator('.studio').waitFor();const db=await openBusiness(b.page);assert.equal(await db.getByRole('textbox',{name:'Mijoz nomi'}).inputValue(),'QA mijoz');await db.getByRole('button',{name:'Yopish'}).click();const other=await openRelease(b.page);await other.getByText('Bulutda saqlangan',{exact:true}).waitFor();const dl=b.page.waitForEvent('download');await other.getByRole('button',{name:'Tasdiqlangan ZIPni yuklash'}).click();assert((await dl).suggestedFilename().endsWith('.zip'))
  const c=await device(userB);await c.page.locator('.studio').waitFor();const dc=await openBusiness(c.page);assert.equal(await dc.getByRole('textbox',{name:'Mijoz nomi'}).inputValue(),'');
  await b.ctx.close();await c.ctx.close();await a.ctx.close();assert.deepEqual(errors,[])
  console.log('PASS login gate, account subscription/token panel, project cloud save, authenticated assistant, 5 robot modes, business and release archive on two devices, account isolation')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
