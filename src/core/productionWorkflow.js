import {storageKey as accountStorageKey} from '../../web/cloud'
import {edgeCodes,edgeThicknessAt} from './edgebandEngine.js';
import {isLowerCabinet} from './lowerCabinet.js';
import {createModule,blankPanelTemplate} from './catalog.js';
import {defaultRoom,placementIssue} from '../scene/placement.js';

export function isWallRowCabinet(module) {
  return isLowerCabinet(module) && !module.cornerStyle && Math.abs((module.rotation||0)%360)<.01 &&
    Math.abs(module.y||0)<1;
}

export function wallLayout(project,analysis,ids,start,length,withFiller) {
  const room=project.room||project.settings?.room||defaultRoom;
  const cabinets=project.modules.filter(m=>ids.includes(m.id)&&isWallRowCabinet(m))
    .sort((a,b)=>a.x-b.x);
  const needed=cabinets.reduce((sum,m)=>sum+m.w,0);
  const remaining=Math.round((length-needed)*100)/100;
  const result={cabinets,needed,remaining,positions:[],filler:null,error:''};
  if(!cabinets.length)result.error='Kamida bitta pastki shkafni tanlang.';
  else if(!Number.isFinite(start)||!Number.isFinite(length)||start<0||length<=0||start+length>(room.w||defaultRoom.w))
    result.error='Qator xona devori chegarasiga sig‘ishi kerak.';
  else if(remaining<0)result.error='Shkaflar uchun '+Math.abs(remaining)+' mm joy yetishmaydi.';
  else if(withFiller && remaining>0 && remaining<10)result.error='To‘ldirgich uchun kamida 10 mm joy kerak.';
  if(result.error)return result;

  const stocks=new Map(analysis.materials.map(m=>[m.id,m]));
  const occupied=project.modules.filter(m=>!cabinets.includes(m));
  let cursor=start;
  for(const cabinet of cabinets){
    const placement={...cabinet,x:cursor};
    const warning=placementIssue(placement,occupied,room,stocks);
    if(warning){result.error=warning.message;return result;}
    result.positions.push(placement);
    occupied.push(placement);
    cursor+=cabinet.w;
  }
  if(withFiller && remaining>=10){
    const last=cabinets.at(-1);
    const t=last.thickness||16;
    const topThickness=last.worktop?(stocks.get(last.worktop)?.thickness||38):0;
    const panel={...createModule(blankPanelTemplate),name:'Devordagi yon to‘ldirgich',
      w:remaining,h:last.h-topThickness-(last.leg||0),d:t,x:cursor,y:(last.y||0)+(last.leg||0),
      z:(last.z||0)+last.d-t,front:last.front||last.body,wallFiller:true};
    const warning=placementIssue(panel,occupied,room,stocks);
    if(warning){result.error=warning.message;return result;}
    result.filler=panel;
  }
  return result;
}

export function productionManifest(analysis) {
  const holesById=new Map();
  for(const h of analysis.holes){
    if(!holesById.has(h.partId))holesById.set(h.partId,[]);
    holesById.get(h.partId).push([h.type,h.face,h.x,h.y,h.diameter,h.depth]);
  }
  return analysis.parts.map(p=>({code:p.code,name:p.name,module:p.moduleName,
    dimensions:[p.w,p.h,p.t],material:p.material,
    edges:Object.keys(edgeCodes).map(side=>edgeThicknessAt(p,side)),
    grain:[p.grain,p.grainAxis],outline:p.outline||null,cutouts:p.cutouts||[],machining:p.machining||[],
    holes:(holesById.get(p.id)||[]).map(h=>JSON.stringify(h)).sort()}));
}

export function productionChanges(previous,current) {
  const before=new Map(previous.map(p=>[p.code,p]));
  const currentCodes=new Set(current.map(p=>p.code));
  const fields={name:'Nomi',module:'Modul',dimensions:'O‘lcham',material:'Material',edges:'Kromka',
    grain:'Tola',outline:'Kontur',cutouts:'Kesim',holes:'Presadka',machining:'Paz va frezalash'};
  const changes=[];
  for(const part of current){
    const old=before.get(part.code);
    if(!old)changes.push({...part,change:'Qo‘shildi'});
    else {
      const diff=Object.keys(fields).filter(key=>JSON.stringify(old[key])!==JSON.stringify(part[key]));
      if(diff.length)changes.push({...part,change:diff.map(key=>fields[key]).join(', ')});
    }
  }
  for(const part of previous)if(!currentCodes.has(part.code))changes.push({...part,change:'O‘chirildi'});
  return changes;
}

function releasesDatabase(){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open(accountStorageKey('mebel3d.production.1'),1);
    request.onupgradeneeded=()=>{
      const stores=request.result.createObjectStore('releases',{keyPath:'id'});
      stores.createIndex('job','job');
      request.result.createObjectStore('packages');
    };
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
}

async function productionTransaction(mode,action) {
  const db=await releasesDatabase();
  try{
    return await new Promise((resolve,reject)=>{
      const transaction=db.transaction(['releases','packages'],mode);
      const request=action(transaction.objectStore('releases'),transaction.objectStore('packages'));
      transaction.oncomplete=()=>resolve(request.result);
      transaction.onerror=()=>reject(transaction.error);
      transaction.onabort=()=>reject(transaction.error||Error('Versiya saqlanmadi.'));
    });
  }finally{db.close();}
}

export async function readProductionReleases(job){
  const entries=await productionTransaction('readonly',store=>store.index('job').getAll(job));
  return entries.sort((a,b)=>b.at-a.at);
}

export function saveProductionRelease(release,bytes){
  return productionTransaction('readwrite',(store,packages)=>{
    packages.add(bytes,release.id);
    return store.add(release);
  });
}
export function readReleasePackage(id){
  return productionTransaction('readonly',(_store,packages)=>packages.get(id));
}

const hardwareKey='mebel3d.hardwareStock.1';
export function readHardwareStock(){
  try {
    const current=JSON.parse(localStorage.getItem(accountStorageKey(hardwareKey))||'{}');
    return Object.fromEntries(Object.entries(current).filter(([,v])=>Number.isFinite(v)&&v>=0));
  }catch{return {};}
}
export function saveHardwareStock(stock){
  localStorage.setItem(accountStorageKey(hardwareKey),JSON.stringify(stock));
}
export function hardwareShortages(hardware,stock){
  return hardware.map(row=>{
    const available=stock[row.id]||0;
    return {...row,available,missing:Math.round(Math.max(0,row.qty-available)*10000)/10000};
  }).filter(row=>row.missing>0);
}
