import {edgeDrill} from './drillGeometry.js';
export const drillFaces=['Ichki yuza','Tashqi yuza','Chap yuza','O‘ng yuza','Chap qirra','O‘ng qirra','Old qirra','Orqa qirra','Pastki qirra','Yuqori qirra'];
// L-corner face drilling must remain on the actual concave material.
// A center inside the bounding rectangle alone is not enough: the complete
// drill circle has to clear every contour segment.
function circleFitsOutline(outline,x,y,r){
  if(!Array.isArray(outline)||outline.length<3)return false;
  let inside=false;
  for(let i=0,j=outline.length-1;i<outline.length;j=i++){
    const [ax,ay]=outline[j], [bx,by]=outline[i];
    if(![ax,ay,bx,by].every(Number.isFinite))return false;
    if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)inside=!inside;
    const dx=bx-ax,dy=by-ay,len=dx*dx+dy*dy;
    const u=len?Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/len)):0;
    if(Math.hypot(x-ax-u*dx,y-ay-u*dy)<r-1e-7)return false;
  }
  return inside;
}
export function drillError(p,h){
  if(!['x','y','diameter','depth'].every(k=>Number.isFinite(h[k])))return 'O‘lchamlarni son bilan kiriting.';
  if(h.x<0||h.y<0||h.x>p.w||h.y>p.h)return 'Teshik koordinatasi detal chegarasidan tashqarida.';
  if(h.diameter<=0||h.depth<=0)return 'Diametr va chuqurlik noldan katta bo‘lishi kerak.';
  const d=edgeDrill(h),r=h.diameter/2;
  if(d){
    if((d.dx===1&&h.x!==0)||(d.dx===-1&&h.x!==p.w)||(d.dy===1&&h.y!==0)||(d.dy===-1&&h.y!==p.h))return 'Kirish koordinatasi tanlangan qirrada bo‘lishi kerak.';
    if(h.diameter>p.t)return 'Qirra teshigi diametri detal qalinligidan katta.';
    if((d.dx&&(h.y<r||h.y+r>p.h||h.depth>p.w))||(d.dy&&(h.x<r||h.x+r>p.w||h.depth>p.h)))return 'Teshik diametri yoki chuqurligi detal chegarasidan chiqadi.';
  }else {
    if(h.x<r||h.y<r||h.x+r>p.w||h.y+r>p.h||h.depth>p.t)return 'Yuza teshigi detal chegarasi yoki qalinligidan chiqadi.';
    if(p.outline&&p.outlineEdgeKeys?.some(key=>key.startsWith('inner'))&&!circleFitsOutline(p.outline,h.x,h.y,r))return 'Yuza teshigi detalning haqiqiy konturidan chiqadi.';
  }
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
