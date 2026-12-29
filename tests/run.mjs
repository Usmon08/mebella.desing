import {build} from 'esbuild'
import {spawnSync} from 'node:child_process'
import {mkdir} from 'node:fs/promises'
await mkdir('test-results',{recursive:true})
await build({entryPoints:['tests/workshop-pro.test.ts'],outfile:'test-results/workshop.cjs',bundle:true,platform:'node',format:'cjs',define:{__SUPABASE_URL__:'""',__SUPABASE_KEY__:'""'}})
await build({entryPoints:['tests/panel-saw-stock.ts'],outfile:'test-results/panel-saw-stock.cjs',bundle:true,platform:'node',format:'cjs',define:{__SUPABASE_URL__:'""',__SUPABASE_KEY__:'""'}})
for(const file of ['test-results/workshop.cjs','test-results/panel-saw-stock.cjs','tests/single-door.mjs','tests/l-corner-geometry.mjs','tests/constructor-detail-regression.mjs','tests/panel-saw.mjs']){
 const result=spawnSync(process.execPath,[file],{stdio:'inherit'})
 if(result.error||result.status!==0){process.exitCode=result.status||1;break}
}
