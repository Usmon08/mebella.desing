import { sheetProfile } from './sheetProfiles.js';
import {panelSawNest} from './panelSawEngine.js';
// Best-short-side-fit and split/prune from gemini-code-1796064344629.html.
// The guillotine path keeps two disjoint remnants after each through cut.
const contains = (a,b) => a.x<=b.x && a.y<=b.y && a.x+a.w>=b.x+b.w && a.y+a.h>=b.y+b.h;
function split(rects, used, chosen, guillotine) {
  if (guillotine) {
    const {x,y,w,h}=chosen, dw=w-used.w, dh=h-used.h;
    const pieces=dw>dh
      ? [{x:x+used.w,y,w:dw,h},{x,y:y+used.h,w:used.w,h:dh}]
      : [{x:x+used.w,y,w:dw,h:used.h},{x,y:y+used.h,w,h:dh}];
    return [...rects.filter(r=>r!==chosen),...pieces.filter(r=>r.w>0 && r.h>0)];
  }
  const out=[];
  for (const r of rects) {
    const right=r.x+r.w, end=r.y+r.h, ux=used.x+used.w, uy=used.y+used.h;
    if (used.x>=right || ux<=r.x || used.y>=end || uy<=r.y) {out.push(r); continue;}
    if (used.x>r.x) out.push({...r,w:used.x-r.x});
    if (ux<right) out.push({...r,x:ux,w:right-ux});
    if (used.y>r.y) out.push({...r,h:used.y-r.y});
    if (uy<end) out.push({...r,y:uy,h:end-uy});
  }
  return out.filter((r,i)=>!out.some((v,j)=>i!==j && contains(v,r) && (!contains(r,v) || j<i)));
}
function placement(free, part, kerf, allowRotation) {
  const turns = part.grain ? [part.grainAxis==='y'] : (allowRotation && part.w!==part.h ? [false,true] : [false]);
  let best=null;
  for (const r of free) for (const rotated of turns) {
    const pw=rotated?part.h:part.w, ph=rotated?part.w:part.h;
    const dw=r.w-pw-kerf, dh=r.h-ph-kerf;
    if(dw < -1e-7 || dh < -1e-7) continue;
    const score=[Math.min(dw,dh),Math.max(dw,dh)];
    if (!best || score[0]<best.score[0] || score[0]===best.score[0] && score[1]<best.score[1])
      best={r,pw,ph,rotated,score};
  }
  return best;
}
export function sheetSize(mat,settings) {
  const profile=sheetProfile(mat,settings);
  const standard=mat.type!=='Stoleshnitsa' && mat.type!=='Shisha' && mat.type!=='Akril';
  return {
    w: Number.isFinite(profile?.w) && profile.w>0 ? profile.w : Number(standard && settings.sheetW) || mat.w,
    h: Number.isFinite(profile?.h) && profile.h>0 ? profile.h : Number(standard && settings.sheetH) || mat.h,
  };
}
function nestOnce(parts,stock,settings,offcuts,compare) {
  const available=[...offcuts].sort((a,b)=>a.w*a.h-b.w*b.h);
  const kerf=Math.max(0,+settings.kerf || 0), margin=Math.max(0,+settings.margin || 0);
  const bins=new Map(), sheets=[], unplaced=[];
  for(const p of [...parts].sort(compare)) {
    const mat=stock.get(p.material);
    if (!mat) {unplaced.push({...p,reason:'Material katalogda yo‘q'});continue;}
    if((p.manualDimensions||p.manualAssembly||p.manualMaterial)&&Math.abs((Number(mat.thickness)||p.t)-p.t)>.01){unplaced.push({...p,reason:'Detal qalinligiga mos katalog materiali tanlanmagan'});continue;}
    let {w,h}=sheetSize(mat,settings);
    if(![w,h,p.w,p.h,p.t].every(v=>Number.isFinite(v)&&v>0)) {unplaced.push({...p,reason:'List yoki detal o‘lchami noto‘g‘ri'});continue;}
    // Virtual kerf on far edges allows exact-fit panels without an imaginary final saw pass.
    let empty=[{x:margin,y:margin,w:w-2*margin+kerf,h:h-2*margin+kerf}];
    const pricedByArea=p.role==='worktop'||p.role==='glass';
    const key=JSON.stringify([p.material,p.t,w,h,pricedByArea]);
    if(!bins.has(key)) bins.set(key,[]);
    const group=bins.get(key);
    let match, bin;
    for(const existing of group.filter(b=>b.sheet.offcutId)) {
      match=placement(existing.free,p,kerf,settings.allowRotation!==false);
      if(match){bin=existing;break;}
    }
    let remnant;
    if(!match && !pricedByArea){
      for(const piece of available){
        if(piece.material!==p.material || piece.t!==p.t)continue;
        const free=[{x:margin,y:margin,w:piece.w-2*margin+kerf,h:piece.h-2*margin+kerf}];
        const fit=placement(free,p,kerf,settings.allowRotation!==false);
        if(fit){remnant=piece;available.splice(available.indexOf(piece),1);empty=free;w=piece.w;h=piece.h;break}
      }
    }
    if(!match && !remnant){
      for(const existing of group.filter(b=>!b.sheet.offcutId)){
        match=placement(existing.free,p,kerf,settings.allowRotation!==false);
        if(match){bin=existing;break}
      }
    }
    if(!match){
      match=placement(empty,p,kerf,settings.allowRotation!==false);
      if(!match){unplaced.push({...p,reason:'Listning ishchi maydoniga sig‘maydi'});continue;}
      const sheet={id:'sheet-'+(sheets.length+1),number:sheets.length+1, material:mat.id, materialName:mat.name, thickness:p.t, w,h,offcutId:remnant?.id,location:remnant?.location,price:remnant?0:mat.price,pricedByArea,items:[],cuts:[],usedArea:0};
      bin={free:empty,sheet};group.push(bin);sheets.push(sheet);
    }
    const {r,pw,ph,rotated}=match, sheet=bin.sheet;
    const used={x:r.x,y:r.y,w:pw+kerf,h:ph+kerf};
    if(settings.algorithm==='guillotine'){
      const dw=r.w-used.w,dh=r.h-used.h;
      const vertical={axis:'X',position:r.x+pw,x1:r.x+pw,y1:r.y,x2:r.x+pw,y2:Math.min(sheet.h,r.y+(dw>dh?r.h:used.h))};
      const horizontal={axis:'Y',position:r.y+ph,x1:r.x,y1:r.y+ph,x2:Math.min(sheet.w,r.x+(dw>dh?used.w:r.w)),y2:r.y+ph};
      if(dw>dh){if(dw>0)sheet.cuts.push(vertical);if(dh>0)sheet.cuts.push(horizontal);}
      else {if(dh>0)sheet.cuts.push(horizontal);if(dw>0)sheet.cuts.push(vertical);}
    }
    bin.free=split(bin.free,used,r,settings.algorithm==='guillotine');
    sheet.items.push({partId:p.id,code:p.code,partName:p.name,moduleId:p.moduleId,moduleName:p.moduleName,x:r.x,y:r.y,w:pw,h:ph,rotated});
    sheet.usedArea+=pw*ph/1e6;
  }
  sheets.forEach(s=>{s.wastePct=100*(1-s.usedArea/(s.w*s.h/1e6));});
  return {sheets,unplaced};
}

export function nestParts(parts,stock,settings,offcuts=[]) {
  if(settings.algorithm==='panelSaw')return panelSawNest(parts,stock,settings,offcuts,sheetSize);
  // Deterministic multi-start: a single longest-side order often wastes an extra sheet.
  const longest=(a,b)=>Math.max(b.w,b.h)-Math.max(a.w,a.h)||b.w*b.h-a.w*a.h;
  const sorts=[longest,(a,b)=>b.w*b.h-a.w*a.h||longest(a,b),
    (a,b)=>b.h-a.h||b.w-a.w,(a,b)=>b.w-a.w||b.h-a.h,
    (a,b)=>Math.min(b.w,b.h)-Math.min(a.w,a.h)||longest(a,b)];
  // Bound interactive work on very large jobs.
  const candidates=sorts.slice(0,parts.length>600?2:5).map(compare=>nestOnce(parts,stock,settings,offcuts,compare));
  const score=result=>[result.unplaced.length,result.sheets.filter(s=>!s.offcutId&&!s.pricedByArea).length,
    result.sheets.reduce((sum,s)=>sum+s.w*s.h,0),result.sheets.length];
  return candidates.reduce((best,current)=>{const a=score(best),b=score(current);for(let i=0;i<a.length;i++){if(a[i]!==b[i])return b[i]<a[i]?current:best}return best});
}
