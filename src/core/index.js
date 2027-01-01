import {withCarcassThickness} from './projectCarcass.js';
import { defaultSettings, effectiveCatalog, materials, hardwareCatalog } from './catalog.js';
import { partsForModule } from './parametricEngine.js';
import { drillModule } from './drillingEngine.js';
import { hardwareForModule } from './hardwareEngine.js';
import { nestParts } from './nestingEngine.js';
import { priceProject } from './pricingEngine.js';
import { sheetProfile } from './sheetProfiles.js';
import { isOrderConsumable, orderConsumables } from './orderConsumables.js';
import { joinRuns } from './worktops.js';
export { catalog,categories,materials,hardwareCatalog,createModule,defaultSettings,blankPanelTemplate } from './catalog.js';
export { partsForModule } from './parametricEngine.js';
export { computeCountertopCutouts,calculateLShapedCountertop } from './worktops.js';
export { nestParts } from './nestingEngine.js';

/** Final countertop segments with cutouts in each owner's local coordinates.
 * Omits drilling, packing, and estimates when rebuilding the viewport. */
export function worktopsForScene(project) {
  const settings={...defaultSettings,...project.settings}, modules=project.modules || [];
  const stock=effectiveCatalog(materials,project.materials,settings.materialPrices);
  const segments=modules.filter(m=>m.worktop || m.kind==='countertop' || m.leg>0)
    .flatMap(m=>partsForModule(m,project,stock).filter(p=>p.role==='worktop' || p.role==='plinth'));
  return joinRuns(segments,modules,stock,settings);
}

export function analyze(project,offcuts=[]) {
  const settings={...defaultSettings,...project.settings}, modules=project.modules || [];
  if(settings.edgeServicePrices==null&&Number.isFinite(project.settings?.edgePrice)&&project.settings.edgePrice!==defaultSettings.edgePrice){
    settings.edgeServicePrices=Object.fromEntries(['thin','medium','thick'].map(key=>[key,project.settings.edgePrice]));
  }
  const stock=effectiveCatalog(materials,project.materials,settings.materialPrices);
  for (const material of stock.values()) {
    const price=sheetProfile(material,settings)?.price;
    if (Number.isFinite(price) && price>=0) material.price=price;
  }
  const fixtures=effectiveCatalog(hardwareCatalog,project.hardwareCatalog,settings.hardwarePrices);
  const each=[], holes=[], quantities=new Map(), moduleHardware={};
  for(const module of modules) {
    const m=withCarcassThickness(module,settings);
    const useDowels=m.personalTemplateSettings?.useDowels??settings.useDowels;
    const panels=partsForModule(m,project,stock), drills=drillModule(m,panels,settings).filter(hole=>useDowels!==false||hole.type!=='dowel');
    const bill=hardwareForModule(m,panels,drills);
    if(useDowels===false)delete bill.dowel;
    for (const [id,n] of Object.entries(bill)) quantities.set(id,(quantities.get(id)||0)+n);
    moduleHardware[m.id]=Object.entries(bill).map(([id,qty])=>({...fixtures.get(id),id,qty,total:Math.round(qty*(fixtures.get(id)?.price||0))}));
    each.push(...panels);holes.push(...drills);
  }
  const hardware=[...quantities].filter(([id])=>!isOrderConsumable(id)).map(([id,n])=>{
    const row=fixtures.get(id)||{id,name:id,price:0,unit:'dona'}, qty=Math.round(n*10000)/10000;
    return {...row,qty,total:Math.round(qty*row.price)};
  });
  const parts=joinRuns(each,modules,stock,settings);
  const splits=new Map();
  for(const part of parts.filter(p=>p.sourcePartId)){
    if(!splits.has(part.sourcePartId))splits.set(part.sourcePartId,[]);
    splits.get(part.sourcePartId).push(part);
  }
  const finalHoles=holes.map(hole=>{
    const candidates=splits.get(hole.partId);
    if(!candidates)return hole;
    const part=candidates.find(p=>hole.x<p.sourceOffset+p.w)||candidates.at(-1);
    return {...hole,partId:part.id,partName:part.name,code:part.code,x:hole.x-part.sourceOffset};
  });
  const pieces=typeof offcuts==='function'?offcuts(parts,stock,settings):offcuts;
  const {sheets,unplaced}=nestParts(parts,stock,settings,pieces);
  const consumables=orderConsumables(modules.length);
  const {totals,worktopCosts,glassCosts,cuttingRows,edgeRows,drillingRows}=priceProject(modules,parts,finalHoles,hardware,sheets,settings,stock,consumables);
  return {availableOffcuts:pieces,parts,holes:finalHoles,hardware,consumables,sheets,unplaced,totals,worktopCosts,glassCosts,cuttingRows,edgeRows,drillingRows,settings,materials:[...stock.values()],hardwareCatalog:[...fixtures.values()],moduleHardware};
}

