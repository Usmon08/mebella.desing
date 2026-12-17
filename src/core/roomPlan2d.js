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
export function planWalls(shape){return planShapes.find(item=>item.id===shape)?.walls||['A']}
export function wallLength(wall,room,plan={}){
  const defaults={A:room.w,B:room.d,C:room.d,D:room.w,I:Math.min(1800,room.w*.55)};
  return positive(plan.walls?.[wall],defaults[wall]||room.w);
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

