import {el,field,numeric,select,button,note} from './common.js';
import {drillFaces,drillError} from '../core/drillEditing.js';
export function drillEditor(part,hole,mod,api,done){
  const current=hole||{label:'Qo‘shimcha teshik',face:'Ichki yuza',x:Math.min(50,part.w/2),y:Math.min(50,part.h/2),diameter:5,depth:Math.min(10,part.t)};
  const name=el('input','rp-input');name.value=current.label;name.maxLength=120;
  const face=select([...new Set([...drillFaces,current.face])].map(v=>[v,v]),current.face);
  const controls={x:numeric(current.x,0,part.w),y:numeric(current.y,0,part.h),diameter:numeric(current.diameter,.1,Math.max(part.w,part.h)),depth:numeric(current.depth,.1,Math.max(part.w,part.h,part.t))};
  const error=el('p','rp-alert');error.setAttribute('role','alert');error.hidden=true;
  const form=el('form','rp-section',el('h3','rp-h3',hole?'Teshikni tahrirlash':'Teshik qo‘shish'),
    el('div','rp-controls',field('Nomi',name),field('Yuza / qirra',face),...Object.entries(controls).map(([k,input])=>field(({x:'X, mm',y:'Y, mm',diameter:'Diametr, mm',depth:'Chuqurlik, mm'})[k],input))),
    note('Qirra tanlanganda kirish koordinatasi avtomatik qo‘yiladi. X/Y chap pastki burchakdan hisoblanadi.'),error);
  face.addEventListener('change',()=>{
    if(face.value==='Chap qirra')controls.x.value=0;
    if(face.value==='O‘ng qirra')controls.x.value=part.w;
    if(face.value==='Old qirra')controls.y.value=part.h;
    if(face.value==='Orqa qirra')controls.y.value=0;
  });
  const save=button('Saqlash',()=>{},true);save.type='submit';
  form.append(el('div','rp-actions',save,button('Bekor qilish',done)));
  form.addEventListener('submit',event=>{
    event.preventDefault();
    const values={label:name.value.trim()||'Teshik',face:face.value,...Object.fromEntries(Object.entries(controls).map(([k,input])=>[k,input.valueAsNumber]))};
    const message=drillError(part,values);if(message){error.hidden=false;error.textContent=message;return;}
    if(hole)api.updateModule(mod.id,{drillOverrides:[...(mod.drillOverrides||[]).filter(r=>r.key!==hole.editKey),{key:hole.editKey,...values}]});
    else api.updateModule(mod.id,{holes:[...(mod.holes||[]),{id:crypto.randomUUID(),partId:part.id,...values}]});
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
