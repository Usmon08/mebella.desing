const assert=require('node:assert/strict')
const path=require('node:path')
const {chromium}=require(process.env.ORBIT_PLAYWRIGHT_PATH||'playwright-core')
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.ico':'image/x-icon'}
const authHost='example.supabase.co'
const appHost='mebel.test'

async function setup(page,signedIn){
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 if(signedIn) await page.addInitScript(()=>{
   const user={id:'00000000-0000-4000-8000-000000000001',aud:'authenticated',role:'authenticated',email:'test@example.com',app_metadata:{},user_metadata:{},created_at:new Date().toISOString()}
   localStorage.setItem('sb-example-auth-token',JSON.stringify({access_token:'local-test-token',refresh_token:'local-test-refresh',token_type:'bearer',expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,user}))
 })
 await page.route('**/*',r=>{
   const u=new URL(r.request().url())
   if(u.hostname===authHost)return r.fulfill({json:[]})
   if(u.hostname!==appHost)return r.abort()
   const file=path.join('dist',u.pathname==='/'?'index.html':u.pathname)
   return r.fulfill({path:file,contentType:types[path.extname(file)]})
 })
 await page.goto('https://'+appHost)
 return errors
}
const inside=async locator=>{
 await locator.waitFor()
 const b=await locator.boundingBox()
 const {width,height}=locator.page().viewportSize()
 assert(b.x>=-1&&b.y>=-1&&b.x+b.width<=width+1&&b.y+b.height<=height+1,JSON.stringify(b))
 return b
}
const noOverflow=p=>p.evaluate(()=>document.documentElement.scrollWidth===innerWidth)
async function pinch(page,canvas){
 const b=await canvas.boundingBox()
 const client=await page.context().newCDPSession(page)
 const input=(type,touchPoints)=>client.send('Input.dispatchTouchEvent',{type,touchPoints})
 const x=Math.round(b.x+b.width*.50),y=Math.round(b.y+b.height*.50)
 const points=d=>[{id:1,x:x-d,y},{id:2,x:x+d,y}]
 const capture=()=>canvas.screenshot({timeout:10000})
 const before=await capture()
 await input('touchStart',[points(25)[0]])
 await input('touchStart',points(25))
 await input('touchMove',points(52))
 await input('touchEnd',[])
 await page.waitForFunction(()=>document.querySelector('canvas[data-scene-renderer]')?.getBoundingClientRect().width>0)
 assert.notDeepEqual(await capture(),before,'pinch must change rendered camera')
 await client.detach()
}
async function main(){
 const browser=await chromium.launch({...(process.env.MEBELLA_CHROMIUM?{executablePath:process.env.MEBELLA_CHROMIUM}:{channel:'msedge'}),args:['--enable-unsafe-swiftshader','--no-sandbox']})
 try{
  for(const [width,height] of [[320,650],[390,844],[667,375]]){
   const context=await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true,acceptDownloads:true})
   const gate=await context.newPage()
   assert.deepEqual(await setup(gate,false),[])
   await inside(gate.getByRole('button',{name:'Hisobga kirish',exact:true}))
   assert(await noOverflow(gate))
   await gate.close()
   const page=await context.newPage()
   const errors=await setup(page,true)
   const nav=page.getByRole('navigation',{name:'Mobil konstruktor'})
   await inside(nav)
   const canvas=page.locator('canvas[data-scene-renderer]')
   assert((await inside(canvas)).height>=100,'usable canvas height')
   assert(await noOverflow(page))
   await page.getByRole('button',{name:'Eksport',exact:true}).tap()
   await inside(page.getByRole('button',{name:'GibLab .project',exact:true}))
   await page.getByRole('button',{name:'Eksport',exact:true}).tap()
   await nav.getByRole('button',{name:'Kutubxona'}).tap()
   const library=page.getByRole('region',{name:'Mebel kutubxonasi'})
   await library.getByRole('searchbox').tap()
   await library.getByRole('searchbox').fill('600')
   const card=library.locator('.library-module-card').first()
   await card.tap()
   await nav.getByRole('button',{name:'Xususiyatlar'}).tap()
   await page.locator('.inspect-intro strong').waitFor()
   const widthField=page.getByRole('spinbutton',{name:'Eni',exact:true})
   await widthField.fill('603')
   await widthField.blur()
   assert.equal(await widthField.inputValue(),'603')
   await nav.getByRole('button',{name:'Materiallar'}).tap()
   await page.locator('.palette .swatches button').first().waitFor()
   await nav.getByRole('button',{name:'3D',exact:true}).tap()
   await inside(canvas)
   if(width===390)await pinch(page,canvas)
   await page.locator('[data-mode="parts"]').tap()
   await page.locator('.report-page .rp-title').waitFor()
   assert(await noOverflow(page))
   await page.getByRole('button',{name:'Bulut / fayl',exact:true}).tap()
   await inside(page.getByRole('heading',{name:'Bulutdagi loyihalar'}))
   const downloading=page.waitForEvent('download')
   await page.getByRole('button',{name:'.m3d nusxasini yuklab olish'}).tap()
   assert((await downloading).suggestedFilename().endsWith('.m3d'))
   assert.deepEqual(errors,[])
   console.log('PASS',width,height,'auth, canvas, menus, library, editing, materials, report, save'+(width===390?', pinch':''))
   await context.close()
  }
  const desktop=await browser.newPage({viewport:{width:1400,height:900}})
  const errors=await setup(desktop,true)
  await desktop.locator('canvas[data-scene-renderer]').waitFor()
  assert.equal(await desktop.locator('.phone-panels').isVisible(),false)
  await desktop.locator('.library-sidebar').waitFor()
  await desktop.locator('.inspect').waitFor()
  assert.deepEqual(errors,[])
  console.log('PASS desktop sidebars and canvas')
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
