import assert from 'node:assert/strict'
import {createModule,analyze,partsForModule,catalog} from '../src/core/index.js'
import {arrangeWall,cloneGroup,templateHoles,flipHole,toolsForJob,readiness,requirements,inventoryRows,reserveInventory,costing,editCommand,machiningError} from '../src/core/workshopPro.js'
import {makeProject,parseProject} from '../src/store/project'
const m=createModule('mod5'),drawer=createModule('mod10');drawer.x=1500
const p=makeProject('PRO sinov',[m,drawer],false)
p.room={w:6000,h:2800,d:4000}
const a=analyze(p)
for(const wall of ['A','B','C','D']){
 const placed=arrangeWall(p,[m.id,drawer.id],wall,100,100)
 assert.equal(placed.length,2)
 assert.equal(placed[0].rotation,{A:0,B:-90,C:180,D:90}[wall])
}
assert.throws(()=>arrangeWall(p,[m.id,drawer.id],'A',5800,100))
const part=a.parts.find(q=>q.moduleId===m.id&&q.role==='bottom')
m.holes=[{id:'test',partId:part.id,face:'Ichki yuza',x:100,y:100,diameter:3,depth:3}]
const copied=cloneGroup([m],1000,0)[0]
assert.notEqual(copied.id,m.id)
assert.equal(copied.holes[0].partId,copied.id+part.id.slice(m.id.length))
const template={name:'T',holes:[{face:'Ichki yuza',x:100,y:100,diameter:3,depth:3}]}
assert.equal(templateHoles(part,template)[0].partId,part.id)
assert.throws(()=>templateHoles(part,template,template.holes))
assert.throws(()=>templateHoles(part,{name:'bad',holes:[{...template.holes[0],depth:part.t+1}]}))
const edge={face:'Chap qirra',x:0,y:100,diameter:5,depth:30}
assert.deepEqual(flipHole(part,flipHole(part,edge,'x'),'x'),edge)
assert(toolsForJob(a).length>0)
const before=partsForModule(m,p).find(q=>q.role==='rail')
m.thickness=18
const after=partsForModule(m,p).find(q=>q.role==='rail')
assert.equal(after.w,before.w-4)
const key=part.id.slice(m.id.length+1)
m.detailSettings={[key]:{grain:'x',machining:[{id:'pocket',kind:'pocket',x:20,y:20,w:50,h:100,depth:4}]}}
const updated=analyze(p),detail=updated.parts.find(q=>q.id===part.id)
assert.equal(detail.grainAxis,'x')
assert.equal(detail.machining[0].depth,4)
assert.equal(machiningError(detail,detail.machining[0]),'')
assert(machiningError(detail,{...detail.machining[0],depth:detail.t}))
const loaded=parseProject(JSON.stringify(p))
assert.deepEqual(loaded.modules[0].detailSettings,m.detailSettings)
const needs=requirements(updated)
const state={rev:0,items:Object.fromEntries(needs.map(n=>[n.key,{quantity:n.qty,minimum:1}])),reservations:{}}
const reserved=reserveInventory(state,needs,p.jobId)
assert(inventoryRows(reserved,needs,'another-job').every(r=>r.available===0))
assert.throws(()=>reserveInventory(reserved,needs,'another-job'))
assert.doesNotThrow(()=>reserveInventory(reserved,needs,p.jobId))
assert.equal(costing(updated,{sale:1000,payments:[{amount:300}]}).balance,700)
assert.throws(()=>costing(updated,{actual:{material:-1}}))
const plan=editCommand('chapdagi shkafni 100 mm kengaytir',p,m)
assert.equal(plan.patch.w,m.w+100)
assert.throws(()=>editCommand('chuqurligini 90000 mm qil',p,m))
assert.doesNotThrow(()=>readiness(p,updated))
m.holes.push({...m.holes[0],depth:99})
assert(readiness(p,analyze(p)).some(i=>i.type==='Qo‘lda presadka'))
p.settings.algorithm='guillotine'
const nested=analyze(p)
assert(nested.sheets.some(s=>s.cuts.length>0))
for(const s of nested.sheets)for(const c of s.cuts){assert(c.x1>=0&&c.y1>=0);assert(c.x2<=s.w+.001&&c.y2<=s.h+.001)}
const tv=catalog.filter(m=>m.tvSpec)
assert.equal(tv.length,10)
for(const t of tv){const module=createModule(t),result=analyze(makeProject(t.name,[module],false));assert(result.parts.length>0);assert(result.parts.every(p=>[p.w,p.h,p.t].every(v=>Number.isFinite(v)&&v>0)))}
console.log(JSON.stringify({passed:true,modules:p.modules.length,parts:updated.parts.length,requirements:needs.length,tools:toolsForJob(updated).length,tvUnits:tv.length}))
