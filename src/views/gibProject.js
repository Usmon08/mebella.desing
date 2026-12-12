import {gibRows} from './exports.js';
import {sheetSize} from '../core/nestingEngine.js';
const xml=value=>String(value??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/\r/g,'&#13;').replace(/\n/g,'&#10;');
const tag=(name,attrs,body)=>'<'+name+Object.entries(attrs).filter(([,v])=>v!==undefined).map(([k,v])=>' '+k+'="'+xml(v)+'"').join('')+(body===undefined?'/>':'>'+body+'</'+name+'>');
// GibLab version-1 XML: https://giblab.com/help/format_ru.html
// Input operations are exported for GibLab to calculate; no proprietary binary cut data is fabricated.
export function gibProject(project,analysis,filter='') {
 const settings=analysis.settings||project.settings||{}, stock=new Map(analysis.materials.map(m=>[m.id,m]));
 const parts=analysis.parts.filter(p=>!filter||p.material===filter), groups=new Map(), bands=new Map();
 let goodId=1,partId=1,opId=1;
 const productId=goodId++,sawId=goodId++,edgeTool=goodId++,productParts=[],goods=[],operations=[];
 for(const part of parts){
  const material=stock.get(part.material);if(!material)throw Error('GibLab: material topilmadi: '+part.material);
  if(![part.w,part.h,part.t].every(n=>Number.isFinite(n)&&n>0))throw Error('GibLab: detal o‘lchami noto‘g‘ri: '+part.code);
  const key=JSON.stringify([part.material,part.t]);
  if(!groups.has(key))groups.set(key,{material,t:part.t,good:goodId++,sheet:partId++,op:opId++,parts:[]});
  const group=groups.get(key),id=partId++,row=gibRows([part],stock)[0],edgeAttrs={};
  const thicknesses=row.slice(6,10);
  thicknesses.forEach((thickness,i)=>{
   if(!(thickness>0))return;
   const key=JSON.stringify([part.material,part.t,thickness]);
   if(!bands.has(key))bands.set(key,{good:goodId++,op:opId++,material,thickness,width:part.t+4,parts:new Set()});
   const band=bands.get(key);band.parts.add(id);edgeAttrs[['elt','elb','ell','elr'][i]]='@operation#'+band.op;
  });
  productParts.push(tag('part',{id,l:row[2],w:row[3],count:1,txt:!!row[5]||settings.allowRotation===false,name:row[0]+' · '+row[1],...edgeAttrs}));group.parts.push(id);
 }
 goods.push(tag('good',{id:productId,typeId:'product',count:1,name:project.name},productParts.join('')),
  tag('good',{id:sawId,typeId:'tool.cutting',name:'Raskroy',swSawthick:Math.max(0,+settings.kerf||0)}),tag('good',{id:edgeTool,typeId:'tool.edgeline',name:'Kromka'}));
 for(const group of groups.values()){
  const size=sheetSize(group.material,settings);
  if(!(size.w>0&&size.h>0))throw Error('GibLab: list o‘lchami noto‘g‘ri.');
  goods.push(tag('good',{id:group.good,typeId:'sheet',name:group.material.name,code:group.material.id,l:size.w,w:size.h,t:group.t,unit:'m2'},tag('part',{id:group.sheet,l:size.w,w:size.h,count:10000,waste:false})));
  operations.push(tag('operation',{id:group.op,typeId:'CS',tool1:sawId,cSizeMode:0,csTexture:true,cTrimL:Math.max(0,+settings.margin||0),cTrimW:Math.max(0,+settings.margin||0),description:group.material.name},group.parts.map(id=>tag('part',{id})).join('')+tag('part',{id:group.sheet})+tag('material',{id:group.good,used:'base'})));
 }
 for(const band of bands.values()){
  goods.push(tag('good',{id:band.good,typeId:'band',name:band.material.name+' · '+band.thickness+' mm kromka',unit:'m',t:band.thickness,w:band.width}));
  operations.push(tag('operation',{id:band.op,typeId:'EL',tool1:edgeTool},[...band.parts].map(id=>tag('part',{id})).join('')+tag('material',{id:band.good,used:'base'})));
 }
 return '<?xml version="1.0" encoding="UTF-8"?>\n'+tag('project',{version:1,currency:'UZS',description:project.name},goods.join('\n')+'\n'+operations.join('\n'))+'\n';
}
