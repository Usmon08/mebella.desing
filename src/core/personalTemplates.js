// Personal templates share the existing private account module-group document.
// Every use is a fresh instance: part IDs are remapped, not reused.
import {cloneGroup} from './workshopPro.js';
import {effectiveCatalog,materials,hardwareCatalog} from './catalog.js';
import {partsForModule} from './parametricEngine.js';
import {drillModule} from './drillingEngine.js';
import {placementIssue} from '../scene/placement.js';

const fields=['id','name','type','maker','color','thickness','w','h','price','grain','unit'];
const copy=structuredClone;
const safeRow=row=>Object.fromEntries(fields.filter(key=>row?.[key]!==undefined).map(key=>[key,row[key]]));
const signature=v=>JSON.stringify(v,(_,value)=>value&&typeof value==='object'&&!Array.isArray(value)?Object.fromEntries(Object.keys(value).sort().map(k=>[k,value[k]])):value);
const roomOf=p=>p.room||p.settings?.room||{};
const same=(a,b)=>signature(a)===signature(b);
const moduleDrills=(m,parts,p)=>drillModule(m,parts,p.settings||{}).filter(h=>(m.personalTemplateSettings?.useDowels??p.settings?.useDowels)!==false||h.type!=='dowel');
function geometry(m,p){
  const parts=partsForModule(m,p);
  const strip=id=>typeof id==='string'&&id.startsWith(m.id+'/')?id.slice(m.id.length):id;
  return {
    parts:parts.map(({id,w,h,t,x,y,z,sx,sy,sz,material,plane,role,edges,edgeM,grain,grainAxis,outline,outlineEdgeKeys,cutouts,machining,hingeSide})=>({id:strip(id),w,h,t,x,y,z,sx,sy,sz,material,plane,role,edges,edgeM,grain,grainAxis,outline,outlineEdgeKeys,cutouts,machining,hingeSide})),
    drills:moduleDrills(m,parts,p).map(({partId,type,face,x,y,diameter,depth})=>({partId:strip(partId),type,face,x,y,diameter,depth}))
  };
}
const cleanName=name=>String(name||'').trim().slice(0,80);
function validModule(m){
  return m&&typeof m.id==='string'&&m.id&&typeof m.name==='string'&&typeof m.kind==='string'&&['w','h','d'].every(k=>Number.isFinite(m[k])&&m[k]>0&&m[k]<=15000);
}
export function capturePersonalTemplate(name,selected,project,id=crypto.randomUUID()){
  name=cleanName(name);
  if(!name)throw Error('Andozaga nom bering.');
  if(!validModule(selected)||!project.modules.some(m=>m.id===selected.id))throw Error('Avval modul tanlang.');
  const m=copy(selected);
  // Bind settings that determine the panel geometry to the actual source module.
  m.gap=m.gap??project.settings?.gap??2;
  m.facadeStyle=m.facadeStyle??project.settings?.kitchenStyle??'handles';
  // Keep these choices module-local; do not overwrite the destination project's
  // general drilling preferences when adding a saved template.
  m.personalTemplateSettings={hingePattern:project.settings?.hingePattern??null,useDowels:project.settings?.useDowels!==false,...m.personalTemplateSettings};
  if(project.settings?.worktop?.moduleId===m.id&&!m.personalTemplateSettings.worktop)m.personalTemplateSettings.worktop=copy(project.settings.worktop);
  // Capture only material/hardware definitions used by this module; do not store customer/order data.
  const shape=geometry(m,project),stock=effectiveCatalog(materials,project.materials||[]);
  const materialIds=new Set([...shape.parts.map(p=>p.material),m.body,m.front,m.back,m.worktop,...(m.overrides||[]).map(o=>o.material)].filter(Boolean));
  const hardwareIds=new Set([...(m.hardwareOverride||[]).map(h=>h.id),...Object.keys(m.extraHardware||{}),m.mechanismHardwareId].filter(Boolean));
  const hstock=effectiveCatalog(hardwareCatalog,project.hardwareCatalog||[]);
  const entry={id,name,personalTemplate:true,modules:[m],materials:[...materialIds].filter(k=>stock.has(k)).map(k=>safeRow(stock.get(k))),
    hardware:[...hardwareIds].filter(k=>hstock.has(k)).map(k=>safeRow(hstock.get(k))),
    hingePattern:project.settings?.hingePattern??null,useDowels:project.settings?.useDowels!==false,
    shape};
  if(new TextEncoder().encode(JSON.stringify(entry)).length>300000)throw Error('Andoza hajmi juda katta. Kichikroq modul tanlang.');
  return entry;
}
export const personalEntries=groups=>Array.isArray(groups)?groups.filter(g=>g?.personalTemplate===true&&typeof g.id==='string'&&typeof g.name==='string'&&Array.isArray(g.modules)&&g.modules.length===1&&validModule(g.modules[0])):[];
function addDefinitions(snapshot,overrides,base,label){
  const current=effectiveCatalog(base,overrides||[]),result=copy(overrides||[]);
  for(const raw of snapshot||[]){
    const row=safeRow(raw);
    if(typeof row.id!=='string'||!row.id||row.id.length>160)throw Error(label+' identifikatori noto‘g‘ri.');
    const existing=current.get(row.id);
    if(!existing){result.push(row);continue;}
    // Existing destination prices remain its own; differing geometry is never silently substituted.
    const keys=label==='Material'?['type','color','thickness','w','h','grain']:['unit'];
    if(keys.some(k=>row[k]!==undefined&&existing[k]!==row[k]))throw Error(label+': '+(row.name||row.id)+' sozlamalari bu loyihada farq qiladi. Avval katalogni moslang.');
  }
  return result;
}
export function instantiatePersonalTemplate(entry,project,nextPosition){
  if(!personalEntries([entry]).length)throw Error('Andoza noto‘g‘ri.');
  if(project.modules.length>=500)throw Error('Bir loyihada 500 tagacha modul bo‘ladi.');
  const source=entry.modules[0],m=cloneGroup([source])[0];
  const target={...project,materials:addDefinitions(entry.materials,project.materials,materials,'Material'),hardwareCatalog:addDefinitions(entry.hardware,project.hardwareCatalog,hardwareCatalog,'Furnitura')};
  if(!same(entry.shape,geometry(m,target)))throw Error('Andoza konstruksiyasi yoki presadka sozlamalari farq qiladi. Petlya turi, shkant va material o‘lchamlarini avval moslang.');
  const candidate={...m,...nextPosition(project.modules,m)};
  const stock=effectiveCatalog(materials,target.materials);
  const fits=v=>!placementIssue(v,project.modules,roomOf(project),stock);
  let placed=fits(candidate)?candidate:undefined;
  if(!placed){
    // A new object can be tried elsewhere, not inserted on top of another cabinet.
    const room=roomOf(project),bounds=module=>{
      const a=(module.rotation||0)*Math.PI/180,c=Math.cos(a),r=Math.sin(a);
      const points=[[0,0],[module.w,0],[module.w,module.d],[0,module.d]].map(([x,z])=>[x*c+z*r,z*c-x*r]);
      return {minX:Math.min(...points.map(p=>p[0])),maxX:Math.max(...points.map(p=>p[0])),minZ:Math.min(...points.map(p=>p[1])),maxZ:Math.max(...points.map(p=>p[1]))};
    };
    const b=bounds(m),xs=[0,100,...project.modules.map(o=>o.x+bounds(o).maxX)].map(x=>x-b.minX),
      zs=[Math.max(0,m.z||0),100,0,...project.modules.map(o=>o.z+bounds(o).maxZ)].map(z=>z-b.minZ);
    let tries=0;
    outer:for(const z of [...new Set(zs)].sort((a,b)=>a-b)){for(const x of [...new Set(xs)].sort((a,b)=>a-b)){
      if(++tries>1800)break outer;
      if(x<0||z<0||x>(room.w||6000)||z>(room.d||4000))continue;
      const v={...candidate,x,z};if(fits(v)){placed=v;break outer;}
    }}
  }
  if(!placed)throw Error('Andoza uchun bo‘sh joy topilmadi. Xonani yoki modul joylashuvini tekshiring.');
  return {module:placed,materials:target.materials,hardwareCatalog:target.hardwareCatalog};
}
