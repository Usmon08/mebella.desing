const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright')
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.ico':'image/x-icon','.jpg':'image/jpeg','.svg':'image/svg+xml'}
;(async()=>{
 const {catalog,createModule,defaultSettings}=await import('../src/core/index.js')
 const template=catalog.find(m=>m.kind==='base')
 const [a,b,c]=Array.from({length:3},()=>createModule(template))
 Object.assign(a,{x:100,y:0,z:100,w:600,d:500,h:800,rotation:0})
 Object.assign(b,{x:900,y:0,z:100,w:600,d:500,h:800,rotation:0})
 Object.assign(c,{x:2600,y:1500,z:100,w:600,d:500,h:800,rotation:0})
 const project={format:'Mebel3D',version:2,jobId:'00000000-0000-4000-8000-000000000077',name:'Joylashuv sinovi',modules:[a,b,c],room:{w:4000,h:2800,d:3000},settings:{...defaultSettings,snap:false,algorithm:'maxrects'},customCatalog:[]}
 const chrom=process.env.QA_CHROMIUM_MODULE?(await import(process.env.QA_CHROMIUM_MODULE)).default:null
 for(const width of (process.env.QA_WIDTHS||'390,1366').split(',').map(Number)){
 const browser=await chromium.launch({executablePath:chrom?await chrom.executablePath():process.env.EDGE_PATH,headless:true,args:[...(chrom?.args||[]),'--enable-unsafe-swiftshader']})
 try{
   const mobile=width<820,context=await browser.newContext({viewport:{width,height:780},hasTouch:mobile,isMobile:mobile})
   const uid='00000000-0000-4000-8000-000000000001'
   const user={id:uid,email:'qa@example.invalid',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{},created_at:new Date().toISOString()}
   const session={access_token:'isolated-fixture',refresh_token:'local-test-refresh',token_type:'bearer',expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,user}
   const workspaceKey='mebel3d.workspace.2.'+uid
   await context.addInitScript(({workspaceKey,session,project})=>{if(localStorage.getItem('qa-init'))return;localStorage.setItem('qa-init','1');localStorage.setItem('sb-example-auth-token',JSON.stringify(session));localStorage.setItem(workspaceKey,JSON.stringify({index:0,tabs:[{project,selected:project.modules[0].id,dirty:false,token:null}]}))},{workspaceKey,session,project})
   await context.route('**/*',async route=>{
     const u=new URL(route.request().url()),p=u.pathname
     if(u.hostname==='example.supabase.co'){
       if(p.includes('/auth/v1/user'))return route.fulfill({json:user})
       if(p.includes('mebella_access_status'))return route.fulfill({json:{server_now:new Date().toISOString(),trial_ends_at:new Date(Date.now()+86400000).toISOString(),subscription_ends_at:null}})
       if(p.includes('mebella_photo_usage_status'))return route.fulfill({json:{trial_active:true,trial_remaining:1,subscription_active:false,monthly_remaining:0,token_balance:0}})
       if(p.endsWith('/mebella_warehouse')||p.endsWith('/mebella_account_documents'))return route.fulfill({json:null})
       return route.fulfill({json:[]})
     }
     if(u.hostname!=='mebel.test')return route.abort()
     if(p==='/api/assistant')return route.fulfill({json:{configured:false}})
     const file=path.join('dist',p==='/'?'index.html':p)
     if(!fs.existsSync(file)||!fs.statSync(file).isFile())return route.fulfill({status:404,body:'not found'})
     return route.fulfill({path:file,contentType:types[path.extname(file)]||'application/octet-stream'})
   })
   const errors=[],page=await context.newPage()
   page.on('pageerror',e=>{errors.push(e.message);console.error('PAGEERROR',e.message)})
   page.on('console',m=>{if(m.type()==='error')console.error('CONSOLE',m.text())})
   page.setDefaultTimeout(60000);await page.goto('https://mebel.test')
   await page.locator('.studio').waitFor().catch(async e=>{console.error((await page.locator('body').innerText()).slice(0,800));throw e})
   const value=key=>page.evaluate(({workspaceKey,key,id})=>JSON.parse(localStorage.getItem(workspaceKey)).tabs[0].project.modules.find(m=>m.id===id)[key],{workspaceKey,key,id:a.id})
   const waitValue=async(key,expected)=>page.waitForFunction(({workspaceKey,key,expected,id})=>Math.abs(JSON.parse(localStorage.getItem(workspaceKey)).tabs[0].project.modules.find(m=>m.id===id)[key]-expected)<.2,{workspaceKey,key,expected,id:a.id})
   const quick=page.getByRole('button',{name:'3D tezkor o‘lchamlar'})
   await quick.click();const form=page.getByRole('form',{name:'3D o‘lcham tahriri'})
   await form.getByRole('spinbutton',{name:'3D Eni',exact:true}).fill('560')
   await form.getByRole('button',{name:'Qo‘llash'}).click();await waitValue('w',560)
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width)
   const undo=mobile?page.locator('.v5-edit-dock').getByRole('button',{name:'Qaytarish'}):page.locator('.toolbar').getByRole('button',{name:'Qaytarish'})
   await undo.click();await waitValue('w',600)
   await quick.click();await form.getByRole('spinbutton',{name:'3D Eni',exact:true}).fill('1000')
   await form.getByRole('button',{name:'Qo‘llash'}).click();await form.getByRole('alert').waitFor();assert.equal(await value('w'),600)
   await form.getByRole('button',{name:'3D o‘lchamni yopish'}).click()
   await page.getByRole('combobox',{name:'Sahna ko‘rinishi'}).selectOption('top')
   const move=mobile?page.locator('.v5-edit-dock').getByRole('button',{name:'Siljitish'}):page.locator('.toolbar').getByRole('button',{name:'Siljitish'})
   await move.click()
   const label=page.locator('svg[data-scene-overlay="dimensions"] [data-dimension-axis="w"]')
   await label.waitFor()
   const points=await label.evaluate(el=>{
     const ln=el.parentElement.querySelectorAll('line')[4],svg=el.closest('svg').getBoundingClientRect(),x1=+ln.getAttribute('x1'),x2=+ln.getAttribute('x2'),y=+ln.getAttribute('y1'),scale=(x2-x1)/600
     return {sx:svg.left+(x1+x2)/2,sy:svg.top+y-22-250*scale,tx:svg.left+(x1+x2)/2+1800*scale,scale}
   })
   assert(points.scale>0,JSON.stringify(points))
   if(mobile){
     const cdp=await context.newCDPSession(page)
     await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:points.sx,y:points.sy,id:1}]})
     await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:points.tx,y:points.sy,id:1}]})
     await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
   }else{
     await page.mouse.move(points.sx,points.sy);await page.mouse.down();await page.mouse.move(points.tx,points.sy,{steps:1});await page.mouse.up()
   }
   await waitValue('x',300)
   await undo.click();await waitValue('x',100)
   assert.deepEqual(errors,[])
   console.log('PASS '+width+'px '+(mobile?'touch':'mouse')+' actual editor: quick dimensions, rejected overlap, drag stopped at x=300, one undo, no overflow/errors')
   await context.close()
 }finally{await browser.close()}
 }
})().catch(e=>{console.error(e);process.exitCode=1})
