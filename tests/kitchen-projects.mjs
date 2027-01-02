import assert from 'node:assert/strict'
import {analyze,defaultSettings} from '../src/core/index.js'
import {drillError} from '../src/core/drillEditing.js'
import {placementIssue} from '../src/scene/placement.js'
import {collectionKitchen,kitchenPlanPreview,kitchenProjects,KITCHEN_HEIGHT} from '../src/store/kitchenProjects.js'

assert.equal(kitchenProjects.length,100)
assert.equal(new Set(kitchenProjects.map(p=>p.name)).size,100)
assert.deepEqual(new Set(kitchenProjects.map(p=>p.levels)),new Set([2,3]))
assert.deepEqual(new Set(kitchenProjects.map(p=>p.shape)),new Set(['straight','l','u']))
for(const preset of kitchenProjects){
  const project={...collectionKitchen(preset.name),name:preset.name,settings:{...defaultSettings,algorithm:'panelSaw'}}
  const {room,modules}=project
  assert.equal(room.h,KITCHEN_HEIGHT,preset.name)
  assert.equal(room.w,preset.width,preset.name)
  assert.equal(Math.max(...modules.map(m=>m.y+m.h)),KITCHEN_HEIGHT,preset.name)
  assert.equal(modules.filter(m=>m.kind==='sink').length,1,preset.name)
  assert.equal(modules.filter(m=>m.kind==='oven').length,1,preset.name)
  const rotations=new Set(modules.filter(m=>m.kind==='base'||m.kind==='drawer'||m.kind==='sink').map(m=>m.rotation))
  assert.equal(rotations.has(90),Boolean(preset.leftDepth),preset.name)
  assert.equal(rotations.has(-90),Boolean(preset.rightDepth),preset.name)
  for(const module of modules){
    assert.equal(placementIssue(module,modules,room),null,preset.name+' / '+module.name)
  }
  for(const b of kitchenPlanPreview(preset).blocks){
    assert(b.x>=0&&b.z>=0&&b.x+b.w<=100.001&&b.z+b.d<=100.001,preset.name)
  }
  const a=analyze(project)
  assert.deepEqual(a.unplaced.map(p=>[p.name,p.reason]),[],preset.name)
  const cuts=a.parts.filter(p=>p.role==='worktop').flatMap(p=>p.cutouts||[]).map(c=>c.kind).sort()
  assert.deepEqual(cuts,['hob','sink'],preset.name)
  const parts=new Map(a.parts.map(p=>[p.id,p]))
  for(const hole of a.holes)assert.equal(drillError(parts.get(hole.partId),hole),'',preset.name+' / '+hole.label)
}
assert.notEqual(collectionKitchen(kitchenProjects[0].name).modules[0].id,collectionKitchen(kitchenProjects[0].name).modules[0].id)
for(const template of [kitchenProjects[10],kitchenProjects[34],kitchenProjects[68]]){
  const old=collectionKitchen(template.name),fit=collectionKitchen(template.name,{
    width:template.width+350,depth:old.room.d+250,height:2700,
    leftDepth:template.leftDepth?template.leftDepth+200:0,rightDepth:template.rightDepth?template.rightDepth+200:0,locks:['sink']
  })
  const before=old.modules.find(m=>m.kind==='sink'),after=fit.modules.find(m=>m.kind==='sink')
  assert.equal(after.w,before.w)
  if(after.rotation===0)assert.equal(after.x,before.x)
  else if(after.rotation===90)assert.equal(after.z-after.w,before.z-before.w)
  else assert.equal(after.z,before.z)
  for(const module of fit.modules)assert.equal(placementIssue(module,fit.modules,fit.room),null)
  assert.equal(Math.max(...fit.modules.map(m=>m.y+m.h)),2700)
}
assert.throws(()=>collectionKitchen(kitchenProjects[0].name,{width:1300,depth:2300,height:2700,locks:['sink','oven']}),/joy yetmaydi/)
console.log('PASS 100 editable kitchens: room, widths, height, return runs, placement, worktop cutouts, nesting and drilling')
