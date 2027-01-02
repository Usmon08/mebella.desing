import assert from 'node:assert/strict';
import {analyze,createModule,blankPanelTemplate} from '../src/core/index.js';
import {makeProject,parseProject} from '../src/store/project.ts';
import {drillSurfaces,drillSurface,holesOnSurface,newHoleOnSurface,fixedEntry,surfaceDimensions,surfacePoint,storedManualHole} from '../src/core/drillSurfaces.js';
import {productionDrillError} from '../src/core/productionChecks.js';
import {partDXF} from '../src/views/exports.js';
import {gibProject} from '../src/views/gibProject.js';
import {partQrPayload} from '../src/core/partQr.js';
import {costing} from '../src/core/workshopPro.js';
assert.equal(drillSurfaces.length,7);
for(const t of [16,18])for(const mirrorX of [false,true]){
 const module={...createModule(blankPanelTemplate),w:600,h:800,d:t,mirrorX};
 const project=makeProject('Presadka yuzalari QA',[module],false);
 const a=analyze(project),part=a.parts[0];
 assert.deepEqual([part.w,part.h,part.t],[600,800,t]);
 const faces=['front','back','left','right','top','bottom'];
 const raw=faces.map((surface,i)=>({...newHoleOnSurface(part,surface),id:'h'+i,partId:part.id,label:'QA '+surface,diameter:8,depth:i<2?10:25}));
 raw[1].x=100;raw[1].y=200;
 raw.forEach((hole,i)=>{assert.equal(drillSurface(hole),faces[i]);assert.equal(productionDrillError(part,hole),'');});
 assert.deepEqual(fixedEntry(part,'Old qirra'),{y:800});assert.deepEqual(fixedEntry(part,'Orqa qirra'),{y:0});
 assert.deepEqual(fixedEntry(part,'Yuqori qirra'),{y:800});assert.deepEqual(fixedEntry(part,'Pastki qirra'),{y:0});
 assert.deepEqual(surfaceDimensions(part,'left'),{w:800,h:t});assert.deepEqual(surfaceDimensions(part,'top'),{w:600,h:t});
 assert.deepEqual(surfacePoint(part,raw[2],'left'),{x:50,y:t/2});assert.deepEqual(surfacePoint(part,raw[1],'back'),{x:500,y:200});
 assert(productionDrillError(part,{...raw[2],diameter:t+1}));assert(productionDrillError(part,{...raw[2],x:10}));assert(productionDrillError(part,{...raw[1],depth:t+1}));
 module.holes=raw.map(hole=>storedManualHole(part,module,hole));
 const b=analyze(project),custom=b.holes.filter(h=>h.type==='custom');
 assert.equal(custom.length,6);
 for(const [i,surface] of faces.entries()){
  const h=holesOnSurface(custom,surface);assert.equal(h.length,1,surface);
  assert.deepEqual([h[0].x,h[0].y,h[0].face,h[0].diameter,h[0].depth],['x','y','face','diameter','depth'].map(k=>raw[i][k]));
 }
 assert.equal(holesOnSurface(custom,'all').length,6);
 const reopened=parseProject(JSON.stringify(project)),rev=analyze(reopened);
 assert.deepEqual(rev.holes.map(h=>[h.face,h.x,h.y,h.diameter,h.depth]),custom.map(h=>[h.face,h.x,h.y,h.diameter,h.depth]));
 assert.equal(a.totals.total,b.totals.total);assert(b.totals.drilling>a.totals.drilling);
 const order={sale:1500000,payments:[{amount:250000}]};assert.equal(costing(a,order).balance,costing(b,order).balance);
 const xml=gibProject(project,b),dxf=partDXF(part,custom),qr=partQrPayload(part,custom);
 for(const direction of ['bf','bl','br','bt','bb'])assert(xml.includes('&lt;'+direction+' '),direction);
 assert(xml.includes('side="false"'));assert(xml.includes('side="true"'));
 assert(dxf.includes('TASHQI_YUZA'));assert(dxf.includes('EDGE_DRILL'));for(const h of raw)assert(qr.includes(h.face));
}
console.log('PASS 16/18 mm, both orientations, all six surfaces, mirrored rear view, pinned edges, reopen, XNC/DXF/QR, unchanged quote');
