export const planShapes=[
  {id:'straight',name:'To‘g‘ri',mark:'━',walls:['A']},
  {id:'left',name:'Г chap',mark:'┏',walls:['A','B']},
  {id:'right',name:'Г o‘ng',mark:'┓',walls:['A','C']},
  {id:'u',name:'П shakl',mark:'╥',walls:['A','B','C']},
  {id:'parallel',name:'2 qator',mark:'☰',walls:['A','D']},
  {id:'island',name:'Orol bilan',mark:'≡',walls:['A','I']},
];
export const wallNames={A:'A — asosiy devor',B:'B — chap devor',C:'C — o‘ng devor',D:'D — qarshi devor',I:'I — orol eni'};
export function positive(value,fallback){const n=Number(value);return Number.isFinite(n)&&n>0?n:fallback}
export function measuredSides(room,plan={}){
  const saved=plan.roomSides||{};
  const A=positive(saved.A,positive(room.w,6000)),B=positive(saved.B,positive(plan.walls?.B,positive(room.d,4000)));
  const C=positive(saved.C,positive(plan.walls?.C,positive(room.d,4000))),D=positive(saved.D,positive(plan.walls?.D,positive(room.w,6000)));
  const diagonal=positive(saved.diagonal,Math.hypot((A+D)/2,(B+C)/2));
  return {A,B,C,D,diagonal};
}
export function roomPlanGeometry(room,plan={}){
  const sides=measuredSides(room,plan),{A,B,C,D,diagonal:e}=sides;
  if([A,B,C,D,e].some(v=>!Number.isFinite(v)||v<=0))return {error:'O‘lchamlar musbat bo‘lishi kerak.',sides};
  // The diagonal separates the quadrilateral into two triangles: A/C/e and B/D/e.
  const min=Math.max(Math.abs(A-C),Math.abs(B-D));
  const max=Math.min(A+C,B+D);
  if(e<=min+.1||e>=max-.1)return {error:`Diagonal ${Math.round(min)}–${Math.round(max)} mm oralig‘ida bo‘lishi kerak.`,sides};
  const p0={x:0,z:0},p1={x:A,z:0};
  const x2=(e*e+A*A-C*C)/(2*A),z2=Math.sqrt(Math.max(0,e*e-x2*x2));
  if(!Number.isFinite(z2))return {error:'O‘lchovlardan xona konturini chizib bo‘lmadi.',sides};
  const p2={x:x2,z:z2};
  const along=(B*B+e*e-D*D)/(2*e),perp=Math.sqrt(Math.max(0,B*B-along*along));
  const ux=x2/e,uz=z2/e,p3={x:along*ux-perp*uz,z:along*uz+perp*ux};
  const points=[p0,p1,p2,p3];
  const angles=points.map((p,i)=>{
    const prev=points[(i+3)%4],next=points[(i+1)%4];
    const ax=prev.x-p.x,az=prev.z-p.z,bx=next.x-p.x,bz=next.z-p.z;
    const cosine=(ax*bx+az*bz)/(Math.hypot(ax,az)*Math.hypot(bx,bz));
    return Math.acos(Math.max(-1,Math.min(1,cosine)))*180/Math.PI;
  });
  return {sides,points,angles,skew:Math.max(...angles.map(a=>Math.abs(a-90))),otherDiagonal:Math.hypot(p1.x-p3.x,p1.z-p3.z),error:''};
}
export function planWalls(shape){return planShapes.find(item=>item.id===shape)?.walls||['A']}
export function wallLength(wall,room,plan={}){
  const sides=measuredSides(room,plan);
  return wall==='I'?positive(plan.walls?.I,Math.min(1800,room.w*.55)):sides[wall]||room.w;
}
export function obstacleBox(obstacle,room={w:6000,d:4000}){
  const {wall,offset=0,width=100,depth=40,y=0,h=100}=obstacle;
  if(!wall)return obstacle;
  const span=positive(width,100),thick=positive(depth,40),at=Math.max(0,Number(offset)||0);
  if(wall==='A')return {...obstacle,x:at,z:0,w:span,d:thick,y:+y||0,h:+h||100};
  if(wall==='B')return {...obstacle,x:0,z:at,w:thick,d:span,y:+y||0,h:+h||100};
  if(wall==='C')return {...obstacle,x:room.w-thick,z:at,w:thick,d:span,y:+y||0,h:+h||100};
  if(wall==='D')return {...obstacle,x:at,z:room.d-thick,w:span,d:thick,y:+y||0,h:+h||100};
  return obstacle;
}
export function planSegments(room,plan={}){
  const active=planWalls(plan.shape),w=positive(room.w,3600),d=positive(room.d,3000);
  const lengths=Object.fromEntries(active.map(key=>[key,wallLength(key,room,plan)]));
  const segments=[];
  if(active.includes('A'))segments.push({wall:'A',x1:0,z1:0,x2:Math.min(w,lengths.A),z2:0,length:lengths.A});
  if(active.includes('B'))segments.push({wall:'B',x1:0,z1:0,x2:0,z2:Math.min(d,lengths.B),length:lengths.B});
  if(active.includes('C'))segments.push({wall:'C',x1:w,z1:0,x2:w,z2:Math.min(d,lengths.C),length:lengths.C});
  if(active.includes('D'))segments.push({wall:'D',x1:0,z1:d,x2:Math.min(w,lengths.D),z2:d,length:lengths.D});
  return segments;
}
export function validatePlanFeature(feature,room,plan){
  const active=planWalls(plan.shape);
  if(!active.includes(feature.wall)||feature.wall==='I')return 'Devorni tanlang.';
  const length=wallLength(feature.wall,room,plan);
  if(!Number.isFinite(feature.offset)||feature.offset<0||!Number.isFinite(feature.width)||feature.width<=0||feature.offset+feature.width>length)return 'Buyum devor chegarasidan chiqadi.';
  if(!Number.isFinite(feature.y)||feature.y<0||!Number.isFinite(feature.h)||feature.h<=0||feature.y+feature.h>room.h)return 'Buyum balandligi shift chegarasidan chiqadi.';
  return '';
}

