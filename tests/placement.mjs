import assert from 'node:assert/strict';
import * as T from '../src/scene/vendor/three.module.min.js';
import {placementIssue,sweepPosition,magneticPosition,freeModulePosition,placementChangeIssue,placementSetIssue} from '../src/scene/placement.js';
import {FurnitureScene} from '../src/scene/index.js';
import {cornerProfile} from '../src/core/cornerGeometry.js';
const room={w:4000,h:2800,d:3000};
const unit={id:'a',name:'A',kind:'base',w:600,h:800,d:500,x:100,y:0,z:100,rotation:0};
const obstacle={...unit,id:'b',name:'B',x:900};
const both=[unit,obstacle];
const sweep=(from,to,modules=both,shape=unit)=>sweepPosition(shape,modules,room,undefined,from,to).position;
assert.equal(sweep(unit,{...unit,x:1900}).x,300,'single large event cannot tunnel');
let slow={...unit};
for(let x=110;x<=1900;x+=10)slow=sweep(slow,{...slow,x});
assert.equal(slow.x,300,'small events stop at same contact');
assert.deepEqual(sweep({...unit,x:300},{...unit,x:1500,z:800}),{x:300,y:0,z:800},'slide along obstacle');
assert.equal(sweep({...unit,x:300},{...unit,x:100}).x,100,'pull away from touching');
assert.equal(sweep({...unit,x:302},{...unit,x:100}).x,100,'escape imported overlap');
assert.equal(sweep({...unit,x:302},{...unit,x:1900}).x,302,'do not worsen imported overlap');
assert.equal(sweep({...unit,y:900},{...unit,y:900,x:1900}).x,1900,'separated height allowed');
assert.equal(sweep(unit,{...unit,x:-1000},[unit]).x,0,'room side blocks');
assert.equal(sweep({...unit,x:-20},{...unit,x:50},[unit]).x,50,'outside room can recover');
assert.equal(magneticPosition(unit,both,room,undefined,{x:283,y:0,z:100}).x,300,'magnet opposing face');
assert.equal(magneticPosition(unit,[unit],room,undefined,{x:3387,y:0,z:2}).x,3400,'magnet far room wall');
assert.equal(magneticPosition(unit,[unit],room,undefined,{x:3387,y:0,z:2}).z,0,'magnet rear wall');
assert.equal(placementChangeIssue(unit,{x:1900},both,room)?.kind,'collision','typed move also cannot tunnel');
let around=sweep(unit,{...unit,z:800});
around=sweep(around,{...around,x:1900});
around=sweep(around,{...around,z:100});
assert.equal(around.x,1900);
assert.equal(placementChangeIssue(unit,around,both,room,undefined,true),null,'already swept around obstacle, endpoint valid');
assert.equal(placementChangeIssue(unit,{x:1000},both,room,undefined,true)?.kind,'collision','scene commit still rejects colliding endpoint');
assert.equal(placementChangeIssue(unit,{w:1000},both,room)?.kind,'collision','typed oversized width blocked');
assert.equal(placementChangeIssue(unit,{w:500},both,room),null,'width shrink accepted');
assert.equal(placementChangeIssue(unit,{rotation:90},both,room)?.kind,'room','rotating across wall blocked');
const free=freeModulePosition({...unit,x:950},both,room);
assert(free&&!placementIssue({...unit,id:'new',...free},both,room),'new module finds free space');
assert.equal(freeModulePosition({...unit,w:5000},both,room),null,'cannot fit oversize insert');
const oldOverlap=[{...unit,x:400},obstacle],unrelated={...unit,id:'new',x:2000};
assert.equal(placementSetIssue(oldOverlap,[...oldOverlap,unrelated],room),null,'adding elsewhere leaves pre-existing overlap untouched');
assert.equal(placementSetIssue(both,[...both,{...unit,id:'new',x:950}],room)?.kind,'collision','reject entire newly added conflicting group');
assert.equal(placementSetIssue(both,[{...unit,x:600},obstacle],room)?.kind,'collision','bulk proposed endpoint collision');
assert.equal(placementSetIssue(both,[{...unit,x:400,z:900},{...obstacle,x:1000,z:900}],room),null,'same-row aligned contact allowed');
const L={...unit,id:'L',cornerStyle:'l_bifold',kind:'corner',w:1200,d:1200,x:1000,z:1000,doors:2};
for(const mirrorX of [false,true]){
 const l={...L,mirrorX},a=cornerProfile(l).outerArm;
 const notchX=l.x+(mirrorX?40:a+20);
 const small={...unit,id:'s',w:50,h:300,d:50,x:notchX,z:2400,y:200};
 const stop=sweep(small,{...small,z:l.z+a+20},[l],small);
 assert.equal(stop.z,l.z+a+20,'L notch entry stays open');
 const armX=l.x+(mirrorX?l.w-80:20),blocked={...small,x:armX};
 assert.equal(sweep(blocked,{...blocked,z:1800},[l],blocked).z,2200,'L arm catches moving part');
}
const rotated={...obstacle,x:1000,z:1000,rotation:45};
const approaching={...unit,x:150,z:900,w:300,d:300};
const result=sweep(approaching,{...approaching,x:2200},[rotated],approaching);
assert(result.x<2200,'rotated obstacle blocks path');
assert.equal(placementIssue({...approaching,...result},[rotated],room),null,'rotated stop remains outside');
const host={...obstacle,kind:'oven',hasOven:true};
const fitted={...unit,id:'oven-fit',kind:'builtInOven',w:500,d:450,h:600,x:host.x+50,y:50,z:host.z+30};
assert.equal(placementIssue(fitted,[host],room),null,'intentional built-in fit allowed');
const front={id:'b:open:0',kind:'panel',name:'Open B',x:700,y:100,z:850,w:25,h:700,d:500,rotation:0};
const frontMove={...unit,x:0,z:1000,w:200,d:200};
assert.equal(sweep(frontMove,{...frontMove,x:1500},[front],frontMove).x,500,'open front additional obstacle');
const attachment={...front,id:'a:own-front',x:unit.x+250,z:900};
const other={...obstacle,z:850,d:500};
assert(sweepPosition(unit,[other],room,undefined,unit,{...unit,x:2200},[attachment]).position.x<2200,'own open front also hits neighboring body');
// Real Three.js board transform contributes the actual opened panel solid.
const frontRoot=new T.Group();frontRoot.position.set(700,100,850);frontRoot.rotation.y=Math.PI/4;
const board=new T.Mesh(new T.BoxGeometry(25,700,500));board.userData.partId='leaf';frontRoot.add(board);
const sceneStub=Object.create(FurnitureScene.prototype);
const opened=sceneStub.openFrontSolids({mod:obstacle,fronts:new Map([['leaf',{value:1,content:frontRoot}]])});
assert.equal(opened.length,1);assert(Math.abs(opened[0].rotation-45)<1e-6);assert(Math.abs(opened[0].w-25)<1e-6);assert(Math.abs(opened[0].d-500)<1e-6);
// Run the released scene pointer path itself with real vectors, deterministic
// rays and no WebGL/browser. The model only commits at pointer end, once.
function fakeScene(snap){
 const instance=Object.create(FurnitureScene.prototype),entry={mod:unit,root:{position:new T.Vector3(unit.x,unit.y,unit.z)},fronts:new Map()},fixed={mod:obstacle,root:{position:new T.Vector3(obstacle.x,obstacle.y,obstacle.z)},fronts:new Map()};
 const commits=[],notices=[];
 Object.assign(instance,{entries:new Map([['a',entry],['b',fixed]]),options:{snap,snapThreshold:25},roomConfig:room,view:'3d',gesture:{id:1,x:0,y:0,lastX:0,lastY:0,moved:false,mode:'move',hit:{id:'a'},anchor:new T.Vector3(),original:entry.root.position.clone()},
 ray:{ray:{intersectPlane:()=>new T.Vector3(1800,0,0)}},setRay:()=>{},invalidate:()=>{},setTool:()=>{},renderer:{domElement:{hasPointerCapture:()=>false}},callbacks:{onTransform:(id,patch)=>commits.push([id,patch]),onNotice:message=>notices.push(message)}});
 instance.pointerMove({pointerId:1,clientX:250,clientY:10});
 assert.equal(entry.root.position.x,300);
 assert.deepEqual(commits,[]);
 instance.pointerEnd({pointerId:1});
 assert.deepEqual(commits,[['a',{x:300,y:0,z:100}]]);
 assert.equal(notices.length,1);
 // cancelling clears transient position and never commits a second undo step
 instance.gesture={id:2,moved:true,mode:'move',hit:{id:'a'},original:new T.Vector3(100,0,100)};
 instance.pointerEnd({pointerId:2},true);
 assert.equal(entry.root.position.x,100);
 assert.equal(commits.length,1);
}
fakeScene(false);fakeScene(true);
console.log('PASS continuous placement: slow/fast drag, exact contact, slide/escape, magnetic walls/cabinets, no tunneling, vertical/rotated/L-notch/mounted/open-front exceptions, exact edits, insert and pointer commit/cancel.');
