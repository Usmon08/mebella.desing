import {partCode} from './partCode.js';
import {usableSheet} from './panelSawEngine.js';
import {edgeLengthM,edgeThicknessAt} from './edgebandEngine.js';

// Cutout clearances from gemini-code-1796064064530.html. Both positions
// are measured from the left end. Cutouts are centered across the depth.
export function computeCountertopCutouts(c) {
  const length=Number(c.topL), depth=Number(c.topD), warnings=[];
  function cut(kind,name,w,d,centerX) {
    w=+w;d=+d;centerX=+centerX;
    if (![w,d,centerX,length,depth].every(Number.isFinite) || !(w>0 && d>0 && length>0 && depth>0)) {warnings.push(name+' o‘lchami noto‘g‘ri.');return null;}
    const x1=centerX-w/2,y1=(depth-d)/2,x2=x1+w,y2=y1+d;
    const leftMargin=x1,rightMargin=length-x2,frontMargin=y1,backMargin=depth-y2;
    if(Math.min(leftMargin,rightMargin,frontMargin,backMargin)<50) warnings.push(name+' uchun chetdan 50 mm masofa kerak.');
    return {kind,name,cutW:w,cutD:d,centerX,centerY:depth/2,x1,x2,y1,y2,leftMargin,rightMargin,frontMargin,backMargin};
  }
  const sink=c.sinkEnabled===false?null:cut('sink','Moyka kesimi',c.sinkW,c.sinkD,c.sinkX);
  const hob=c.hobEnabled===false?null:cut('hob','Plita kesimi',c.hobW,c.hobD,c.hobX);
  const gapBetween=sink && hob ? Math.max(hob.x1-sink.x2,sink.x1-hob.x2) : null;
  if(gapBetween!==null && gapBetween<150) warnings.push('Moyka va plita orasidagi masofa kamida 150 mm bo‘lishi kerak.');
  return {sink,hob,gapBetween,warnings};
}

// Straight joint blank sizes are from gemini-code-1796064448384.html.
// Miter joints retain both full blanks and their actual cut outlines.
export function calculateLShapedCountertop(c) {
  const a=+c.lenA, b=+c.lenB, da=+c.depA, db=+c.depB, t=+c.thick;
  const miter=c.jointMode==='miter_45', start=miter?0:da, bl=b-start;
  const pieceA={name:'A qanot',length:a,width:da,thickness:t,x:0,y:0,w:a,h:da,
    outline: miter ? [[0,0],[a,0],[a,da],[db,da]] : [[0,0],[a,0],[a,da],[0,da]]};
  const pieceB={name:'B qanot',length:bl,width:db,thickness:t,x:0,y:start,w:db,h:bl,
    outline: miter ? [[0,0],[db,da],[db,b],[0,b]] : [[0,0],[db,0],[db,bl],[0,bl]]};
  const joint={type:miter?'Diagonal ulanma':'90° to‘g‘ri ulanma',seamLengthMm:Math.round(miter?Math.hypot(da,db):db),
    fasteners:miter?'3 ta styajka va germetik':'2–3 ta styajka va shkant',
    note:miter?'Diagonal chok burchakdan ikkala qanotning ichki kesishuvigacha boradi.':'B qanot A qanot chetiga tutashadi.'};
  const warnings=[];
  if(![a,b,da,db,t].every(n=>Number.isFinite(n)&&n>0) || b<=da || a<=db) warnings.push('Qanot uzunligi tutash qanot chuqurligidan katta bo‘lishi kerak.');
  return {pieceA,pieceB,areaM2:(a*da+(b-da)*db)/1e6,joint,warnings};
}

function matchesPanel(c,p) {
  return c?.moduleId===p.moduleId && (!c.partId || c.partId===p.id) && c.shape!=='l';
}
function localCutouts(c,p) {
  const cut=computeCountertopCutouts({...c,topL:p.w,topD:p.h});
  return [cut.sink,cut.hob].filter(v=>v && v.x1>=0 && v.y1>=0 && v.x2<=p.w && v.y2<=p.h)
    .map(v=>({kind:v.kind,x:v.x1,y:v.y1,w:v.cutW,h:v.cutD}));
}
export function attachCutouts(part,m,settings) {
  if(part.role!=='worktop')return;
  const c=m.personalTemplateSettings?.worktop||settings?.worktop;
  if(m.kind==='countertop' && matchesPanel(c,part)){
    part.cutouts=localCutouts(c,part);return;
  }
  const hob=m.kind==='oven'||m.hasHob===true;
  if(m.kind!=='sink'&&!hob)return;
  part.cutouts=localCutouts({
    topL:part.w,topD:part.h,sinkEnabled:m.kind==='sink',hobEnabled:hob,
    sinkW:Math.min(490,part.w-100),sinkD:Math.min(360,part.h-100),sinkX:part.w/2,
    hobW:Math.min(552,part.w-100),hobD:Math.min(468,part.h-100),hobX:part.w/2,
  },part);
}

export const MAX_PLINTH_LENGTH=2500;

function usableLength(part,stock,settings) {
  const mat=stock.get(part.material);
  const boardW=(mat?.type==='Stoleshnitsa'?mat?.w:(+settings.sheetW||mat?.w))||2750;
  const length=Math.max(1,settings.algorithm==='panelSaw'?usableSheet(boardW,mat?.h||2070,settings).w:boardW-2*(+settings.margin||0));
  return part.role==='plinth'?Math.min(length,MAX_PLINTH_LENGTH):length;
}

function splitPlinth(part) {
  if(part.role!=='plinth'||part.w<=MAX_PLINTH_LENGTH)return [part];
  return Array.from({length:Math.ceil(part.w/MAX_PLINTH_LENGTH)},(_,i)=>{
    const offset=i*MAX_PLINTH_LENGTH;
    const w=Math.min(MAX_PLINTH_LENGTH,part.w-offset);
    const id=i?part.id+'-segment'+(i+1):part.id;
    const segment={...part,id,code:partCode(id),w,sourcePartId:part.id,sourceOffset:offset,
      name:part.name+' · '+(i+1)+'-bo‘lak',
      edges:{...part.edges,left:i===0?part.edges.left:false,
        right:offset+w===part.w?part.edges.right:false}};
    if(part.plane==='zy'){segment.z+=offset;segment.sz=w;}
    else {segment.x+=offset;segment.sx=w;}
    segment.edgeM=edgeLengthM(segment);
    return segment;
  });
}

// Adaptation of the continuous countertop in
// gemini-code-1796064024770.html. Independent runs are formed in each module's
// rotated local axis, so a gap or a different installation height ends a run.
export function joinRuns(parts,modules,stock,settings) {
  const byId=new Map(modules.map(m=>[m.id,m])), groups=new Map(), replaced=new Map();
  for(const p of parts) {
    const m=byId.get(p.moduleId);
    if(!['worktop','plinth'].includes(p.role) || !m || m.kind==='countertop' || m.cornerStyle || p.overridden ||
      Array.isArray(m.holes) && m.holes.some(v=>v && (v.partId===p.id || v.part===p.name || v.part===p.legacyName))) continue;
    const angle=((+m.rotation||0)%360+360)%360, rad=angle*Math.PI/180;
    const cos=Math.cos(rad),sin=Math.sin(rad), mx=+m.x||0, mz=+m.z||0;
    const axis=mx*cos-mz*sin, lane=mx*sin+mz*cos;
    const key=[p.role,p.material,p.h,p.t,angle,Math.round((lane+p.z)*10),Math.round(((+m.y||0)+p.y)*10),
      edgeThicknessAt(p,'top'),edgeThicknessAt(p,'bottom')].join('|');
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push({p,m,axis});
  }
  for(const group of groups.values()){
    let run=[];
    function flush(){
      if(run.length>1) {
        const first=run[0], last=run[run.length-1];
        const len=last.axis+last.p.x+last.p.w-first.axis-first.p.x;
        const merged={...first.p, name:first.p.name+' · '+run.length+' modul',w:len,sx:len,
          memberIds:run.map(v=>v.m.id),edges:{...first.p.edges,right:edgeThicknessAt(last.p,'right')},
          cutouts:run.flatMap(v=>(v.p.cutouts || []).map(c=>({...c,x:c.x+v.axis+v.p.x-first.axis-first.p.x})))};
        merged.edgeM=edgeLengthM(merged);
        replaced.set(first.p,merged);run.slice(1).forEach(v=>replaced.set(v.p,null));
      }
      run=[];
    }
    for(const cur of group.sort((a,b)=>a.axis-b.axis)){
      const last=run[run.length-1];
      const max=usableLength(cur.p,stock,settings);
      if(last && (Math.abs(cur.axis-last.axis-last.m.w)>.1 || cur.axis+cur.p.x+cur.p.w-run[0].axis-run[0].p.x>max ||
        edgeThicknessAt(last.p,'right')>0 || edgeThicknessAt(cur.p,'left')>0)) flush();
      run.push(cur);
    }
    flush();
  }
  const joined=parts.flatMap(p=>replaced.has(p) ? (replaced.get(p) || []) : p).flatMap(splitPlinth);
  return joined.map(p=>{
    if(p.role!=='worktop')return p;
    const config=settings?.worktop;
    return {...p,memberIds:p.memberIds || [p.moduleId],
      cutouts:matchesPanel(config,p) ? localCutouts(config,p) : p.cutouts || []};
  });
}

