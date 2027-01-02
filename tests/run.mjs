import {build} from 'esbuild'
import {spawnSync} from 'node:child_process'
import {mkdir} from 'node:fs/promises'
await mkdir('test-results',{recursive:true})
await build({entryPoints:['tests/workshop-pro.test.ts'],outfile:'test-results/workshop.cjs',bundle:true,platform:'node',format:'cjs',define:{__SUPABASE_URL__:'""',__SUPABASE_KEY__:'""'}})
await build({entryPoints:['tests/panel-saw-stock.ts'],outfile:'test-results/panel-saw-stock.cjs',bundle:true,platform:'node',format:'cjs',define:{__SUPABASE_URL__:'""',__SUPABASE_KEY__:'""'}})
await build({entryPoints:['tests/personal-assistant.mjs'],outfile:'test-results/personal-assistant.cjs',bundle:true,platform:'node',format:'cjs',define:{__SUPABASE_URL__:'""',__SUPABASE_KEY__:'""'}})
await build({entryPoints:['tests/manufacturing-checks.test.ts'],outfile:'test-results/manufacturing-checks.cjs',bundle:true,platform:'node',format:'cjs',define:{__SUPABASE_URL__:'""',__SUPABASE_KEY__:'""'}})
await build({entryPoints:['tests/presadka-cost.mjs'],outfile:'test-results/presadka-cost.cjs',bundle:true,platform:'node',format:'cjs',define:{__SUPABASE_URL__:'""',__SUPABASE_KEY__:'""'}})
await build({entryPoints:['tests/free-detail.mjs'],outfile:'test-results/free-detail.cjs',bundle:true,platform:'node',format:'cjs',define:{__SUPABASE_URL__:'""',__SUPABASE_KEY__:'""'}})
await build({entryPoints:['tests/live-voice.mjs'],outfile:'test-results/live-voice.cjs',bundle:true,platform:'node',format:'cjs',define:{__SUPABASE_URL__:'""',__SUPABASE_KEY__:'""'}})
await build({entryPoints:['tests/seller-import.mjs'],outfile:'test-results/seller-import.cjs',bundle:true,platform:'node',format:'cjs',define:{__SUPABASE_URL__:'""',__SUPABASE_KEY__:'""'}})
await build({entryPoints:['tests/i18n.mjs'],outfile:'test-results/i18n.cjs',bundle:true,platform:'node',format:'cjs',define:{__SUPABASE_URL__:'""',__SUPABASE_KEY__:'""'}})
await build({entryPoints:['tests/drill-surfaces.mjs'],outfile:'test-results/drill-surfaces.cjs',bundle:true,platform:'node',format:'cjs',define:{__SUPABASE_URL__:'""',__SUPABASE_KEY__:'""'}})
for(const file of ['test-results/drill-surfaces.cjs','test-results/i18n.cjs','test-results/seller-import.cjs','test-results/live-voice.cjs','test-results/free-detail.cjs','test-results/presadka-cost.cjs','test-results/manufacturing-checks.cjs','tests/placement.mjs','tests/workflow-11.mjs','tests/gib-compare.mjs','test-results/personal-assistant.cjs','test-results/workshop.cjs','test-results/panel-saw-stock.cjs','tests/single-door.mjs','tests/l-corner-geometry.mjs','tests/kitchen-projects.mjs','tests/installation-checks.mjs','tests/constructor-detail-regression.mjs','tests/panel-saw.mjs']){
 const result=spawnSync(process.execPath,[file],{stdio:'inherit'})
 if(result.error||result.status!==0){process.exitCode=result.status||1;break}
}
