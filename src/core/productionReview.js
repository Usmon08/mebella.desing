import {isLCorner,cornerProfile} from './cornerGeometry.js';
import {partsForModule} from './parametricEngine.js';
import {placementIssue} from '../scene/placement.js';

const radians=degrees=>degrees*Math.PI/180;
const offset=(x,z,degrees)=>{
  const a=radians(degrees);
  return [x*Math.cos(a)+z*Math.sin(a),-x*Math.sin(a)+z*Math.cos(a)];
};
const overlap=(a,b,c,d)=>Math.min(b,d)-Math.max(a,c)>1;

function doorCollision(m,p,others,room,stocks) {
  const sideways=p.plane==='zy';
  if(!sideways && (p.plane!=='xy' || !['left','right'].includes(p.hingeSide||'left')))return null;
  const right=sideways ? !m.mirrorX : p.hingeSide==='right';
  const hingeX=p.x+(right?p.sx:0), hingeZ=p.z+p.sz;
  const [hx,hz]=offset(hingeX,hingeZ,m.rotation||0);
  for(let angle=5;angle<=85;angle+=5){
    const swing=angle*(sideways?(m.mirrorX?1:-1):right?1:-1);
    const [dx,dz]=offset(p.x-hingeX,p.z-hingeZ,(m.rotation||0)+swing);
    const hit=placementIssue({id:m.id,kind:'panel',name:m.name+' / '+p.name,
      x:(m.x||0)+hx+dx,z:(m.z||0)+hz+dz,y:(m.y||0)+p.y,
      w:p.sx,d:p.sz,h:p.sy,rotation:(m.rotation||0)+swing},others,room,stocks);
    if(hit)return hit;
  }
  return null;
}

export function productionReview(project,analysis){
  const modules=project.modules, stocks=new Map(analysis.materials.map(m=>[m.id,m]));
  const partsById=new Map(modules.map(m=>[m.id,partsForModule(m,project,stocks)]));
  const room=project.room || project.settings?.room;
  const fixedObstacles=(project.settings?.obstacles||[]).map((obstacle,index)=>({...obstacle,id:obstacle.id||'room-obstacle-'+index,kind:'roomObstacle',name:obstacle.name||'Xona to‘sig‘i'}));
  const reviewScene=[...modules,...fixedObstacles];
  const result=[], collisions=new Set();
  const add=(m,type,message)=>result.push({moduleId:m.id,moduleName:m.name,type,message});
  for(const m of modules){
    const parts=partsById.get(m.id);
    if(isLCorner(m)){
      const {arm,depth,front}=cornerProfile(m,stocks);
      if(m.cornerStyle==='l_bifold' && /^mbl-(22|23|24)$/.test(m.templateId||'') && m.d===500)
        add(m,'Burchak o‘lchami','Eski katalogdan 500 mm chuqurlik saqlangan. Burchakning ikkala devor bo‘ylab o‘lchamini montajdan oldin tekshiring.');
      if(m.doors && (Math.min(m.w-arm-front,depth-arm)<60))
        add(m,'Burchak o‘lchami','Fasad qanoti juda tor. Burchakning ikkala devor bo‘ylab o‘lchamini va petlyani tekshiring.');
    }
    const issue=placementIssue(m,reviewScene,room,stocks);
    if(issue){
      const key=issue.otherId?[m.id,issue.otherId].sort().join('|'):m.id;
      if(!collisions.has(key)){collisions.add(key);add(m,'Joylashuv',issue.message);}
    }
    const drawerSides=parts.filter(p=>p.role==='drawerSide');
    const runner=Number(m.runnerLen)||450;
    if(m.drawers>0 && (!drawerSides.length || drawerSides.some(p=>p.sz+.5<runner))){
      add(m,'Tortma relsi',drawerSides.length
        ? runner+' mm rels uchun tortma yonlari qisqa ('+Math.min(...drawerSides.map(p=>p.sz))+' mm).'
        : 'Tortma relsi uchun yetarli joy topilmadi.');
    }
    for(const door of parts.filter(p=>p.role==='door')){
      const hit=doorCollision(m,door,reviewScene,room,stocks);
      if(hit)add(m,'Eshikning ochilishi',hit.message);
    }
  }
  for(const top of analysis.parts.filter(p=>p.role==='worktop' && p.cutouts?.length)){
    const host=modules.find(m=>m.id===top.moduleId);
    if(!host)continue;
    for(const memberId of top.memberIds||[host.id]){
      const member=modules.find(m=>m.id===memberId);
      if(!member)continue;
      const [x,z]=offset((host.x||0)-(member.x||0),(host.z||0)-(member.z||0),-(member.rotation||0));
      for(const cut of top.cutouts){
        const cx=x+top.x+cut.x,cz=z+top.z+cut.y;
        for(const part of (partsById.get(memberId)||[]).filter(p=>p.role==='rail' || p.role==='top')){
          if(Math.abs(part.y+part.sy-top.y)>2)continue;
          if(overlap(cx,cx+cut.w,part.x,part.x+part.sx) && overlap(cz,cz+cut.h,part.z,part.z+part.sz)){
            add(member,'Stoleshnitsa kesimi',(cut.kind==='sink'?'Moyka':'Plita')+' kesimi «'+part.name+'» bilan kesishadi.');
          }
        }
      }
    }
  }
  return result;
}
