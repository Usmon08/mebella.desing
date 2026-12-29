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
 const id='00000000-0000-4000-8000-000000000011'
 const part={code:'D-001',name:'QA detal',module:'QA shkaf',dimensions:[600,400,16],material:'oak',materialName:'Eman',edges:[1,0,0,1],holes:[JSON.stringify(['cup','face',22.5,100,35,12])]}
 const release={id,job:project.jobId,number:1,at:1234,parts:[part],projectName:'QA private'}
 releases.set(userA+':'+id,{owner_id:userA,release_id:id,job_id:project.jobId,document:release})
 const url='https://mebel.test/?workshop='+id+'&part=D-001'
 console.log('opening guest')
 const before=requests.length,guest=await device(userA,390,false,null,url)
 await guest.page.getByRole('heading',{name:'MEBELLA3D hisobiga kirish'}).waitFor()
 assert(!requests.slice(before).some(([,p])=>p.includes('mebella_production_releases')||p.includes('mebella_account_documents')))
 await guest.ctx.close();console.log('PASS guest gate before private data')
 const a=await device(userA,390,true,null,url)
 await a.page.getByRole('dialog',{name:'Sex QR nazorati'}).waitFor()
 const status=a.page.getByLabel('Ishlab chiqarish holati',{exact:true})
 await status.waitFor();await status.selectOption('Kesildi')
 await a.page.getByText('Sex bosqichi bulutga saqlandi.').waitFor()
 const b=await device(userA,390,true,null,url)
 const bStatus=b.page.getByLabel('Ishlab chiqarish holati',{exact:true});await bStatus.waitFor()
 await b.page.waitForFunction(()=>[...document.querySelectorAll('select')].some(s=>s.value==='Kesildi'))
 await status.selectOption('Tekshirildi')
 await a.page.waitForFunction(()=>[...document.querySelectorAll('select')].some(s=>s.value==='Tekshirildi'))
 await bStatus.selectOption('Yig‘ildi');await b.page.getByText('Boshqa qurilmada ma’lumot yangilangan.',{exact:false}).first().waitFor()
 assert.equal(docs.get(userA+':business:sex-'+id).document.parts['D-001'].status,'Tekshirildi')
 await b.page.getByRole('button',{name:'Bulutdan yangilash'}).click()
 await b.page.waitForFunction(()=>[...document.querySelectorAll('select')].some(s=>s.value==='Tekshirildi'))
 await a.ctx.close();await b.ctx.close();console.log('PASS two owner devices and stale update blocked')
 const other=await device(userB,390,true,null,url)
 await other.page.getByText('Bu versiya hisobingizda yo‘q.',{exact:false}).waitFor()
 assert.equal(await other.page.getByLabel('Ishlab chiqarish holati',{exact:true}).count(),0)
 await other.ctx.close();assert.deepEqual(errors,[])
 console.log('PASS other owner denied; no runtime errors')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>clearTimeout(watchdog))
