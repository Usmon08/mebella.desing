import {hasCarcass,projectCarcassThickness,usesProjectBoardThickness,withCarcassThickness} from './projectCarcass.js';
import {wardrobeInterior,wardrobeShelfFraction,wardrobeDrawerHeight} from './wardrobeCollection.js';
import {isLCorner,cornerProfile} from './cornerGeometry.js';
import {roundedOutline} from './tvUnits.js';
import {hasUpperCabinetJoint} from './upperCabinet.js';
import {doorHingeSide,applySingleDoorHinge} from './doorOpening.js';
import {partCode} from './partCode.js';
import {isLowerCabinet, LOWER_CABINET_WALL_GAP} from './lowerCabinet.js';
import { effectiveCatalog, materials } from './catalog.js';
import { edgeBand, edgeLengthM, edgeSegments, partEdgeBands } from './edgebandEngine.js';
import { attachCutouts } from './worktops.js';
import { partAxes, partOffset } from './partPositions.js';
import {applyDetailDimensions,applyDetailMaterial,buildManualParts,restoreBoardPlane,detailSizeAxes} from './manualAssembly.js';

import { applyKitchenStyle, kitchenStyle } from './kitchenStyle.js';

const round = n => Math.round(n * 100) / 100;
const DOOR_CLEARANCE = 3;
const DOOR_REVEAL = DOOR_CLEARANCE / 2;
const appliance = new Set(['fridge','dishwasher','builtInOven','hood']);
export const isAppliance = m => appliance.has(m.kind);

/** The local origin is the module's lower left rear corner. Each panel also has its
 * own 2D cut plane. For XY, XZ and ZY its first two named axes are cut W and H.
 * For profiles, outline vertices are expressed in those same cut coordinates. */
export function partsForModule(m, project = {}, materialMap = null) {
  const thickness = projectCarcassThickness(project.settings);
  m = withCarcassThickness(m,project.settings);
  const stock = materialMap || effectiveCatalog(materials, project.materials);
  const panels=[...applySingleDoorHinge(m,applyKitchenStyle(buildPanels(m, project, stock),m,project)),...buildManualParts(m,stock)];
  if(kitchenStyle(m,project)==='gola')for(const p of panels)p.edgeM=edgeLengthM(p);
  return panels.flatMap(p=>{
    if(m.facadeStyle==='facadeless' && (['door','drawerFront','filler'].includes(p.role)||p.doorIndex!=null))return [];
    p.legacyName=legacyName(p,m);
    const ov=(Array.isArray(m.overrides)?m.overrides:[]).find(o=>o && (o.partId===p.id || o.key===p.legacyName || o.key===p.name || o.key===p.id));
    if(ov?.removed) return [];
    if(ov) {
      const [a,b,c]=p.plane==='xy'?['sx','sy','sz']:p.plane==='xz'?['sx','sz','sy']:['sz','sy','sx'];
      const ow=p.w,oh=p.h;
      if(Number.isFinite(+ov.w)&&+ov.w>0&&+ov.w<=15000) p[a]=p.w=+ov.w;
      if(Number.isFinite(+ov.h)&&+ov.h>0&&+ov.h<=15000) p[b]=p.h=+ov.h;
      if(p.outline) p.outline=p.outline.map(([x,y])=>[x*p.w/ow,y*p.h/oh]);
      if(p.cutouts) p.cutouts=p.cutouts.map(c=>({...c,x:c.x*p.w/ow,w:c.w*p.w/ow,y:c.y*p.h/oh,h:c.h*p.h/oh}));
      if(stock.has(ov.material)) {
        const mat=stock.get(ov.material);
        p.material=mat.id;p[c]=p.t=mat.thickness;p.grain=mat.grain;
      }
      if(ov.edge!=null && Number.isFinite(+ov.edge)) p.edgeM=Math.max(0,+ov.edge);
      else p.edgeM=edgeLengthM(p);
      p.overridden=true;
    }
    if(!applyDetailDimensions(p,m))restoreBoardPlane(p);
    applyDetailMaterial(p,m,stock);
    if(thickness && usesProjectBoardThickness(p,m,stock.get(p.material))){
      const axis=detailSizeAxes(p.plane)[2];
      p[axis]=p.t=thickness;
      p.projectCarcassThickness=thickness;
    }
    const offset=partOffset(m,p.id);
    if (partAxes.some(axis=>offset[axis]!==0)) {
      for (const axis of partAxes) p[axis]=round(p[axis]+offset[axis]);
      p.overridden=true;p.manualPosition=true;
    }
    const bandOverrides=partEdgeBands(m,p.id);
    if(Object.keys(bandOverrides).length){
      for(const {side} of edgeSegments(p))if(bandOverrides[side]!=null)p.edges[side]=bandOverrides[side];
      p.edgeM=edgeLengthM(p);
    }
    attachCutouts(p,m,project.settings);
    const detailKey=p.id.slice(m.id.length+1);
    const pro=m.detailSettings?.[detailKey];
    if(pro?.grain==='none')p.grain=false;
    if(pro?.grain==='x'||pro?.grain==='y'){p.grain=true;p.grainAxis=pro.grain;}
    p.machining=Array.isArray(pro?.machining)?pro.machining:[];
    if(m.continuousGrain && ['door','drawerFront'].includes(p.role))p.textureOrigin=[(m.x||0)+p.x,(m.y||0)+p.y,(m.z||0)+p.z];
    if(m.mirrorX){
      p.x=m.w-p.x-p.sx;
      if(p.role==='left')p.role='right';else if(p.role==='right')p.role='left';
      if(p.plane!=='zy'){
        if(p.hingeSide==='left')p.hingeSide='right';else if(p.hingeSide==='right')p.hingeSide='left';
      }
      p.name=p.name.replace(/Chap|chap|O‘ng|o‘ng/g,s=>({Chap:'O‘ng',chap:'o‘ng','O‘ng':'Chap','o‘ng':'chap'}[s]));
      if(p.plane!=='zy'){
        if(p.outline){
          p.outline=p.outline.map(([x,y])=>[p.w-x,y]).reverse();
          if(p.outlineEdgeKeys){
            const keys=p.outlineEdgeKeys, n=keys.length;
            p.outlineEdgeKeys=Array.from({length:n},(_,i)=>{const k=keys[(n-2-i+n)%n];return k==='left'?'right':k==='right'?'left':k});
          }
        }
        if(p.cutouts)p.cutouts=p.cutouts.map(c=>({...c,x:p.w-c.x-c.w}));
        p.machining=p.machining.map(c=>({...c,x:p.w-c.x-c.w}));
        [p.edges.left,p.edges.right]=[p.edges.right,p.edges.left];
      }
    }
    return [p];
  });
}
function legacyName(p,m) {
  if(p.role==='frame')return ['Rom chap','Rom o‘ng','Rom pastki','Rom yuqori'][Number(p.id.match(/(\d+)$/)?.[1])-1];
  if(p.role==='door') return m.kind==='door'?'Eshik fasadi':'Fasad '+(p.doorIndex+1);
  if(p.drawerIndex!=null) {
    const name={drawerFront:'fasad',drawerBottom:'tub',drawerSide:p.x<m.w/2?'chap':'o‘ng',drawerEnd:p.z>m.d/2?'old':'orqa'}[p.role];
    return 'Tortma '+(p.drawerIndex+1)+' '+name;
  }
  if(m.kind==='table')return {left:'Chap tayanch',right:'O‘ng tayanch',top:'Stol usti',rail:'Bog‘lovchi'}[p.role];
  return {left:'Chap yon',right:'O‘ng yon',back:'Orqa devor',bottom:'Pastki',top:'Yuqori',plinth:'Plintus'}[p.role] || p.name;
}
function buildPanels(m,project,stock) {
  if (isAppliance(m)||m.kind==='custom') return [];
  const topThickness=m.worktop && m.kind!=='countertop' ? stock.get(m.worktop)?.thickness || 38 : 0;
  const w = +m.w, h = +m.h-topThickness, d = +m.d;
  if (![w,h,d].every(v => Number.isFinite(v) && v > 0)) return [];
  const body = m.body || 'oak', front = m.front || 'oak', back = m.back || 'hdf';
  const projectThickness=hasCarcass(m)?projectCarcassThickness(project.settings):null;
  const t = projectThickness ?? Math.min(+m.thickness || stock.get(body)?.thickness || 16, w / 5, h / 5, d / 4);
  const ft = stock.get(front)?.thickness || t;
  const bt = stock.get(back)?.thickness || 3;
  const g = Math.max(0, +(m.gap ?? project.settings?.gap ?? 2));
  const leg = Math.min(h * .55, Math.max(0, +m.leg || 0));
  const ch = h - leg;
  const doors = Math.min(24,Math.max(0, Math.floor(+m.doors || 0)));
  const drawers = Math.min(24,Math.max(0, Math.floor(+m.drawers || 0)));
  const shelves = Math.min(48,Math.max(0, Math.floor(+m.shelves || 0)));
  const builtUnder=m.kind==='oven' && !doors && !drawers;
  const depth = isLCorner(m)?d:d - (doors || drawers || builtUnder ? ft : 0);
  const parts = [];
  const seq = {};
  function panel(role,name,plane,x,y,z,sx,sy,sz,material,band='',extras={}) {
    if (![sx,sy,sz].every(v => Number.isFinite(v) && v > 0)) return;
    const dims = plane === 'xy' ? [sx,sy,sz] : plane === 'xz' ? [sx,sz,sy] : [sz,sy,sx];
    const [pw,ph,th] = dims.map(round);
    const {edges,edgeM} = edgeBand(pw,ph,band);
    const idx = (seq[role] || 0) + 1;
    seq[role] = idx;
    const id=m.id+'/'+role+idx;
    const p = {id,code:partCode(id), moduleId:m.id, moduleName:m.name, role,name,plane,
      material,w:pw,h:ph,t:th, x:round(x),y:round(y),z:round(z), sx:round(sx),sy:round(sy),sz:round(sz),
      grain:!!stock.get(material)?.grain,grainAxis:plane === 'zy' || role==='door' || role==='back' ? 'y':'x',
      edges,edgeM,edgeThickness:band ? (role === 'door' || role === 'drawerFront' ? 2 : 1) : 0,
      ...extras};
    parts.push(p);
    return p;
  }
  if(m.tvSpec?.components){
    const spec=m.tvSpec,scale=[w/spec.w,h/spec.h,d/spec.d];
    let di=0,ri=0;
    for(const [index,c] of spec.components.entries()){
      if(c.type==='screen')continue;
      const [cx,cy,cz,cw,ch,cd]=[c.x*scale[0],c.y*scale[1],c.z*scale[2],c.w*scale[0],c.h*scale[1],c.d*scale[2]];
      if(c.type==='cabinet'){
        const child={id:m.id+'/unit'+index,name:m.name,category:'TV zona',kind:'wardrobe',w:cw,h:ch,d:cd,thickness:t,body:c.mat,front:c.front,back:c.mat,leg:0,doors:c.doors,drawers:c.drawers,shelves:c.shelves||0};
        const childParts=buildPanels(child,project,stock);
        for(const p of childParts){
          if(p.doorIndex!=null)p.doorIndex+=di;
          if(p.drawerIndex!=null)p.drawerIndex+=ri;
          p.x+=cx;p.y+=cy;p.z+=cz;p.moduleId=m.id;p.moduleName=m.name;
          if((c.roundLeft||c.roundRight)&&['door','drawerFront'].includes(p.role))p.outline=roundedOutline(p.w,p.h,(c.roundLeft||c.roundRight)*scale[0],!!c.roundLeft,!!c.roundRight);
          if(c.glass&&p.role==='door'){
            p.cutouts=[{kind:'glass',x:32,y:32,w:p.w-64,h:p.h-64}];
            const glass={...p,id:p.id+'-glass',code:partCode(p.id+'-glass'),grain:false,role:'glass',material:'glazing',x:p.x+32,y:p.y+32,z:p.z+4,sx:p.w-64,sy:p.h-64,sz:6,w:p.w-64,h:p.h-64,t:6,cutouts:undefined,outline:undefined,edges:{},edgeM:0,edgeThickness:0};
            parts.push(glass);
          }
          parts.push(p);
        }
        di+=c.doors;ri+=c.drawers;
      }else if(c.type==='slats'){
        const n=Math.max(1,Math.floor(c.w/c.step)),pitch=cw/n;
        for(let i=0;i<n;i++)panel('decor','Dekorativ reyka','xy',cx+i*pitch,cy,cz,pitch*(c.step>100?.7:.55),ch,cd,c.mat,'lrtb');
      }else{
        const p=panel('decor','TV devor paneli','xy',cx,cy,cz,cw,ch,cd,c.mat,'lrtb');
        if(p&&c.round)p.outline=roundedOutline(cw,ch,c.round*scale[0],true,c.roundRight!==false);
      }
    }
    return parts;
  }
  if(Array.isArray(m.layoutSpec?.bays) && m.layoutSpec.bays.length){
    const bays=m.layoutSpec.bays,inside=w-2*t,divider=t*(bays.length-1);
    const total=bays.reduce((sum,bay)=>sum+(Number(bay.width)||0),0);
    if(total<=0||inside-divider<=0)return parts;
    const scale=(inside-divider)/total;
    panel('left','Chap yon panel','zy',0,0,0,t,h,d,body,'r');
    panel('right','O‘ng yon panel','zy',w-t,0,0,t,h,d,body,'r');
    panel('bottom','Pastki qopqoq','xz',t,0,0,inside,t,d,body,'t');
    panel('top','Yuqori qopqoq','xz',t,h-t,0,inside,t,d,body,'t');
    panel('back','Orqa panel','xy',t,t,0,inside,h-2*t,bt,back);
    let x=t,doorIndex=0,drawerIndex=0;
    for(const [index,bay] of bays.entries()){
      const bw=(Number(bay.width)||0)*scale;
      if(index)panel('partition','Tik ajratgich '+index,'zy',x-t,t,bt,t,h-2*t,d-bt,body,'r');
      const drawers=Math.max(0,Math.min(8,Math.floor(bay.drawers||0))),drawerStep=Math.min(160,(h-2*t-330)/Math.max(1,drawers));
      const drawerTop=t+drawers*drawerStep;
      for(let i=0;i<drawers;i++){
        const y=t+i*drawerStep,frontW=bw-3,boxW=bw-2*t-24,boxD=Math.min(d-45,450),boxH=Math.max(55,drawerStep-30);
        const meta={drawerIndex:drawerIndex++};
        panel('drawerFront',`Tortma fasadi ${meta.drawerIndex+1}`,'xy',x+1.5,y+1.5,d,frontW,drawerStep-3,ft,front,'lrtb',meta);
        for(const sideX of [x+t+10,x+bw-t-10-t])panel('drawerSide','Tortma yoni','zy',sideX,y+10,d-boxD,t,boxH,boxD,body,'t',meta);
        for(const endZ of [d-boxD,d-t])panel('drawerEnd','Tortma ko‘ndalangi','xy',x+t+10,y+10,endZ,boxW,boxH,t,body,'t',meta);
        panel('drawerBottom','Tortma tubi','xz',x+t+10,y+6,d-boxD,boxW,bt,boxD,back,'',meta);
      }
      const freeStart=drawerTop+t,freeHeight=h-t-freeStart;
      const shelves=Math.max(0,Math.min(12,Math.floor(bay.shelves||0)));
      for(let i=1;i<=shelves;i++){
        const sy=freeStart+freeHeight*i/(shelves+1)-t/2;
        panel('shelf',`Bo‘lim ${index+1} tokchasi ${i}`,'xz',x,sy,bt,bw,t,d-bt-18,body,'t');
      }
      if(bay.tv){panel('shelf','TV ustki tokchasi','xz',x,h-330,bt,bw,t,d-bt-18,body,'t')}
      if(bay.rod)panel('rod',`Kiyim ilgichi ${index+1}`,'xy',x+24,h-245,d-115,bw-48,14,14,body,'');
      if(bay.doors||bay.glass||bay.sliding){
        const door=panel('door',`Bo‘lim eshigi ${index+1}`,'xy',x+1.5,drawerTop+1.5,d+2,bw-3,h-drawerTop-3,ft,front,'lrtb',
          {doorIndex:doorIndex++,hingeSide:bay.sliding?'slide':index%2?'right':'left'});
        if(door&&bay.glass&&door.w>120&&door.h>120){
          door.cutouts=[{kind:'glass',x:42,y:42,w:door.w-84,h:door.h-84}];
          panel('glass','Eshik oynasi','xy',door.x+42,door.y+42,door.z+3,door.w-84,door.h-84,6,'glazing','');
        }
      }
      x+=bw+t;
    }
    return parts;
  }
  if (m.kind === 'countertop') {
    const finish=m.front && m.front!=='worktop' ? m.front : m.worktop || 'worktop';
    panel('worktop','Stoleshnitsa','xz',0,0,0,w,h,d,finish,'t');
    return parts;
  }
  if (m.kind === 'panel') {
    panel('panel',m.name,'xy',0,0,0,w,h,d,front,'',{grainAxis:'y'});
    return parts;
  }
  if (m.kind === 'door') {
    panel('door','Fasad','xy',0,0,0,w,h,d,front,'lrtb',{doorIndex:0,hingeSide:'left'});
    return parts;
  }
  if (m.kind === 'window') {
    const rail = Math.min(48, w/5, h/5);
    [0,w-rail].forEach(x => panel('frame','Rom ustuni','xy',x,0,0,rail,h,d,body,'lr',{grainAxis:'y'}));
    [0,h-rail].forEach(y => panel('frame','Rom ko‘ndalangi','xy',rail,y,0,w-2*rail,rail,d,body,'tb'));
    const glass=stock.get(front)?.type==='Shisha' ? front:'glazing', gt=stock.get(glass)?.thickness || 6;
    panel('glass','Oyna','xy',rail,rail,(d-gt)/2,w-2*rail,h-2*rail,gt,glass);
    return parts;
  }
  if (m.kind === 'table') {
    panel('top','Stol qopqog‘i','xz',0,h-ft,0,w,ft,d,front,'lrtb');
    [0,w-t].forEach((x,i) => panel(i?'right':'left',i?'O‘ng tayanch':'Chap tayanch','zy',x,0,0,t,h-ft,d,body,'r'));
    panel('rail','Ko‘ndalang bog‘lama','xy',t,h-ft-Math.min(160,h/3),0,w-2*t,Math.min(160,h/3),t,body,'b');
    return parts;
  }
  const lowerCabinet = isLowerCabinet(m);
  const topOverSides = hasUpperCabinetJoint(m);
  const bottomUnderSides = topOverSides || lowerCabinet && m.bottomJoint!=='between';
  const sideY = leg + (bottomUnderSides ? t : 0);
  const sideH = h-sideY-(topOverSides ? t : 0);
  const insideW = w - 2*t;
  const bayCount = m.kind==='wardrobe' && w>=1200 ? Math.ceil(w/1050) : doors>2 && !m.sliding ? Math.ceil(doors/2) : 1;
  const bayW = (insideW - t*(bayCount-1))/bayCount;
  const isL = isLCorner(m);
  const blind = m.cornerStyle === 'blind_panel';
  const arm = isL ? cornerProfile(m,stock).arm : depth;
  const makeL = (role,name,y) => {
    const fullWidth = (bottomUnderSides && role==='bottom') || (topOverSides && role==='top');
    const rear = fullWidth ? 0 : bt, end = fullWidth ? 0 : t;
    const pw = w-rear-end, pd = depth-rear-end, a = arm-rear;
    const outline = [[0,0],[pw,0],[pw,a],[a,a],[a,pd],[0,pd]];
    const outlineEdgeKeys=['bottom','right','innerTop','innerRight','top','left'];
    const p = panel(role,name,'xz',rear,y,rear,pw,t,pd,body,'',{outline,outlineEdgeKeys});
    if(p) {
      p.edges.innerTop=p.edges.innerRight=true;
      p.edgeThickness=1;
      p.edgeM=edgeLengthM(p);
    }
  };
  function addCountertopRails(runDepth) {
    const defaultDepth = Math.min(80,round(runDepth*.23));
    const minDepth = Math.min(1,round(runDepth/4));
    const usableDepth = Math.floor((runDepth-minDepth)*10)/10;
    const clampDepth = (value,max) => Math.max(minDepth,Math.min(max,
      typeof value==='number' && Number.isFinite(value) ? round(value) : defaultDepth));
    const rearOnly = m.kind==='sink';
    const rearLimit = rearOnly ? usableDepth : usableDepth-minDepth;
    const rearDepth = clampDepth(m.rearRailDepth,rearLimit);
    const frontDepth = rearOnly ? 0 : clampDepth(m.frontRailDepth,usableDepth-rearDepth);
    panel('rail','Orqa planka','xz',t,h-t,0,insideW,t,rearDepth,body,'t',{
      cabinetRail:{key:'rearRailDepth',depth:rearDepth,min:minDepth,max:round(usableDepth-frontDepth)}
    });
    if(!rearOnly)panel('rail','Old planka','xz',t,h-t,runDepth-frontDepth,insideW,t,frontDepth,body,'t',{
      cabinetRail:{key:'frontRailDepth',depth:frontDepth,min:minDepth,max:round(usableDepth-rearDepth)}
    });
  }

  const frontStart = blind ? w*.44 : 0;
  if (isL) {
    panel('left','Chap yon panel','xy',bt,sideY,depth-t,arm-bt,sideH,t,body,'r');
    panel('right','O‘ng yon panel','zy',w-t,sideY,bt,t,sideH,arm-bt,body,'r');
    panel('back','Orqa panel A','xy',0,sideY,0,w,sideH,bt,back);
    panel('back','Orqa panel B','zy',0,sideY,bt,bt,sideH,depth-bt,back);
    makeL('bottom','L shaklli tub',leg);
    if(lowerCabinet) {
      const rail=Math.min(80,arm/3);
      panel('rail','Orqa planka A','xz',bt,h-t,bt,w-t-bt,t,rail,body,'t');
      panel('rail','Orqa planka B','xz',bt,h-t,bt+rail,rail,t,depth-t-bt-rail,body,'r');
      panel('rail','Old planka A','xz',arm,h-t,arm-rail,w-t-arm,t,rail,body,'t');
      panel('rail','Old planka B','xz',arm-rail,h-t,arm,rail,t,depth-t-arm,body,'r');
    }
    else makeL('top','L shaklli qopqoq',h-t);
  } else {
    panel('left','Chap yon panel','zy',0,sideY,0,t,sideH,depth,body,'r');
    panel('right','O‘ng yon panel','zy',w-t,sideY,0,t,sideH,depth,body,'r');
    panel('bottom','Tub','xz',bottomUnderSides?0:t,leg,0,bottomUnderSides?w:insideW,t,depth,body,'t');
    if (lowerCabinet) {
      addCountertopRails(depth);
    } else if (m.kind === 'sink' || builtUnder) {
      const braceDepth = Math.min(80,depth*.23);
      const name=builtUnder?'Pech bog‘lamasi':'Moyka bog‘lamasi';
      [0,depth-braceDepth].forEach(z => panel('rail',name,'xz',t,h-t,z,insideW,t,braceDepth,body,'t'));
    } else {
      panel('top','Yuqori qopqoq','xz',topOverSides?0:t,h-t,0,topOverSides?w:insideW,t,depth,body,'t');
    }
    if (m.kind !== 'sink') {
      for(let i=0;i<bayCount;i++){
        // The back joint rests at the center of a vertical divider.
        const x=t+i*(bayW+t)-(i?t/2:0), width=bayW+(i?t/2:0)+(i<bayCount-1?t/2:0);
        panel('back',bayCount===1?'Orqa panel':'Orqa panel '+(i+1),'xy',x,leg+t,0,width,ch-2*t,bt,back);
      }
    }
    if (blind) panel('filler','Burchak falsh-paneli','xy',0,leg,depth,frontStart-(m.sliding ? g : DOOR_REVEAL),ch,ft,front,'lrtb');
  }
  if (leg > 0) {
    if (isL) {
      panel('plinth','Burchak sokli A','xy',arm,0,arm-40,w-arm,leg,t,body,'t');
      panel('plinth','Burchak sokli B','zy',arm-40,0,arm,t,leg,depth-arm,body,'t');
    } else panel('plinth','Old sokl','xy',0,0,Math.max(0,d-56-t),w,leg,t,body,'t');
  }
  const ovenH = (m.hasOven || m.kind==='oven') ? Math.min(600, builtUnder ? Math.max(0,ch-3*t) : ch*.7) : 0;
  const microH = m.hasMicrowave ? Math.min(390,ch*.24) : 0;
  const freeH = ch - ovenH - microH;
  const wardrobe = wardrobeInterior(m);
  const drawerZone = !drawers ? 0 : wardrobe ? wardrobeDrawerHeight(drawers,freeH) : (doors || ovenH ? Math.min(freeH*.48,drawers*225) : ch);
  const ovenBase = builtUnder ? h-t-ovenH : leg + drawerZone + (ovenH && doors ? freeH*.22 : t);
  if (ovenH) {
    panel('shelf','Pech tagligi','xz',t,ovenBase-t,bt,insideW,t,depth-bt,body,'t',{fixed:true,applianceHeight:ovenH,microwaveHeight:microH});
    if(builtUnder) panel('filler','Pech osti fasadi','xy',g,leg+g,depth,w-2*g,ovenBase-leg-2*g,ft,front,'lrtb');
    if (doors || microH) panel('shelf','Pech usti','xz',t,ovenBase+ovenH,bt,insideW,t,depth-bt,body,'t',{fixed:true});
    if (microH) panel('shelf','Mikroto‘lqinli pech usti','xz',t,ovenBase+ovenH+microH,bt,insideW,t,depth-bt,body,'t',{fixed:true});
  }
  const shelfBottom = ovenH ? ovenBase+ovenH+microH : leg+drawerZone;
  for (let bay=0; bay<bayCount; bay++) {
    const x = t + bay*(bayW+t);
    if (bay) panel('partition','Tik ajratgich','zy',x-t,leg+t,bt,t,ch-2*t,depth-bt,body,'r');
    for (let i=1;i<=shelves;i++) {
      const fraction = wardrobe ? wardrobeShelfFraction(wardrobe,i,shelves) : i/(shelves+1);
      const y = shelfBottom + (h-shelfBottom)*fraction-t/2;
      const inset = wardrobe ? Math.min(wardrobe.recess,(depth-bt)*.45) : Math.min(18,depth*.06);
      if (isL) makeL('shelf','Burchak tokchasi '+i,y);
      else panel('shelf','Tokcha '+i,'xz',x,y,bt,bayW,t,depth-bt-inset,body,'t');
    }
  }
  const doorPanel = (i,left,y,width,height,side) => {
    const door=panel('door','Eshik '+(i+1),'xy',left,y,depth,width,height,ft,front,'lrtb',{doorIndex:i,hingeSide:side});
    const frame=38;
    if(door&&m.glassFront&&width>frame*2+40&&height>frame*2+40){
      const w=round(width-2*frame),h=round(height-2*frame);
      door.cutouts=[{kind:'glass',x:frame,y:frame,w,h}];
      panel('glass','Fasad oynasi '+(i+1),'xy',left+frame,y+frame,depth+3,w,h,6,'glazing','',{doorIndex:i});
    }
    return door;
  };
  // Center each leaf in its opening. Two half reveals make one 3 mm joint
  // between adjacent doors and leave 1.5 mm at each outer edge.
  const insetDoor = (i,left,y,width,height,side) =>
    doorPanel(i,left+DOOR_REVEAL,y+DOOR_REVEAL,width-DOOR_CLEARANCE,height-DOOR_CLEARANCE,side);
  if (isL && doors) {
    // One leaf covers the inner return; the other starts after its thickness.
    const first=insetDoor(0,arm+ft,leg,w-arm-ft,ch,'right');
    if(first){
      first.z=round(arm);
      for(const glass of parts.filter(p=>p.role==='glass'&&p.doorIndex===0))glass.z=round(arm+3);
    }
    if (doors>1) panel('door','Burchak eshigi 2','zy',arm,leg+DOOR_REVEAL,arm+DOOR_REVEAL,
      ft,ch-DOOR_CLEARANCE,depth-arm-DOOR_CLEARANCE,front,'lrtb',{doorIndex:1,hingeSide:'right'});
    else panel('filler','Burchak yon fasadi','zy',arm,leg+g,arm+g,ft,ch-2*g,depth-arm-2*g,front,'lrtb');
  } else if (ovenH && doors) {
    const upperStart=ovenBase+ovenH+microH+t;
    if(doors===1) insetDoor(0,0,upperStart,w,h-upperStart,'left');
    else {
      insetDoor(0,0,leg+drawerZone,w,ovenBase-leg-drawerZone,'left');
      insetDoor(1,0,upperStart,w,h-upperStart,'left');
    }
  } else if (doors) {
    const doorBottom = leg+drawerZone;
    const overlap=m.sliding ? Math.min(25,w*.03) : 0;
    const slidingWidth = (w-2*g+overlap*(doors-1))/doors;
    const slotWidth = (w-frontStart)/doors;
    for (let i=0;i<doors;i++) {
      const side = doorHingeSide(m,i);
      const p = side==='slide'
        ? doorPanel(i,frontStart+g+i*(slidingWidth-overlap),doorBottom+g,slidingWidth,h-doorBottom-2*g,side)
        : insetDoor(i,frontStart+i*slotWidth,doorBottom,slotWidth,h-doorBottom,side);
      if (side==='slide' && p && i%2===0) p.z-=ft+2;
    }
  }
  for(let i=0;i<drawers;i++) {
    const step=drawerZone/drawers, y=leg+i*step;
    const boxW=insideW-26, boxD=Math.min(+m.runnerLen || 450,depth-22);
    const boxH=Math.min(180,step-2*t-8), by=y+t+5, bz=depth-boxD;
    const meta={drawerIndex:i};
    panel('drawerFront','Tortma fasadi '+(i+1),'xy',g,y+g,depth,w-2*g,step-2*g,ft,front,'lrtb',meta);
    [t+13,w-t-13-t].forEach(x=>panel('drawerSide','Tortma '+(i+1)+' yon devori','zy',x,by,bz,t,boxH,boxD,body,'t',meta));
    [bz,bz+boxD-t].forEach(z=>panel('drawerEnd','Tortma '+(i+1)+' ko‘ndalangi','xy',2*t+13,by,z,boxW-2*t,boxH,t,body,'t',meta));
    panel('drawerBottom','Tortma '+(i+1)+' tagi','xz',t+13,by-bt,bz,boxW,bt,boxD,back,'',meta);
  }
  if(m.worktop) {
    if(isL) {
      const outer=cornerProfile(m,stock).outerArm, rearGap=lowerCabinet?(m.rearWallGap??LOWER_CABINET_WALL_GAP):0;
      panel('worktop','Burchak stoleshnitsasi A','xz',0,h,-rearGap,w,topThickness,outer+rearGap,m.worktop,'t');
      panel('worktop','Burchak stoleshnitsasi B','xz',0,h,outer,outer,topThickness,d-outer,m.worktop,'r',{grainAxis:'y'});
    } else if(isLowerCabinet(m)) {
      const rearGap = m.rearWallGap ?? LOWER_CABINET_WALL_GAP;
      const worktopDepth = d + rearGap;
      panel('worktop','Stoleshnitsa','xz',0,h,-rearGap,w,topThickness,worktopDepth,m.worktop,'t');

    } else {
      const totalDepth=d+30;
      const maxDepth=(stock.get(m.worktop)?.h || 650)-2*(project.settings?.margin ?? 10);
      if(maxDepth>0 && totalDepth>maxDepth && m.templateId==='mod24') {
        const rear=totalDepth-maxDepth;
        panel('worktop','Stoleshnitsa · orqa qism','xz',0,h,0,w,topThickness,rear,m.worktop);
        panel('worktop','Stoleshnitsa · old qism','xz',0,h,rear,w,topThickness,maxDepth,m.worktop,'t');
      } else panel('worktop','Stoleshnitsa','xz',0,h,0,w,topThickness,totalDepth,m.worktop,'t');
    }
  }
  return parts;
}


