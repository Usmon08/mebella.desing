import assert from 'node:assert/strict'
import {makeProjectVersion,versionDifferences,workshopPartStatus,workshopLink,updateWorkshopPart} from '../src/core/projectVersions.js'
const job='00000000-0000-4000-8000-000000000077'
const releaseA='00000000-0000-4000-8000-000000000011'
const releaseB='00000000-0000-4000-8000-000000000012'
const project={jobId:job,modules:[{id:'module1',name:'Shkaf',w:600,h:800,d:500,x:0,y:0,z:0,front:'oak',body:'white'}],settings:{margin:10},name:'Neutral'}
const analysis={totals:{sheetMaterial:5000,total:10000}},parts=[{code:'D-001',dimensions:[600,400,16],material:'oak'}]
const before=makeProjectVersion(project,analysis,parts,'Before',releaseA)
project.modules[0].w=560;analysis.totals.total=9200;parts[0].dimensions[0]=560
const after=makeProjectVersion(project,analysis,parts,'After',releaseB)
assert.equal(before.project.modules[0].w,600)
assert.equal(before.parts[0].dimensions[0],600)
assert.equal(before.estimate.total,10000)
const diff=versionDifferences(before,after)
assert.equal(diff.modules.length,1);assert.equal(diff.modules[0].change,'Eni')
assert.equal(diff.cost.find(r=>r.key==='total').delta,-800)
assert.equal(versionDifferences(before,before).modules.length,0)
assert.deepEqual(versionDifferences(before,before).projectChanges,[])
const release={id:releaseA,number:1,parts:[{code:'D-001'},{code:'D-002'}]}
const updated=updateWorkshopPart(release,{},'D-001','Kesildi',1234)
assert.equal(workshopPartStatus(release,updated,'D-001'),'Kesildi')
assert.equal(workshopPartStatus(release,updated,'D-002'),'Kutilmoqda')
assert.equal(workshopPartStatus({...release,id:releaseB},updated,'D-001'),'Kutilmoqda')
const second=updateWorkshopPart(release,updated,'D-002','Tekshirildi',1235)
assert.equal(workshopPartStatus(release,second,'D-001'),'Kesildi')
assert.equal(workshopPartStatus(release,second,'D-002'),'Tekshirildi')
assert.throws(()=>updateWorkshopPart(release,second,'D-003','Kesildi'))
assert.throws(()=>updateWorkshopPart({...release,parts:[{code:'D-001'},{code:'D-001'}]},second,'D-001','Kesildi'))
assert.throws(()=>updateWorkshopPart(release,second,'D-001','Bogus'))
const url=new URL(workshopLink('https://mebella.vercel.app',releaseA,'D-001'))
assert.deepEqual([...url.searchParams.keys()],['workshop','part'])
assert.equal(url.searchParams.get('workshop'),releaseA)
assert.equal(url.searchParams.get('part'),'D-001')
assert.throws(()=>workshopLink('https://mebella.vercel.app','bad','D-001'))
console.log('PASS immutable draft version snapshot, estimate/module differences, release-specific statuses, QR no account or customer data')
