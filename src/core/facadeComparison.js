import {analyzeWithStock} from './offcuts.js';

const isFacade=part=>['door','drawerFront','filler'].includes(part.role);

export function compareFacadeMaterials(project,current,stock,materials){
  const editedModules=new Set(current.parts.filter(isFacade).map(part=>part.moduleId));
  if(!editedModules.size)return [];
  return materials.map(material=>{
    const variant={...project,modules:project.modules.map(module=>editedModules.has(module.id)?{...module,front:material}:module)};
    const {analysis}=analyzeWithStock(variant,stock);
    const facadeIds=new Set(analysis.parts.filter(part=>isFacade(part)&&part.material===material).map(part=>part.id));
    const newSheets=analysis.sheets.filter(sheet=>!sheet.offcutId&&!sheet.pricedByArea);
    return {material,facades:facadeIds.size,facadeSheets:newSheets.filter(sheet=>sheet.items.some(item=>facadeIds.has(item.partId))).length,
      sheets:newSheets.length,unplaced:analysis.unplaced.length,total:analysis.totals.total,difference:analysis.totals.total-current.totals.total};
  });
}
