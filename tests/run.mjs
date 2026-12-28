import {build} from 'esbuild'
import {spawnSync} from 'node:child_process'
import {mkdir} from 'node:fs/promises'
await mkdir('test-results',{recursive:true})
await build({entryPoints:['tests/workshop-pro.test.ts'],outfile:'test-results/workshop.cjs',bundle:true,platform:'node',format:'cjs',define:{__SUPABASE_URL__:'""',__SUPABASE_KEY__:'""'}})
for(const file of ['test-results/workshop.cjs','tests/single-door.mjs','tests/l-corner-geometry.mjs','tests/constructor-detail-regression.mjs']){
 const result=spawnSync(process.execPath,[file],{stdio:'inherit'})
 if(result.error||result.status!==0){process.exitCode=result.status||1;break}
}
