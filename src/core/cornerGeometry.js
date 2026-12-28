// L units use their full wall-run dimensions, not the depth of a straight cabinet.
// One rear corner has two orthogonal arms. The clear front thickness is shared
// with the carcass builder and collision/plan drawings.
import {LOWER_CABINET_DEPTH,isLowerCabinet} from './lowerCabinet.js';
import {materials} from './stock.js';
export const isLCorner=m=>['l_bifold','upper_corner'].includes(m.cornerStyle);
export function cornerProfile(m,stock){
  const front=(m.doors||m.drawers) ? (stock?.get(m.front)?.thickness || materials.find(v=>v.id===m.front)?.thickness || m.thickness||16) : 0;
  const depth=m.d;
  const arm=Math.round(Math.min(isLowerCabinet(m)?LOWER_CABINET_DEPTH-front:560,Math.min(m.w,depth)*.70)*100)/100;
  return {depth,arm,front,outerArm:arm+front};
}
export function cornerBoxes(m,stock){
  if(!isLCorner(m))return [{x:0,z:0,w:m.w,d:m.d}];
  const a=cornerProfile(m,stock).outerArm;
  const boxes=[{x:0,z:0,w:m.w,d:a},{x:0,z:a,w:a,d:m.d-a}];
  return m.mirrorX?boxes.map(b=>({...b,x:m.w-b.x-b.w})):boxes;
}
export function moduleOutline(m,stock){
  if(!isLCorner(m))return [[0,0],[m.w,0],[m.w,m.d],[0,m.d]];
  const a=cornerProfile(m,stock).outerArm;
  const polygon=[[0,0],[m.w,0],[m.w,a],[a,a],[a,m.d],[0,m.d]];
  return m.mirrorX?polygon.map(([x,z])=>[m.w-x,z]).reverse():polygon;
}
