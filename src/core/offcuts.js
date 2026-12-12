import {storageKey as accountStorageKey} from '../../web/cloud'
import {analyze} from './index.js';
import {sheetSize} from './nestingEngine.js';
const storageKey='mebel3d.workshop.stock.v1';
export function readStock(){
  const raw=localStorage.getItem(accountStorageKey(storageKey));
  return raw?JSON.parse(raw):{rev:0,pieces:[],cuts:[]};
}
export async function updateStock(rev,change){
  await navigator.locks.request(storageKey,()=>{
    const state=readStock();
    if(state.rev!==rev)throw Error('Ombor yangilandi. Raskroyni qayta tekshiring.');
    change(state);state.rev++;
    localStorage.setItem(accountStorageKey(storageKey),JSON.stringify(state));
    window.dispatchEvent(new Event('stock-updated'));
  });
}
export function analyzeWithStock(project,state){
  let signature,cut;
  const analysis=analyze(project,(parts,materials,settings)=>{
    const sizes=[...new Set(parts.map(p=>p.material))].sort().map(id=>{
      const material=materials.get(id);
      return [id,material?sheetSize(material,settings):null];
    });
    signature=JSON.stringify([settings.kerf,settings.margin,settings.algorithm,settings.allowRotation,sizes,
      parts.map(p=>[p.id,p.material,p.w,p.h,p.t,p.grain,p.grainAxis,p.role==='worktop'])]);
    cut=findCut(state,project,signature);
    return cut?cut.used:state.pieces;
  });
  return {signature,cut,analysis};
}
export function findCut(state,project,signature){
  return state.cuts.find(c=>c.job===project.jobId&&c.signature===signature);
}
// Subtract occupied rectangles into disjoint strips, including the saw kerf.
export function reusablePieces(sheet,settings){
  const margin=Math.max(0,+settings.margin||0),kerf=Math.max(0,+settings.kerf||0);
  let free=[{x:margin,y:margin,w:sheet.w-2*margin,h:sheet.h-2*margin}];
  for(const part of sheet.items){
    const next=[];
    for(const r of free){
      const left=Math.max(r.x,part.x),top=Math.max(r.y,part.y);
      const right=Math.min(r.x+r.w,part.x+part.w+kerf),bottom=Math.min(r.y+r.h,part.y+part.h+kerf);
      if(right<=left||bottom<=top){next.push(r);continue}
      next.push({x:r.x,y:r.y,w:r.w,h:top-r.y},{x:r.x,y:bottom,w:r.w,h:r.y+r.h-bottom},
        {x:r.x,y:top,w:left-r.x,h:bottom-top},{x:right,y:top,w:r.x+r.w-right,h:bottom-top});
    }
    free=next.filter(r=>r.w>=150&&r.h>=150);
  }
  return free.map(r=>({id:crypto.randomUUID(),material:sheet.material,t:sheet.thickness,w:Math.floor(r.w),h:Math.floor(r.h),location:sheet.location||'Sex'}));
}
export function confirmCut(state,project,signature,analysis){
  if(findCut(state,project,signature))throw Error('Bu kesim avval tasdiqlangan.');
  if(!analysis.sheets.length||analysis.unplaced.length)throw Error('Barcha detallarni avval joylashtiring.');
  const ids=new Set(analysis.sheets.map(s=>s.offcutId).filter(Boolean));
  const used=state.pieces.filter(r=>ids.has(r.id));
  if(used.length!==ids.size)throw Error('Qoldiq boshqa buyurtmada ishlatilgan.');
  const returned=analysis.sheets.filter(s=>!s.pricedByArea).flatMap(s=>reusablePieces(s,analysis.settings));
  state.pieces=state.pieces.filter(r=>!ids.has(r.id)).concat(returned);
  state.cuts.push({job:project.jobId,signature,used,at:Date.now()});
}
