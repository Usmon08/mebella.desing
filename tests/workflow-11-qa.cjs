const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright')
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.ico':'image/x-icon','.jpg':'image/jpeg','.svg':'image/svg+xml'}
const project=JSON.parse(fs.readFileSync('tests/workflow-11-project.json','utf8'));project.jobId='00000000-0000-4000-8000-000000000077';project.name='Izolyatsiya QA'
const docs=new Map(),projects=new Map(),warehouse=new Map(),releases=new Map(),zips=new Map(),requests=[],errors=[]
const watchdog=setTimeout(()=>{console.error('QA timed out after 7 minutes');process.exit(1)},420000)
;(async()=>{
 const chrom=process.env.QA_CHROMIUM_MODULE?(await import(process.env.QA_CHROMIUM_MODULE)).default:null
 const browser=await chromium.launch({executablePath:chrom?await chrom.executablePath():process.env.EDGE_PATH,headless:true,args:[...(chrom?.args||[]).filter(arg=>arg!=='--single-process'),'--enable-unsafe-swiftshader']})
 const userA='00000000-0000-4000-8000-000000000001',userB='00000000-0000-4000-8000-000000000002'
 async function device(uid,w=390,authenticated=true,width=null,url='https://mebel.test'){
 const ctx=await browser.newContext({viewport:{width:w,height:780},hasTouch:w<=820,isMobile:w<=820,acceptDownloads:true})
 const user={id:uid,email:'qa@example.invalid',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{},created_at:new Date().toISOString()}
 const session={access_token:'isolated-fixture-'+uid,refresh_token:'local-test-refresh',token_type:'bearer',expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,user}
 await ctx.addInitScript(({authenticated,session,project,uid,width})=>{if(localStorage.getItem('qa-init'))return;localStorage.setItem('qa-init','1');if(authenticated)localStorage.setItem('sb-example-auth-token',JSON.stringify(session));if(width)project.modules[0].w=width;localStorage.setItem('mebel3d.workspace.2.'+uid,JSON.stringify({index:0,tabs:[{project,selected:project.modules[0].id,dirty:false,token:null}]}))},{authenticated,session,project,uid,width})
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
    if(method==='GET'){const filter=u.searchParams.get('document_key');if(filter.startsWith('like.'))return route.fulfill({json:[...docs.entries()].filter(([k])=>k.startsWith(uid+':'+filter.slice(5).replace(/[%*]$/, ''))).map(([,v])=>v)});const k=uid+':'+filter.slice(3);return route.fulfill({json:docs.get(k)||null})}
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
 const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(60000);await page.goto(url,{timeout:90000})
 return {ctx,page}
 }
 async function openRelease(p){
 await p.locator('.v5-more').click();const more=p.locator('.v5-popup.more');await more.getByText('Loyiha',{exact:true}).click();await more.getByRole('button',{name:'Ishlab chiqarish versiyalari',exact:true}).click();return p.getByRole('dialog',{name:'Ishlab chiqarish versiyalari'})
 }
 async function openBusiness(p){
 await p.locator('.v5-more').click();const more=p.locator('.v5-popup.more');await more.getByText('Hisob va hujjatlar',{exact:true}).click();await more.getByRole('button',{name:'Loyiha ish markazi',exact:true}).click();const dlg=p.getByRole('dialog',{name:'Loyiha ish markazi'});await dlg.waitFor();await dlg.getByRole('button',{name:'Buyurtma',exact:true}).click();await dlg.getByRole('textbox',{name:'Mijoz nomi'}).waitFor();return dlg
 }
 try{
  const a=await device(userA);let p=a.page;await p.locator('.studio').waitFor();assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390)
  let d=await openBusiness(p)
  await d.getByRole('textbox',{name:'Mijoz nomi'}).fill('QA mijoz')
  await d.getByRole('textbox',{name:'Telefon'}).fill('+998900000000')
  await d.getByLabel('Topshirish sanasi').fill('2030-02-01')
  await d.getByLabel('Kelishilgan narx (so‘m)').fill('1234567')
  await d.getByLabel('Buyurtma bosqichi').selectOption('Tasdiqlandi')
  await d.getByRole('button',{name:'Buyurtmani saqlash'}).click()
  await d.getByText('Buyurtma kartasi hisobingizga bulutda saqlandi.').waitFor()
  const orderKey=userA+':business:'+project.jobId
  assert.equal(docs.get(orderKey).document.order.price,1234567)
  assert.equal(docs.get(orderKey).document.order.stageHistory.length,1)
  await d.getByRole('button',{name:'Versiyalar',exact:true}).click()
  await d.getByLabel('Versiya izohi').fill('Birinchi sinov')
  await d.getByRole('button',{name:'Joriy versiyani saqlash'}).click()
  await d.getByLabel('Eski versiya').waitFor()
  const snapshots=()=>[...docs.entries()].filter(([key])=>key.startsWith(userA+':business:version-'))
  assert.equal(snapshots().length,1)
  const first=structuredClone(snapshots()[0][1].document)
  await d.getByRole('button',{name:'Yopish'}).click()
  const rel=await openRelease(p)
  await rel.getByRole('textbox',{name:'Mijoz ismi'}).fill('QA mijoz')
  await rel.getByRole('checkbox').check()
  await rel.getByRole('button',{name:'Ishlab chiqarishga tasdiqlash'}).click()
  await rel.getByText('Versiya qurilma va xususiy bulutga saqlandi.').waitFor()
  assert.equal(releases.size,1);assert.equal(zips.size,1)
  const release=[...releases.values()][0].document
  const url=await rel.getByRole('link',{name:'Sex holatlari'}).getAttribute('href')
  assert.equal(new URL(url).searchParams.get('workshop'),release.id)
  assert.equal(new URL(url).searchParams.get('part'),release.parts[0].code)
  assert(!url.includes('QA mijoz'));assert(!url.includes(userA))
  assert([...zips.values()][0].includes(Buffer.from('sex-qr-etiketkalar.html')))
  console.log('PASS first device order, version and approved ZIP/QR')
  await a.ctx.close()
  const priorRequests=requests.length
  const guest=await device(userA,390,false,null,url);try{await guest.page.getByRole('heading',{name:'MEBELLA3D hisobiga kirish'}).waitFor()}catch(e){console.log('Guest screen',await guest.page.locator('body').innerText(),errors);throw e}
  assert.equal(await guest.page.getByText('Sex QR nazorati',{exact:true}).count(),0)
  assert(!requests.slice(priorRequests).some(([,p])=>p.includes('mebella_production_releases')||p.includes('mebella_account_documents')))
  await guest.ctx.close();console.log('PASS guest denied before private data requests')
  const scan=await device(userA,390,true,null,url)
  await scan.page.getByRole('dialog',{name:'Sex QR nazorati'}).waitFor()
  const status=scan.page.getByLabel('Ishlab chiqarish holati',{exact:true})
  await status.waitFor();await status.selectOption('Tekshirildi')
  await scan.page.getByText('Sex bosqichi bulutga saqlandi.').waitFor();assert.equal(await status.inputValue(),'Tekshirildi')
  const sexKey=userA+':business:sex-'+release.id
  assert.equal(docs.get(sexKey).document.parts[release.parts[0].code].status,'Tekshirildi')
  const bScan=await device(userA,390,true,null,url)
  await bScan.page.getByLabel('Ishlab chiqarish holati',{exact:true}).waitFor()
  await bScan.page.waitForFunction(()=>[...document.querySelectorAll('select')].some(s=>s.value==='Tekshirildi'))
  await status.selectOption('Yig‘ildi');await scan.page.waitForFunction(()=>[...document.querySelectorAll('select')].some(s=>s.value==='Yig‘ildi'))
  await bScan.page.getByLabel('Ishlab chiqarish holati',{exact:true}).selectOption('Kesildi')
  await bScan.page.getByText('Boshqa qurilmada ma’lumot yangilangan.',{exact:false}).first().waitFor()
  assert.equal(docs.get(sexKey).document.parts[release.parts[0].code].status,'Yig‘ildi')
  await bScan.page.getByRole('button',{name:'Bulutdan yangilash'}).click()
  await bScan.page.waitForFunction(()=>[...document.querySelectorAll('select')].some(s=>s.value==='Yig‘ildi'))
  const otherScan=await device(userB,390,true,null,url)
  await otherScan.page.getByText('Bu versiya hisobingizda yo‘q.',{exact:false}).waitFor()
  assert.equal(await otherScan.page.getByLabel('Ishlab chiqarish holati',{exact:true}).count(),0)
  for(const item of [scan,bScan,otherScan])await item.ctx.close();console.log('PASS release owner status, rejected stale write, and second owner denied')
  const b=await device(userA,390,true,project.modules[0].w+40);await b.page.locator('.studio').waitFor()
  const db=await openBusiness(b.page)
  assert.equal(await db.getByRole('textbox',{name:'Mijoz nomi'}).inputValue(),'QA mijoz')
  assert.equal(await db.getByLabel('Kelishilgan narx (so‘m)').inputValue(),'1234567')
  assert.equal(await db.getByLabel('Topshirish sanasi').inputValue(),'2030-02-01')
  assert.equal(await db.getByLabel('Buyurtma bosqichi').inputValue(),'Tasdiqlandi')
  await db.getByRole('button',{name:'Versiyalar',exact:true}).click()
  await db.getByLabel('Eski versiya').waitFor()
  await db.getByRole('heading',{name:'Modul farqlari (1)',exact:true}).waitFor()
  await db.getByLabel('Versiya izohi').fill('Kengaytirilgan')
  await db.getByRole('button',{name:'Joriy versiyani saqlash'}).click()
  await db.getByText('2 ta saqlangan nusxa',{exact:false}).waitFor()
  assert.equal(snapshots().length,2);assert.deepEqual(snapshots().find(([,row])=>row.document.id===first.id)[1].document,first)
  await b.ctx.close();console.log('PASS other device order, history, and comparison')
  const c=await device(userB);await c.page.locator('.studio').waitFor()
  const dc=await openBusiness(c.page);assert.equal(await dc.getByRole('textbox',{name:'Mijoz nomi'}).inputValue(),'')
  await dc.getByRole('button',{name:'Versiyalar',exact:true}).click();await dc.getByRole('button',{name:'Joriy versiyani saqlash'}).waitFor();assert.equal(await dc.getByLabel('Eski versiya').count(),0)
  await c.ctx.close()
  assert.deepEqual(errors,[])
  console.log('PASS two-device order with agreed price, stage, due date; private immutable version/cost/part archive; approved release QR ZIP, owner-only labels, two-device status and stale-write guard')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>clearTimeout(watchdog))
