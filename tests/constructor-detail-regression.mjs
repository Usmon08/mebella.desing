import assert from 'node:assert/strict';
import {drillError} from '../src/core/drillEditing.js';
import {catalog,createModule,analyze} from '../src/core/index.js';
const outline=[[0,0],[800,0],[800,500],[500,500],[500,800],[0,800]];
const part={w:800,h:800,t:16,outline,outlineEdgeKeys:['bottom','right','innerTop','innerRight','top','left']};
const hole={face:'Ichki yuza',x:520,y:520,diameter:5,depth:5};
assert(drillError(part,hole),'a hole in a missing corner cannot be drilled');
assert(drillError(part,{...hole,x:499,y:550}),'the circle must not cross a concave edge');
assert.equal(drillError(part,{...hole,x:490,y:550}),'');
assert.equal(drillError(part,{...hole,x:600,y:490}),'');
let checked=0;
for(const template of catalog){const m=createModule(template),a=analyze({name:'QA',modules:[m],settings:{}});assert.equal(new Set(a.parts.map(p=>p.id)).size,a.parts.length,template.name+' ids');assert.equal(new Set(a.parts.map(p=>p.code)).size,a.parts.length,template.name+' codes');for(const p of a.parts.filter(p=>p.role==='glass'&&p.id.endsWith('-glass'))){assert.equal(p.grain,false);assert.equal(p.edgeThickness,0);checked++;}}
assert(checked>0);console.log('PASS L-face contour and unique part codes across',catalog.length,'templates; special glass parts',checked);
