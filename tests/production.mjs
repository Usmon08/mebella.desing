import assert from 'node:assert/strict';
import fs from 'node:fs';
import {nestParts} from '../src/core/nestingEngine.js';
import {gibProject} from '../src/views/gibProject.js';
const mat={id:'oak',name:'Eman & "oq"',type:'LDSP',w:2750,h:1830,t:18,grain:true,price:500000},stock=new Map([[mat.id,mat]]);
const settings={kerf:4,margin:10,algorithm:'guillotine',allowRotation:true};
let id=0;const p=(w,h,extra={})=>({id:'p'+(++id),code:String(id),name:'Detal <'+id+'>',moduleName:'Shkaf & uy',material:'oak',t:18,w,h,grain:false,grainAxis:'x',edges:{top:true},edgeThickness:2,...extra});
const parts=[...Array.from({length:6},()=>p(876,570)),...Array.from({length:3},()=>p(318,570)),...Array.from({length:3},()=>p(520,568)),...Array.from({length:8},()=>p(350,70)),p(700,400,{grain:true,grainAxis:'y'}),p(500,300,{grain:true,grainAxis:'x'})];
function validate(result,input,options){
 assert.equal(result.sheets.reduce((n,s)=>n+s.items.length,0)+result.unplaced.length,input.length);
 const ids=new Set();
 for(const s of result.sheets){let area=0;for(const a of s.items){assert(!ids.has(a.partId));ids.add(a.partId);assert(a.x>=options.margin&&a.y>=options.margin);assert(a.x+a.w<=s.w-options.margin+1e-6&&a.y+a.h<=s.h-options.margin+1e-6);const source=input.find(p=>p.id===a.partId);if(source.grain)assert.equal(a.rotated,source.grainAxis==='y');area+=a.w*a.h;for(const b of s.items){if(a===b)continue;assert(a.x+a.w+options.kerf<=b.x+1e-6||b.x+b.w+options.kerf<=a.x+1e-6||a.y+a.h+options.kerf<=b.y+1e-6||b.y+b.h+options.kerf<=a.y+1e-6,'kerf or overlap')}}assert(Math.abs(s.usedArea-area/1e6)<1e-7)}
}
const result=nestParts(parts,stock,settings);assert.equal(result.unplaced.length,0);validate(result,parts,settings);
let seed=17431;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/2**32};
for(const algorithm of ['guillotine','maxrects'])for(let i=0;i<40;i++){const list=Array.from({length:50},()=>p(60+Math.floor(rand()*1100),60+Math.floor(rand()*800),{grain:rand()>.5,grainAxis:rand()>.5?'x':'y'}));validate(nestParts(list,stock,{...settings,algorithm}),list,{...settings,algorithm})}
const full=p(2730,1810);assert.equal(nestParts([full],stock,settings).sheets.length,1);assert.equal(nestParts([p(3000,3000)],stock,settings).unplaced.length,1);
const offcut={id:'stock-1',material:'oak',t:18,w:1000,h:800};const reuse=nestParts([p(600,500)],stock,settings,[offcut]);assert.equal(reuse.sheets[0].offcutId,'stock-1');assert.equal(offcut.w,1000);
const analysis={...result,settings,parts,materials:[mat]};fs.writeFileSync('.vercel/fixture.project',gibProject({name:'Sinov & <Shkaf>'},analysis));
fs.writeFileSync('.vercel/fixture.json',JSON.stringify(analysis));
const drilled={...analysis,holes:[
 {partId:parts[0].id,face:'Ichki yuza',x:100,y:80,diameter:5,depth:10,label:'Raf'},
 {partId:parts[0].id,face:'Chap qirra',x:0,y:80,diameter:5,depth:20,label:'Konfirmat'},
 {partId:parts.at(-2).id,face:'Tashqi yuza',x:40,y:60,diameter:3,depth:3,label:'Ruchka'},
 {partId:parts.at(-2).id,face:'Chap qirra',x:0,y:100,diameter:5,depth:20,label:'Qirra'}
]};
const drilledXml=gibProject({name:'Hamma modullar'},drilled);
assert.equal((drilledXml.match(/typeId="XNC"/g)||[]).length,3);
assert.equal((drilledXml.match(/&lt;(?:bf|bl|br|bt|bb) /g)||[]).length,4);
assert.match(drilledXml,/&lt;program dx=&quot;400&quot; dy=&quot;700&quot;/);
assert.match(drilledXml,/&lt;bt /);
assert.match(drilledXml,/side="false"/);

console.log('PASS 80 randomized packing jobs, kerf/margins/no overlap, grain, exact fit, oversized rejection, offcut preservation; XML fixture and XNC drilling checked');
