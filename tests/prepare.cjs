const fs=require('fs');
fs.mkdirSync('.vercel',{recursive:true});
require('esbuild').buildSync({stdin:{contents:"export {makeProject} from './src/store/project'; export {catalog,createModule} from './src/core/catalog';",resolveDir:process.cwd()},bundle:true,platform:'node',format:'cjs',outfile:'.vercel/project-fixture.cjs',define:{__SUPABASE_URL__:'""',__SUPABASE_KEY__:'""'}});
const {makeProject,catalog,createModule}=require('../.vercel/project-fixture.cjs');
const templates=[catalog.find(m=>m.kind==='base'),catalog.find(m=>m.kind==='upper')||catalog.find(m=>m.kind==='wall')];
const modules=Array.from({length:10},(_,i)=>{const m=createModule(templates[i%2]);m.x=(i%5)*900;m.z=Math.floor(i/5)*1600;return m});
const project=makeProject('Onlayn ishlab chiqarish sinovi',modules,false);project.settings.algorithm='maxrects';
fs.writeFileSync('.vercel/project.json.fixture',JSON.stringify(project));
