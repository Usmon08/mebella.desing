import assert from 'node:assert/strict';
import {catalog,createModule,analyze,defaultSettings} from '../src/core/index.js';
import {cornerProfile,cornerBoxes,moduleOutline} from '../src/core/cornerGeometry.js';
import {placementIssue} from '../src/scene/placement.js';
import {roomPlanInsights} from '../src/core/roomPlanInsights.js';
import {drillError} from '../src/core/drillEditing.js';
import {edgeSegments} from '../src/core/edgebandEngine.js';
import {gibProject} from '../src/views/gibProject.js';
const overlap=(a,b)=>Math.min(a.x+a.sx,b.x+b.sx)-Math.max(a.x,b.x)>.01&&Math.min(a.z+a.sz,b.z+b.sz)-Math.max(a.z,b.z)>.01;
const room={w:6000,h:3000,d:5000};
const area=poly=>Math.abs(poly.reduce((s,[x,z],i)=>{const [xx,zz]=poly[(i+1)%poly.length];return s+x*zz-z*xx},0))/2;
for(const def of catalog.filter(t=>['l_bifold','upper_corner'].includes(t.cornerStyle))) {
 assert.equal(def.d,def.w,def.name+' default should preserve both wall runs');
 for(const mirrorX of [false,true]) {
  const m={...createModule(def),mirrorX},p={name:'L regression',modules:[m],settings:defaultSettings,room,customCatalog:[]};
  const a=analyze(p), profile=cornerProfile(m), boxes=cornerBoxes(m), poly=moduleOutline(m);
  assert.equal(a.unplaced.length,0,def.name);
  assert(Math.abs(area(poly)-boxes.reduce((s,b)=>s+b.w*b.d,0))<0.001);
  if(m.y<1000)assert(Math.abs(roomPlanInsights(p).occupied-area(poly)/1e6)<.00001);
  const scratch={id:'scratch',kind:'panel',w:40,d:40,h:60,y:m.y+200,x:m.x+(mirrorX?20:profile.outerArm+20),z:m.z+profile.outerArm+20};
  assert.equal(placementIssue(scratch,[m],room),null,def.name+' empty notch must stay unoccupied');
  scratch.x=m.x+20;scratch.z=m.z+20;
  assert.equal(placementIssue(scratch,[m],room)?.kind,'collision');
  const doors=a.parts.filter(p=>p.role==='door');
  if(doors.length===2)assert(!overlap(doors[0],doors[1]),'closed doors overlap');
  for(const deck of a.parts.filter(p=>p.outline&&['top','bottom','shelf'].includes(p.role))) {
   assert.equal(deck.outline.length,6);
   assert(deck.outline.every(([x,y])=>x>=-.001&&y>=-.001&&x<=deck.w+.001&&y<=deck.h+.001));
   assert.equal(new Set(deck.outlineEdgeKeys).size,6);
   assert(edgeSegments(deck).filter(x=>x.side.startsWith('inner')).every(x=>x.length>0 && Number.isFinite(x.length)));
  }
  for(const hole of a.holes)assert.equal(drillError(a.parts.find(p=>p.id===hole.partId),hole),'',def.name+' '+hole.label);
  const host=a.parts.find(p=>['left','right'].includes(p.role)&&p.plane==='xy');
  if(doors.length===2)assert(a.holes.some(h=>h.partId===host.id&&h.label.includes('javob plankasi')));
  if(def.cornerStyle==='l_bifold'){
   const tops=a.parts.filter(p=>p.role==='worktop');assert.equal(tops.length,2);assert(!overlap(tops[0],tops[1]));
   const rails=a.parts.filter(p=>p.role==='rail');assert.equal(rails.length,4);
   for(const [i,r] of rails.entries())for(const q of rails.slice(i+1))assert(!overlap(r,q));
  }
  assert(gibProject(p,a).includes('XNC'));
 }
}
console.log('PASS 5 L templates × 2 orientations: footprint, 2D occupied area, notch collisions, carcass, closed door clearance, contours, drilling, worktop joints, GibLab XML');
