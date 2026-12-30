import assert from 'node:assert/strict'
import {analyze,createModule,defaultSettings} from '../src/core/index.js'
import {drillingServiceRows} from '../src/core/mirosServices.js'
import {costing} from '../src/core/workshopPro.js'
import {costRows,drillingCostExport,drillingPartCostRows} from '../src/views/tables.js'
import {drillingCostXlsx,estimateXlsx} from '../src/views/archive.js'
import {makeProjectVersion,versionDifferences} from '../src/core/projectVersions.js'

const project={name:'Presadka QA',jobId:'00000000-0000-4000-8000-000000000001',modules:[createModule('mod5'),createModule('mod10')],settings:{...defaultSettings,markup:25}}
project.modules[1].x=1500
const a=analyze(project)
assert.ok(a.holes.length>0);assert.ok(a.drillingRows.some(r=>r.key==='hinge'));assert.ok(a.totals.drilling>0)
const rates={standard:2500,hinge:3200}
const b=analyze({...project,settings:{...project.settings,drillingPrices:rates}})
assert.ok(b.totals.drilling>a.totals.drilling)
for(const k of ['subtotal','markup','total'])assert.equal(a.totals[k],b.totals[k],k+' must not include drilling')
assert.equal(b.totals.subtotal,b.totals.material+b.totals.hardware+b.totals.consumables+b.totals.edge+b.totals.cutting+b.totals.labor+b.totals.delivery+b.totals.extra)
assert.equal(b.totals.markup,Math.round(b.totals.subtotal*.25))
assert.equal(b.totals.total,b.totals.subtotal+b.totals.markup)
assert.equal(b.drillingRows.reduce((s,r)=>s+r.total,0),b.totals.drilling)
assert.equal(drillingServiceRows([],rates,true).length,2)
assert.equal(drillingServiceRows([],rates,true).reduce((s,r)=>s+r.total,0),0)
const p=structuredClone(project),part=a.parts.find(q=>q.moduleId===p.modules[0].id&&q.role==='bottom')
p.modules[0].holes=[{id:'test-hole',partId:part.id,face:'Ichki yuza',x:100,y:100,diameter:3,depth:3}]
const c=analyze(p)
assert.equal(c.holes.length,a.holes.length+1)
assert.equal(c.totals.drilling,a.totals.drilling+800)
for(const k of ['hardware','subtotal','markup','total'])assert.equal(c.totals[k],a.totals[k],k+' unchanged by custom machining')
const rows=costRows(b)
assert.equal(rows.some(([label])=>label.includes('Presadka')),false)
assert.equal(rows.at(-1)[1],b.totals.total)
assert.equal(rows.slice(0,-1).reduce((s,[,value])=>s+value,0),b.totals.total)
const drilling=drillingCostExport(b.holes,rates)
assert.equal(drilling.at(-1)[1],b.holes.length)
assert.equal(drilling.at(-1)[3],b.totals.drilling)
assert.equal(drillingPartCostRows(b,rates).reduce((s,row)=>s+row[6],0),b.totals.drilling)
const financeA=costing(a),financeB=costing(b)
assert.equal(financeA.orderCost,financeB.orderCost)
assert.equal(financeA.sale,financeB.sale)
assert.equal(financeB.orderCost,b.totals.subtotal)
assert.equal(financeB.cost-financeB.orderCost,b.totals.drilling)
const agreed=costing(b,{sale:1234567,actual:{drilling:500000},payments:[{amount:200000}]})
assert.equal(agreed.sale,1234567);assert.equal(agreed.balance,1034567)
assert.equal(agreed.orderCost,financeA.orderCost)
assert.equal(agreed.drillingCost,500000);assert.equal(agreed.profit,agreed.sale-agreed.cost)
const old={...makeProjectVersion(project,a,[],'Old','old'),pricingPolicy:undefined,estimate:{total:a.totals.total+a.totals.drilling,drilling:a.totals.drilling}}
const next=makeProjectVersion(project,b,[],'New','new')
assert.equal(old.estimate.total,a.totals.total+a.totals.drilling)
assert.equal(next.pricingPolicy,'drillingSeparate')
assert.equal(versionDifferences(old,next).cost.find(r=>r.key==='total').before,old.estimate.total)
// Store-method OOXML ZIP: verify cost data is in the separate workbook, not the main estimate.
function unzipFiles(bytes){const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),dec=new TextDecoder(),out=new Map();let pos=0;while(d.getUint32(pos,true)===0x04034b50){const len=d.getUint32(pos+18,true),n=d.getUint16(pos+26,true),extra=d.getUint16(pos+28,true),start=pos+30+n+extra;out.set(dec.decode(bytes.slice(pos+30,pos+30+n)),dec.decode(bytes.slice(start,start+len)));pos=start+len}return out}
const estimate=unzipFiles(estimateXlsx(project,b)),presadka=unzipFiles(drillingCostXlsx(project,b))
assert.ok(!estimate.get('xl/worksheets/sheet1.xml').includes('Presadka xizmati'))
assert.ok(!estimate.get('xl/workbook.xml').includes('Presadka hisobi'))
assert.ok(presadka.get('xl/workbook.xml').includes('Presadka hisobi'))
assert.ok(presadka.get('xl/workbook.xml').includes('Detal bo‘yicha'))
assert.ok(presadka.get('xl/worksheets/sheet1.xml').includes('Jami (buyurtma narxiga kirmaydi)'))
assert.ok(presadka.get('xl/worksheets/sheet1.xml').includes('<v>'+b.totals.drilling+'</v>'))
console.log(JSON.stringify({passed:true,holes:a.holes.length,presadkaBefore:a.totals.drilling,presadkaAfter:b.totals.drilling,orderTotal:b.totals.total,manualHoleCost:800}))
