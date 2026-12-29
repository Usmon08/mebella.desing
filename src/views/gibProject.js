import {gibRows} from './exports.js';
import {sheetSize} from '../core/nestingEngine.js';
import {panelSawOptions} from '../core/panelSawEngine.js';
import {drillError} from '../core/drillEditing.js';
import {edgeDrill} from '../core/drillGeometry.js';
const xml=value=>String(value??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/\r/g,'&#13;').replace(/\n/g,'&#10;');
const tag=(name,attrs,body)=>'<'+name+Object.entries(attrs).filter(([,v])=>v!==undefined).map(([k,v])=>' '+k+'="'+xml(v)+'"').join('')+(body===undefined?'/>':'>'+body+'</'+name+'>');
// Rotate local cutting-plane coordinates together with GibLab's grain-axis swap.
function xncForPart(part,row,holes){
 const turned=!!(row[5] && part.grainAxis==='y');
 const groups=new Map();
 for(const hole of holes){
  const error=drillError(part,hole);
  if(error)throw Error('GibLab: '+part.code+' presadka xatosi: '+error);
  const x=turned?hole.y:hole.x,y=turned?part.w-hole.x:hole.y;
  const direction=edgeDrill(hole);
  const side=!direction && /^(Tashqi|O[‘’']?ng yuza)/i.test(hole.face||'')?false:true;
  if(!direction && !/^(Ichki|Tashqi|Chap yuza|O[‘’']?ng yuza)/i.test(hole.face||''))
   throw Error('GibLab: '+part.code+' teshigining yuza turi noma’lum: '+hole.face);
  const group=groups.get(side)||[];
  const d=Number(hole.diameter),common={name:'D'+String(d).replace('.','_'),dp:hole.depth,comment:hole.label||hole.face};
  let kind,attrs;
  if(direction){
   const dx=turned?direction.dy:direction.dx,dy=turned?-direction.dx:direction.dy;
   kind=dx>0?'bl':dx<0?'br':dy<0?'bt':'bb';
   attrs=dx?{...common,y,m:true}:{...common,x,m:true};
  }else{kind='bf';attrs={...common,x,y};}
  group.push({kind,attrs,diameter:d});
  groups.set(side,group);
 }
 return [...groups].map(([side,entries])=>{
  const tools=[...new Map(entries.map(e=>[e.attrs.name,e.diameter])).entries()]
   .map(([name,d])=>tag('tool',{name,d})).join('');
  const program=tag('program',{dx:row[2],dy:row[3],dz:part.t},
   tools+entries.map(e=>tag(e.kind,e.attrs)).join(''));
  return {side,count:entries.length,program};
 });
}
// GibLab version-1 XML: https://giblab.com/help/format_ru.html
// Input operations are exported for GibLab to calculate; no proprietary binary cut data is fabricated.
export function gibProject(project,analysis,filter='') {
 const settings=analysis.settings||project.settings||{}, stock=new Map(analysis.materials.map(m=>[m.id,m]));
 const parts=analysis.parts.filter(p=>!filter||p.material===filter), groups=new Map(), bands=new Map();
 const holesByPart=new Map(),drilling=[];
 const panelSaw=settings.algorithm==='panelSaw',o=panelSawOptions(settings);
 for(const hole of analysis.holes||[]){
  const list=holesByPart.get(hole.partId)||[];list.push(hole);holesByPart.set(hole.partId,list);
 }
 let goodId=1,partId=1,opId=1;
 const productId=goodId++,sawId=goodId++,edgeTool=goodId++,productParts=[],goods=[],operations=[];
 for(const part of parts){
  const material=stock.get(part.material);if(!material)throw Error('GibLab: material topilmadi: '+part.material);
  if(![part.w,part.h,part.t].every(n=>Number.isFinite(n)&&n>0))throw Error('GibLab: detal o‘lchami noto‘g‘ri: '+part.code);
  const key=JSON.stringify([part.material,part.t]);
  if(!groups.has(key))groups.set(key,{material,t:part.t,good:goodId++,sheet:partId++,op:opId++,parts:[]});
  const group=groups.get(key),id=partId++,row=gibRows([panelSaw&&!o.grain?{...part,grain:false}:part],stock)[0],edgeAttrs={};
  const thicknesses=row.slice(6,10);
  thicknesses.forEach((thickness,i)=>{
   if(!(thickness>0))return;
   const key=JSON.stringify([part.material,part.t,thickness]);
   if(!bands.has(key))bands.set(key,{good:goodId++,op:opId++,material,thickness,width:part.t+4,parts:new Set()});
   const band=bands.get(key);band.parts.add(id);edgeAttrs[['elt','elb','ell','elr'][i]]='@operation#'+band.op;
  });
  productParts.push(tag('part',{id,l:row[2],w:row[3],count:1,txt:!!row[5]||settings.allowRotation===false,name:row[0]+' · '+row[1],...edgeAttrs}));group.parts.push(id);
  for(const xnc of xncForPart(part,row,holesByPart.get(part.id)||[]))
   drilling.push(tag('operation',{id:opId++,typeId:'XNC',side:xnc.side,
     countBore:xnc.count,description:part.code+' · '+part.moduleName+' / '+part.name,
     program:xnc.program},tag('part',{id})));

 }
 goods.push(tag('good',{id:productId,typeId:'product',count:1,name:project.name},productParts.join('')),
  tag('good',{id:sawId,typeId:'tool.cutting',name:'Raskroy',swSawthick:panelSaw?o.kerf:Math.max(0,+settings.kerf||0),...(panelSaw?{swMaxturns:o.maxTurns,swMinSizeBand:o.minStrip,swMinPruning:o.minPruning,swPackageHeight:o.stackHeight||undefined}:{})}),tag('good',{id:edgeTool,typeId:'tool.edgeline',name:'Kromka'}));
 for(const group of groups.values()){
  const size=sheetSize(group.material,settings);
  if(!(size.w>0&&size.h>0))throw Error('GibLab: list o‘lchami noto‘g‘ri.');
  const offcutRows=panelSaw?(analysis.availableOffcuts||[]).filter(p=>p.material===group.material.id&&p.t===group.t&&p.w>0&&p.h>0).map(p=>({id:partId++,piece:p})):[];
  const trim=panelSawOptions(settings,true),costTypes={length:0,perimeter:1,netArea:2,partArea:3},materialBySheet=settings.sawMaterialBilling!=='netArea';
  const cutting=panelSaw?{cTrimL:o.top,cTrimW:o.left,cTrimEL:o.bottom,cTrimEW:o.right,csDirectCut:o.first==='length'?1:o.first==='width'?2:0,
    cMinDimRegWaste1:Math.max(o.minLong,o.minShort),cMinDimRegWaste2:Math.min(o.minLong,o.minShort),cBusinessWaste:o.minArea,
    cFillRep:o.stackFill/100,cCPF:1-Math.max(0,Math.min(100,settings.sawEstimatedFill??90))/100,cCostByItem:materialBySheet,cCostType:costTypes[settings.sawCutBilling],cCostCut:costTypes[settings.sawCutBilling]!=null?Math.max(0,+settings.sawCutUnitPrice||0):undefined}: {cTrimL:Math.max(0,+settings.margin||0),cTrimW:Math.max(0,+settings.margin||0)};
  goods.push(tag('good',{id:group.good,typeId:'sheet',name:group.material.name,code:group.material.id,l:size.w,w:size.h,t:group.t,unit:'m2',
    ...(panelSaw?{cost:materialBySheet?group.material.price:group.material.price/(size.w*size.h/1e6)}:{})},
    tag('part',{id:group.sheet,l:size.w,w:size.h,count:10000,waste:false})+
    offcutRows.map(({id,piece})=>tag('part',{id,l:piece.w,w:piece.h,count:1,waste:true,business:true,cTrimW:trim.left,cTrimL:trim.top,cTrimEW:trim.right,cTrimEL:trim.bottom})).join('')));
  operations.push(tag('operation',{id:group.op,typeId:'CS',tool1:sawId,cSizeMode:0,csTexture:true,...cutting,description:group.material.name},group.parts.map(id=>tag('part',{id})).join('')+tag('part',{id:group.sheet})+offcutRows.map(({id})=>tag('part',{id})).join('')+tag('material',{id:group.good,used:'base'})));
 }
 for(const band of bands.values()){
  goods.push(tag('good',{id:band.good,typeId:'band',name:band.material.name+' · '+band.thickness+' mm kromka',unit:'m',t:band.thickness,w:band.width}));
  operations.push(tag('operation',{id:band.op,typeId:'EL',tool1:edgeTool},[...band.parts].map(id=>tag('part',{id})).join('')+tag('material',{id:band.good,used:'base'})));
 }
 return '<?xml version="1.0" encoding="UTF-8"?>\n'+tag('project',{version:1,currency:'UZS',description:project.name},goods.join('\n')+'\n'+[...operations,...drilling].join('\n'))+'\n';
}
