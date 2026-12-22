import {build} from 'esbuild'
import {spawnSync} from 'node:child_process'
import {mkdir} from 'node:fs/promises'
await mkdir('test-results',{recursive:true})
await build({entryPoints:['tests/workshop-pro.test.ts'],outfile:'test-results/workshop.cjs',bundle:true,platform:'node',format:'cjs',define:{__SUPABASE_URL__:'""',__SUPABASE_KEY__:'""'}})
const result=spawnSync(process.execPath,['test-results/workshop.cjs'],{stdio:'inherit'})
process.exitCode=result.status||0
