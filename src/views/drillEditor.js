import {el,field,numeric,select,button,note} from './common.js';
import {drillFaces} from '../core/drillEditing.js';
import {productionDrillError} from '../core/productionChecks.js';
import {edgeDrill} from '../core/drillGeometry.js';
import {fixedEntry,newHoleOnSurface,storedManualHole} from '../core/drillSurfaces.js';
import {tr} from '../i18n/language.js';
export function drillEditor(part,hole,mod,api,done,surface='all'){
  const current=hole||newHoleOnSurface(part,surface);
  const name=el('input','rp-input');name.value=current.label;name.maxLength=120;
  const face=select([...new Set([...drillFaces,current.face])].map(v=>[v,tr(v==='Tashqi yuza'?'Orqa yuza · tashqi':v==='Ichki yuza'?'Old yuza · ichki':v)]),current.face);
  face.setAttribute('aria-label',tr('Yuza / qirra'));
  const controls={x:numeric(current.x,0,part.w),y:numeric(current.y,0,part.h),diameter:numeric(current.diameter,.1,Math.max(part.w,part.h)),depth:numeric(current.depth,.1,Math.max(part.w,part.h,part.t))};
  Object.entries(controls).forEach(([key,input])=>input.setAttribute('aria-label',tr(({x:'X, mm',y:'Y, mm',diameter:'Diametr, mm',depth:'Chuqurlik, mm'})[key])));
  const hint=note('');
  const error=el('p','rp-alert');error.setAttribute('role','alert');error.hidden=true;
  const form=el('form','rp-section',el('h3','rp-h3',hole?'Teshikni tahrirlash':'Teshik qo‘shish'),
    el('div','rp-controls',field('Nomi',name),field('Yuza / qirra',face),...Object.entries(controls).map(([k,input])=>field(({x:'X, mm',y:'Y, mm',diameter:'Diametr, mm',depth:'Chuqurlik, mm'})[k],input))),
    hint,error);
  function updateFace(){
    const locked=fixedEntry(part,face.value),dir=edgeDrill({face:face.value});
    for(const axis of ['x','y']){controls[axis].readOnly=Object.hasOwn(locked,axis);if(controls[axis].readOnly)controls[axis].value=locked[axis];}
    controls.diameter.max=String(dir?Math.min(part.t,dir.dx?part.h:part.w):Math.min(part.w,part.h));
    controls.depth.max=String(dir?(dir.dx?part.w:part.h):part.t);
    hint.textContent=dir?`Qirra: ${part.t} mm qalinlik. Teshik o‘qi markazda (${part.t/2} mm). ${dir.dx?'Y':'X'} bo‘yicha joyini kiriting.`:
      'X/Y old yuzaning chap pastki burchagidan hisoblanadi. Orqa yuza chizmada aks ettiriladi.';
  }
  face.addEventListener('change',updateFace);updateFace();
  const save=button('Saqlash',()=>{},true);save.type='submit';
  form.append(el('div','rp-actions',save,button('Bekor qilish',done)));
  form.addEventListener('submit',event=>{
    event.preventDefault();
    const values={label:name.value.trim()||'Teshik',face:face.value,...Object.fromEntries(Object.entries(controls).map(([k,input])=>[k,input.valueAsNumber]))};
    const message=productionDrillError(part,values);if(message){error.hidden=false;error.textContent=message;return;}
    if(hole)api.updateModule(mod.id,{drillOverrides:[...(mod.drillOverrides||[]).filter(r=>r.key!==hole.editKey),{key:hole.editKey,...values}]});
    else api.updateModule(mod.id,{holes:[...(mod.holes||[]),{id:crypto.randomUUID(),partId:part.id,...storedManualHole(part,mod,values)}]});
    done();
  });
  return form;
}
export function deleteDrill(mod,hole,api){
  api.updateModule(mod.id,{drillOverrides:[...(mod.drillOverrides||[]).filter(r=>r.key!==hole.editKey),{key:hole.editKey,removed:true}]});
}
export function resetDrills(mod,part,api){
  const custom=(mod.holes||[]).filter(h=>h.partId===part.id||h.part===part.name||h.part===part.legacyName);
  const prefix=part.id.slice(mod.id.length)+'|';
  api.updateModule(mod.id,{holes:(mod.holes||[]).filter(h=>!custom.includes(h)),
    drillOverrides:(mod.drillOverrides||[]).filter(r=>!r.key.startsWith(prefix)&&!custom.some(h=>'manual:'+h.id===r.key))});
}
