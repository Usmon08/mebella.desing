import {partsForModule} from './parametricEngine.js';
import {setDetailDimensions,setDetailMaterial,appendManualPart,deleteManualPart,updateAssemblyEnvelope} from './manualAssembly.js';
import {translatePart} from './partPositions.js';
// Copy-on-write: a failed/invalid request never updates the active project.
export function detailMutation(module,project,action){
 const next=structuredClone(module),before=partsForModule(module,project);
 let partId=action.partId,part=before.find(p=>p.id===partId);
 if(action.kind==='append'){
   partId=appendManualPart(next,before,action.plane,{...(next.kind==='custom'?{}:{x:0}),...(action.size||{})});
 }else if(action.kind==='resize'){
   if(!part)throw Error('Detal tanlanmagan.');
   setDetailDimensions(next,part,action.patch);
 }else if(action.kind==='material'){
   if(!part)throw Error('Detal tanlanmagan.');
   if(action.material!==null&&!action.material)throw Error('Materialni tanlang.');
   setDetailMaterial(next,partId,action.material);
 }else if(action.kind==='move'){
   if(!part)throw Error('Detal tanlanmagan.');
   const delta=action.delta;
   if(delta&&Object.values(delta).some(v=>typeof v!=='number'||!Number.isFinite(v)))throw Error('Detal joylashuvi noto‘g‘ri.');
   translatePart(next,partId,delta);
 }else if(action.kind==='remove'){
   if(!deleteManualPart(next,partId))throw Error('Faqat qo‘lda qo‘shilgan detalni bu yerda olib tashlash mumkin.');
 }else throw Error('Noma’lum detal amali.');
 let parts=partsForModule(next,project);
 updateAssemblyEnvelope(next,parts);
 if(next.kind==='custom')parts=partsForModule(next,project);
 if(!parts.length||parts.some(p=>['sx','sy','sz'].some(k=>!Number.isFinite(p[k])||p[k]<=0)))throw Error('Detal geometriyasi noto‘g‘ri.');
 return {module:next,parts,previous:before,partId:action.kind==='remove'?parts[0]?.id:partId};
}
