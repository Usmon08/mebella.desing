import {defaultRoom,placementIssue} from '../scene/placement.js';
import {productionReview} from './productionReview.js';
import {usageClearance} from './innovation.js';
import {edgeSegments,edgeThicknessAt} from './edgebandEngine.js';
import {drillError} from './drillEditing.js';
import {edgeDrill} from './drillGeometry.js';
import {productionDrillError,drillEdgeClearance} from './productionChecks.js';

export const selectedFeatures=[1,2,3,4,5,6,10,13,14,19,23,27,28,30,31,33,34,38,40,41,42,45,48,49,51,55,57,58,61,62,63,64,76,79,80,82,83,84,97,98,99,100];
export function finite(value,min,max,label='Qiymat'){
  const n=Number(value);
  if(value===''||!Number.isFinite(n)||n<min||n>max)throw Error(`${label}: ${min}–${max} oralig‘ida son kiriting.`);
  return n;
}
export function arrangeWall(project,ids,wall='A',start=0,gap=100){
  start=finite(start,0,50000);gap=finite(gap,0,2000);
  if(!['A','B','C','D'].includes(wall))throw Error('Devorni tanlang.');
  const room=project.room||project.settings?.room||defaultRoom;
  const selected=project.modules.filter(m=>ids.includes(m.id));
  if(!selected.length)throw Error('Kamida bitta modul tanlang.');
  const others=project.modules.filter(m=>!ids.includes(m.id)),result=[];
  let cursor=start;
  for(const m of selected){
    const q={...m};
    Object.assign(q,wall==='A'?{x:cursor,z:gap,rotation:0}:
      wall==='B'?{x:room.w-gap,z:cursor,rotation:-90}:
      wall==='C'?{x:room.w-cursor,z:room.d-gap,rotation:180}:
      {x:gap,z:room.d-cursor,rotation:90});
    const hit=placementIssue(q,[...others,...result],room);
    if(hit)throw Error(hit.message);
    result.push(q);cursor+=m.w;
  }
  return result;
}
export function cloneGroup(modules,dx=0,dz=0){
  finite(dx,-50000,50000);finite(dz,-50000,50000);
  const ids=new Map(modules.map(m=>[m.id,crypto.randomUUID()]));
  // Rewrite exact module IDs and part-ID prefixes, including manual drilling.
  function rewrite(v){
    if(typeof v==='string'){
      if(ids.has(v))return ids.get(v);
      for(const [old,id] of ids)if(v.startsWith(old+'/'))return id+v.slice(old.length);
      return v;
    }
    if(Array.isArray(v))return v.map(rewrite);
    if(v&&typeof v==='object')return Object.fromEntries(Object.entries(v).map(([k,x])=>[rewrite(k),rewrite(x)]));
    return v;
  }
  return modules.map(m=>({...rewrite(m),x:(m.x||0)+dx,z:(m.z||0)+dz}));
}
export function visibleEdges(p){
  const expected=['door','drawerFront','filler','panel'].includes(p.role)?['top','bottom','left','right']:
    ['left','right'].includes(p.role)?['right']:['shelf','bottom','top','rail'].includes(p.role)?['top']:[];
  return edgeSegments(p).filter(e=>expected.includes(e.side)).map(e=>e.side);
}
export function machiningError(p,op){
  if(!['groove','pocket'].includes(op.kind))return 'Ishlov turi noto‘g‘ri.';
  if(!['x','y','w','h','depth'].every(k=>Number.isFinite(op[k])))return 'Ishlov o‘lchamlarini son bilan kiriting.';
  if(op.x<0||op.y<0||op.w<=0||op.h<=0||op.x+op.w>p.w||op.y+op.h>p.h)return 'Ishlov detal chegarasidan chiqadi.';
  if(op.depth<=0||op.depth>=p.t)return 'Paz chuqurligi detal qalinligidan kichik bo‘lsin.';
  if(op.toolDiameter!=null&&(!Number.isFinite(op.toolDiameter)||op.toolDiameter<=0||op.toolDiameter>Math.min(op.w,op.h)))return 'Freza diametri ishlov eniga sig‘ishi kerak.';
  return '';
}
export function templateHoles(p,template,existing=[]){
  if(!Array.isArray(template.holes)||!template.holes.length)throw Error('Andozada teshik yo‘q.');
  const added=template.holes.map(h=>{
    const hole={...h,id:crypto.randomUUID(),partId:p.id,label:template.name+' · '+(h.label||'Teshik')};
    if(template.anchor==='right')hole.x=p.w-h.x;
    if(template.anchor==='top')hole.y=p.h-h.y;
    const error=drillError(p,hole);if(error)throw Error(error);
    return hole;
  });
  const unique=[];
  for(const h of added)if(![...existing,...unique].some(v=>['face','x','y','diameter','depth'].every(k=>v[k]===h[k])))unique.push(h);
  if(!unique.length)throw Error('Andozadagi teshiklar bu detalda allaqachon bor.');
  return unique;
}
export function flippedDrawingPart(p,axis){
  const rectangle=r=>({...r,x:axis==='x'?p.w-r.x-r.w:r.x,y:axis==='y'?p.h-r.y-r.h:r.y});
  return {...p,outline:p.outline?.map(([x,y])=>[axis==='x'?p.w-x:x,axis==='y'?p.h-y:y]).reverse(),
    cutouts:p.cutouts?.map(rectangle),machining:p.machining?.map(rectangle)};
}
export function flipHole(p,h,axis){
  const pair=axis==='x'?{'Chap qirra':'O‘ng qirra','O‘ng qirra':'Chap qirra'}:
    {'Pastki qirra':'Yuqori qirra','Yuqori qirra':'Pastki qirra','Old qirra':'Orqa qirra','Orqa qirra':'Old qirra'};
  return {...h,x:axis==='x'?p.w-h.x:h.x,y:axis==='y'?p.h-h.y:h.y,face:pair[h.face]||h.face};
}
export function toolsForJob(analysis){
  const tools=new Map();
  for(const h of analysis.holes){
    const key='Sverlo Ø'+h.diameter;
    const row=tools.get(key)||{name:key,count:0,depths:new Set()};
    row.count++;row.depths.add(h.depth);tools.set(key,row);
  }
  for(const p of analysis.parts)for(const op of p.machining||[]){
    const key='Freza Ø'+(op.toolDiameter||Math.min(4,op.w,op.h));
    const row=tools.get(key)||{name:key,count:0,depths:new Set()};
    row.count++;row.depths.add(op.depth);tools.set(key,row);
  }
  return [...tools.values()].map(r=>({...r,depths:[...r.depths].sort((a,b)=>a-b)}));
}
export function readiness(project,analysis){
  const issues=productionReview(project,analysis).map(i=>({...i,severity:['Joylashuv','Modul o‘lchami','Material qalinligi'].includes(i.type)?'error':'warning'}));
  issues.push(...usageClearance(project,analysis).filter(i=>i.type==='Tortma').map(i=>({...i,severity:'warning'})));
  const parts=new Map(analysis.parts.map(p=>[p.id,p]));
  const add=(p,type,message,severity='warning')=>issues.push({moduleId:p.moduleId,moduleName:p.moduleName,partId:p.id,code:p.code,type,message,severity});
  for(const p of analysis.parts){
    if(![p.w,p.h,p.t].every(n=>Number.isFinite(n)&&n>0))add(p,'O‘lcham','Detal o‘lchami noto‘g‘ri.','error');
    const missing=visibleEdges(p).filter(s=>!edgeThicknessAt(p,s));
    if(missing.length)add(p,'Kromka',`Tekshiring: ${missing.join(', ')} qirralarida kromka yo‘q.`);
    for(const op of p.machining||[]){const error=machiningError(p,op);if(error)add(p,'Frezalash',error,'error');}
  }
  for(const h of analysis.holes){
    const p=parts.get(h.partId);if(!p){issues.push({moduleId:h.moduleId,moduleName:h.moduleName,type:'Presadka',message:'Teshik tegishli detalga biriktirilmagan.',severity:'error'});continue;}
    const error=productionDrillError(p,h);if(error)add(p,'Presadka',`${h.label}: ${error}`,'error');
    else{
      if(!edgeDrill(h)&&h.depth===p.t&&!/confirmat|through/.test(h.type||''))add(p,'Chuqurlik',`${h.label}: teshik detalni teshib o‘tadi.`);
      const clearance=drillEdgeClearance(p,h);
      if(clearance<2)add(p,'Presadka qirrasi',`${h.label}: teshik bilan qirra orasida ${Math.max(0,clearance).toFixed(1)} mm qoldi.`);
    }
  }
  for(const m of project.modules){
    const installed=analysis.holes.filter(h=>h.moduleId===m.id);
    const addModule=(type,message)=>issues.push({moduleId:m.id,moduleName:m.name,type,message,severity:'error'});
    for(const h of m.holes||[]){
      if((m.drillOverrides||[]).some(r=>r.key==='manual:'+h.id&&r.removed))continue;
      const p=parts.get(h.partId)||analysis.parts.find(p=>p.moduleId===m.id&&(p.name===h.part||p.legacyName===h.part));
      if(!p){addModule('Qo‘lda presadka','Qo‘lda kiritilgan teshikning detali topilmadi.');continue;}
      const actual=h.id&&installed.find(v=>v.manualId===h.id&&v.partId===p.id);
      const mirror=m.mirrorX&&p.plane!=='zy';
      const original={...h,x:mirror?p.w-Number(h.x):Number(h.x),y:Number(h.y),diameter:Number(h.diameter),depth:Number(h.depth),
        face:mirror?({'Chap qirra':'O‘ng qirra','O‘ng qirra':'Chap qirra'}[h.face]||h.face):h.face};
      const error=productionDrillError(p,actual?.edited?actual:original);
      if(error)add(p,'Qo‘lda presadka',error,'error');
      else if(h.id&&!actual)add(p,'Qo‘lda presadka','Qo‘lda kiritilgan teshik ishlab chiqarish chizmasiga tushmagan.','error');
    }
    for(const rule of m.drillOverrides||[]){
      if(rule.removed)continue;
      const actual=installed.find(h=>h.editKey===rule.key);
      if(actual?.edited)continue;
      if(actual&&['face','x','y','diameter','depth','label'].every(k=>rule[k]===undefined||rule[k]===actual[k]))continue;
      const p=actual&&parts.get(actual.partId);
      const message='Saqlangan presadka tahriri joriy o‘lchamga mos kelmadi; ishlab chiqarish chizmasida original yoki boshqa koordinata qolgan.';
      if(p)add(p,'Presadka tahriri',message,'error');else addModule('Presadka tahriri',message);
    }
  }
  for(const p of analysis.unplaced)add(p,'Raskroy',p.reason,'error');
  for(const h of analysis.hardware)if(!Number.isFinite(h.price)||h.price<=0)issues.push({type:'Narx',message:`${h.name}: narx kiritilmagan.`,severity:'warning'});
  for(const m of project.modules)if(m.folding||m.cornerMechanism)issues.push({moduleId:m.id,moduleName:m.name,type:'Mexanizm',severity:'warning',message:'Mexanizm ko‘rinishi sxematik. Aniq artikul, yuk ko‘tarishi va presadka andozasini tekshiring.'});
  return issues;
}
export function requirements(analysis){
  const rows=new Map(),add=(key,name,unit,qty)=>{
    const row=rows.get(key)||{key,name,unit,qty:0};row.qty+=qty;rows.set(key,row);
  };
  for(const s of analysis.sheets)if(!s.offcutId)add((s.pricedByArea?'area:':'sheet:')+s.material+':'+s.thickness,s.materialName+' '+s.thickness+' mm',s.pricedByArea?'m²':'list',s.pricedByArea?s.usedArea:1);
  for(const p of analysis.parts)for(const edge of edgeSegments(p)){
    const t=edgeThicknessAt(p,edge.side);if(t)add('edge:'+p.material+':'+t,p.material+' kromka '+t+' mm','m',edge.length/1000);
  }
  for(const h of analysis.hardware)add('hardware:'+h.id,h.name,h.unit||'dona',h.qty);
  return [...rows.values()].map(r=>({...r,qty:Math.ceil(r.qty*1000)/1000}));
}
export function inventoryRows(state,needs,job){
  return needs.map(n=>{
    const item=state.items[n.key]||{quantity:0,minimum:0};
    const reserved=Object.entries(state.reservations||{}).filter(([id])=>id!==job).reduce((s,[,r])=>s+(r[n.key]||0),0);
    const available=Math.max(0,item.quantity-reserved);
    const reservedAll=Object.values(state.reservations||{}).reduce((s,r)=>s+(r[n.key]||0),0);
    return {...n,...item,reserved,available,missing:Math.max(0,n.qty-available),low:item.quantity-reservedAll<item.minimum};
  });
}
export function reserveInventory(state,needs,job){
  const rows=inventoryRows(state,needs,job);
  if(rows.some(r=>r.missing>0))throw Error('Material yetarli emas. Yetishmayotgan materiallarni kirim qiling.');
  return {...state,reservations:{...state.reservations,[job]:Object.fromEntries(needs.map(r=>[r.key,r.qty]))}};
}
export function costing(analysis,finance={}){
  const actual=finance.actual||{};
  const keys=['material','hardware','consumables','edge','cutting','drilling','labor','delivery','extra'];
  const rows=keys.map(key=>({key,estimate:analysis.totals[key]||0,actual:actual[key]===undefined?null:finite(actual[key],0,1e12)}));
  // Actual presadka can still be an internal workshop expense, not a quoted charge.
  const drill=rows.find(r=>r.key==='drilling');
  const drillingCost=drill.actual??drill.estimate;
  const orderCost=rows.filter(r=>r.key!=='drilling').reduce((s,r)=>s+(r.actual??r.estimate),0);
  const cost=orderCost+drillingCost;
  const paid=(finance.payments||[]).reduce((s,p)=>s+finite(p.amount,0,1e12),0);
  const sale=finite(finance.sale??analysis.totals.total,0,1e12);
  return {rows,cost,orderCost,drillingCost,paid,sale,balance:sale-paid,profit:sale-cost,complete:rows.every(r=>r.actual!==null)};
}
export function editCommand(text,project,selected){
  const input=text.trim().toLowerCase().replace(/[‘’`]/g,"'");
  let m=selected;
  if(/chapdagi/.test(input))m=[...project.modules].sort((a,b)=>a.x-b.x)[0];
  if(/o'ngdagi/.test(input))m=[...project.modules].sort((a,b)=>b.x-a.x)[0];
  if(!m)throw Error('Avval modul tanlang.');
  const match=input.match(/(\d+(?:[.,]\d+)?)\s*(mm|sm|cm)?/);
  if(!match)throw Error('O‘lcham kiriting. Masalan: chapdagi shkafni 100 mm kengaytir.');
  const amount=Number(match[1].replace(',','.'))*(match[2]&&match[2]!=='mm'?10:1);
  const axis=/baland|bo'y/.test(input)?'h':/chuqur/.test(input)?'d':'w';
  const subtract=/kamaytir|qisqartir|toraytir/.test(input),relative=subtract||/kengaytir|oshir|uzaytir/.test(input);
  if(!/qil|o'zgartir|sozla|kamaytir|qisqartir|toraytir|kengaytir|oshir|uzaytir/.test(input))throw Error('Buyruq tushunilmadi. O‘lchamni qanday o‘zgartirishni yozing.');
  const value=finite(relative?m[axis]+amount*(subtract?-1:1):amount,50,15000,'O‘lcham');
  const patch={[axis]:value},issue=placementIssue({...m,...patch},project.modules,project.room||project.settings?.room);
  if(issue)throw Error(issue.message);
  return {id:m.id,patch,label:`${m.name}: ${m[axis]} → ${value} mm`};
}
