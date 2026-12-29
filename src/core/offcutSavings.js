import {nestParts} from './nestingEngine.js';
import {sheetMaterialCharge} from './pricingEngine.js';

const cache=new WeakMap();
const board=s=>!s.pricedByArea;
const key=s=>JSON.stringify([s.material,s.thickness]);
const full=s=>board(s)&&!s.offcutId;
const count=sheets=>sheets.reduce((n,s)=>n+s.items.length,0);

/** Compare the same parts/settings with zero offcuts. Does not change the
 * project, warehouse, confirmations, actual nesting or estimate. Costs use
 * project catalog prices; no claimed real supplier invoice or cash profit. */
export function offcutSavings(analysis){
 if(cache.has(analysis))return cache.get(analysis);
 const current=analysis.sheets,materials=new Map(analysis.materials.map(m=>[m.id,m]));
 const used=current.filter(s=>s.offcutId&&board(s));
 const baseline=used.length?nestParts(analysis.parts,materials,analysis.settings,[]):{sheets:current,unplaced:analysis.unplaced};
 const complete=!analysis.unplaced.length&&!baseline.unplaced.length&&count(current)===analysis.parts.length&&count(baseline.sheets)===analysis.parts.length;
 const rows=new Map();
 const get=s=>{
   const k=key(s);
   if(!rows.has(k))rows.set(k,{material:s.material,thickness:s.thickness,newWith:0,newWithout:0,offcuts:0,reusedArea:0,stockWith:0,stockWithout:0,chargeWith:0,chargeWithout:0});
   return rows.get(k);
 };
 for(const s of current.filter(board)){
   const r=get(s);
   if(s.offcutId){r.offcuts++;r.reusedArea+=s.usedArea||0;}
   else {r.newWith++;r.stockWith+=s.price||0;}
   r.chargeWith+=sheetMaterialCharge(s,analysis.settings);
 }
 for(const s of baseline.sheets.filter(board)){
   const r=get(s);r.newWithout++;r.stockWithout+=s.price||0;r.chargeWithout+=sheetMaterialCharge(s,analysis.settings);
 }
 const totals={newWith:0,newWithout:0,offcuts:0,reusedArea:0,stockWith:0,stockWithout:0,chargeWith:0,chargeWithout:0};
 for(const r of rows.values())for(const k of Object.keys(totals))totals[k]+=r[k];
 const result={complete,placed:count(current),baselinePlaced:count(baseline.sheets),requested:analysis.parts.length,rows:[...rows.values()],...totals};
 cache.set(analysis,result);return result;
}
