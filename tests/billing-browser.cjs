const assert=require('node:assert/strict')
const path=require('node:path')
const {chromium}=require(process.env.ORBIT_PLAYWRIGHT_PATH||'playwright-core')
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.ico':'image/x-icon'}
;(async()=>{
  const browser=await chromium.launch({...process.env.MEBELLA_CHROMIUM?{executablePath:process.env.MEBELLA_CHROMIUM}:{channel:'msedge'},args:['--enable-unsafe-swiftshader','--no-sandbox']})
  try{
    for(const [width,status] of [[320,'expired'],[390,'trial'],[1320,'unavailable']]){
      const page=await browser.newPage({viewport:{width,height:760}})
      let state=status, orders=0
      const errors=[]
      page.on('pageerror',e=>errors.push(e.message))
      await page.addInitScript(()=>{
        if(localStorage.getItem('sb-example-auth-token'))return
        localStorage.setItem('sb-example-auth-token',JSON.stringify({access_token:'test-browser-token',refresh_token:'test',expires_at:Math.floor(Date.now()/1000)+3600,user:{id:'00000000-0000-4000-8000-000000000001',email:'sample@example.test'}}))
      })
      await page.route('**/*',route=>{
        const u=new URL(route.request().url())
        if(u.hostname==='checkout.test.paycom.uz')return route.fulfill({body:'Synthetic checkout'})
        if(u.hostname!=='mebel.test')return route.abort()
        if(u.pathname==='/api/billing'){
          assert.equal(route.request().headers().authorization,'Bearer test-browser-token')
          if(route.request().method()==='POST'){orders++;return route.fulfill({json:{status:'expired',url:'https://checkout.test.paycom.uz/synthetic'}})}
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
        await page.getByRole('button',{name:'Payme orqali to‘lash'}).click()
        await page.waitForURL('https://checkout.test.paycom.uz/synthetic')
        assert.equal(orders,1)
        state='paid'
        await page.goto('https://mebel.test')
        await page.locator('.studio').waitFor()
        assert.match(await page.locator('.billing-badge').textContent(),/Obuna/)
      }else{
        await page.getByRole('heading',{name:'Obuna holati tekshirilmadi'}).waitFor()
        assert.equal(await page.locator('.studio').count(),0)
      }
      assert.deepEqual(errors,[])
      await page.close()
    }
    console.log('PASS: narrow-mobile payment wall, checkout return, active trial, paid editor, and outage UI')
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
