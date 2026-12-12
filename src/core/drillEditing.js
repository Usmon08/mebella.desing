import {edgeDrill} from './drillGeometry.js';
export const drillFaces=['Ichki yuza','Tashqi yuza','Chap yuza','O‘ng yuza','Chap qirra','O‘ng qirra','Old qirra','Orqa qirra','Pastki qirra','Yuqori qirra'];
export function drillError(p,h){
  if(!['x','y','diameter','depth'].every(k=>Number.isFinite(h[k])))return 'O‘lchamlarni son bilan kiriting.';
  if(h.x<0||h.y<0||h.x>p.w||h.y>p.h)return 'Teshik koordinatasi detal chegarasidan tashqarida.';
  if(h.diameter<=0||h.depth<=0)return 'Diametr va chuqurlik noldan katta bo‘lishi kerak.';
  const d=edgeDrill(h),r=h.diameter/2;
  if(d){
    if((d.dx===1&&h.x!==0)||(d.dx===-1&&h.x!==p.w)||(d.dy===1&&h.y!==0)||(d.dy===-1&&h.y!==p.h))return 'Kirish koordinatasi tanlangan qirrada bo‘lishi kerak.';
    if(h.diameter>p.t)return 'Qirra teshigi diametri detal qalinligidan katta.';
    if((d.dx&&(h.y<r||h.y+r>p.h||h.depth>p.w))||(d.dy&&(h.x<r||h.x+r>p.w||h.depth>p.h)))return 'Teshik diametri yoki chuqurligi detal chegarasidan chiqadi.';
  }else if(h.x<r||h.y<r||h.x+r>p.w||h.y+r>p.h||h.depth>p.t)return 'Yuza teshigi detal chegarasi yoki qalinligidan chiqadi.';
  return '';
}
export function applyDrillEdits(m,parts,holes){
  const counters=new Map();
  return holes.flatMap(h=>{
    const base=[h.partId.slice(m.id.length),h.type,h.face].join('|');
    const index=(counters.get(base)||0)+1;counters.set(base,index);
    const editKey=h.manualId?'manual:'+h.manualId:base+'|'+index;
    const rule=(m.drillOverrides||[]).find(r=>r.key===editKey);
    if(rule?.removed)return [];
    const original={...h,editKey};
    if(!rule)return [original];
    const edited={...original,...Object.fromEntries(['label','face','x','y','diameter','depth'].filter(k=>rule[k]!==undefined).map(k=>[k,rule[k]]))};
    const p=parts.find(p=>p.id===h.partId);
    return [p&&!drillError(p,edited)?{...edited,edited:true}:original];
  });
}
