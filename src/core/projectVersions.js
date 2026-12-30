/** Immutable draft version data (separate from customer-approved production ZIPs). */
export const versionCostKeys={sheetMaterial:'List materiallari',worktop:'Stoleshnitsa',glass:'Oyna',hardware:'Furnitura',consumables:'Sarf materiallari',edge:'Kromka',cutting:'Raspil',drilling:'Presadka xizmati (alohida)',labor:'Ish haqi',delivery:'Yetkazish',extra:'Qo‘shimcha',markup:'Ustama',total:'Jami'};
const copy=v=>JSON.parse(JSON.stringify(v));
function canonical(v){
 if(Array.isArray(v))return v.map(canonical);
 if(v&&typeof v==='object')return Object.fromEntries(Object.keys(v).sort().map(key=>[key,canonical(v[key])]));
 return v;
}
const same=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
export function versionEstimate(analysis){
 return Object.fromEntries(Object.keys(versionCostKeys).map(k=>[k,Number.isFinite(analysis.totals?.[k])?analysis.totals[k]:null]));
}
export function makeProjectVersion(project,analysis,parts,note,id,at=Date.now()){
 return copy({format:1,id,at,job:project.jobId,note:String(note||'').trim().slice(0,150),
  project,estimate:versionEstimate(analysis),pricingPolicy:'drillingSeparate',parts});
}
export function versionDifferences(previous,current){
 const rows=[],before=new Map((previous.project.modules||[]).map(m=>[m.id,m]));
 const after=new Map((current.project.modules||[]).map(m=>[m.id,m]));
 const dimensions=m=>m?[m.w,m.h,m.d].join(' × ')+' mm':'—';
 const fields={w:'Eni',h:'Balandligi',d:'Chuqurligi',x:'X',y:'Y',z:'Z',rotation:'Burilish',body:'Korpus materiali',front:'Fasad materiali',name:'Nomi',hingeSide:'Eshik yo‘nalishi'};
 for(const [id,m] of after){
  const old=before.get(id);
  if(!old){rows.push({id,name:m.name,change:'Qo‘shildi',before:'—',after:dimensions(m)});continue}
  const changes=[...new Set([...Object.keys(old),...Object.keys(m)])].filter(k=>k!=='id'&&!same(old[k],m[k]));
  if(changes.length)rows.push({id,name:m.name,change:[...new Set(changes.map(k=>fields[k]||'Konstruktor parametri'))].join(', '),before:dimensions(old),after:dimensions(m)});
 }
 for(const [id,m] of before)if(!after.has(id))rows.push({id,name:m.name,change:'O‘chirildi',before:dimensions(m),after:'—'});
 const projectFields={name:'Loyiha nomi',room:'Xona',settings:'Loyiha sozlamalari',materials:'Material katalogi',hardwareCatalog:'Furnitura katalogi',customCatalog:'Shaxsiy kutubxona'};
 const projectChanges=Object.entries(projectFields).filter(([k])=>!same(previous.project[k],current.project[k])).map(([,name])=>name);
 const cost=Object.entries(versionCostKeys).map(([key,label])=>({key,label,before:previous.estimate?.[key]??null,after:current.estimate?.[key]??null})).map(row=>({...row,delta:Number.isFinite(row.before)&&Number.isFinite(row.after)?row.after-row.before:null}));
 return {modules:rows,projectChanges,cost};
}
export const validWorkflowId=id=>typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
export const partStages=['Kutilmoqda','Kesildi','Qirralandi','Preslandi','Yig‘ildi','Tekshirildi'];
export function workshopLink(origin,releaseId,code){
 if(!validWorkflowId(releaseId)||typeof code!=='string'||!code||code.length>120)throw Error('Versiya/detal identifikatori noto‘g‘ri.');
 const url=new URL('/',origin);
 if(!['https:','http:'].includes(url.protocol))throw Error('Havola manzili noto‘g‘ri.');
 url.searchParams.set('workshop',releaseId);
 url.searchParams.set('part',code);
 return url.href;
}
export function workshopPartStatus(release,document,code){
 return document?.releaseId===release?.id&&release?.parts?.filter(p=>p.code===code).length===1&&partStages.includes(document?.parts?.[code]?.status)?document.parts[code].status:partStages[0];
}
export function updateWorkshopPart(release,document,code,status,at=Date.now()){
 if(!validWorkflowId(release?.id)||release.parts?.filter(p=>p.code===code).length!==1||!partStages.includes(status))
  throw Error('Bu versiyada detal yoki holat topilmadi.');
 return {releaseId:release.id,parts:{...((document?.releaseId===release.id)?document.parts:{}),[code]:{status,updatedAt:at}}};
}
