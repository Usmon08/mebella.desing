import {edgeDrill,edgeDrillOutline} from './drillGeometry.js';
import {drillError} from './drillEditing.js';

// Circular face drilling and rectangular edge-drill envelopes must remain
// inside the actual physical material and outside all cutout voids.
const eps=1e-6;
const pointOnSegment=(p,a,b)=>{
  const dx=b[0]-a[0],dy=b[1]-a[1],len=dx*dx+dy*dy;
  const u=len?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/len)):0;
  return Math.hypot(p[0]-a[0]-u*dx,p[1]-a[1]-u*dy);
};
const inside=(p,polygon)=>{
  if(polygon.some((a,i)=>pointOnSegment(p,a,polygon[(i+1)%polygon.length])<eps))return true;
  let yes=false;
  for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
    const a=polygon[i],b=polygon[j];
    if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])yes=!yes;
  }
  return yes;
};
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const properCross=(a,b,c,d)=>cross(a,b,c)*cross(a,b,d)<-eps&&cross(c,d,a)*cross(c,d,b)<-eps;
export function drillEdgeClearance(part,hole){
  if(edgeDrill(hole))return Infinity;
  const polygon=part.outline?.length>=3?part.outline:[[0,0],[part.w,0],[part.w,part.h],[0,part.h]];
  return Math.min(...polygon.map((p,i)=>pointOnSegment([hole.x,hole.y],p,polygon[(i+1)%polygon.length])))-hole.diameter/2;
}
export function productionDrillError(part,hole){
 const basic=drillError(part,hole);if(basic)return basic;
 const center=[hole.x,hole.y],r=hole.diameter/2,edge=edgeDrill(hole);
 const shape=edge?edgeDrillOutline(hole):null;
 const validOutline=Array.isArray(part.outline)&&part.outline.length>=3&&part.outline.every(x=>Array.isArray(x)&&x.length===2&&x.every(Number.isFinite));
 if(validOutline){
   const polygon=part.outline;
   if(shape){
     if(shape.some(p=>!inside(p,polygon))||shape.some((a,i)=>polygon.some((b,j)=>properCross(a,shape[(i+1)%4],b,polygon[(j+1)%polygon.length]))))
       return 'Qirra teshigi detalning haqiqiy konturidan chiqadi.';
   }else if(!inside(center,polygon)||polygon.some((a,i)=>pointOnSegment(center,a,polygon[(i+1)%polygon.length])<r-eps))
     return 'Yuza teshigi detalning haqiqiy konturidan chiqadi.';
 }
 for(const cut of part.cutouts||[]){
   if(![cut.x,cut.y,cut.w,cut.h].every(Number.isFinite)||cut.w<=0||cut.h<=0)continue;
   if(shape){
     // Edge drilling is axis-aligned in the part cutting plane.
     const xs=shape.map(p=>p[0]),ys=shape.map(p=>p[1]);
     if(Math.min(Math.max(...xs),cut.x+cut.w)-Math.max(Math.min(...xs),cut.x)>eps&&Math.min(Math.max(...ys),cut.y+cut.h)-Math.max(Math.min(...ys),cut.y)>eps)
       return 'Qirra teshigi kesim/oyna bo‘shlig‘iga chiqadi.';
   }else{
     const cx=Math.max(cut.x,Math.min(center[0],cut.x+cut.w)),cy=Math.max(cut.y,Math.min(center[1],cut.y+cut.h));
     if(Math.hypot(center[0]-cx,center[1]-cy)<r-eps)return 'Yuza teshigi kesim/oyna bo‘shlig‘i bilan kesishadi.';
   }
 }
 return '';
}
