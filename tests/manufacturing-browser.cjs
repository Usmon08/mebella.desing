const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright')
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.ico':'image/x-icon','.jpg':'image/jpeg','.svg':'image/svg+xml'}
const project=JSON.parse(fs.readFileSync('.vercel/project.json.fixture','utf8'));project.jobId='00000000-0000-4000-8000-000000000077';project.name='Izolyatsiya QA'
project.modules=project.modules.slice(0,1);project.settings.algorithm='panelSaw';project.modules[0].holes=[{id:'qa-invalid-drill',partId:project.modules[0].id+'/door1',x:999,y:100,diameter:5,depth:6,face:'Ichki yuza'}];
const docs=new Map(),projects=new Map(),warehouse=new Map(),releases=new Map(),zips=new Map(),requests=[],errors=[]
;(async()=>{
 const chrom=process.env.QA_CHROMIUM_MODULE?(await import(process.env.QA_CHROMIUM_MODULE)).default:null
 const browser=await chromium.launch({executablePath:chrom?await chrom.executablePath():process.env.EDGE_PATH,headless:true,args:[...(chrom?.args||[]),'--enable-unsafe-swiftshader']})
 const userA='00000000-0000-4000-8000-000000000001',userB='00000000-0000-4000-8000-000000000002'
 warehouse.set(userA+':offcuts',{kind:'offcuts',owner_id:userA,revision:1,document:{pieces:[{id:'qa-offcut',material:'oak',t:16,w:1500,h:1200,location:'QA'}],cuts:[]}})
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
 const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(90000);await page.goto('https://mebel.test')
 return {ctx,page}
 }

 try{
 const a=await device(userA);let p=a.page;await p.locator('.studio').waitFor({timeout:120000});
 const openProd=async name=>{await p.getByRole('button',{name:'Ishlab chiqarish',exact:true}).click();await p.getByRole('button',{name,exact:true}).click()}
 await openProd('Tayyorlik')
 let d=p.getByRole('dialog',{name:'Ishlab chiqarish tekshiruvi'});await d.waitFor();
 await d.getByRole('button',{name:'Xatolar',exact:true}).click();
 const invalid=d.locator('section.property-set').filter({hasText:'Qo‘lda presadka'}).first();await invalid.waitFor()
 await invalid.getByRole('button',{name:'Presadkani ochish'}).click();
 await p.locator('.rp-report-body').waitFor();const select=p.locator('.rp-report-body select').first();
 assert.equal(await select.inputValue(),project.modules[0].id+'/door1')
 await openProd('Tayyorlik');
 d=p.getByRole('dialog',{name:'Ishlab chiqarish tekshiruvi'});await d.getByRole('button',{name:'Modullar uchun tavsiyalarni ko‘rish'}).click()
 await d.getByText('Yon ochiladigan eshiklar · Ø35 petlya',{exact:true}).waitFor();
 await d.getByRole('button',{name:'Yopish',exact:true}).click()
 await openProd('Raskroy');
 const savings=p.locator('.rp-section').filter({has:p.getByRole('heading',{name:'Ombor qoldig‘idan avtomatik raskroy · tejamkorlik'})});
 await savings.waitFor();
 const used=savings.locator('.rp-metric').filter({hasText:'Ishlatilgan qoldiq'}).locator('strong');
 await p.waitForFunction(()=>Number(document.querySelector('.rp-section:has(> h3.rp-h3) .rp-metric strong')?.textContent)>=0);
 assert(Number(await used.textContent())>0);
 await savings.getByText('Material va qalinlik bo‘yicha').click()
 assert(await savings.getByText('List xaridi farqi',{exact:true}).isVisible());
 assert.equal(warehouse.get(userA+':offcuts').document.pieces.length,1)
 assert(!requests.some(r=>r[1].includes('save_warehouse')))
 assert.deepEqual(errors,[])
 await a.ctx.close();
 console.log('PASS mobile Tayyorlik error filter and direct Presadka focus, hardware recommendation, real offcut plan savings, no warehouse writes');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
