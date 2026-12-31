import assert from 'node:assert/strict'
import {analyze,createModule,defaultSettings,partsForModule,blankPanelTemplate} from '../src/core/index.js'
import {assemblyTemplate,detailDimensions,normalizeDetailDimensions,normalizeManualParts} from '../src/core/manualAssembly.js'
import {detailMutation} from '../src/core/detailMutation.js'
import {parseWorkshopVoice,thicknessAxis} from '../src/core/voiceWorkshop.js'
import {placementIssue} from '../src/scene/placement.js'
import {customerSnapshot} from '../src/share/snapshot.js'
import {editSession,history,parseProject,makeProject,session} from '../src/store/project.ts'
const m=createModule('mod5'),project=makeProject('Erkin detal QA',[m],false)
let old=partsForModule(m,project)
const ids=old.filter(p=>['xy','xz','zy'].includes(p.plane))
for(const plane of ['xy','xz','zy']){
 const part=ids.find(q=>q.plane===plane);assert.ok(part,plane)
 const patch={sx:part.sx+7,sy:part.sy+5,sz:part.sz+3}
 const a=detailMutation(m,project,{kind:'resize',partId:part.id,patch})
 const changed=a.parts.find(p=>p.id===part.id);assert.ok(changed.manualDimensions)
 for(const k of ['sx','sy','sz'])assert.equal(changed[k],patch[k])
 const axes=plane==='xy'?['sx','sy','sz']:plane==='xz'?['sx','sz','sy']:['sz','sy','sx']
 assert.deepEqual([changed.w,changed.h,changed.t],axes.map(k=>patch[k]))
 assert.deepEqual(a.parts.filter(p=>p.id!==part.id),old.filter(p=>p.id!==part.id))
 assert.deepEqual(partsForModule(m,project),old)
 const reset=detailMutation(a.module,project,{kind:'resize',partId:part.id,patch:null})
 assert.deepEqual(reset.parts,old)
 const duplicate={...structuredClone(a.module),id:'copy-module'}
 assert.equal(partsForModule(duplicate,project).find(p=>p.id==='copy-module/'+part.id.split('/').slice(1).join('/'))[thicknessAxis(part)],patch[thicknessAxis(part)])
 const edited={...project,modules:[a.module]}
 const calculated=analyze(edited);assert.ok(calculated.parts.find(p=>p.id===part.id&&p.t===changed.t))
 assert.ok(calculated.unplaced.some(p=>p.id===part.id),'nonmatching stock cannot silently be cut')
 const material={id:'synthetic-stock',name:'Mos qalinlik',thickness:changed.t,type:'LDSP',w:2800,h:2070,price:250000,grain:false,color:'#fff'}
 const q={...edited,materials:[material]}
 const remat=detailMutation(a.module,q,{kind:'material',partId:part.id,material:material.id})
 assert.equal(remat.parts.find(p=>p.id===part.id).material,material.id)
 assert.equal(analyze({...q,modules:[remat.module]}).unplaced.some(p=>p.id===part.id),false)
 const reopened=parseProject(JSON.stringify({...q,modules:[remat.module]}))
 assert.deepEqual(partsForModule(reopened.modules[0],reopened).find(p=>p.id===part.id),remat.parts.find(p=>p.id===part.id))
 const snap=customerSnapshot({...q,modules:[remat.module]});assert.ok(snap.modules[0].partDimensions);assert.ok(snap.modules[0].partMaterials)
}
const seed=createModule(assemblyTemplate),as=makeProject('Custom assembly',[seed],false)
let result=detailMutation(seed,as,{kind:'append',plane:'zy'}),partId=result.partId
assert.equal(result.parts.length,2);assert.equal(result.module.w,616);assert.equal(result.module.h,600)
let resized=detailMutation(result.module,as,{kind:'resize',partId,patch:{sy:700,sz:520}})
assert.equal(resized.module.h,700);assert.equal(resized.module.d,520)
assert.equal(resized.parts[0].sy,16)
let moved=detailMutation(resized.module,as,{kind:'move',partId,delta:{x:-640}})
assert.equal(moved.module.x,-40);assert.equal(moved.parts.find(p=>p.id===partId).x,0)
assert.equal(moved.parts[0].x,40)
let reopened=parseProject(JSON.stringify({...as,modules:[moved.module]}))
assert.deepEqual(partsForModule(reopened.modules[0],reopened).map(p=>[p.id,p.x,p.y,p.z,p.sx,p.sy,p.sz]),moved.parts.map(p=>[p.id,p.x,p.y,p.z,p.sx,p.sy,p.sz]))
let removed=detailMutation(moved.module,as,{kind:'remove',partId})
assert.equal(removed.parts.length,1)
let again=detailMutation(removed.module,as,{kind:'append',plane:'xy'})
assert.notEqual(again.partId,partId,'deleted ID is not reused')
assert.throws(()=>detailMutation(seed,as,{kind:'remove',partId:seed.id+'/manual1'}))
assert.throws(()=>detailMutation(m,project,{kind:'resize',partId:old[0].id,patch:{sx:0}}))
assert.throws(()=>detailMutation(m,project,{kind:'resize',partId:old[0].id,patch:{sx:Infinity}}))
assert.deepEqual(normalizeDetailDimensions(JSON.parse('{"constructor":{"sx":99},"side1":{"sx":0,"sy":12},"unit0/door1-glass":{"sz":5}}')),{side1:{sy:12},'unit0/door1-glass':{sz:5}})
assert.deepEqual(normalizeManualParts([{key:'manual1',plane:'xy',x:0,y:0,z:0,sx:1,sy:0,sz:16}]),[])
const tab=session(project),resizedTab=editSession(tab,p=>p.modules[0]=detailMutation(p.modules[0],p,{kind:'resize',partId:old[0].id,patch:{sy:500}}).module)
assert.deepEqual(history(resizedTab,false).project,tab.project)
assert.deepEqual(history(history(resizedTab,false),true).project,resizedTab.project)
assert.deepEqual(parseWorkshopVoice("detal enini 650 mm qil"),{kind:'resize',axis:'sx',value:650,relative:0,explicitPart:true})
assert.equal(parseWorkshopVoice('detal bo‘yini yetti yuz millimetr qil').value,700)
assert.equal(parseWorkshopVoice('detal chuqurligini 30 sm qil').value,300)
assert.equal(parseWorkshopVoice('detal 2 ni tanla').index,2)
assert.equal(parseWorkshopVoice('erkin modul yarat').kind,'assembly')
assert.equal(parseWorkshopVoice('yon detal qo‘sh').plane,'zy')
assert.equal(parseWorkshopVoice('detal x 20 mm siljit').relative,true)
assert.equal(parseWorkshopVoice('olti yuz mm pastki shkaf qoʻsh').width,600)
assert.throws(()=>parseWorkshopVoice('hammasini tasodifiy o‘zgartir'))
const panel=createModule(blankPanelTemplate),neighbor={...createModule(blankPanelTemplate),x:650}
const pp=makeProject('Collision QA',[panel,neighbor],false),panelId=partsForModule(panel,pp)[0].id
const extra=detailMutation(panel,pp,{kind:'resize',partId:panelId,patch:{sx:800}}).module
assert.equal(placementIssue(panel,pp.modules,{w:4000,h:3000,d:3000}),null)
assert.equal(placementIssue(extra,pp.modules,{w:4000,h:3000,d:3000}).kind,'collision','protruding manually resized part remains part of module collision')
console.log(JSON.stringify({freeDetail:true,planes:3,customAssembly:true,saveReopen:true,undoRedo:true,voiceParser:true,stockGuard:true}))

for (const d of [1, 80, 120, 500, 1000, 15000]) {
  const standalone = {...createModule(blankPanelTemplate), w:600, h:800, d};
  const saved = parseProject(JSON.stringify(makeProject('Panel thickness QA',[standalone],false)));
  const item = partsForModule(saved.modules[0], saved)[0];
  assert.equal(saved.modules[0].d,d);
  assert.deepEqual([item.w,item.h,item.t,item.sz],[600,800,d,d]);
}
assert.equal(parseWorkshopVoice('detal qalinligini 120 mm qil').value,120);
console.log('Standalone panel thickness: 1–15000 mm, including saved projects');
