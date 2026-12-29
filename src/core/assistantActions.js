// The action workspace is a local, deterministic parser, never arbitrary model
// tool output. Preview and apply use the same validator; no API call or data write.
import {catalog,createModule,materials,effectiveCatalog} from './catalog.js';
import {partsForModule,isAppliance} from './parametricEngine.js';
import {singleDoorCandidate,storedSingleDoorHingeSide} from './doorOpening.js';
import {placementIssue} from '../scene/placement.js';

const clean=v=>String(v??'').normalize('NFKC').toLowerCase().replace(/[’‘ʼʻ`´]/g,"'").replace(/\s+/g,' ').trim();
const stateOf=project=>JSON.stringify(project);
const roomOf=project=>project.room||project.settings?.room||{};
const stockOf=project=>effectiveCatalog(materials,project.materials||[]);
const axes={w:'Eni',h:'Balandligi',d:'Chuqurligi'};
const amount=(value,unit)=>Number(value.replace(',','.'))*(unit==='sm'||unit==='cm'?10:1);
const targets={selected:'',left:'chapdagi',right:"o'ngdagi"};
const selectTarget=(project,selectedId,command)=>{
  const target=command.match(/^(chapdagi|o'ngdagi) (?:shkafni|modulni|tumbani) /);
  if(!target)return {module:project.modules.find(m=>m.id===selectedId),rest:command.replace(/^tanlangan (?:shkafni|modulni|tumbani) /,'')};
  const ordered=[...project.modules].sort((a,b)=>target[1]===targets.left?a.x-b.x:b.x-a.x);
  if(ordered.length>1&&Math.abs(ordered[0].x-ordered[1].x)<1)throw Error('Bir xil joydagi bir nechta modul bor. Kerakli modulni tanlang.');
  return {module:ordered[0],rest:command.slice(target[0].length)};
};
function checkCandidate(module,project){
  if(!['w','h','d'].every(k=>Number.isFinite(module[k])&&module[k]>=((k==='d'&&module.kind==='panel')?3:10)&&module[k]<=15000))throw Error('O‘lcham ruxsat etilgan chegaradan chiqdi.');
  const hit=placementIssue(module,project.modules,roomOf(project),stockOf(project));
  if(hit)throw Error(hit.message);
  const parts=partsForModule(module,project);
  if(!isAppliance(module)&&!parts.length)throw Error('Konstruksiyadan ishlab chiqariladigan detal olinmadi.');
  if(parts.some(p=>!['w','h','t'].every(k=>Number.isFinite(p[k])&&p[k]>0)))throw Error('Konstruksiyada noto‘g‘ri detal o‘lchami bor.');
}
const requireTarget=module=>{if(!module)throw Error('Avval tahrirlanadigan modulni tanlang.');};
function plannedPatch(module,patch,project,label){
  requireTarget(module);
  const next={...module,...patch};
  checkCandidate(next,project);
  return {kind:'patch',id:module.id,patch,label:module.name+' · '+label};
}
function parseAction(raw,project,selectedId,create=createModule,nextPosition){
  const command=clean(raw).replace(/[.!?]+$/,'').trim();
  if(!command||command.length>250)throw Error('Bitta qisqa buyruq yozing.');
  const {module,rest}=selectTarget(project,selectedId,command);
  const size=rest.match(/^(enini|kengligini|eni|kengligi|balandligini|balandligi|bo'yini|chuqurligini|chuqurligi) (\d+(?:[.,]\d+)?)\s*(mm|sm|cm)?\s*(?:ga )?(qil|o'zgartir|sozla|oshir|kamaytir|kengaytir|toraytir|uzaytir|qisqartir)$/);
  if(size){
    requireTarget(module);
    const axis=/baland|bo'y/.test(size[1])?'h':/chuqur/.test(size[1])?'d':'w';
    const n=amount(size[2],size[3]),relative=/oshir|kamaytir|kengaytir|toraytir|uzaytir|qisqartir/.test(size[4]);
    const value=Math.round((relative?module[axis]+n*(/kamaytir|toraytir|qisqartir/.test(size[4])?-1:1):n)*100)/100;
    if(value===module[axis])throw Error('O‘lcham o‘zgarmadi.');
    return plannedPatch(module,{[axis]:value},project,axes[axis]+' '+module[axis]+' → '+value+' mm');
  }
  const relative=rest.match(/^(\d+(?:[.,]\d+)?)\s*(mm|sm|cm)?\s*(kengaytir|toraytir|uzaytir|qisqartir)$/);
  if(relative){
    requireTarget(module);
    const value=Math.round((module.w+amount(relative[1],relative[2])*(/toraytir|qisqartir/.test(relative[3])?-1:1))*100)/100;
    if(value===module.w)throw Error('O‘lcham o‘zgarmadi.');
    return plannedPatch(module,{w:value},project,'Eni '+module.w+' → '+value+' mm');
  }
  const hinge=rest.match(/^eshikni (chap|o'ng)(?:ga| tomonga)(?: ochiladigan)? qil$/);
  if(hinge){
    requireTarget(module);
    const door=singleDoorCandidate(module,partsForModule(module,project));
    if(!door)throw Error('Chap/o‘ng petlya faqat oddiy bitta eshikli modulda almashtiriladi.');
    const side=hinge[1]==='chap'?'left':'right';
    if(door.hingeSide===side)throw Error('Eshik allaqachon shu tomonga ochiladi.');
    return plannedPatch(module,{singleDoorHingeSide:storedSingleDoorHingeSide(module,side)},project,'Eshik → '+(side==='left'?'chap':'o‘ng')+' tomonga');
  }
  const color=rest.match(/^(fasadni|korpusni) (.+) qil$/);
  if(color){
    requireTarget(module);
    const field=color[1]==='fasadni'?'front':'body',term=clean(color[2]);
    const found=[...stockOf(project).values()].filter(m=>clean(m.name)===term||clean(m.id)===term);
    if(found.length!==1)throw Error('Materialni aniq nomi yoki katalog ID bilan kiriting. Masalan: “fasadni oak qil”.');
    if(field==='body'&&module.kind==='panel')throw Error('Alohida detalning fasadini tahrirlang.');
    if(module[field]===found[0].id)throw Error('Material o‘zgarmadi.');
    return plannedPatch(module,{[field]:found[0].id},project,(field==='front'?'Fasad':'Korpus')+' → '+found[0].name);
  }
  const add=command.match(/^(?:(tanlangan modul yoniga|tanlangan modul o'ngiga|yoniga|o'ngiga) )?(\d+(?:[.,]\d+)?)\s*(mm|sm|cm)?\s*(pastki shkaf|pastki modul|yuqori shkaf|yuqori modul|moyka|rakovina|tortma|pech|muzlatgich|idish yuvish|shkaf|tumba|modul)\s*(qo'sh|qo'y|joyla|o'rnat)$/);
  if(add){
    if(project.modules.length>=500)throw Error('Bir loyihada 500 tagacha modul bo‘ladi.');
    const w=amount(add[2],add[3]); if(w<150||w>3000)throw Error('Modul eni 150–3000 mm bo‘lsin.');
    const name=add[4],kind=/yuqori/.test(name)?'wall':/rakovina|moyka/.test(name)?'sink':name==='tortma'?'drawer':name==='pech'?'oven':name==='muzlatgich'?'fridge':name==='idish yuvish'?'dishwasher':'base';
    const defs=catalog.filter(d=>d.kind===kind&&(!['base','drawer','sink','oven'].includes(kind)||d.category==='Pastki modul'));
    const def=[...defs].sort((a,b)=>Math.abs(a.w-w)-Math.abs(b.w-w)||a.id.localeCompare(b.id))[0];
    if(!def)throw Error('Bunday modul katalogda topilmadi.');
    const item=create({...def,w},project);
    if(nextPosition)Object.assign(item,nextPosition(project.modules,item));
    if(add[1]){
      const selected=project.modules.find(m=>m.id===selectedId);requireTarget(selected);
      if(Math.abs((selected.rotation||0)%360)>.001)throw Error('Burilgan modul uchun yonma-yon joylashuvni qo‘lda tanlang.');
      item.x=selected.x+selected.w;item.z=selected.z;
      if(kind!=='wall')item.y=selected.y;
    }
    checkCandidate(item,project);
    return {kind:'add',module:item,label:item.name+' qo‘shiladi · '+[item.w,item.h,item.d].join(' × ')+' mm · x '+item.x+', y '+item.y+', z '+item.z+' mm'};
  }
  throw Error('Bitta aniq amal yozing: “enini 700 mm qil”, “chapdagi shkafni 100 mm kengaytir”, “600 mm tortma qo‘sh”, “eshikni o‘ngga ochiladigan qil”.');
}
export function previewAssistantAction(command,project,selectedId,create,nextPosition){
  try{return {...parseAction(command,project,selectedId,create,nextPosition),command,selectedId,state:stateOf(project)};}
  catch(e){return {error:e.message||'Buyruq tushunilmadi.'};}
}
export function commitAssistantAction(preview,project,selectedId,create,nextPosition){
  if(!preview||preview.error||preview.state!==stateOf(project)||preview.selectedId!==selectedId)throw Error('Loyiha yoki tanlov o‘zgardi. Buyruqni qayta ko‘rib chiqing.');
  // Re-parse the same local command. An arbitrary patch, stale model output, or altered
  // preview cannot bypass these checks. Fresh instance ID is intentionally generated.
  const actual=parseAction(preview.command,project,selectedId,create,nextPosition);
  if(actual.kind!==preview.kind||actual.label!==preview.label)throw Error('Buyruq natijasi o‘zgardi. Qayta ko‘rib chiqing.');
  if(actual.kind==='patch'){
    if(actual.id!==preview.id||JSON.stringify(actual.patch)!==JSON.stringify(preview.patch))throw Error('Tasdiqlangan tahrirga mos kelmadi.');
    return {modules:project.modules.map(m=>m.id===actual.id?{...m,...actual.patch}:m),selectedId:actual.id,label:actual.label};
  }
  const comparable=m=>JSON.stringify({...m,id:''});
  if(comparable(actual.module)!==comparable(preview.module))throw Error('Tasdiqlangan modulga mos kelmadi.');
  return {modules:[...project.modules,actual.module],selectedId:actual.module.id,label:actual.label};
}
