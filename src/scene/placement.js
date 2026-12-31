import {cornerBoxes} from '../core/cornerGeometry.js';
import {partsForModule} from '../core/parametricEngine.js';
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
function extraDetailBoxes(m,stocks){
  if(m.kind==='custom'||(!m.manualParts?.length&&!Object.keys(m.partDimensions||{}).length&&!Object.keys(m.partOffsets||{}).length))return [];
  return partsForModule(m,{},stocks instanceof Map?stocks:null).filter(p=>(p.manualAssembly||p.manualDimensions||p.manualPosition)&&
    (p.x<0||p.y<0||p.z<0||p.x+p.sx>m.w||p.y+p.sy>m.h||p.z+p.sz>m.d))
    .map(p=>({x:p.x,y:p.y,z:p.z,w:p.sx,h:p.sy,d:p.sz}));
}
function footprint(m,f,stocks){
  return [...cornerBoxes(m,stocks),...extraDetailBoxes(m,stocks)].map(b=>rectangle({x:f.x+b.x*f.c+b.z*f.s,z:f.z-b.x*f.s+b.z*f.c,c:f.c,s:f.s},b.w,b.d));
}
function verticalBounds(m,stocks){
  const boxes=extraDetailBoxes(m,stocks),y=Number(m.y)||0;
  return [y+Math.min(0,...boxes.map(b=>b.y)),y+Math.max(m.h,...boxes.map(b=>b.y+b.h))];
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
  const [y,yTop]=verticalBounds(candidate,stocks), label=candidate.name||'Modul';
  const limits=[
    [-Math.min(...xs),'chap devor'],[Math.max(...xs)-roomSize.w,'o‘ng devor'],
    [-Math.min(...zs),'orqa devor'],[Math.max(...zs)-roomSize.d,'old chegara'],
    [-y,'pol'],[yTop-roomSize.h,'shift']
  ];
  for(const [over,side] of limits){
    if(over>epsilon)return {kind:'room',message:label+' xona chegarasidan chiqadi ('+side+', '+Math.round(over)+' mm).'};
  }
  for(const other of modules) {
    if(other.id===candidate.id)continue;
    const [oy,oyTop]=verticalBounds(other,stocks);
    if(Math.min(yTop,oyTop)-Math.max(y,oy)<=epsilon)continue;
    const of=frame(other);
    const crossing=footprint(other,of,stocks).some(b=>pieces.some(a=>intersect(a,b,f,of)));
    if(crossing && !mounted(candidate,other) && !mounted(other,candidate)){
      return {kind:'collision',otherId:other.id,message:label+' va '+(other.name||'modul')+' bir-biriga kirib ketadi.'};
    }
  }
  return null;
}


/**
 * Exact projected moving-solid collisions. Each L cabinet is a union of the two
 * existing corner boxes. The swept separating-axis intervals are continuous in
 * t, so skipping pointer events cannot tunnel through another cabinet.
 */
const tiny=1e-7;
const xyz=['x','y','z'];
const vec=p=>({x:+p.x||0,y:+p.y||0,z:+p.z||0});
const plus=(a,b,t=1)=>Object.fromEntries(xyz.map(k=>[k,a[k]+t*b[k]]));
const minus=(a,b)=>Object.fromEntries(xyz.map(k=>[k,a[k]-b[k]]));
const dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z;
const norm2=v=>dot(v,v);
const at=(m,p)=>({...m,...p});
function solidPieces(m,stocks){
  return footprint(m,frame(m),stocks).map(points=>{
    const bounds=Object.fromEntries(['x','z'].map((k,i)=>[k,[Math.min(...points.map(p=>p[i])),Math.max(...points.map(p=>p[i]))]]));
    bounds.y=verticalBounds(m,stocks);
    return {points,bounds};
  });
}
function sizeOf(room={}){
  return Object.fromEntries(['w','h','d'].map(k=>[k,+room?.[k]>0?+room[k]:defaultRoom[k]]));
}
function wholeBounds(pieces){
  return Object.fromEntries(xyz.map(k=>[k,[Math.min(...pieces.map(p=>p.bounds[k][0])),Math.max(...pieces.map(p=>p.bounds[k][1]))]]));
}
// Return the first instant of positive solid-solid overlap along the translation.
// Every obstacle axis contributes an interval of t in which its projections
// overlap. Separated projections prevent a collision; touching is allowed.
function sweptPair(a,b,fa,fb,v){
  const directions=[
    {x:fa.c,y:0,z:-fa.s},{x:fa.s,y:0,z:fa.c},
    {x:fb.c,y:0,z:-fb.s},{x:fb.s,y:0,z:fb.c},
    {x:0,y:1,z:0}
  ];
  let enter=-Infinity,exit=Infinity,normal=null,initialDepth=Infinity, movingDepth=Infinity;
  const slopes=[];
  for(const n of directions){
    const ra=n.y?a.bounds.y:radiusOn(a.points,n.x,n.z);
    const rb=n.y?b.bounds.y:radiusOn(b.points,n.x,n.z);
    const speed=dot(v,n),lo=rb[0]-ra[1],hi=rb[1]-ra[0];
    const d1=-lo,d2=hi;
    for(const [depth,slope,away] of [[d1,speed,{x:-n.x,y:-n.y,z:-n.z}],[d2,-speed,n]]){
      initialDepth=Math.min(initialDepth,depth);
      if(Math.abs(speed)<tiny)continue;
      if(depth<movingDepth-tiny){movingDepth=depth;slopes.length=0;slopes.push([slope,away]);}
      else if(Math.abs(depth-movingDepth)<=tiny)slopes.push([slope,away]);
    }
    if(Math.abs(speed)<tiny){if(d1<=tiny||d2<=tiny)return null;continue;}
    const near=Math.min(lo/speed,hi/speed),far=Math.max(lo/speed,hi/speed);
    if(near>enter){enter=near;normal={x:-Math.sign(speed)*n.x,y:-Math.sign(speed)*n.y,z:-Math.sign(speed)*n.z};}
    exit=Math.min(exit,far);
    if(enter>=exit-tiny)return null;
  }
  // Imported projects can already overlap. Permit a non-worsening escape,
  // never automatically moving a pre-existing layout.
  if(initialDepth>tiny){
    if(slopes.some(([s])=>s<=tiny))return null;
    return {t:0,normal:slopes[0]?.[1]||normal};
  }
  if(exit<=tiny || enter>=1-tiny || enter>=exit-tiny)return null;
  return {t:Math.max(0,enter),normal};
}
function firstContact(candidate,modules,room,stocks,delta){
  const f=frame(candidate),pieces=solidPieces(candidate,stocks),bounds=wholeBounds(pieces);
  let hit={t:1,normal:null,issue:null};
  function record(t,normal,issue){
    if(t<hit.t-tiny){hit={t:Math.max(0,t),normal,issue};}
  }
  const rs=sizeOf(room),max={x:rs.w,y:rs.h,z:rs.d};
  // A legacy unit outside a wall can move toward the room, but not farther out.
  for(const k of xyz){
    const speed=delta[k];
    if(Math.abs(speed)<tiny)continue;
    const positive=speed>0,dist=positive?max[k]-bounds[k][1]:bounds[k][0];
    const n={x:0,y:0,z:0};n[k]=positive?-1:1;
    record(Math.max(0,dist)/Math.abs(speed),n,{kind:'room',message:'Xona chegarasi'});
  }
  const endpoint=at(candidate,plus(vec(candidate),delta));
  for(const other of modules){
    if(other.id===candidate.id)continue;
    // The existing wall/cabinet mounting relation is an explicit exception.
    if(mounted(candidate,other)||mounted(other,candidate)||mounted(endpoint,other)||mounted(other,endpoint))continue;
    const ob=solidPieces(other,stocks),fb=frame(other),bb=wholeBounds(ob);
    if(xyz.some(k=>Math.max(bounds[k][1],bounds[k][1]+delta[k])<=bb[k][0]+tiny||Math.min(bounds[k][0],bounds[k][0]+delta[k])>=bb[k][1]-tiny))continue;
    for(const a of pieces)for(const b of ob){
      const contact=sweptPair(a,b,f,fb,delta);
      if(contact)record(contact.t,contact.normal,{kind:'collision',otherId:other.id,message:(other.name||'Modul')+' bilan to‘qnashuv'});
    }
  }
  return hit;
}
export function sweepPosition(candidate,modules,room={},stocks,from,to,attachments=[]){
  let position=vec(from),remaining=minus(vec(to),position),issue=null;
  const movingSolids=attachments.map(box=>({...box,offset:minus(vec(box),position)}));
  // Slide along the obstruction normal, then sweep the tangent independently.
  // Three axes / multiple simultaneous walls may need more than one contact.
  for(let i=0;i<6&&norm2(remaining)>tiny*tiny;i++){
    let hit=firstContact(at(candidate,position),modules,room,stocks,remaining);
    for(const solid of movingSolids){
      const next=firstContact(at({...solid,id:candidate.id},plus(position,solid.offset)),modules,room,stocks,remaining);
      if(next.t<hit.t)hit=next;
    }
    position=plus(position,remaining,hit.t);
    if(hit.t>=1-tiny)break;
    issue=hit.issue;
    if(!hit.normal)break;
    remaining=plus(remaining,remaining,-hit.t);
    const into=dot(remaining,hit.normal);
    if(into>=-tiny)break;
    remaining=plus(remaining,hit.normal,-into);
  }
  return {position,issue};
}
export function magneticPosition(candidate,modules,room={},stocks,desired,allowed=['x','z'],threshold=25){
  let position=vec(desired);
  const limit=Math.max(0,Number(threshold)||0),rs=sizeOf(room),max={x:rs.w,y:rs.h,z:rs.d};
  for(const axis of allowed){
    const moving=solidPieces(at(candidate,position),stocks),bounds=wholeBounds(moving),choices=[];
    const consider=(delta,priority=1)=>{if(Math.abs(delta)<=limit+tiny)choices.push({delta,priority});};
    consider(-bounds[axis][0],0);consider(max[axis]-bounds[axis][1],0);
    for(const other of modules){
      if(other.id===candidate.id)continue;
      for(const a of moving)for(const b of solidPieces(other,stocks)){
        if(!xyz.filter(k=>k!==axis).every(k=>a.bounds[k][0]<=b.bounds[k][1]+limit&&a.bounds[k][1]>=b.bounds[k][0]-limit))continue;
        for(const i of [0,1])for(const j of [0,1])consider(b.bounds[axis][i]-a.bounds[axis][j],i===j?2:1);
      }
    }
    choices.sort((a,b)=>Math.abs(a.delta)-Math.abs(b.delta)||a.priority-b.priority);
    const valid=choices.filter((c,i)=>i===0||Math.abs(c.delta-choices[i-1].delta)>tiny).slice(0,12).find(({delta})=>{
      const next={...position,[axis]:position[axis]+delta};
      return !placementIssue(at(candidate,next),modules,room,stocks);
    });
    position[axis]=valid?position[axis]+valid.delta:Math.round(position[axis]/10)*10;
  }
  return position;
}

/** Validate exact editing operations, sharing the drag guard. */
export function placementChangeIssue(before,patch,modules,room={},stocks,checkedPath=false){
  const positionKeys=['x','y','z'],shapeKeys=['w','h','d','rotation','cornerStyle','mirrorX'];
  const moved=positionKeys.some(k=>k in patch&&patch[k]!==before[k]);
  const resized=shapeKeys.some(k=>k in patch&&patch[k]!==before[k]);
  if(!moved&&!resized)return null;
  const after={...before,...patch};
  if(moved&&!resized){
    // Pointer moves were already continuously checked one actual segment at a
    // time. A direct line from start to end could cross a corner even when the
    // real user path went around it. Recheck the endpoint instead; if still
    // recovering a legacy overlap, use the exact escape test as before.
    if(checkedPath&&!placementIssue(after,modules,room,stocks))return null;
    const result=sweepPosition(before,modules,room,stocks,before,after);
    if(xyz.some(k=>Math.abs(result.position[k]-vec(after)[k])>.11))return result.issue||{kind:'collision',message:'Modul yo‘lida to‘siq bor.'};
    return null;
  }
  // An existing imported overlap may not be repaired by force. Allow a changed
  // shape only when it actually clears; a new conflicting shape is rejected.
  return placementIssue(after,modules,room,stocks);
}

/** Search nearby free positions for a newly inserted module; don't place
 * anything if the currently configured room cannot accommodate it. */
export function freeModulePosition(candidate,modules,room={},stocks){
  if(!placementIssue(candidate,modules,room,stocks))return vec(candidate);
  const f=vec(candidate),rs=sizeOf(room),bounds=wholeBounds(solidPieces(candidate,stocks));
  if(bounds.y[0]<-epsilon||bounds.y[1]>rs.h+epsilon)return null;
  const offsets={x:bounds.x.map(v=>v-f.x),z:bounds.z.map(v=>v-f.z)};
  const lo={x:-offsets.x[0],z:-offsets.z[0]},hi={x:rs.w-offsets.x[1],z:rs.d-offsets.z[1]};
  if(hi.x<lo.x-epsilon||hi.z<lo.z-epsilon)return null;
  const xs=new Set([Math.min(hi.x,Math.max(lo.x,f.x)),lo.x,hi.x]);
  const zs=new Set([Math.min(hi.z,Math.max(lo.z,f.z)),lo.z,hi.z]);
  for(const other of modules){
    const y=+other.y||0;
    if(Math.min(bounds.y[1],y+other.h)-Math.max(bounds.y[0],y)<=epsilon)continue;
    for(const q of solidPieces(other,stocks)){
      for(const [k,targets] of [['x',xs],['z',zs]]){
        for(const i of [0,1])for(const j of [0,1]){
          const v=q.bounds[k][i]-offsets[k][j];
          if(v>=lo[k]-tiny&&v<=hi[k]+tiny)targets.add(Math.round(v*100)/100);
        }
      }
    }
  }
  const ordered=(set,k)=>[...set].sort((a,b)=>Math.abs(a-f[k])-Math.abs(b-f[k])).slice(0,40);
  const probes=ordered(xs,'x').flatMap(x=>ordered(zs,'z').map(z=>({x,y:f.y,z})));
  probes.sort((a,b)=>(a.x-f.x)**2+(a.z-f.z)**2-((b.x-f.x)**2+(b.z-f.z)**2));
  for(const pos of probes)if(!placementIssue(at(candidate,pos),modules,room,stocks))return pos;
  return null;
}

/** Preflight an atomic bulk arrangement or addition: unchanged legacy modules
 * are never repaired/moved silently. A newly added or changed solid must fit
 * the complete proposed layout, including all other moved members. */
export function placementSetIssue(before,after,room={},stocks){
  const old=new Map(before.map(m=>[m.id,m]));
  for(const candidate of after){
    const prior=old.get(candidate.id);
    if(prior){
      const same=xyz.every(k=>(+prior[k]||0)===(+candidate[k]||0))
        && Number(prior.h)===Number(candidate.h)&&(+prior.rotation||0)===(+candidate.rotation||0)
        && prior.kind===candidate.kind&&JSON.stringify(cornerBoxes(prior,stocks))===JSON.stringify(cornerBoxes(candidate,stocks));
      if(same)continue;
    }
    const issue=placementIssue(candidate,after,room,stocks);
    if(issue)return {...issue,moduleId:candidate.id};
  }
  return null;
}
