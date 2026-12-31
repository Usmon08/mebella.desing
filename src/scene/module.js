import {withCarcassThickness} from '../core/projectCarcass.js';
import * as T from './vendor/three.module.min.js';
import { isAppliance, partsForModule } from '../core/parametricEngine.js';
import { box, rod, unitBox, v3 } from './surfaces.js';
import { applianceShell, doorFittings, drawerSlides, fixtures, hasFitting, hob, installedFittings, oven, sink, undercarriage } from './fittings.js';
import { updateHingeLink } from './hinges.js';

const CABINET_DOOR_ANGLE = T.MathUtils.degToRad(85);

function contour(path, points, plane) {
  points.forEach(([a,b], index) => path[index?'lineTo':'moveTo'](plane==='zy'?-a:a,plane==='xz'?-b:b));
  path.closePath();
}

function cutGeometry(p, holes) {
  const points = p.outline || [[0,0],[p.w,0],[p.w,p.h],[0,p.h]];
  const shape = new T.Shape();
  contour(shape,points,p.plane);
  for(const hole of holes){
    const {x,y,w,h}=hole;
    const path=new T.Path();
    contour(path,[[x,y],[x,y+h],[x+w,y+h],[x+w,y]],p.plane);
    shape.holes.push(path);
  }
  const g=new T.ExtrudeGeometry(shape,{depth:p.t,steps:1,bevelEnabled:false,curveSegments:1});
  if(p.plane==='xz') g.rotateX(-Math.PI/2);
  if(p.plane==='zy') g.rotateY(Math.PI/2);
  return g;
}

function boardUV(g,p,unit) {
  const coords=g.getAttribute('position'),normals=g.getAttribute('normal'), uv=g.getAttribute('uv');
  const desired=p.grainAxis==='y' ? (p.plane==='xz'?2:1) : p.plane==='zy'?2:0;
  const offset = (p.id || '').split('').reduce((n,c)=>(31*n+c.charCodeAt(0))>>>0,0) % 191;
  const scale = unit ? [p.sx,p.sy,p.sz] : [1,1,1];
  for(let i=0;i<coords.count;i++){
    const values=[coords.getX(i),coords.getY(i),coords.getZ(i)].map((v,j)=>v*scale[j]+(p.textureOrigin?.[j]||0));
    const normal=[Math.abs(normals.getX(i)),Math.abs(normals.getY(i)),Math.abs(normals.getZ(i))];
    const normalAxis=normal.indexOf(Math.max(...normal));
    const inPlane=[0,1,2].filter(axis=>axis!==normalAxis);
    const vAxis=inPlane.includes(desired)?desired:inPlane[1];
    const uAxis=inPlane.find(axis=>axis!==vAxis);
    uv.setXY(i,(values[uAxis]+(p.textureOrigin?0:offset))/470,(values[vAxis]+(p.textureOrigin?0:offset))/1420);
  }
}

function boardCutouts(p) {
  return (p.cutouts||[]).filter(c=>c.w>0&&c.h>0&&c.x>=0&&c.y>=0&&c.x+c.w<=p.w+.01&&c.y+c.h<=p.h+.01);
}

export function addBoardMesh(parent,p,surfaces,holes=boardCutouts(p)) {
  const ops=(p.machining||[]).filter(o=>['x','y','w','h','depth'].every(k=>Number.isFinite(o[k]))&&o.x>=0&&o.y>=0&&o.w>0&&o.h>0&&o.x+o.w<=p.w&&o.y+o.h<=p.h&&o.depth>0&&o.depth<p.t);
  if(ops.length&&!p.outline&&!holes.length){
    // Partition the panel at pocket boundaries. Cells retain their remaining
    // thickness, so grooves are actual recesses, not painted rectangles.
    const xs=[...new Set([0,p.w,...ops.flatMap(o=>[o.x,o.x+o.w])])].sort((a,b)=>a-b);
    const ys=[...new Set([0,p.h,...ops.flatMap(o=>[o.y,o.y+o.h])])].sort((a,b)=>a-b);
    const group=new T.Group();parent.add(group);group.userData.partId=p.id;
    for(let i=0;i<xs.length-1;i++)for(let j=0;j<ys.length-1;j++){
      const x=xs[i],y=ys[j],w=xs[i+1]-x,h=ys[j+1]-y;
      const depth=Math.max(0,...ops.filter(o=>x>=o.x&&y>=o.y&&x+w<=o.x+o.w&&y+h<=o.y+o.h).map(o=>o.depth));
      const t=p.t-depth,q={...p,machining:[],w,h,t,textureOrigin:[p.x+x,p.y+y,p.z]};
      if(p.plane==='xy')Object.assign(q,{x:p.x+x,y:p.y+y,z:p.z,sx:w,sy:h,sz:t});
      else if(p.plane==='xz')Object.assign(q,{x:p.x+x,y:p.y,z:p.z+y,sx:w,sy:t,sz:h});
      else Object.assign(q,{x:p.x,y:p.y+y,z:p.z+x,sx:t,sy:h,sz:w});
      addBoardMesh(group,q,surfaces,[]);
    }
    return group;
  }
  const material=surfaces.board(p.material,p.role);
  const shaped=!!(p.outline || holes.length);
  let mesh;
  if(shaped){
    mesh=new T.Mesh(cutGeometry(p,holes),material);
    mesh.position.set(p.x,p.y,p.z);
    mesh.userData.ownGeometry=true;
    mesh.castShadow=mesh.receiveShadow=true;
    parent.add(mesh);
  }else{
    mesh=box(parent,material,p.x,p.y,p.z,p.sx,p.sy,p.sz);
    if(!mesh)return null;
    if(material.map) {
      mesh.geometry=unitBox.clone();
      mesh.userData.ownGeometry=true;
    }
  }
  if(material.map) boardUV(mesh.geometry,p,!shaped);
  mesh.userData.partId=p.id;
  if(p.memberIds?.length>1)mesh.userData.topMembers=p.memberIds;
  return mesh;
}

// All transforms are defined in module-local mm, so a rotated cabinet carries
// the sliding rails and every moving component along its own axes.
export function applyMotion(f) {
  if(f.foldLeader){
    const value=f.foldLeader.value,t=value*value*(3-2*value);
    f.pivot.position.copy(f.origin);f.pivot.rotation.set(0,t*2*(f.foldLeader.openAngle??CABINET_DOOR_ANGLE),0);return;
  }
  const t=f.value*f.value*(3-2*f.value);
  f.pivot.position.copy(f.origin);
  f.pivot.rotation.set(0,0,0);
  if(f.mode==='drawer') f.pivot.position.z+=t*f.travel;
  if(f.mode==='slide') {
    f.pivot.position.x+=t*f.travel;
    f.pivot.position.z+=f.trackOffset || 0;
  }
  if(f.mode==='left') f.pivot.rotation.y=-t*(f.openAngle ?? 1.82);
  if(f.mode==='right') f.pivot.rotation.y=t*(f.openAngle ?? 1.82);
  if(f.mode==='cornerSide') f.pivot.rotation.y=-t*CABINET_DOOR_ANGLE;
  if(f.mode==='cornerSideMirror') f.pivot.rotation.y=t*CABINET_DOOR_ANGLE;
  if(f.mode==='top') f.pivot.rotation.x=-t*CABINET_DOOR_ANGLE;
  if(f.mode==='bottom') f.pivot.rotation.x=t*1.45;
  if(f.foldFollower){
    f.foldFollower.pivot.position.copy(f.foldFollower.origin);
    f.foldFollower.pivot.rotation.set(0,t*2*(f.openAngle??CABINET_DOOR_ANGLE),0);
  }
  if(f.mode==='carousel')f.pivot.rotation.y=t*Math.PI*.75;
  for(const link of f.hingeLinks||[]) updateHingeLink(link);
  for(const arm of f.arms||[]){
    const end=arm.closed.clone().sub(f.origin).applyQuaternion(f.pivot.quaternion).add(f.pivot.position);
    const dir=end.clone().sub(arm.start);
    const length=dir.length();
    if(!length)continue;
    dir.normalize();
    const outer=Math.min(arm.tubeLength,length*.85);
    arm.tube.position.copy(arm.start).addScaledVector(dir,outer/2);
    arm.tube.scale.y=outer;
    arm.rod.position.copy(arm.start).addScaledVector(dir,(outer+length)/2);
    arm.rod.scale.y=length-outer;
    arm.tube.quaternion.setFromUnitVectors(v3(0,1,0),dir);
    arm.rod.quaternion.copy(arm.tube.quaternion);
  }
}

export function buildModule(mod,project,surfaces,finalRuns=null) {
  mod=withCarcassThickness(mod,project.settings);
  const root=new T.Group();
  root.userData.moduleId=mod.id;
  if(mod.tvSpec){
    const spec=mod.tvSpec,sx=mod.w/spec.w,sy=mod.h/spec.h,sz=mod.d/spec.d;
    for(const c of spec.components){
      if(c.type==='screen'){
        const mesh=new T.Mesh(new T.BoxGeometry(c.w*sx,c.h*sy,c.d*sz),new T.MeshStandardMaterial({color:0x101214,roughness:.18,metalness:.35}));
        mesh.position.copy(v3((c.x+c.w/2)*sx,(c.y+c.h/2)*sy,(c.z+c.d/2)*sz));root.add(mesh);
      }
      if(c.type==='panel'&&c.h>800 || c.type==='cabinet'&&c.lit){
        const levels=c.lit?Array.from({length:5},(_,i)=>c.y+c.h*(i+1)/5-24):[c.y-4,c.y+c.h+4];
        for(const y of levels){const light=new T.Mesh(new T.BoxGeometry(c.w*sx,6,6),new T.MeshStandardMaterial({color:0xffd99b,emissive:0xffc36b,emissiveIntensity:2}));light.position.copy(v3((c.x+c.w/2)*sx,y*sy,(c.z+(c.lit?c.d-20:0))*sz));root.add(light);}
      }
    }
  }
  const fronts=new Map();
  const facades=[];
  const m=fixtures(surfaces);
  const localParts=partsForModule(mod,project,surfaces.records);
  const localTop=localParts.find(p=>p.role==='worktop');
  const parts=finalRuns===null?localParts:[...localParts.filter(p=>!['worktop','plinth'].includes(p.role)),...finalRuns];
  function makeFront(key,label,origin,mode,travel=0,trackOffset=0,openAngle) {
    const pivot=new T.Group();
    root.add(pivot);
    const content=new T.Group();
    content.position.copy(origin).multiplyScalar(-1);
    content.userData.frontKey=key;
    pivot.add(content);
    const f={key,label,pivot,content,origin,mode,travel,trackOffset,openAngle,value:0,target:0};
    fronts.set(key,f);
    applyMotion(f);
    return content;
  }
  if(isAppliance(mod)){
    const finish=mod.kind==='fridge'&&mod.front!=='oak'?surfaces.board(mod.front,'door'):null;
    applianceShell(root,mod,makeFront,m,finish);
    return {root,fronts,facades};
  }
  for(const p of parts.filter(p=>p.role==='door')){
    const i=p.doorIndex, mode=p.plane==='zy'?(mod.mirrorX?'cornerSideMirror':'cornerSide'):p.hingeSide||'left';
    const origin=v3(p.x+(mode==='right'||mode==='cornerSide'?p.sx:0),p.y+(mode==='top'?p.sy:0),p.z+p.sz);
    const lastOdd=mod.doors%2===1 && i===mod.doors-1;
    const right=i%2===0 && !lastOdd;
    const distance=right?Math.min(p.sx,mod.w-p.x-p.sx):-Math.min(p.sx,p.x);
    const track=mode==='slide' && lastOdd && i>0 ? 2*(p.sz+3):0;
    const prefix=mode==='slide'?'Kupe eshigi ':mode==='top'?'Ko‘tarma eshik ':'Eshik ';
    const key='door:'+(i+1);
    makeFront(key,prefix+(i+1),origin,mode,distance,track,CABINET_DOOR_ANGLE);
    if(mode==='top' && hasFitting(mod,'lift',true)) {
      const f=fronts.get(key);
      f.arms=[];
      for(const ax of [p.x+22,p.x+p.sx-22]){
        const start=v3(ax,p.y+p.sy*.43,p.z-Math.min(mod.d*.42,130));
        const closed=v3(ax,p.y+p.sy*.66,p.z-5);
        const tube=rod(root,m.iron,start,closed,6), shaft=rod(root,m.steel,start,closed,3.3);
        f.arms.push({start,closed,tube,rod:shaft,tubeLength:start.distanceTo(closed)*.81});
      }
      applyMotion(f);
    }
  }
  if(mod.folding){
    const ordered=parts.filter(p=>p.role==='door').sort((a,b)=>a.x-b.x);
    for(let i=0;i+1<ordered.length;i+=2){
      const first=fronts.get('door:'+(ordered[i].doorIndex+1));
      const second=fronts.get('door:'+(ordered[i+1].doorIndex+1));
      if(!first||!second)continue;
      first.mode='left';first.origin.x=ordered[i].x;
      second.mode='foldFollower';second.origin.x=ordered[i+1].x;
      first.content.position.copy(first.origin).multiplyScalar(-1);
      second.content.position.copy(second.origin).multiplyScalar(-1);
      second.foldLeader=first;
      first.content.add(second.pivot);
      second.content.userData.frontKey=first.key;
      first.foldFollower=second;
      applyMotion(first);applyMotion(second);
    }
  }
  const drawerIndices=new Set(parts.filter(p=>p.role==='drawerFront' ||
    (mod.facadeStyle==='facadeless' && p.role==='drawerSide')).map(p=>p.drawerIndex));
  for(const i of drawerIndices){
    const members=parts.filter(q=>q.drawerIndex===i);
    const drawerDepth=Math.min(...members.filter(q=>q.role==='drawerSide'||q.role==='drawerBottom').map(q=>q.sz));
    const travel=Math.min(mod.runnerLen || 450, Number.isFinite(drawerDepth)?drawerDepth*.94:mod.d*.82);
    const content=makeFront('drawer:'+(i+1),'Tortma '+(i+1),v3(0,0,0),'drawer',travel);
    if(hasFitting(mod,'slide',true)||hasFitting(mod,'tandem'))drawerSlides(root, content, members, m);
  }
  let hasHob=false;
  for(const p of parts){
    const f=p.doorIndex!=null?fronts.get('door:'+(p.doorIndex+1)):p.drawerIndex!=null?fronts.get('drawer:'+(p.drawerIndex+1)):undefined;
    const parent=f?.content||root;
    const isFacade=p.role==='door' || p.role==='drawerFront';
    const dest=isFacade ? new T.Group() : parent;
    if(isFacade){
      parent.add(dest);
      facades.push(dest);
    }
    const holes=boardCutouts(p);
    addBoardMesh(dest,p,surfaces,holes);
    if(isFacade) {
      const links=doorFittings(dest,root,p,mod,mod.folding?'slide':p.hingeSide,m,parts);
      if(f&&links.length) {
        f.hingeLinks=links;
        applyMotion(f);
      }
    }
    if(p.role==='shelf' && !p.fixed && !p.outline && hasFitting(mod,'shelfpin',true)) {
      for(const x of [p.x+1,p.x+p.sx-1]) for(const z of [p.z+22,p.z+p.sz-29]){
        rod(root,m.rim,v3(x-4,p.y-4,z),v3(x+4,p.y-4,z),3);
      }
    }
    if(p.role==='worktop' && holes.length) {
      const accessories=new T.Group();
      accessories.userData.topMembers=p.memberIds;
      root.add(accessories);
      for(const hole of holes){
        if(hole.kind==='sink'){
          sink(accessories,p.x+hole.x-4,p.y+p.sy,p.z+hole.y-4,hole.w+8,hole.h+8,m);
        }
        if(hole.kind==='hob'){
          hob(accessories,p.x+hole.x-4,p.y+p.sy,p.z+hole.y-4,hole.w+8,hole.h+8,m);
          hasHob=true;
        }
      }
    }
  }
  const hasDevice = mod.hasOven || mod.kind==='oven';
  if(hasDevice) {
    const ovenShelf=parts.find(p=>p.role==='shelf' && p.fixed);
    if(ovenShelf){
      const topHeight=localTop?.sy||0;
      const chassis=mod.h-topHeight-(mod.leg||0);
      const oh=ovenShelf.applianceHeight??Math.min(600,chassis*.7);
      const y=ovenShelf.y+ovenShelf.sy, x=ovenShelf.x;
      const w=ovenShelf.sx, d=mod.d-20;
      const content=makeFront('appliance:oven','Pech eshigi',v3(x,y,mod.d),'bottom');
      oven(root,content,x,y,12,w,oh,d,m);
      if(mod.hasMicrowave){
        const my=y+oh+ovenShelf.sy, mh=(ovenShelf.microwaveHeight??Math.min(390,chassis*.24))-ovenShelf.sy;
        const micro=makeFront('appliance:microwave','Mikroto‘lqinli pech eshigi',v3(x,my,mod.d),'left');
        oven(root,micro,x,my,12,w,mh,d,m,true);
      }
    }
  }
  // An open cooker base can carry its freestanding accessory.
  const ty=localTop ? localTop.y+localTop.sy : mod.h;
  if(mod.kind==='oven' && !hasHob && !localTop) {
    const w=Math.min(555,mod.w*.88),d=Math.min(474,mod.d*.82);
    hob(root,(mod.w-w)/2,ty,(mod.d-d)/2,w,d,m);
  }
  undercarriage(root,mod,m);
  installedFittings(root,mod,parts,m);
  if(mod.cornerMechanism){
    const t=mod.thickness||16,innerW=mod.w-2*t-30,innerD=mod.d-2*t-40;
    const cy=(mod.leg||0)+t+80,cx=mod.w/2,cz=mod.d/2;
    if(mod.cornerMechanism==='carousel'){
      const content=makeFront('mechanism:corner','Burchak karuseli',v3(cx,cy,cz),'carousel');
      const radius=Math.max(20,Math.min(innerW,innerD)/2);
      for(const y of [cy,cy+Math.max(100,(mod.h-cy)*.45)]){
        const tray=new T.Mesh(new T.CylinderGeometry(radius,radius,8,48),m.steel);
        tray.position.set(cx,y,cz);tray.userData.ownGeometry=true;content.add(tray);
      }
      rod(content,m.iron,v3(cx,cy-40,cz),v3(cx,mod.h-60,cz),12);
    }else{
      const content=makeFront('mechanism:corner','Chiqariladigan savat',v3(0,0,0),'drawer',Math.max(100,innerD*.75));
      const w=Math.max(40,innerW*.7),d=Math.max(40,innerD*.75),x=t+15,z=t+20;
      for(const y of [cy,cy+Math.max(100,(mod.h-cy)*.4)]){
        box(content,m.steel,x,y,z,w,5,d);
        for(const px of [x,x+w-4])box(content,m.rim,px,y,z,4,65,d);
        for(const pz of [z,z+d-4])box(content,m.rim,x,y,pz,w,65,4);
      }
    }
  }
  return {root,fronts,facades};
}



