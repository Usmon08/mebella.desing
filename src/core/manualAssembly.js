// Exact dimensions and stable locally scoped keys for user-authored furniture.
import {edgeBand,edgeLengthM} from './edgebandEngine.js';
import {partCode} from './partCode.js';
export const detailAxes=['sx','sy','sz'];
const planeAxes={xy:['sx','sy','sz'],xz:['sx','sz','sy'],zy:['sz','sy','sx']};
export const detailSizeAxes=plane=>planeAxes[plane]||planeAxes.xy;
export const boardThicknesses=[16,18];

export function restoreBoardPlane(part){
 if(part.role!=='panel'||part.t<=80||part.outline||part.cutouts?.length)return;
 // Older free boards could have been sized in world axes. Recover the cut
 // plane only when a single physical axis clearly identifies 16/18 mm stock.
 const thin=detailAxes.filter(axis=>boardThicknesses.includes(part[axis]));
 if(thin.length!==1)return;
 const plane={sx:'zy',sy:'xz',sz:'xy'}[thin[0]];
 if(plane===part.plane)return;
 const [w,h,t]=detailSizeAxes(plane);
 part.plane=plane;
 part.w=part[w];part.h=part[h];part.t=part[t];
 if(part.manualAssembly)part.grainAxis='x';else part.grainAxis='y';
 part.edgeM=edgeLengthM(part);
}
export const DETAIL_MIN=1,DETAIL_MAX=15000;
const round=n=>Math.round(n*100)/100;
const finite=(n,min,max)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max;
export const validDetailKey=key=>typeof key==='string'&&key.length<=180&&/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*$/.test(key)&&!key.split('/').some(k=>['__proto__','constructor','prototype'].includes(k));
export function relativeDetailKey(module,partId){
 const prefix=module.id+'/';const key=typeof partId==='string'&&partId.startsWith(prefix)?partId.slice(prefix.length):null;
 return validDetailKey(key)?key:null;
}
export const detailDimensions=(module,id)=>{const key=relativeDetailKey(module,id);return key&&Object.hasOwn(module.partDimensions||{},key)?module.partDimensions[key]:{}};
export function setDetailDimensions(module,part,patch){
 const key=relativeDetailKey(module,part.id);if(!key)throw Error('Detal topilmadi.');
 const next={...module.partDimensions},before={...detailDimensions(module,part.id)};
 if(patch===null)delete next[key];
 else{
   for(const [axis,v] of Object.entries(patch)){
     if(!detailAxes.includes(axis)||!finite(v,DETAIL_MIN,DETAIL_MAX))throw Error('Detal o‘lchami 1–15000 mm oralig‘ida musbat son bo‘lsin.');
     before[axis]=round(v);
   }
   if(part.role==='panel'&&Object.hasOwn(planeAxes,part.plane))before.plane=part.plane;
   if(Object.keys(before).length)next[key]=before;
 }
 if(Object.keys(next).length)module.partDimensions=next;else delete module.partDimensions;
}
export function normalizeDetailDimensions(raw){
 const next={};if(!raw||typeof raw!=='object'||Array.isArray(raw))return next;
 for(const [key,row] of Object.entries(raw).slice(0,1000)){
   if(!validDetailKey(key)||!row||typeof row!=='object')continue;
   const valid=Object.fromEntries(detailAxes.filter(k=>finite(row[k],DETAIL_MIN,DETAIL_MAX)).map(k=>[k,round(row[k])]));
   if(typeof row.plane==='string'&&Object.hasOwn(planeAxes,row.plane))valid.plane=row.plane;
   if(Object.keys(valid).length)next[key]=valid;
 }
 return next;
}
export function normalizeDetailMaterials(raw){
 const next={};if(!raw||typeof raw!=='object'||Array.isArray(raw))return next;
 for(const [key,id] of Object.entries(raw).slice(0,1000))if(validDetailKey(key)&&typeof id==='string'&&id.length<=100)next[key]=id;
 return next;
}
export function setDetailMaterial(module,partId,material){
 const key=relativeDetailKey(module,partId);if(!key)throw Error('Detal topilmadi.');
 const next={...module.partMaterials};if(material===null)delete next[key];else next[key]=material;
 if(Object.keys(next).length)module.partMaterials=next;else delete module.partMaterials;
}
export function applyDetailMaterial(part,module,stock){
 const key=relativeDetailKey(module,part.id),id=key&&Object.hasOwn(module.partMaterials||{},key)?module.partMaterials[key]:null;
 if(id&&stock.has(id)){const m=stock.get(id);part.material=id;part.grain=!!m.grain;part.overridden=true;part.manualMaterial=true;}
}
export function applyDetailDimensions(part,module) {
 const saved=detailDimensions(module,part.id);
 if(!Object.keys(saved).length)return;
 const oldW=part.w,oldH=part.h;
 const hasPlane=part.role==='panel'&&typeof saved.plane==='string'&&Object.hasOwn(planeAxes,saved.plane);
 if(hasPlane)part.plane=saved.plane;
 for(const axis of detailAxes)if(finite(saved[axis],DETAIL_MIN,DETAIL_MAX))part[axis]=round(saved[axis]);
 const [a,b,c]=detailSizeAxes(part.plane);
 part.w=part[a];part.h=part[b];part.t=part[c];
 if(oldW>0&&oldH>0){
   if(part.outline)part.outline=part.outline.map(([x,y])=>[round(x*part.w/oldW),round(y*part.h/oldH)]);
   if(part.cutouts)part.cutouts=part.cutouts.map(c=>({...c,x:round(c.x*part.w/oldW),w:round(c.w*part.w/oldW),y:round(c.y*part.h/oldH),h:round(c.h*part.h/oldH)}));
 }
 part.edgeM=edgeLengthM(part);part.overridden=true;part.manualDimensions=true;
 return hasPlane;
}
export const assemblyTemplate={id:'free-assembly',name:'Erkin modul',kind:'custom',category:'Alohida detal',w:600,h:16,d:500,leg:0,doors:0,drawers:0,shelves:0,installHeight:0,manualParts:[{key:'manual1',name:'Detal 1',plane:'xz',x:0,y:0,z:0,sx:600,sy:16,sz:500,material:'oak'}]};
const axes=['x','y','z'];
export function normalizeManualParts(raw){
 if(!Array.isArray(raw))return [];
 const seen=new Set(),result=[];
 for(const item of raw.slice(0,300)){
   if(!item||!/^manual[1-9][0-9]{0,8}$/.test(item.key)||seen.has(item.key)||!['xy','xz','zy'].includes(item.plane))continue;
   if(!axes.every(k=>finite(item[k],-50000,50000))||!detailAxes.every(k=>finite(item[k],DETAIL_MIN,DETAIL_MAX)))continue;
   seen.add(item.key);
   result.push({key:item.key,name:String(item.name||'Detal').slice(0,100),plane:item.plane,material:String(item.material||'oak').slice(0,100),...Object.fromEntries([...axes,...detailAxes].map(k=>[k,round(item[k])]))});
 }
 return result;
}
export function buildManualParts(module,stock){
 return normalizeManualParts(module.manualParts).map(item=>{
   const {key,name,plane,x,y,z,sx,sy,sz}=item,id=module.id+'/'+key;
   const [w,h,t]=plane==='xy'?[sx,sy,sz]:plane==='xz'?[sx,sz,sy]:[sz,sy,sx];
   const mat=stock.get(item.material)||stock.get(module.body)||stock.get('oak');
   const {edges,edgeM}=edgeBand(w,h,'');
   return {id,code:partCode(id),moduleId:module.id,moduleName:module.name,name,role:'panel',plane,x,y,z,sx,sy,sz,w,h,t,material:mat?.id||'oak',grain:!!mat?.grain,grainAxis:'x',edges,edgeM,edgeThickness:0,manualAssembly:true};
 });
}
export function appendManualPart(module,parts,plane='xy',size={},name){
 if(!['xy','xz','zy'].includes(plane))throw Error('Detal tekisligi noto‘g‘ri.');
 const list=normalizeManualParts(module.manualParts);
 if(list.length>=300)throw Error('Bir modulda 300 tagacha qo‘lda qo‘shiladigan detal bo‘ladi.');
 // Never reuse an ID that still has a drilling/edge/size override.
 let n=Math.max(Number(module.manualPartSequence)||0,...list.map(p=>Number(p.key.slice(6))),0)+1;
 if(n>999999999)throw Error('Detal identifikatori chegarasiga yetdi.');
 const thickness=Number(module.thickness)===18?18:16;
 const extent=Math.max(0,...parts.map(p=>p.x+p.sx));
 const dims=plane==='xy'?{sx:600,sy:600,sz:thickness}:plane==='xz'?{sx:600,sy:thickness,sz:500}:{sx:thickness,sy:600,sz:500};
 const item={key:'manual'+n,name:name||'Detal '+n,plane,x:extent,y:0,z:0,...dims,material:module.body||'oak',...size};
 if(!normalizeManualParts([item]).length)throw Error('Detal o‘lchami yoki joylashuvi noto‘g‘ri.');
 module.manualPartSequence=n;module.manualParts=[...list,item];
 return module.id+'/'+item.key;
}
export function deleteManualPart(module,partId){
 const key=relativeDetailKey(module,partId),list=normalizeManualParts(module.manualParts);
 if(!list.some(p=>p.key===key))return false;
 if(module.kind==='custom'&&list.length===1)throw Error('Modulda kamida bitta detal qolsin. Butun modulni o‘chirish mumkin.');
 module.manualParts=list.filter(p=>p.key!==key);
 for(const field of ['partDimensions','partMaterials','partOffsets','partEdgeBands','detailSettings']){
   if(module[field]&&Object.hasOwn(module[field],key)){const next={...module[field]};delete next[key];module[field]=next;}
 }
 // Manual hole records are part-specific and must not follow another detail.
 if(Array.isArray(module.holes))module.holes=module.holes.filter(h=>h.partId!==partId);
 return true;
}
export function updateAssemblyEnvelope(module,parts){
 if(module.kind!=='custom'||!parts.length)return;
 // Keep a stable origin while extending the editable assembly; if a panel is
 // moved before zero, rebase every source panel and the rotated world origin.
 const min=Object.fromEntries(axes.map(k=>[k,Math.min(0,...parts.map(p=>p[k]))]));
 if(axes.some(k=>min[k]<0)){
   const rad=(module.rotation||0)*Math.PI/180;
   module.x=round((module.x||0)+min.x*Math.cos(rad)+min.z*Math.sin(rad));
   module.z=round((module.z||0)-min.x*Math.sin(rad)+min.z*Math.cos(rad));module.y=round((module.y||0)+min.y);
   module.manualParts=module.manualParts.map(p=>({...p,x:round(p.x-min.x),y:round(p.y-min.y),z:round(p.z-min.z)}));
 }
 for(const [axis,dim,field] of [['x','sx','w'],['y','sy','h'],['z','sz','d']])module[field]=Math.max(1,round(Math.max(...parts.map(p=>p[axis]+p[dim]))-min[axis]));
}
