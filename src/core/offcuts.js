import {readWarehouse,saveWarehouse} from '../../web/warehouse'
import {analyze} from './index.js';
import {panelSawOptions,usableRemnant} from './panelSawEngine.js';
import {sheetSize} from './nestingEngine.js';
export function readStock(){
  return readWarehouse('offcuts');
}
export async function updateStock(rev,change){
  const state=readStock();
  if(state.rev!==rev)throw Error('Ombor yangilandi. Raskroyni qayta tekshiring.');
  change(state);
  await saveWarehouse('offcuts',rev,state);
}
export function analyzeWithStock(project,state){
  let signature,cut;
  const analysis=analyze(project,(parts,materials,settings)=>{
    const sizes=[...new Set(parts.map(p=>p.material))].sort().map(id=>{
      const material=materials.get(id);
      return [id,material?sheetSize(material,settings):null];
    });
    signature=JSON.stringify([settings.kerf,settings.margin,settings.algorithm,settings.allowRotation,sizes,
      parts.map(p=>[p.id,p.material,p.w,p.h,p.t,p.grain,p.grainAxis,p.role==='worktop']),
      ...(settings.algorithm==='panelSaw'?['panelSaw-v1',panelSawOptions(settings),panelSawOptions(settings,true)]:[])]);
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
  if(sheet.panelSaw){
    const o=panelSawOptions(settings,Boolean(sheet.offcutId));
    return (sheet.remnants||[]).filter(r=>r.reusable).map(r=>({w:Math.floor(r.w+1e-7),h:Math.floor(r.h+1e-7)})).filter(r=>usableRemnant(r,o))
      .map(r=>({id:crypto.randomUUID(),material:sheet.material,t:sheet.thickness,w:r.w,h:r.h,location:sheet.location||'Sex'}));
  }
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
  if(state.cuts.some(c=>c.job===project.jobId&&c.signature!==signature&&(analysis.settings.algorithm==='panelSaw'||String(c.signature).includes('panelSaw-v1'))))
    throw Error('Shu buyurtmaning oldingi kesimi tasdiqlangan. Yangi kesim uchun alohida buyurtma loyihasini oching; ombor qayta yechilmadi.');
  if(!analysis.sheets.length||analysis.unplaced.length)throw Error('Barcha detallarni avval joylashtiring.');
  const ids=new Set(analysis.sheets.map(s=>s.offcutId).filter(Boolean));
  const used=state.pieces.filter(r=>ids.has(r.id));
  if(used.length!==ids.size)throw Error('Qoldiq boshqa buyurtmada ishlatilgan.');
  const returned=analysis.sheets.filter(s=>!s.pricedByArea).flatMap(s=>reusablePieces(s,analysis.settings));
  state.pieces=state.pieces.filter(r=>!ids.has(r.id)).concat(returned);
  state.cuts.push({job:project.jobId,signature,used,at:Date.now()});
}
