import {build} from 'esbuild'
import {cp, mkdir, writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {loadEnvFile} from 'node:process'

try { loadEnvFile('.env.local') }
catch (error) { if (error.code !== 'ENOENT') throw error }

const url = process.env.SUPABASE_URL?.trim() || ''
const key = process.env.SUPABASE_PUBLISHABLE_KEY?.trim() || ''
if (Boolean(url) !== Boolean(key)) throw Error('Supabase URL va publishable key birga berilishi kerak.')
if (url && (!/^https:\/\/[\w.-]+\/?$/.test(url) || !/^sb_publishable_[\w-]+$/.test(key))) {
  throw Error('Supabase HTTPS URL va sb_publishable_ kalitini kiriting.')
}
const connect = url ? ' '+new URL(url).origin : ''
const csp = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'"+connect+"; object-src 'none'; base-uri 'none'; form-action 'self'"
const styles = ['studio', 'catalog', 'partEditor', 'share', 'workshop', 'room2d', 'innovation','workshopPro'].map(name=>'src/ui/'+name+'.css').concat('src/views/views.css','web/cloud.css','web/mobile.css','web/assembly-view.css','src/ui/hybrid.css')
await mkdir('dist/assets', {recursive:true})
await Promise.all([
  cp('assets','dist/assets',{recursive:true}),
  ...styles.concat('src/share/viewer.css').map(async file=>{
    await mkdir('dist/'+file.slice(0,file.lastIndexOf('/')),{recursive:true})
    await cp(file,'dist/'+file)
  }),
  build({
    entryPoints:{app:'web/main.ts', 'customer-view':'src/share/viewer.js', 'public-share':'web/public-share.ts','assembly-view':'web/assembly-view.ts'},
    outdir:'dist/assets', bundle:true, platform:'browser', minify:true, format:'iife', target:['chrome110','safari16.4','firefox115'],
    define:{__SUPABASE_URL__:JSON.stringify(url),__SUPABASE_KEY__:JSON.stringify(key),'process.env.NODE_ENV':'"production"'},
    plugins:[{name:'local-three',setup(build){
      build.onResolve({filter:/^three$/},()=>({path:fileURLToPath(new URL('../src/scene/vendor/three.module.min.js',import.meta.url))}))
    }}]
  })
])
await writeFile('dist/index.html',`<!doctype html>
<html lang="uz"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="${csp}"><title>MEBELLA3D</title>
<link rel="icon" href="/assets/app.ico">${styles.map(file=>`<link rel="stylesheet" href="/${file}">`).join('')}
</head><body><div id="root">MEBELLA3D yuklanmoqda…</div><script defer src="/assets/app.js"></script></body></html>`)
