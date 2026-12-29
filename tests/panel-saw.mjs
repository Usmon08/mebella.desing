import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {nestParts} from '../src/core/nestingEngine.js';
import {panelSawOptions,usableSheet} from '../src/core/panelSawEngine.js';
import {analyze,catalog,createModule,defaultSettings} from '../src/core/index.js';
import {gibProject} from '../src/views/gibProject.js';
import {priceProject} from '../src/core/pricingEngine.js';
const EPS=1e-5,close=(a,b,msg)=>assert(Math.abs(a-b)<EPS,msg+': '+a+' != '+b);
const rectArea=r=>r.w*r.h;
const overlap=(a,b)=>Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)>EPS&&Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)>EPS;
const same=(a,b)=>['x','y','w','h'].every(k=>Math.abs(a[k]-b[k])<EPS);
const stock=new Map([['oak',{id:'oak',name:'Oak 18',w:1200,h:1000,price:120000,grain:true}]]);
const part=(id,w,h,grain=false,grainAxis='x')=>({id:String(id),code:String(id),name:'Part '+id,moduleId:'fixture',moduleName:'Fixture',material:'oak',w,h,t:18,grain,grainAxis});
const settings={algorithm:'panelSaw',margin:20,kerf:10,sawMaxTurns:4,allowRotation:true};
function verify(s,inputs,opts){
 let leaves=[{x:0,y:0,w:s.w,h:s.h}],trim=0,kerf=0;
 const o=panelSawOptions(opts,Boolean(s.offcutId));
 for(const c of s.cuts){
  const idx=leaves.findIndex(r=>same(r,c.parent));assert(idx>=0,'cut parent is not an uncut physical rectangle');
  const r=leaves.splice(idx,1)[0];close(rectArea(r),rectArea(c.first)+rectArea(c.second)+c.kerf*c.length,'individual cut area');
  assert(c.kerf>0&&c.kerf<=o.kerf+EPS);assert(c.length>0);
  if(c.kind!=='trim'){assert(c.turns<=o.maxTurns);if(o.maxLength)assert(c.length<=o.maxLength+EPS);}
  kerf+=c.kerf*c.length;
  for(const name of ['first','second'])if(rectArea(c[name])>EPS){
   if(c.discard===name)trim+=rectArea(c[name]);else leaves.push(c[name]);
  }
 }
 const expected=[...s.items,...s.remnants];
 assert.equal(leaves.length,expected.length,'physical leaves match parts and offcuts');
 for(const r of expected){assert(leaves.some(v=>same(v,r)),'item/remnant not physically separated');assert(r.x>=-EPS&&r.y>=-EPS&&r.x+r.w<=s.w+EPS&&r.y+r.h<=s.h+EPS)}
 for(let i=0;i<expected.length;i++)for(let j=i+1;j<expected.length;j++)assert(!overlap(expected[i],expected[j]),'overlap!');
 close((expected.reduce((v,r)=>v+rectArea(r),0)+trim+kerf)/1e6,s.w*s.h/1e6,'total physical area');
 close(kerf/1e6,s.kerfArea,'kerf');
 close(trim/1e6,s.trimArea,'trim');
 close(s.usedArea+s.remnantArea+s.scrapArea,s.w*s.h/1e6,'used+reusable+scrap');
 close(s.cutLength,s.cuts.reduce((sum,c)=>sum+c.length/1000,0),'cut length');
 for(const item of s.items){
  const p=inputs.find(i=>i.id===item.partId);assert(p,' unknown part');
  close(item.w,item.rotated?p.h:p.w,'part width');close(item.h,item.rotated?p.w:p.h,'part height');
  if(p.grain&&o.grain)assert.equal(item.rotated,p.grainAxis==='y');else if(!o.rotation)assert(!item.rotated);
 }
 const main=s.cuts.find(c=>c.kind!=='trim');if(main&&o.first!=='auto')assert.equal(main.axis,o.first==='length'?'Y':'X');
}
function test(parts,opts=settings,offcuts=[]){const result=nestParts(parts,stock,opts,offcuts);const seen=new Set();
 for(const s of result.sheets){verify(s,parts,opts);for(const item of s.items){assert(!seen.has(item.partId));seen.add(item.partId)}}
 for(const p of result.unplaced){assert(!seen.has(p.id));seen.add(p.id)}assert.equal(seen.size,parts.length);assert.equal(new Set(result.sheets.filter(s=>s.offcutId).map(s=>s.offcutId)).size,result.sheets.filter(s=>s.offcutId).length);return result}
assert.deepEqual(usableSheet(1200,1000,settings),{x:30,y:30,w:1140,h:940});
let result=test([part('exact',1140,940,true)]);assert.equal(result.sheets.length,1);assert.equal(result.sheets[0].cutCount,4);assert.equal(result.unplaced.length,0);
assert.equal(test([part('oversize',1141,940,true)]).unplaced.length,1);
result=test([part('zero',1200,1000,true)],{...settings,margin:0});assert.equal(result.sheets[0].cutCount,0);
const asym={...settings,sawTrimLeft:5,sawTrimRight:8,sawTrimTop:0,sawTrimBottom:11};
assert.deepEqual(usableSheet(1200,1000,asym),{x:15,y:0,w:1167,h:979});
test([part('asym',1167,979,true)],asym);
result=test([part(1,420,240,true),part(2,420,240,true)],{...settings,sawTrimOffcuts:false,margin:0},[{id:'R1',material:'oak',t:18,w:900,h:300}]);
assert.equal(result.sheets.length,1);assert.equal(result.sheets[0].offcutId,'R1');
for(const first of ['length','width'])test([part(3,520,330,true),part(4,310,410,true,'y'),part(5,90,400)],{...settings,sawFirstCut:first,sawMaxTurns:2});
let seed=19273;const rnd=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
for(let j=0;j<100;j++){
 const opts={...settings,margin:j%3?10:0,kerf:3.2,sawFirstCut:['auto','length','width'][j%3],sawMaxTurns:1+j%5};
 const panels=Array.from({length:8+j%33},(_,i)=>part(i,50+Math.floor(rnd()*710),50+Math.floor(rnd()*510),rnd()>.65,rnd()>.5?'x':'y'));
 test(panels,opts);
}
console.log('PASS exact trim/kerf, asymmetry, grain, forced direction, offcuts, 100 randomized physical cut-tree replays');
const fixtures=[['Kitchen 8',Array.from({length:8},(_,i)=>createModule(i%2?'mod5':'mod14'))],['Kitchen 18',Array.from({length:18},(_,i)=>createModule(i%3===0?'mod14':i%3===1?'mod5':'mod6'))],['Wardrobes',Array.from({length:3},()=>createModule(catalog.find(m=>m.category==='Shkaf'&&m.w<1300))) ]];
for(const [name,modules] of fixtures){
 const project={name,modules,settings:{...defaultSettings,algorithm:'panelSaw'}};
 const t=performance.now(),a=analyze(project),ms=Math.round(performance.now()-t);
 const legacy=analyze({...project,settings:{...project.settings,algorithm:'guillotine',margin:project.settings.margin+project.settings.kerf}});
 for(const s of a.sheets)verify(s,a.parts,a.settings);
 const compare=x=>({sheets:x.sheets.length,new:x.sheets.filter(s=>!s.pricedByArea&&!s.offcutId).length,unplaced:x.unplaced.length});
 console.log(JSON.stringify({fixture:name,parts:a.parts.length,legacy:compare(legacy),panelSaw:compare(a),ms,cutMeters:+a.sheets.reduce((s,b)=>s+b.cutLength,0).toFixed(2)}));
 assert(ms<3000,'too slow for typical fixture');
 const xml=gibProject(project,a);assert(xml.includes('cTrimL="10"')&&xml.includes('cTrimW="10"')&&xml.includes('swMaxturns="6"'));
}
const priced=test([part(1,400,500)],{...settings,sawCutBilling:'length',sawCutUnitPrice:1000});
const quote=priceProject([], [part(1,400,500)],[],[],priced.sheets,{...settings,sawCutBilling:'length',sawCutUnitPrice:1000},stock,[]);
assert.equal(quote.totals.cutting,Math.round(priced.sheets[0].cutLength*1000));
console.log('PASS real-cut meter pricing and GibLab XML parameters');
const compareStock=new Map([['oak',{id:'oak',name:'QA sheet',w:2800,h:2070,price:100000}]]);
let benchmarkSeed=891,beforeCount=0,afterCount=0,improved=0;
const sampleRandom=()=>((benchmarkSeed=Math.imul(benchmarkSeed,1664525)+1013904223>>>0)/4294967296);
for(let j=0;j<100;j++){
 const parts=Array.from({length:20+j%61},(_,i)=>part(i,Math.round(150+sampleRandom()*1250),Math.round(120+sampleRandom()*700),sampleRandom()>.8));
 const old=nestParts(parts,compareStock,{algorithm:'guillotine',margin:14,kerf:4,allowRotation:true});
 const next=nestParts(parts,compareStock,{algorithm:'panelSaw',margin:10,kerf:4,allowRotation:true});
 assert(next.sheets.length<=old.sheets.length,'neutral benchmark uses more sheets than legacy');
 if(next.sheets.length<old.sheets.length)improved++;
 beforeCount+=old.sheets.length;afterCount+=next.sheets.length;
}
console.log(JSON.stringify({neutralBenchmark:100,legacySheets:beforeCount,newSheets:afterCount,improvedCases:improved,notGibLabComparison:true}));
