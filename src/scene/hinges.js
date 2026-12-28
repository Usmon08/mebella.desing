import * as T from './vendor/three.module.min.js';
import { hingeStations } from '../core/drillingEngine.js';
import { box, rod, v3 } from './surfaces.js';

function roundedPlate(width, height, radius) {
  const x = -width / 2, y = -height / 2, r = radius;
  const shape = new T.Shape();
  shape.moveTo(x + r, y);
  shape.lineTo(x + width - r, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + r);
  shape.lineTo(x + width, y + height - r);
  shape.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  shape.lineTo(x + r, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
  return shape;
}

function mesh(parent, geometry, material) {
  const result = new T.Mesh(geometry, material);
  result.userData.ownGeometry = true;
  parent.add(result);
  return result;
}

function plate(parent, metal, width, height, depth, holes = [], radius = 4) {
  const shape = roundedPlate(width, height, radius);
  for (const [x,y,r] of holes) {
    const hole = new T.Path();
    hole.absarc(x,y,r,0,Math.PI * 2,true);
    shape.holes.push(hole);
  }
  return mesh(parent,new T.ExtrudeGeometry(shape,{
    depth, bevelEnabled:true, bevelThickness:.55, bevelSize:.55, bevelSegments:1, curveSegments:6
  }),metal);
}

function screw(parent, m, x, y, z, radius) {
  rod(parent,m.hingeSteel,v3(x,y,z),v3(x,y,z+1.45),radius);
  box(parent,m.hingeDark,x-radius*.53,y-.45,z+1.46,radius*1.06,.9,.16);
  box(parent,m.hingeDark,x-.45,y-radius*.53,z+1.46,.9,radius*1.06,.16);
}

function cupModel(cup, m) {
  plate(cup,m.hingeSteel,40,64,3.5,[[0,0,16.4],[9.5,-24,2.7],[9.5,24,2.7]],5);
  const bowl = new T.LatheGeometry([
    [0,.17],[12,.17],[14.2,.55],[15.5,2.6],[16.5,4.02],[17.5,4.02],[17.5,.2]
  ].reverse().map(([r,z])=>new T.Vector2(r,z)),24);
  bowl.rotateX(Math.PI/2);
  mesh(cup,bowl,m.hingeShade);
  for (const y of [-24,24]) screw(cup,m,9.5,y,3.6,3.3);
  for (const y of [-10,7.7]) box(cup,m.hingeSteel,7,y,1.1,12,2.3,7.2);
  rod(cup,m.hingeShade,v3(14,-10.5,7),v3(14,10.5,7),2.5);
}

function mountModel(mount, m) {
  plate(mount,m.hingeSteel,32,43,2.5,[[0,-16,3.5],[0,16,3.5]],5);
  for (const y of [-16,16]) screw(mount,m,0,y,2.6,4.4);
  const arm = plate(mount,m.hingeShade,47,18,4.3,[],3);
  arm.position.set(0,0,2.65);
  const cover = plate(mount,m.hingeSteel,42,15,2.65,[[-16,0,2.25]],3);
  cover.position.set(-1,0,7.25);
  screw(mount,m,5,0,9.96,3.05);
  const release = plate(mount,m.hingeDark,7,10,1.3,[],2);
  release.position.set(-22,0,6.15);
  box(mount,m.hingeSteel,-25,-4,7.85,4,8,.7);
}

function mountPlacement(door, parts, sideways, right, top, station) {
  if (top) {
    const host = parts.find(part=>part.role==='top' && part.plane==='xz');
    if (!host) return;
    return {position:v3(door.x+station,host.y,door.z-37),forward:v3(0,0,1),normal:v3(0,-1,0)};
  }
  const y = door.y+station;
  if (sideways) {
    const host = parts.find(part=>['left','right'].includes(part.role) && part.plane==='xy');
    if (!host) return;
    const mirrored=host.role==='right';
    return {position:v3(mirrored?door.x+door.sx+37:door.x-37,y,host.z),forward:v3(mirrored?-1:1,0,0),normal:v3(0,0,-1)};
  }
  const pivotX = door.x+(right ? door.sx : 0);
  const hosts = parts.filter(part=>['left','right','partition'].includes(part.role) && part.plane==='zy');
  const host = hosts.sort((a,b)=>Math.abs(a.x+a.sx/2-pivotX)-Math.abs(b.x+b.sx/2-pivotX))[0];
  if (!host) return;
  return {position:v3(host.x+(right ? 0 : host.sx),y,door.z-37),forward:v3(0,0,1),normal:v3(right ? -1 : 1,0,0)};
}

export function concealedHinges(surface, frame, door, parts, m) {
  const sideways = door.plane==='zy', top = door.hingeSide==='top';
  const mirrorSide=sideways&&parts.some(part=>part.role==='right'&&part.plane==='xy');
  const right = (door.hingeSide==='right')!==(sideways&&!mirrorSide);
  const thickness = sideways ? door.sx : door.sz;
  const links = [];
  if ((top ? door.h : door.w)<44) return links;
  for (const station of hingeStations(top ? door.w : door.h)) {
    const cup = new T.Group();
    cup.name='Petlya kosachasi';
    cup.position.set(top?station:right?door.w-22.5:22.5,top?door.h-22.5:station,-thickness-.3);
    cup.rotation.set(Math.PI,0,top?Math.PI/2:right?0:Math.PI,'ZYX');
    surface.add(cup);
    cupModel(cup,m);

    const placement=mountPlacement(door,parts,sideways,right,top,station);
    if(!placement) {
      const freeArm=plate(cup,m.hingeSteel,26,14,4,[],3);
      freeArm.position.set(23,0,4.6);
      continue;
    }
    const {position,forward,normal}=placement;
    const mount=new T.Group();
    const pinAxis=new T.Vector3().crossVectors(normal,forward);
    mount.name='Petlya javob plankasi';
    mount.position.copy(position).addScaledVector(normal,.45);
    mount.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(forward,pinAxis,normal));
    frame.add(mount);
    mountModel(mount,m);
    const start=mount.position.clone().addScaledVector(forward,20).addScaledVector(normal,8);
    const arm=new T.Group();
    arm.name='Petlya bo‘g‘ini';
    frame.add(arm);
    for(const y of [-6.4,4.7]) box(arm,m.hingeSteel,0,y,-2,1,1.7,4.6);
    box(arm,m.hingeShade,.18,-4.7,1.7,.64,9.4,1.8);
    rod(frame,m.hingeSteel,start.clone().addScaledVector(pinAxis,-7),start.clone().addScaledVector(pinAxis,7),2.7);
    links.push({frame,cup,start,pinAxis,arm});
  }
  return links;
}

export function updateHingeLink({frame,cup,start,pinAxis,arm}) {
  const end = frame.worldToLocal(cup.localToWorld(v3(14,0,7)));
  const line = end.sub(start);
  const distance = line.length();
  if(distance<.05){arm.visible=false;return;}
  arm.visible=true;
  const forward=line.divideScalar(distance);
  const normal=new T.Vector3().crossVectors(forward,pinAxis).normalize();
  const across=new T.Vector3().crossVectors(normal,forward);
  arm.position.copy(start);
  arm.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(forward,across,normal));
  arm.scale.x=distance;
}
