import {wallLength,validatePlanFeature} from './roomPlan2d.js';

const types=new Set(['window','door','pipe','gas','socket','vent','other']);
const names={window:'Deraza',door:'Eshik',pipe:'Quvur',gas:'Gaz',socket:'Rozetka',vent:'Ventilyatsiya',other:'Buyum'};
const clamp=(value,min,max)=>Math.min(max,Math.max(min,Number.isFinite(Number(value))?Number(value):min));

// Photo proportions are visual hints. Every dimension remains editable before saving.
export function scanProposals(scan,room,plan){
  if(!Array.isArray(scan?.features))throw Error('AI skan javobi yaroqsiz.');
  return scan.features.slice(0,20).flatMap((row,index)=>{
    if(!types.has(row?.type)||!['A','B','C','D'].includes(row?.wall))return [];
    const span=wallLength(row.wall,room,plan);
    const width=Math.round(clamp(row.widthRatio,1,1000)*span/1000);
    const offset=Math.round(Math.min(span-width,clamp(row.offsetRatio,0,1000)*span/1000));
    const h=Math.round(clamp(row.heightRatio,1,1000)*room.h/1000);
    const y=Math.round(Math.min(room.h-h,clamp(row.yRatio,0,1000)*room.h/1000));
    const item={id:crypto.randomUUID(),name:names[row.type],type:row.type,wall:row.wall,
      offset,width,y,h,depth:row.type==='door'?80:50,confidence:row.confidence||'low',source:'camera-scan'};
    return validatePlanFeature(item,room,plan)?[]:[{...item,include:true,index:index+1}];
  });
}

