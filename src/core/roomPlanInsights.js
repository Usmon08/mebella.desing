import {moduleOutline,cornerBoxes} from './cornerGeometry.js';
import {obstacleBox,roomPlanGeometry,validatePlanFeature} from './roomPlan2d.js';
const floorModule=m=>m.kind!=='countertop' && Number(m.y||0)<1000 && Number(m.w)>0 && Number(m.d)>0;
const inside=(point,polygon)=>{
  let hit=false;
  for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
    const a=polygon[i],b=polygon[j];
    const dx=b.x-a.x,dz=b.z-a.z,t=((point.x-a.x)*dx+(point.z-a.z)*dz)/(dx*dx+dz*dz);
    if(t>=0&&t<=1&&Math.hypot(point.x-(a.x+t*dx),point.z-(a.z+t*dz))<=1)return true;
    if((a.z>point.z)!==(b.z>point.z) && point.x<(b.x-a.x)*(point.z-a.z)/(b.z-a.z)+a.x)hit=!hit;
  }
  return hit;
};
function corners(module,vertices=moduleOutline(module)){
  const a=(Number(module.rotation)||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a),x=Number(module.x)||0,z=Number(module.z)||0;
  return vertices.map(([u,v])=>({x:x+u*c+v*s,z:z-u*s+v*c}));
}
function bounds(points){return {x1:Math.min(...points.map(p=>p.x)),x2:Math.max(...points.map(p=>p.x)),z1:Math.min(...points.map(p=>p.z)),z2:Math.max(...points.map(p=>p.z))}}
export function roomPlanInsights(project){
  const room=project.room||{w:6000,h:2800,d:4000},plan=project.settings?.plan2d||{},geometry=roomPlanGeometry(room,plan);
  const modules=(project.modules||[]).filter(floorModule),features=project.settings?.obstacles||[],warnings=[];
  if(geometry.error)warnings.push(geometry.error);
  const polygon=geometry.points||[];
  const area=polygon.length?Math.abs(polygon.reduce((sum,p,i)=>{const q=polygon[(i+1)%polygon.length];return sum+p.x*q.z-q.x*p.z},0))/2/1e6:0;
  const perimeter=geometry.error?0:(geometry.sides.A+geometry.sides.B+geometry.sides.C+geometry.sides.D)/1000;
  const occupied=modules.reduce((sum,m)=>sum+cornerBoxes(m).reduce((a,b)=>a+b.w*b.d,0)/1e6,0);
  const survey=project.settings?.siteSurvey?.wall||{},widths=['floor','middle','ceiling'].map(k=>Number(survey[k])).filter(v=>Number.isFinite(v)&&v>0);
  const taper=widths.length>=2?Math.max(...widths)-Math.min(...widths):0;
  if(geometry.skew>2)warnings.push(`Burchak 90° dan ${geometry.skew.toFixed(1)}° og‘gan. Montaj oralig‘ini tekshiring.`);
  if(taper>10)warnings.push(`Devor eni balandlik bo‘yicha ${Math.round(taper)} mm farq qiladi.`);
  for(const m of modules){
    const vertices=corners(m);
    if(polygon.length&&vertices.some(p=>!inside(p,polygon)))warnings.push(`${m.name}: modul xona konturidan chiqadi.`);
    const boxes=cornerBoxes(m).map(b=>bounds(corners(m,[[b.x,b.z],[b.x+b.w,b.z],[b.x+b.w,b.z+b.d],[b.x,b.z+b.d]])));
    for(const item of features){
      const o=obstacleBox(item,room),height=Math.min((m.y||0)+m.h,o.y+o.h)-Math.max(m.y||0,o.y);
      if(height<=0)continue;
      if(boxes.some(box=>Math.min(box.x2,o.x+o.w)-Math.max(box.x1,o.x)>1&&Math.min(box.z2,o.z+o.d)-Math.max(box.z1,o.z)>1))
        warnings.push(`${m.name} va ${o.name} joyi kesishadi.`);
    }
  }
  for(const item of features)if(item.wall){const issue=validatePlanFeature(item,room,plan);if(issue)warnings.push(`${item.name}: ${issue}`)}
  return {geometry,area,perimeter,occupied,free:Math.max(0,area-occupied),taper,warnings};
}
export function roomPlanCsv(project,insights=roomPlanInsights(project)){
  const s=insights.geometry.sides,g=insights.geometry;
  const rows=[['Ko‘rsatkich','Qiymat','Birlik'],['Loyiha',project.name||'',''],
    ...['A','B','C','D'].map(key=>[`${key} devor`,Math.round(s[key]),'mm']),
    ['Shift balandligi',project.room?.h||0,'mm'],['Diagonal 1',Math.round(s.diagonal),'mm'],
    ['Diagonal 2 hisoblangan',Math.round(g.otherDiagonal||0),'mm'],
    ...((g.angles||[]).map((v,i)=>[`Burchak ${i+1}`,v.toFixed(2),'°'])),
    ['Xona maydoni',insights.area.toFixed(3),'m²'],['Perimetr',insights.perimeter.toFixed(3),'m'],
    ['Pastki modullar maydoni',insights.occupied.toFixed(3),'m²'],['Bo‘sh maydon',insights.free.toFixed(3),'m²'],
    ...insights.warnings.map(v=>['Tekshiruv',v,''])];
  const quote=v=>'"'+String(v??'').replaceAll('"','""')+'"';
  return '\ufeff'+rows.map(row=>row.map(quote).join(';')).join('\r\n');
}

