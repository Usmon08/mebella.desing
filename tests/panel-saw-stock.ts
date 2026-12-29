import assert from 'node:assert/strict'
import {createModule,defaultSettings} from '../src/core/index.js'
import {analyzeWithStock,confirmCut,reusablePieces} from '../src/core/offcuts.js'
const m=createModule('blank-panel')
Object.assign(m,{id:'fixture-panel',w:300,h:200,d:18,front:'oak',body:'oak'})
const pr={name:'Fixture',jobId:'00000000-0000-4000-8000-000000000077',modules:[m],settings:{...defaultSettings,algorithm:'panelSaw',sawTrimOffcuts:false,sawRemnantLong:100,sawRemnantShort:100}}
const stock={rev:1,pieces:[{id:'qa-offcut',material:'oak',t:18,w:1000,h:800,location:'QA'}],cuts:[]}
const before=analyzeWithStock(pr,stock)
assert.equal(before.analysis.unplaced.length,0)
assert.equal(before.analysis.sheets[0].offcutId,'qa-offcut')
const expected=before.analysis.sheets.flatMap(s=>reusablePieces(s,before.analysis.settings)).map(({w,h})=>[w,h].join('x')).sort()
confirmCut(stock,pr,before.signature,before.analysis)
assert(!stock.pieces.some(p=>p.id==='qa-offcut'))
assert.deepEqual(stock.pieces.map(({w,h})=>[w,h].join('x')).sort(),expected)
const after=analyzeWithStock(pr,stock)
assert(after.cut)
assert.deepEqual(after.analysis.sheets,before.analysis.sheets)
assert.throws(()=>confirmCut(stock,pr,before.signature,after.analysis))
const changed=analyzeWithStock({...pr,settings:{...pr.settings,sawTrimLeft:20}},stock)
assert.throws(()=>confirmCut(stock,pr,changed.signature,changed.analysis),/oldingi kesimi/)
const legacy={...pr,settings:{...pr.settings,algorithm:'guillotine'}}
const legacyResult=analyzeWithStock(legacy,{rev:0,pieces:[],cuts:[]})
assert(!legacyResult.signature.includes('panelSaw-v1'))
console.log('PASS isolated stock uses and returns actual separated rectangles; confirmed cut cannot be counted again; legacy signature preserved')
