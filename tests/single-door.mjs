import assert from 'node:assert/strict';
import * as T from '../src/scene/vendor/three.module.min.js';
import {catalog,createModule,partsForModule,analyze,materials} from '../src/core/index.js';
import {singleDoorCandidate,storedSingleDoorHingeSide} from '../src/core/doorOpening.js';
import {buildModule,applyMotion} from '../src/scene/module.js';
const project=m=>({name:'Single door regression',modules:[m],settings:{useDowels:true}});
const door=(m)=>partsForModule(m,project(m)).find(p=>p.role==='door');
const cups=(a,id)=>a.holes.filter(h=>h.partId===id&&h.type==='hinge'&&h.diameter===35);
const mounts=a=>a.holes.filter(h=>h.label==='Petlya javob plankasi').map(h=>a.parts.find(p=>p.id===h.partId)?.role);
const material=new T.MeshStandardMaterial();
const surfaces={records:new Map(materials.map(m=>[m.id,m])),flat:()=>material,board:()=>material};
let count=0;
for(const t of catalog) {
  const m=createModule(t);
  const base=partsForModule(m,project(m));
  if(!singleDoorCandidate(m,base))continue;
  for(const side of ['left','right']){
    const a=analyze(project({...m,singleDoorHingeSide:side}));
    const p=a.parts.find(p=>p.role==='door');
    assert.equal(p.hingeSide,side,t.name);
    assert(cups(a,p.id).length===0||cups(a,p.id).every(h=>Math.abs(h.x-(side==='left'?22.5:p.w-22.5))<.02),t.name);
  }
  count++;
}
assert(count>10);
const m=createModule(catalog.find(t=>t.kind==='base'&&t.doors===1));
assert.equal(door(m).hingeSide,'left','legacy projects keep prior hinge');
const a=analyze(project(m));
const b=analyze(project({...m,singleDoorHingeSide:'right'}));
assert.equal(a.parts.find(p=>p.role==='door').id,b.parts.find(p=>p.role==='door').id);
assert(mounts(a).length&&mounts(a).every(role=>role==='left'));
assert(mounts(b).length&&mounts(b).every(role=>role==='right'));
assert.equal(a.hardware.find(h=>h.id==='hinge').qty,b.hardware.find(h=>h.id==='hinge').qty);
assert.deepEqual(cups(a,door(m).id).map(h=>h.y),cups(b,door(m).id).map(h=>h.y));
for(const side of ['left','right']){
 const mod={...m,singleDoorHingeSide:side};
 const model=buildModule(mod,project(mod),surfaces);
 const f=model.fronts.get('door:1'),p=door(mod);
 assert.equal(f.mode,side);
 assert.equal(f.origin.x,p.x+(side==='right'?p.sx:0));
 f.value=1;applyMotion(f);assert.equal(Math.sign(f.pivot.rotation.y),side==='right'?1:-1);
}
const mirror={...m,mirrorX:true};assert.equal(door(mirror).hingeSide,'right');
assert.equal(door({...mirror,singleDoorHingeSide:storedSingleDoorHingeSide(mirror,'left')}).hingeSide,'left');
const two=createModule('mod5');assert.deepEqual(partsForModule({...two,singleDoorHingeSide:'right'},project(two)).filter(p=>p.role==='door').map(p=>p.hingeSide),['left','right']);
for(const t of catalog.filter(t=>t.category==='Antresol'||t.sliding||t.liftType||t.cornerStyle||t.kind==='corner')){
 const special=createModule(t);assert.equal(singleDoorCandidate(special,partsForModule(special,project(special))),undefined,t.name);
}
console.log('PASS',count,'single-leaf catalog templates; left/right cups, mounting plates, hinge quantities, 3D pivot and motion, mirrored/special and paired leaves');
