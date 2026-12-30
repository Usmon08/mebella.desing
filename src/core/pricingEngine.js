import {orderedEdge} from './edgebandEngine.js';
import {isAppliance} from './parametricEngine.js';
import {cuttingRate,edgeServiceRows,drillingServiceRows} from './mirosServices.js';
const cost=value=>Math.max(0,Number(value)||0);
const partArea=part=>part.w*part.h/1e6;

function priceAreaMaterials(parts, stock, prices, role) {
  const areas=new Map();
  for(const part of parts) {
    if(part.role!==role)continue;
    areas.set(part.material,(areas.get(part.material)||0)+partArea(part));
  }
  return [...areas].map(([material,area])=>{
    const board=stock.get(material);
    const sheetArea=board ? partArea(board) : 0;
    const standardRate=sheetArea>0 ? Math.round(board.price/sheetArea) : 0;
    const price=cost(prices?.[material] ?? standardRate);
    return {material,area,price,total:Math.round(area*price)};
  });
}

/** Existing material charge, independent of cutting services and markup. */
export function sheetMaterialCharge(sheet,settings){
  if(sheet.pricedByArea)return 0;
  if(sheet.panelSaw&&settings.sawMaterialBilling==='netArea'&&!sheet.offcutId){
    const gross=sheet.w*sheet.h/1e6;
    return Math.round(sheet.price*Math.max(0,gross-sheet.remnantArea)/gross);
  }
  return sheet.price;
}
export function priceProject(modules, parts, holes, hardware, sheets, settings, stock, consumables) {
  const sheetMaterial=sheets.reduce((value,sheet)=>value+sheetMaterialCharge(sheet,settings),0);
  const worktopCosts=priceAreaMaterials(parts,stock,settings.worktopPrices,'worktop');
  const glassCosts=priceAreaMaterials(parts,stock,settings.glassPrices,'glass');
  const glass=glassCosts.reduce((value,row)=>value+row.total,0);
  const worktop=worktopCosts.reduce((value,row)=>value+row.total,0);
  const worktopArea=worktopCosts.reduce((value,row)=>value+row.area,0);
  const material=sheetMaterial+worktop+glass;
  const hw=hardware.reduce((v,r)=>v+r.total,0);
  const consumablesCost=consumables.reduce((sum,row)=>sum+row.total,0);
  const edgeM=orderedEdge(parts,cost(settings.edgeWaste));
  const edgeRows=edgeServiceRows(parts,settings.edgeServicePrices).map(row=>({...row,
    meters:row.meters*(1+cost(settings.edgeWaste)/100),
    total:Math.round(row.meters*(1+cost(settings.edgeWaste)/100)*row.rate)}));
  const edge=edgeRows.reduce((sum,row)=>sum+row.total,0);
  const basis=settings.algorithm==='panelSaw'&&['length','perimeter','netArea','partArea'].includes(settings.sawCutBilling)?settings.sawCutBilling:'sheet';
  const cuttingRows=sheets.filter(sheet=>!sheet.pricedByArea&&(basis!=='sheet'||!sheet.offcutId)).map(sheet=>{
    const unitRate=basis==='sheet'?cost(settings.cuttingPrices?.[sheet.material]??cuttingRate(stock.get(sheet.material))):cost(settings.sawCutUnitPrice);
    const quantity=basis==='length'?(sheet.cutLength||0):basis==='perimeter'?sheet.items.reduce((v,p)=>v+2*(p.w+p.h)/1000,0):
      basis==='netArea'?Math.max(0,sheet.w*sheet.h/1e6-(sheet.remnantArea||0)):basis==='partArea'?sheet.usedArea:1;
    return {material:sheet.material,number:sheet.number,rate:basis==='sheet'?unitRate:Math.round(quantity*unitRate),basis,quantity,unitRate};
  });
  const cutting=cuttingRows.reduce((sum,row)=>sum+row.rate,0);
  const drillingRows=drillingServiceRows(holes,settings.drillingPrices);
  const drilling=drillingRows.reduce((sum,row)=>sum+row.total,0);
  const area=parts.reduce((v,p)=>v+partArea(p),0);
  const labor=Math.round(settings.laborBasis==='area' ? area*cost(settings.laborPerM2) :
    modules.filter(m=>!isAppliance(m)&&m.kind!=='panel').length*cost(settings.labor));
  const delivery=modules.length ? cost(settings.delivery) : 0, extra=modules.length ? cost(settings.extra) : 0;
  // Presadka is a separately quoted workshop service. Never include it in
  // the order subtotal, markup, customer link or default agreed price.
  const subtotal=material+hw+consumablesCost+edge+cutting+labor+delivery+extra;
  const markup=Math.round(subtotal*cost(settings.markup)/100);
  const used=sheets.reduce((v,s)=>v+s.usedArea,0);
  const purchased=sheets.reduce((v,s)=>v+s.w*s.h/1e6,0);
  const totals={material,sheetMaterial,worktop,worktopArea,glass,hardware:hw,consumables:consumablesCost,edge,cutting,drilling,labor,delivery,extra,markup,subtotal,total:subtotal+markup,
    area,edgeM,wastePct:purchased?100*(1-used/purchased):0,
    partCount:parts.length,sheetCount:sheets.length,moduleCount:modules.length};
  return {totals,worktopCosts,glassCosts,cuttingRows,edgeRows,drillingRows};
}

