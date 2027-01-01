import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {readSellerModel,insertSellerModel,freshSellerProject} from '../src/core/sellerModelImport.js'
import {makeProject,parseProject,session,editSession,history} from '../src/store/project.ts'
import {createModule,partsForModule,analyze} from '../src/core/index.js'
import {customerSnapshot} from '../src/share/snapshot.js'
import {placementIssue} from '../src/scene/placement.js'
const samples=JSON.parse(readFileSync('tests/fixtures/seller-models.json','utf8'))
for(const data of samples){
 const source=readSellerModel(data)
 const existing=createModule('mod5');existing.x=0;existing.z=100
 const target=makeProject('Existing',[existing],false),before=JSON.stringify(target)
 target.room={w:6000,h:2800,d:4000}
 const stable=structuredClone(target)
 const result=insertSellerModel(data,target)
 assert.equal(result.modules.length,source.modules.length)
 assert.notEqual(result.modules[0].id,source.modules[0].id)
 assert.deepEqual(result.modules.map(m=>[m.w,m.h,m.d,m.drawers]),source.modules.map(m=>[m.w,m.h,m.d,m.drawers]))
 assert.equal(placementIssue(result.modules[0],target.modules,target.room),null)
 assert.deepEqual(target,stable)
 const tab=session(target),updated=editSession(tab,draft=>{draft.materials=result.materials;draft.modules.push(...result.modules)})
 assert.equal(updated.project.jobId,target.jobId);assert.deepEqual(history(updated,false).project,target)
 const reopened=parseProject(JSON.stringify(updated.project))
 assert.equal(reopened.modules.length,2)
 const parts=partsForModule(reopened.modules[1],reopened)
 if(source.modules[0].drawers===4)assert.equal(parts.filter(p=>p.role==='drawerFront').length,4)
 assert.ok(analyze(reopened).parts.length)
 const fresh=freshSellerProject({...data,jobId:target.jobId,customer:'PRIVATE'})
 assert.notEqual(fresh.jobId,target.jobId);assert.notEqual(fresh.modules[0].id,source.modules[0].id)
 assert.equal(fresh.customer,undefined)
}
const raw=customerSnapshot(makeProject('QA',[createModule('mod5')],false)),target=makeProject('Small',[],false)
target.room={w:50,h:50,d:50}
assert.throws(()=>insertSellerModel(raw,target),/bo‘sh joy/)
assert.throws(()=>readSellerModel({...raw,modules:[{...raw.modules[0],w:-5}]}))
const override=makeProject('Different',[],false);override.settings.carcassThickness=18
assert.throws(()=>insertSellerModel(raw,override),/farq qiladi/)
console.log('PASS Seller 3 real sample shapes, insertion, new IDs, no overlap, undo, save/reopen, four fronts, fresh job, invalid/conflicting models')
