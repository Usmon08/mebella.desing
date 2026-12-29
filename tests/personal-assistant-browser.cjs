const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright')
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.ico':'image/x-icon','.jpg':'image/jpeg','.svg':'image/svg+xml'}
let project
const docs=new Map(),projects=new Map(),warehouse=new Map(),releases=new Map(),zips=new Map(),requests=[],errors=[]
;(async()=>{
 const {createModule,catalog,defaultSettings}=await import('../src/core/index.js')
 const def=catalog.find(d=>d.kind==='base'&&d.doors===1&&d.category==='Pastki modul'&&d.w>=500&&d.w<=800)
 const module={...createModule(def),w:600,x:100,z:100,singleDoorHingeSide:'right',frontRailDepth:87}
 project={format:'Mebel3D',version:2,jobId:'00000000-0000-4000-8000-000000000077',name:'Izolyatsiya QA',room:{w:6000,h:2800,d:4000},settings:{...defaultSettings,algorithm:'panelSaw',lowerCabinetLayout:1,sinkFrontWorktopLayout:1},modules:[module],customCatalog:[]}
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
 if(p==='/api/assistant'){if(method==='GET')return route.fulfill({json:{configured:false}});throw Error('No paid assistant request allowed in local action test')}
 const file=path.join('dist',p==='/'?'index.html':p);if(!fs.existsSync(file)||!fs.statSync(file).isFile())return route.fulfill({status:404,body:'not found'})
 return route.fulfill({path:file,contentType:types[path.extname(file)]||'application/octet-stream'})
 })
 const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(100000);await page.goto('https://mebel.test',{timeout:100000})
 return {ctx,page}
 }
 async function workspace(p,uid=userA){
  return p.evaluate(uid=>JSON.parse(localStorage.getItem('mebel3d.workspace.2.'+uid)).tabs[0].project,uid)
 }
 async function library(p){
  await p.locator('.v5-nav').getByRole('button',{name:'Kutubxona'}).click()
  const full=p.locator('.catalog-page')
  await full.getByRole('button',{name:'Andozalar',exact:true}).click()
  return full.getByRole('region',{name:'Shaxsiy andozalar'})
 }
 async function command(p,text){
  await p.getByRole('button',{name:'AI yordamchi',exact:true}).click()
  const dialog=p.getByRole('dialog',{name:'Mebel AI yordamchi'})
  await dialog.getByRole('button',{name:'Loyihada amal bajarish'}).click()
  await dialog.locator('#assistant-prompt').fill(text)
  await dialog.getByRole('button',{name:'Natijani ko‘rish'}).click()
  await dialog.getByRole('heading',{name:'Taklif qilinadigan amal'}).waitFor()
  return dialog
 }
 try{
  const old={id:'old-group',name:'Avvalgi guruh',modules:[project.modules[0]]}
  docs.set(userA+':module-groups',{owner_id:userA,document_key:'module-groups',revision:1,document:[old]})
  const a=await device(userA);const p=a.page;await p.locator('.studio').waitFor()
  // preview and cancel do not mutate, then confirm and undo via the actual mobile dock
  let ai=await command(p,'enini 630 mm qil')
  assert.equal((await workspace(p)).modules[0].w,600)
  await ai.getByRole('button',{name:'Bekor qilish',exact:true}).click()
  assert.equal((await workspace(p)).modules[0].w,600)
  await ai.getByRole('button',{name:'Natijani ko‘rish'}).click()
  await ai.getByRole('button',{name:'Tasdiqlash va bajarish'}).click()
  await p.waitForFunction(uid=>JSON.parse(localStorage.getItem('mebel3d.workspace.2.'+uid)).tabs[0].project.modules[0].w===630,userA)
  await p.locator('.v5-edit-dock').getByRole('button',{name:'Qaytarish'}).click()
  await p.waitForFunction(uid=>JSON.parse(localStorage.getItem('mebel3d.workspace.2.'+uid)).tabs[0].project.modules[0].w===600,userA)
  let lib=await library(p)
  await lib.getByLabel('Andoza nomi').fill('Sinov shaxsiy andoza')
  await lib.getByRole('button',{name:'Tanlangan modulni saqlash'}).click()
  await lib.getByText('Andoza saqlandi.').waitFor()
  assert.equal(docs.get(userA+':module-groups').revision,2);assert.equal(docs.get(userA+':module-groups').document[0].id,'old-group')
  const saved=docs.get(userA+':module-groups').document[1];assert(saved.personalTemplate);assert.equal(saved.modules[0].frontRailDepth,87)
  // second device sees same private entry, searches by name, creates fresh instance
  const b=await device(userA);await b.page.locator('.studio').waitFor()
  lib=await library(b.page)
  await b.page.locator('.catalog-page').getByLabel('Katalogdan qidirish').fill('shaxsiy andoza')
  await lib.getByRole('button',{name:/Sinov shaxsiy andoza/}).click()
  await b.page.waitForFunction(uid=>JSON.parse(localStorage.getItem('mebel3d.workspace.2.'+uid)).tabs[0].project.modules.length===2,userA)
  const added=(await workspace(b.page)).modules[1];assert.notEqual(added.id,project.modules[0].id);assert.equal(added.w,600);assert.equal(added.singleDoorHingeSide,'right');assert.equal(added.frontRailDepth,87)
  const c=await device(userB);await c.page.locator('.studio').waitFor();lib=await library(c.page)
  await lib.getByText('Shaxsiy andoza topilmadi.').waitFor();assert.equal(await lib.getByRole('button',{name:/Sinov shaxsiy andoza/}).count(),0)
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390)
  await b.ctx.close();await c.ctx.close();await a.ctx.close();assert.deepEqual(errors,[])
  console.log('PASS mobile action preview/cancel/confirm/undo without AI API; personal cloud template save/search/add, existing group retained, fresh ID, two-device/account isolation')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
