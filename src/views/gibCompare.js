import {gibRows} from './exports.js'
import {panelSawOptions} from '../core/panelSawEngine.js'
import {sheetSize} from '../core/nestingEngine.js'
const attr=(e,k,fallback=null)=>e?.getAttribute(k)??fallback;
const num=(e,k,fallback=null)=>{const v=attr(e,k,null);return v!==null&&v.trim()!==''&&Number.isFinite(+v)?+v:fallback};
const truth=(v,def=false)=>v===null?def:['true','1'].includes(String(v).toLowerCase());
const nearly=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<1e-4;
const child=(node,tag)=>[...(node?.children||[])].filter(e=>e.tagName.toLowerCase()===tag);
const multiset=rows=>{const map=new Map();for(const [w,h,count,grain] of rows){const k=[+w,+h,grain?1:0].join('/');map.set(k,(map.get(k)||0)+count)}return JSON.stringify([...map].sort((a,b)=>a[0].localeCompare(b[0])))};
export function compareGibLabResult(xml,analysis){
 if(typeof xml!=='string'||xml.length>20000000||/<!DOCTYPE/i.test(xml))throw Error('Xavfsiz, 20 MB gacha bo‘lgan GibLab .project XML faylini tanlang.');
 const doc=new DOMParser().parseFromString(xml,'application/xml');
 if(doc.querySelector('parsererror')||doc.documentElement?.tagName!=='project')throw Error('GibLab XML loyiha fayli ochilmadi.');
 const goods=new Map(child(doc.documentElement,'good').map(g=>[attr(g,'id'),g]));
 const products=new Map(),stockParts=new Map();
 for(const g of goods.values())for(const p of child(g,'part')){
  if(attr(g,'typeId')==='product')products.set(attr(p,'id'),{p,total:num(p,'count',1)*num(g,'count',1)});
  if(attr(g,'typeId')==='sheet')stockParts.set(attr(p,'id'),p);
 }
 const expected=new Map(),mats=new Map(analysis.materials.map(m=>[m.id,m])),opts=panelSawOptions(analysis.settings||{});
 for(const p of analysis.parts){const key=p.material+'|'+p.t;if(!expected.has(key))expected.set(key,[]);expected.get(key).push(p)}
 const rows=[],issues=[],matched=new Set();
 const operations=child(doc.documentElement,'operation').filter(op=>attr(op,'typeId')==='CS');
 if(!operations.length)throw Error('Bu faylda listli raskroy operatsiyasi yo‘q.');
 for(const op of operations){
  const ref=child(op,'material').find(v=>attr(v,'used')==='base')||child(op,'material')[0],good=goods.get(attr(ref,'id'));
  const code=attr(good,'code'),name=attr(good,'name','Noma’lum material'),thick=num(good,'t');
  const material=mats.get(code)||[...mats.values()].find(v=>v.name===name),key=material?.id+'|'+thick,parts=expected.get(key)||[];
  if(!parts.length){issues.push(name+': mos material/qalinlik topilmadi.');continue}
  if(matched.has(key)){issues.push(name+': bir nechta operatsiya, natijani qo‘lda birlashtiring.');continue}matched.add(key);
  const refs=child(op,'part').map(p=>attr(p,'id')),actual=refs.map(id=>products.get(id)).filter(Boolean).map(({p,total})=>[num(p,'l'),num(p,'w'),total,truth(attr(p,'txt'))]);
  const expectedRows=parts.map(p=>{const row=gibRows([opts.grain?p:{...p,grain:false}],mats)[0];return [row[2],row[3],1,!!row[5]||!opts.rotation]});
  let sameInput=actual.every(r=>r[0]>0&&r[1]>0)&&multiset(actual)===multiset(expectedRows)&&num(op,'cSizeMode',0)===0;
  const allowanceOk=nearly(num(op,'cAllowanceWorkpiece',0),0);
  if(!allowanceOk)issues.push(name+': GibLab zagotovka ustamasi 0 mm emas; arralash o‘lchamlari teng emas.');
  if(opts.maxLength>0)issues.push(name+': maksimal rez uzunligi GibLab eksportiga kirmaydi; stanok cheklovini qo‘lda tekshiring.');
  const size=sheetSize(material,analysis.settings),tool=goods.get(attr(op,'tool1'));
  const left=num(op,'cTrimW',10),top=num(op,'cTrimL',10),right=num(op,'cTrimEW',-1),bottom=num(op,'cTrimEL',-1);
  const stockSizeOk=nearly(size.w,num(good,'l'))&&nearly(size.h,num(good,'w'));
  const configOk=stockSizeOk&&nearly(num(tool,'swSawthick',4.4),opts.kerf)&&nearly(left,opts.left)&&nearly(top,opts.top)&&nearly(right<0?left:right,opts.right)&&nearly(bottom<0?top:bottom,opts.bottom)
   &&num(op,'csDirectCut',0)===(opts.first==='length'?1:opts.first==='width'?2:0)&&num(tool,'swMaxturns',6)===opts.maxTurns
   &&nearly(num(tool,'swMinSizeBand',0),opts.minStrip)&&nearly(num(tool,'swMinPruning',0),opts.minPruning)
   &&nearly(Math.max(num(op,'cMinDimRegWaste1',100),num(op,'cMinDimRegWaste2',100)),Math.max(opts.minLong,opts.minShort))
   &&nearly(Math.min(num(op,'cMinDimRegWaste1',100),num(op,'cMinDimRegWaste2',100)),Math.min(opts.minLong,opts.minShort))
   &&nearly(num(op,'cBusinessWaste',1),opts.minArea)
   &&(!opts.stackHeight||nearly(num(tool,'swPackageHeight',40),opts.stackHeight)&&nearly(num(op,'cFillRep',.9),opts.stackFill/100));
  const importedOffcuts=refs.map(id=>stockParts.get(id)).filter(p=>p&&truth(attr(p,'waste'))).map(p=>[num(p,'l'),num(p,'w'),num(p,'count',1),false]);
  const localOffcuts=(analysis.availableOffcuts||[]).filter(p=>p.material===material.id&&p.t===thick).map(p=>[p.w,p.h,1,false]);
  const rem=panelSawOptions(analysis.settings||{},true);
  const offcutTrimsOk=refs.map(id=>stockParts.get(id)).filter(p=>p&&truth(attr(p,'waste'))).every(p=>{
   const l=num(p,'cTrimW',-1),t=num(p,'cTrimL',-1),r=num(p,'cTrimEW',-1),b=num(p,'cTrimEL',-1);
   return nearly(l<0?left:l,rem.left)&&nearly(t<0?top:t,rem.top)&&nearly(r<0?(l<0?left:l):r,rem.right)&&nearly(b<0?(t<0?top:t):b,rem.bottom);
  });
  const offcutsOk=multiset(importedOffcuts)===multiset(localOffcuts)&&offcutTrimsOk;
  if(!sameInput)issues.push(name+': detal o‘lchami/soni/tolasi mos emas.');
  if(!configOk)issues.push(name+': list yoki arra/trim/yo‘nalish sozlamalari farq qiladi.');
  if(!offcutsOk)issues.push(name+': boshlang‘ich qoldiqlar bir xil emas.');
  sameInput=sameInput&&configOk&&offcutsOk&&allowanceOk&&truth(attr(op,'csTexture'),true);
  const local=analysis.sheets.filter(s=>s.material===material.id&&s.thickness===thick),actualSheets=num(op,'cMaterialCount'),actualParts=num(op,'cPartCount');
  const fill=num(op,'cFilling'),rawLength=num(op,'cTrimLength');
  const placed=local.reduce((n,s)=>n+s.items.length,0),gross=local.reduce((n,s)=>n+s.w*s.h/1e6,0);
  const requested=parts.length,complete=placed===requested&&actualParts===requested;
  if(placed!==requested)issues.push(name+': MEBELLA '+placed+'/'+requested+' detal joyladi.');
  if(actualParts!==null&&actualParts!==requested)issues.push(name+': GibLab '+actualParts+'/'+requested+' detal joyladi.');
  rows.push({name:material.name,thick,sameInput,localSheets:local.length,gibSheets:actualSheets,localParts:placed,gibParts:actualParts,requested,complete,
   localFill:gross?100*local.reduce((n,s)=>n+s.usedArea,0)/gross:0,gibFill:fill==null?null:fill<=1?100*fill:fill,
   localLength:local.reduce((n,s)=>n+(s.cutLength||0),0),gibLengthRaw:rawLength,matchCounts:sameInput&&complete&&actualSheets===local.length});
 }
 for(const k of expected.keys())if(!matched.has(k))issues.push(k+': GibLab faylida shu operatsiya topilmadi.');
 return {rows,issues,calculated:rows.some(r=>(r.gibSheets||0)>0&&(r.gibParts||0)>0)};
}
