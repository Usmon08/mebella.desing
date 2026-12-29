import assert from 'node:assert/strict';
import {compareGibLabResult} from '../src/views/gibCompare.js';

// Synthetic parsed XML trees only: no external GibLab optimizer or machine run.
const element=(tagName,attrs={},children=[])=>({tagName,children,getAttribute:k=>attrs[k]===undefined?null:String(attrs[k])});
const p=(id,l,w)=>element('part',{id,l,w,count:1,txt:true});
const good=(id,typeId,attrs={},children=[])=>element('good',{id,typeId,...attrs},children);
const partRefs=['a','b','sheet'].map(id=>element('part',{id}));
const mat={id:'test',name:'Fixture',w:1000,h:800,grain:true};
const parts=[{id:'a',w:400,h:300,t:18,material:'test',grain:true},{id:'b',w:1001,h:300,t:18,material:'test',grain:true}];
const base={settings:{margin:0,kerf:4},materials:[mat],parts,sheets:[{material:'test',thickness:18,w:1000,h:800,items:[{}],usedArea:.12,cutLength:1}],availableOffcuts:[]};
function result(overrides={},analysis=base){
 const op=element('operation',{typeId:'CS',tool1:'tool',cTrimW:0,cTrimL:0,cTrimEW:0,cTrimEL:0,cBusinessWaste:0,cMinDimRegWaste1:300,cMinDimRegWaste2:150,cMaterialCount:1,cPartCount:1,...overrides},[...partRefs,element('material',{id:'stock',used:'base'})]);
 globalThis.DOMParser=class {parseFromString(){return {querySelector:()=>null,documentElement:element('project',{},[
  good('products','product',{count:1},[p('a',400,300),p('b',1001,300)]),
  good('stock','sheet',{name:'Fixture',code:'test',t:18,l:1000,w:800},[element('part',{id:'sheet',count:10000,l:1000,w:800})]),
  good('tool','tool.cutting',{swSawthick:4}),op
 ])}}};
 return compareGibLabResult('<project/>',analysis);
}
let r=result();
assert.equal(r.rows[0].sameInput,true);
assert.equal(r.rows[0].requested,2);
assert.equal(r.rows[0].complete,false);
assert.equal(r.rows[0].matchCounts,false);
assert(r.issues.some(v=>v.includes('1/2')));
r=result({cAllowanceWorkpiece:3});
assert.equal(r.rows[0].sameInput,false);
assert(r.issues.some(v=>v.includes('ustamasi')));
r=result({},{...base,settings:{...base.settings,sawMaxCutLength:900}});
assert(r.issues.some(v=>v.includes('maksimal rez')));
r=result({cPartCount:2},{...base,sheets:[{...base.sheets[0],items:[{},{}]}]});
assert.equal(r.rows[0].complete,true);
assert.equal(r.rows[0].matchCounts,true);
console.log('PASS GibLab requested/placed totals, allowance, unsupported cut span, complete comparison');
