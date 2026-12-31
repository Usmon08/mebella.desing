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
  // Ignore obstacles outside a conservative sphere around the entire
  // module and its largest possible door travel, before each pose check.
  const limit=Math.hypot(p.x,p.y,p.z)+Math.hypot(p.sx,p.sy,p.sz)*2+Math.hypot(m.w,m.d,m.h);
  others=others.filter(q=>q.id!==m.id&&Math.hypot((m.x||0)-(q.x||0),(m.z||0)-(q.z||0))<=limit+Math.hypot(q.w,q.d));
  const sideways=p.plane==='zy';
  // Lift-up motion follows the modeled hinge at the top front edge.
  // Horizontal and vertical projection gives a conservative bounding
  // volume; the warning must be checked manually, not treated as exact.
  if(!sideways&&p.plane==='xy'&&p.hingeSide==='top'){
    const pivotY=p.y+p.sy,pivotZ=p.z+p.sz;
    for(let angle=0;angle<=85;angle+=1){
      const rad=-radians(angle),c=Math.cos(rad),s=Math.sin(rad);
      const yz=[[-p.sy,-p.sz],[-p.sy,0],[0,-p.sz],[0,0]].map(([y,z])=>[pivotY+y*c-z*s,pivotZ+y*s+z*c]);
      const yy=yz.map(v=>v[0]),zz=yz.map(v=>v[1]),minY=Math.min(...yy),minZ=Math.min(...zz);
      const [x,z]=offset(p.x,minZ,m.rotation||0);
      const hit=placementIssue({id:m.id,kind:'panel',name:m.name+' / '+p.name,x:(m.x||0)+x,z:(m.z||0)+z,y:(m.y||0)+minY,
        w:p.sx,h:Math.max(...yy)-minY,d:Math.max(...zz)-minZ,rotation:m.rotation||0},others,room,stocks);
      if(hit)return {...hit,message:hit.message+' Ko‘tarma eshik uchun taxminiy harakat chegarasi.'};
    }
    return null;
  }
  if(!sideways&&p.plane==='xy'&&p.hingeSide==='slide'){
    const lastOdd=m.doors%2===1&&p.doorIndex===m.doors-1,right=p.doorIndex%2===0&&!lastOdd;
    const travel=right?Math.min(p.sx,m.w-p.x-p.sx):-Math.min(p.sx,p.x);
    const track=lastOdd&&p.doorIndex>0?2*(p.sz+3):0;
    const steps=Math.max(1,Math.ceil(Math.abs(travel)/5));
    for(let i=0;i<=steps;i++){
      const [x,z]=offset(p.x+travel*i/steps,p.z+track,m.rotation||0);
      const hit=placementIssue({id:m.id,kind:'panel',name:m.name+' / '+p.name,x:(m.x||0)+x,z:(m.z||0)+z,y:(m.y||0)+p.y,
        w:p.sx,h:p.sy,d:p.sz,rotation:m.rotation||0},others,room,stocks);
      if(hit)return hit;
    }
    return null;
  }
  if(!sideways && (p.plane!=='xy' || !['left','right'].includes(p.hingeSide||'left')))return null;
  const right=sideways ? !m.mirrorX : p.hingeSide==='right';
  const hingeX=p.x+(right?p.sx:0), hingeZ=p.z+p.sz;
  const [hx,hz]=offset(hingeX,hingeZ,m.rotation||0);
  // Same 85-degree end pose as applyMotion in scene/module.js. Sample
  // narrower steps than the old 5-degree check; this is a geometric warning,
  // not a certified physical clearance check for a specific hinge.
  for(let angle=0;angle<=85;angle+=1){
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
  const add=(m,type,message,p)=>result.push({moduleId:m.id,moduleName:m.name,type,message,
    ...(p?{partId:p.id,code:p.code}:{})});
  for(const m of modules){
    const parts=partsById.get(m.id);
    if(![m.w,m.h,m.d].every(v=>Number.isFinite(v)&&v>0)){add(m,'Modul o‘lchami','Modul eni, balandligi va chuqurligi musbat son bo‘lishi kerak.');continue;}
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
    if(parts.some(p=>p.manualAssembly||p.manualDimensions||p.manualMaterial)){
      add(m,'Erkin detal','Qo‘lda yig‘ilgan yoki o‘lchami o‘zgartirilgan detal: ulanish, presadka va material qalinligini ishlab chiqarishdan oldin tekshiring.');
      for(const p of parts.filter(p=>(p.manualAssembly||p.manualDimensions||p.manualMaterial)&&Math.abs((stocks.get(p.material)?.thickness||p.t)-p.t)>.01))add(m,'Material qalinligi','Detal qalinligi '+p.t+' mm, katalog materiali '+stocks.get(p.material)?.thickness+' mm. Mos listni tanlang.',p);
    }
    const drawerSides=parts.filter(p=>p.role==='drawerSide');
    const runner=Number(m.runnerLen)||450;
    if(m.drawers>0 && (!drawerSides.length || drawerSides.some(p=>p.sz+.5<runner))){
      add(m,'Tortma relsi',drawerSides.length
        ? runner+' mm rels uchun tortma yonlari qisqa ('+Math.min(...drawerSides.map(p=>p.sz))+' mm).'
        : 'Tortma relsi uchun yetarli joy topilmadi.');
    }
    const doors=parts.filter(p=>p.role==='door');
    const special=doors.some(p=>!['left','right'].includes(p.hingeSide||'left'))||m.folding;
    if(special)add(m,'Eshik mexanizmi','Ko‘tarma, surilma yoki buklama eshikning butun harakat yo‘li avtomatik tasdiqlanmaydi. Mexanizm va ochilish oralig‘ini 3D hamda haqiqiy furnitura bilan tekshiring.');
    if(!m.folding)for(const door of doors){
      const hit=doorCollision(m,door,reviewScene,room,stocks);
      if(hit)add(m,'Eshikning ochilishi',hit.message,door);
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
