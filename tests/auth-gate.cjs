const assert = require('node:assert/strict')
const path = require('node:path')
const {chromium} = require(process.env.ORBIT_PLAYWRIGHT_PATH || process.env.USERPROFILE + '/AppData/Local/Temp/orbit-browser-check/node_modules/playwright-core')

async function main(){
  const browser = await chromium.launch({channel:'msedge'})
  try {
    for (const width of [1400,390]) {
      const page = await browser.newPage({viewport:{width,height:900}})
      const errors=[]
      page.on('pageerror',error=>errors.push(error.message))
      await page.route('**/*',route=>{
        const url=new URL(route.request().url())
        if(url.hostname==='example.supabase.co')return route.fulfill(url.pathname.endsWith('/authorize')
          ? {status:200,contentType:'text/html',body:'Google OAuth request captured'}
          : {status:400,contentType:'application/json',body:JSON.stringify({code:'invalid_credentials',message:'Invalid login credentials'})})
        if(url.hostname!=='mebel.test')return route.abort()
        const file=path.join('dist',url.pathname==='/'?'index.html':url.pathname)
        return route.fulfill({path:file,contentType:({'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.ico':'image/x-icon'})[path.extname(file)]})
      })
      await page.goto('https://mebel.test')
      await page.getByRole('heading',{name:'MEBELLA3D hisobiga kirish'}).waitFor()
      assert.equal(await page.getByRole('button',{name:'Yopish'}).count(),0)
      assert.equal(await page.locator('.studio').count(),0)
      assert.equal(await page.getByRole('button',{name:'Ro‘yxatdan o‘tish'}).count(),1)
      await page.getByRole('button',{name:'Ro‘yxatdan o‘tish'}).click()
      assert.equal(await page.getByRole('button',{name:'Hisob yaratish'}).count(),1)
      await page.getByRole('button',{name:'Kirishga qaytish'}).click()
      await page.getByLabel('Email').fill('demo@example.com')
      await page.getByLabel('Parol',{exact:true}).fill('wrong-password')
      await page.getByRole('button',{name:'Hisobga kirish'}).click()
      await page.getByRole('alert').waitFor()
      assert.equal(await page.locator('.studio').count(),0)
      const google=page.getByRole('button',{name:'Google orqali kirish'})
      const authRequest=page.waitForRequest(request=>request.url().includes('/auth/v1/authorize'))
      await google.click()
      const authUrl=new URL((await authRequest).url())
      assert.equal(authUrl.searchParams.get('provider'),'google')
      assert.equal(authUrl.searchParams.get('redirect_to'),'https://mebel.test/')
      assert.deepEqual(errors,[])
      console.log('PASS',width,'no session: mandatory login/register, rejected login stays gated, Google OAuth redirect')
      await page.close()
    }
    const page=await browser.newPage()
    await page.addInitScript(()=>{
      const user={id:'00000000-0000-4000-8000-000000000001',aud:'authenticated',role:'authenticated',email:'test@example.com',app_metadata:{provider:'email',providers:['email']},user_metadata:{},created_at:new Date().toISOString()}
      localStorage.setItem('sb-example-auth-token',JSON.stringify({access_token:'local-test-token',refresh_token:'local-test-refresh',token_type:'bearer',expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,user}))
    })
    await page.route('**/*',route=>{
      const url=new URL(route.request().url())
      if(url.hostname!=='mebel.test')return route.abort()
      const file=path.join('dist',url.pathname==='/'?'index.html':url.pathname)
      return route.fulfill({path:file,contentType:({'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.ico':'image/x-icon'})[path.extname(file)]})
    })
    await page.goto('https://mebel.test')
    await page.locator('.studio').waitFor()
    assert.equal(await page.getByRole('heading',{name:'MEBELLA3D hisobiga kirish'}).count(),0)
    console.log('PASS valid stored session opens studio')
    await page.close()
  } finally {await browser.close()}
}
main().catch(error=>{console.error(error);process.exitCode=1})

