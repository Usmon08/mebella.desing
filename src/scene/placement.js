// Adapted from the wall and vertical interval checks in gemini-code-1796063946695.html.
// Coordinates are relative to the left rear floor corner. Touching within the
// prototype's millimetre tolerance is an allowed joint between neighboring units.
const epsilon=1;
export const defaultRoom={w:6000,h:2800,d:4000};

function frame(m) {
  const rad=(Number(m.rotation)||0)*Math.PI/180;
  return {x:Number(m.x)||0,z:Number(m.z)||0,c:Math.cos(rad),s:Math.sin(rad)};
}
function rectangle(f,w,d) {
  return [[0,0],[w,0],[w,d],[0,d]].map(([x,z])=>[f.x+x*f.c+z*f.s,f.z-x*f.s+z*f.c]);
}
function localPoint(f,[x,z]){
  x-=f.x;z-=f.z;
  return [x*f.c-z*f.s,x*f.s+z*f.c];
}
function footprint(m,f,stocks){
  if(!['l_bifold','upper_corner'].includes(m.cornerStyle))return [rectangle(f,m.w,m.d)];
  const front=m.doors || m.drawers ? (stocks?.get(m.front)?.thickness || m.thickness || 16) : 0;
  const arm=Math.min(560,Math.min(m.w,m.d-front)*.70)+front;
  return [rectangle(f,m.w,arm),rectangle(f,arm,m.d)];
}
function radiusOn(points,x,z) {
  const values=points.map(p=>p[0]*x+p[1]*z);
  return [Math.min(...values),Math.max(...values)];
}
function intersect(a,b,first,second) {
  for(const [x,z] of [[first.c,-first.s],[first.s,first.c],[second.c,-second.s],[second.s,second.c]]){
    const ra=radiusOn(a,x,z),rb=radiusOn(b,x,z);
    if(Math.min(ra[1],rb[1])-Math.max(ra[0],rb[0])<=epsilon)return false;
  }
  return true;
}

const cabinets=new Set(['base','drawer','sink','wall','open','oven','tall','corner','wardrobe','table']);

// Countertops seat in the upper edge, a separate facade fits the front lip,
// and a built-in oven can occupy its cabinet's designated opening.
function mounted(fixture,host) {
  if(!cabinets.has(host.kind))return false;
  const fy=fixture.y||0,hy=host.y||0;
  if(fixture.kind==='countertop')return fy>=hy+host.h-fixture.h-epsilon && fy<=hy+host.h+epsilon;
  if(!['door','window','builtInOven'].includes(fixture.kind))return false;
  const f=frame(fixture),h=frame(host);
  if(Math.abs(f.c*h.s-f.s*h.c)>.002)return false;
  const pts=rectangle(f,fixture.w,fixture.d).map(p=>localPoint(h,p));
  const xs=pts.map(p=>p[0]),zs=pts.map(p=>p[1]);
  const margin=20+epsilon;
  if(Math.min(...xs)<-margin || Math.max(...xs)>host.w+margin || fy<hy-epsilon || fy+fixture.h>hy+host.h+epsilon)return false;
  if(fixture.kind==='builtInOven'){
    return (host.kind==='oven'||host.hasOven) && Math.min(...zs)>=-margin && Math.max(...zs)<=host.d+50;
  }
  return Math.min(...zs)>=host.d-fixture.d-epsilon && Math.max(...zs)<=host.d+fixture.d+epsilon;
}

export function placementIssue(candidate,modules,room={},stocks) {
  const roomSize=Object.fromEntries(['w','h','d'].map(axis=>[axis,+room?.[axis]>0?+room[axis]:defaultRoom[axis]]));
  const f=frame(candidate),pieces=footprint(candidate,f,stocks);
  const all=pieces.flat(), xs=all.map(p=>p[0]),zs=all.map(p=>p[1]);
  const y=candidate.y||0, label=candidate.name||'Modul';
  const limits=[
    [-Math.min(...xs),'chap devor'],[Math.max(...xs)-roomSize.w,'o‘ng devor'],
    [-Math.min(...zs),'orqa devor'],[Math.max(...zs)-roomSize.d,'old chegara'],
    [-y,'pol'],[y+candidate.h-roomSize.h,'shift']
  ];
  for(const [over,side] of limits){
    if(over>epsilon)return {kind:'room',message:label+' xona chegarasidan chiqadi ('+side+', '+Math.round(over)+' mm).'};
  }
  for(const other of modules) {
    if(other.id===candidate.id)continue;
    const oy=other.y||0;
    if(Math.min(y+candidate.h,oy+other.h)-Math.max(y,oy)<=epsilon)continue;
    const of=frame(other);
    const crossing=footprint(other,of,stocks).some(b=>pieces.some(a=>intersect(a,b,f,of)));
    if(crossing && !mounted(candidate,other) && !mounted(other,candidate)){
      return {kind:'collision',otherId:other.id,message:label+' va '+(other.name||'modul')+' bir-biriga kirib ketadi.'};
    }
  }
  return null;
}

