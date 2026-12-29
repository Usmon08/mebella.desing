import assert from 'node:assert/strict'
import {createModule,analyze} from '../src/core/index.js'
import {productionReview} from '../src/core/productionReview.js'
import {productionDrillError} from '../src/core/productionChecks.js'
import {hardwareRecommendations} from '../src/core/hardwareRecommendations.js'
import {readiness} from '../src/core/workshopPro.js'
import {offcutSavings} from '../src/core/offcutSavings.js'

const project=(modules:any[],settings={})=>({name:'Neutral fixture',room:{w:6000,d:4000,h:3000},modules,settings:{algorithm:'panelSaw',...settings}})
const hole={x:22.5,y:100,diameter:35,depth:12.5,face:'Ichki yuza'}
const front={w:300,h:500,t:18,cutouts:[{kind:'glass',x:32,y:32,w:236,h:436}]}
assert.match(productionDrillError(front,hole),/oyna/)
assert.equal(productionDrillError({...front,cutouts:[]},hole),'')
assert.match(productionDrillError({w:600,h:600,t:18,outline:[[0,0],[600,0],[600,200],[200,200],[200,600],[0,600]]},{...hole,x:400,y:400}),/kontur/)
assert.match(productionDrillError({w:300,h:500,t:18,cutouts:front.cutouts},{x:0,y:100,diameter:5,depth:50,face:'Chap qirra'}),/bo‘shlig‘iga/)
const a=createModule('mbl-01'),obstacle=createModule('blank-panel')
Object.assign(obstacle,{x:50,y:180,z:650,w:120,h:700,d:40})
let p=project([a,obstacle]),analysis=analyze(p)
assert(productionReview(p,analysis).some(i=>i.type==='Eshikning ochilishi'&&i.partId?.startsWith(a.id+'/')))
assert.equal(hardwareRecommendations(a,analysis).find(r=>r.kind==='hinge')?.items.length,2)
for(const side of ['left','right']){
 const unit=createModule('mbl-01'),testObstacle=createModule('blank-panel')
 unit.singleDoorHingeSide=side
 Object.assign(testObstacle,{x:side==='left'?40:210,y:180,z:650,w:40,h:700,d:40})
 const job=project([unit,testObstacle])
 assert(productionReview(job,analyze(job)).some(i=>i.type==='Eshikning ochilishi'&&i.moduleId===unit.id))
 const clear=project([unit])
 assert(!productionReview(clear,analyze(clear)).some(i=>i.type==='Eshikning ochilishi'))
}
for(const id of ['mbl-22','mbl-23','mbl-24'])for(const mirrorX of [false,true]){
 const corner=createModule(id);Object.assign(corner,{mirrorX,x:150,z:150})
 const job=project([corner])
 assert(!productionReview(job,analyze(job)).some(i=>i.type==='Eshikning ochilishi'))
}
// Lift-up doors are conservatively sampled in all dimensions; use a low
// room limit so the pivot's finite thickness reaches beyond the ceiling.
const lift=createModule('mod33');lift.x=200
const liftJob=project([lift]);liftJob.room.h=lift.y+lift.h-1
assert(productionReview(liftJob,analyze(liftJob)).some(i=>i.type==='Eshik mexanizmi'))

const generated=analysis.holes.find(h=>h.moduleId===a.id&&h.type==='hinge'&&h.diameter===35)!
a.drillOverrides=[{key:generated.editKey,x:250}]
assert(analyze(p).holes.some(h=>h.editKey===generated.editKey&&h.edited))
a.w=160
analysis=analyze(p)
assert(readiness(p,analysis).some(i=>i.type==='Presadka tahriri'&&i.severity==='error'))
const badPart=analysis.parts.find(v=>v.id===generated.partId)!
a.holes=[{id:'manual-1',partId:badPart.id,x:999,y:90,diameter:5,depth:6,face:'Ichki yuza'}]
assert(readiness(p,analyze(p)).some(i=>i.type==='Qo‘lda presadka'&&i.severity==='error'))
let issueCount=0,profileIssueCount=0
for(let i=1;i<=10;i++){
 const module=createModule('tv-reference-'+String(i).padStart(2,'0')),job=project([module]),result=analyze(job)
 const issues=readiness(job,result)
 if(issues.some(i=>i.type==='Presadka'&&/oyna/.test(i.message)))issueCount++
 if(issues.some(i=>i.type==='Presadka'&&/oyna|kontur/.test(i.message))){
   profileIssueCount++;assert(hardwareRecommendations(module,result).some(r=>r.kind==='hinge'&&r.status==='blocked'))
 }
}
assert.equal(issueCount,4);assert.equal(profileIssueCount,7)
const drawer=createModule('mod10')
let drawerAnalysis=analyze(project([drawer]))
assert(hardwareRecommendations(drawer,drawerAnalysis).some(r=>r.kind==='drawer'&&r.status!=='blocked'&&r.items.some(i=>i.id==='slide')))
drawer.d=350
drawerAnalysis=analyze(project([drawer]))
assert(hardwareRecommendations(drawer,drawerAnalysis).some(r=>r.kind==='drawer'&&r.status==='blocked'&&r.items.length===0))

const blank=createModule('blank-panel');Object.assign(blank,{front:'oak',w:600,h:600,d:16})
const offcut={id:'neutral-offcut',material:'oak',t:16,w:900,h:900}
let cutAnalysis=analyze(project([blank]),[offcut]),before=JSON.stringify(cutAnalysis)
let savings=offcutSavings(cutAnalysis)
assert.equal(savings.complete,true);assert.equal(savings.offcuts,1);assert.equal(savings.newWith,0);assert.equal(savings.newWithout,1)
assert.equal(savings.reusedArea,.36);assert(savings.stockWithout>savings.stockWith);assert.equal(savings.chargeWith,cutAnalysis.totals.sheetMaterial)
assert.equal(JSON.stringify(cutAnalysis),before);assert.equal(offcut.w,900)
cutAnalysis=analyze(project([blank],{sawMaterialBilling:'netArea'}),[offcut]);savings=offcutSavings(cutAnalysis)
assert(savings.complete&&savings.chargeWithout<=savings.stockWithout)
blank.w=800;blank.h=800
cutAnalysis=analyze(project([blank],{sheetW:700,sheetH:700}),[{...offcut,w:1000,h:1000}])
assert.equal(cutAnalysis.unplaced.length,0);assert.equal(offcutSavings(cutAnalysis).complete,false)
const noCut=analyze(project([blank]));savings=offcutSavings(noCut)
assert(savings.complete&&savings.stockWithout===savings.stockWith)
console.log(JSON.stringify({manufacturing:'PASS',glassCollisionTemplates:issueCount,offcutSavings:true,overrideDetection:true,hardwareRecommendation:true}))
