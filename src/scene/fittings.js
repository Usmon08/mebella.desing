import {wardrobeInterior,wardrobeRodFractions,wardrobeRodSpans} from '../core/wardrobeCollection.js';
import * as T from './vendor/three.module.min.js';
import { box, rod, v3 } from './surfaces.js';
import { golaRuns } from '../core/kitchenStyle.js';
import {isLCorner,cornerProfile} from '../core/cornerGeometry.js';
import { concealedHinges } from './hinges.js';

const clamp = T.MathUtils.clamp;
export function hasFitting(mod, id, automatic=false) {
  if((mod.extraHardware?.[id]||0)>0)return true;
  if(!Array.isArray(mod.hardwareOverride))return automatic;
  return mod.hardwareOverride.some(row=>row.id===id && +(row.qty??row.count)>0);
}

export function fixtures(surfaces) {
  return {
    iron: surfaces.flat('#2d302e', .42, .34),
    steel: surfaces.flat('#b1b5ae', .34, .48),
    hingeSteel: surfaces.flat('#d6dadd', .25, .69),
    hingeShade: surfaces.flat('#949b9f', .29, .62),
    hingeDark: surfaces.flat('#343a3e', .42, .14),
    dark: surfaces.flat('#222629', .62, .08),
    glass: surfaces.flat('#162025', .21, .16),
    enamel: surfaces.flat('#58616a', .48, .13),
    rim: surfaces.flat('#747b7c', .3, .31),
    interior: surfaces.flat('#d3d7cd', .56, .09)
  };
}

function pull(parent, metal, x, y, z, horizontal, size) {
  const span = size / 2;
  if (horizontal) {
    for (const dx of [-span,span]) box(parent,metal,x+dx-4,y-5,z,8,10,24);
    box(parent,metal,x-span-5,y-6,z+21,size+10,12,10);
  } else {
    for (const dy of [-span,span]) box(parent,metal,x-4,y+dy-4,z,8,8,24);
    box(parent,metal,x-6,y-span-5,z+21,12,size+10,10);
  }
}

export function doorFittings(leaf, frame, p, mod, style, m, parts) {
  const sideways = p.plane === 'zy';
  const surface = new T.Group();
  surface.position.set(p.x + (sideways&&!mod.mirrorX ? p.sx : 0), p.y, p.z + (sideways&&mod.mirrorX?0:p.sz));
  if (sideways) surface.rotation.y = (mod.mirrorX?-1:1)*Math.PI / 2;
  leaf.add(surface);
  const w = sideways ? p.sz : p.sx, h = p.sy;
  const length = Math.min(128,w*.62,h*.55);
  const isUpper = mod.kind === 'wall' || mod.y > 950;
  const isDrawer = p.role === 'drawerFront';
  const horizontal = isDrawer || style === 'top';
  let y = isUpper ? Math.min(75,h*.19) : h-Math.min(82,h*.22);
  if (mod.kind === 'wardrobe' || mod.kind === 'tall' || h>1300) y=Math.min(h*.56,1020);
  if (isDrawer) y=h-Math.min(54,h*.23);
  const offset = Math.min(39,w*.19);
  let x = style === 'right' ? offset : w-offset;
  if (sideways&&!mod.mirrorX) x = w-x;
  if(mod.tvSpec && mod.tvSpec.reference!==9 || p.kitchenStyle && p.kitchenStyle!=='handles') {
    // Handleless kitchen fronts are gripped at the exposed edge.
  } else if (hasFitting(mod,'profile')) {
    box(surface,m.iron,3,h-8,0,Math.max(1,w-6),8,7);
  } else if (style === 'slide' && hasFitting(mod,'handle',true)) {
    x = p.doorIndex%2===0 ? offset : w-offset;
    box(surface,m.rim,x-7,y-length/2,0,14,length,3);
    box(surface,m.iron,x-4,y-length/2+5,3,8,length-10,2);
  } else if (length>8 && hasFitting(mod,'handle',true)) pull(surface,m.iron,horizontal ? w/2 : x,y,0,horizontal,length);

  if (isDrawer || style === 'slide' || !(hasFitting(mod,'hinge',true)||hasFitting(mod,'softHinge'))) return [];
  return concealedHinges(surface,frame,p,parts,m);
}

export function drawerSlides(fixed, moving, parts, m) {
  const sides = parts.filter(p=>p.role==='drawerSide');
  for (let i=0;i<sides.length;i++) {
    const p=sides[i];
    const x=i===0 ? p.x-9 : p.x+p.sx;
    box(fixed,m.rim,x,p.y+18,p.z,9,24,p.sz-5);
    box(moving,m.steel,x+1,p.y+23,p.z+3,7,12,p.sz-8);
  }
}

export function undercarriage(frame, mod, m) {
  if (!(mod.leg>20) || !hasFitting(mod,'leg',true)) return;
  const dx=Math.min(65,mod.w*.19), dz=Math.min(73,mod.d*.18);
  const arm=isLCorner(mod)?cornerProfile(mod).arm:0;
  const points=arm?[[dx,dz],[mod.w-dx,dz],[mod.w-dx,arm-dz],[dx,mod.d-dz],[arm-dx,mod.d-dz],[arm-dx,arm-dz]]:[[dx,dz],[mod.w-dx,dz],[dx,mod.d-dz],[mod.w-dx,mod.d-dz]];
  for(const [localX,z] of points){
    const x=arm&&mod.mirrorX?mod.w-localX:localX;
    rod(frame,m.iron,v3(x,4,z),v3(x,mod.leg,z),15);
    rod(frame,m.dark,v3(x,3,z),v3(x,11,z),23);
  }
}

export function installedFittings(root,mod,parts,m){
  for(const r of golaRuns(parts)) {
    const channel=new T.Group();root.add(channel);
    if(r.sideways){channel.position.set(r.depth,r.y,r.end+1.5);channel.rotation.y=Math.PI/2;}
    else channel.position.set(r.start-1.5,r.y,r.depth);
    const length=r.end-r.start+3;
    box(channel,m.iron,0,0,-25,length,30,2);
    box(channel,m.iron,0,0,-25,length,2,25);
    box(channel,m.iron,0,28,-25,length,2,25);
  }
  const t=mod.thickness||16;
  const {w,h,d}=mod;
  const interior=wardrobeInterior(mod);
  if(interior && mod.kind==='wardrobe' && hasFitting(mod,'rod',true)){
    const z=d*.49;
    for(const fraction of wardrobeRodFractions(interior)){
      const y=t+(h-2*t)*fraction;
      for(const span of wardrobeRodSpans(mod)){
        rod(root,m.rim,v3(span.x,y,z),v3(span.x+span.width,y,z),13);
        for(const x of [span.x,span.x+span.width-7]) rod(root,m.steel,v3(x,y,z),v3(x+7,y,z),22);
      }
    }
  }else if(hasFitting(mod,'rod',mod.kind==='wardrobe')){
    const sorted=parts.filter(p=>p.role==='shelf').map(p=>p.y).concat([mod.leg||0,h-t]).sort((a,b)=>a-b);
    let tallest=0,closest=h-t;
    for(let i=1;i<sorted.length;i++)if(sorted[i]-sorted[i-1]>tallest){tallest=sorted[i]-sorted[i-1];closest=sorted[i];}
    const y=closest-Math.min(94,tallest*.22),z=d*.49;
    rod(root,m.rim,v3(t,y,z),v3(w-t,y,z),13);
    for (const px of [t,w-t-7])rod(root,m.steel,v3(px,y,z),v3(px+7,y,z),22);
  }
  if(hasFitting(mod,'coupe',!!mod.sliding)) {
    for(const y of [mod.leg||0,h-t])for(const z of [d-2*t-2,d-t+2]){
      box(root,m.steel,t,y,z,w-2*t,5,7);
    }
  }
  if(hasFitting(mod,'hanger',mod.kind==='wall')){
    for(const x of [t+3,w-t-37]) {
      box(root,m.interior,x,h-t-50,4,34,49,23);
      box(root,m.rim,x+8,h-t-36,26,17,6,2);
    }
  }
  if(hasFitting(mod,'dryer',mod.templateId==='mod20') || hasFitting(mod,'basket')){
    const y=(mod.leg||0)+Math.min(100,h*.18),z=32;
    for(const py of [y,y+65])for(const pz of [z,d-50])rod(root,m.steel,v3(t+8,py,pz),v3(w-t-8,py,pz),3);
    for(let x=t+18;x<w-t-8;x+=32) {
      rod(root,m.rim,v3(x,y,z),v3(x,y,d-50),2);
      rod(root,m.steel,v3(x,y,z),v3(x,y+65,z),2);
      rod(root,m.steel,v3(x,y,d-50),v3(x,y+65,d-50),2);
    }
  }
  if(mod.templateId==='mod69'){
    const shelves=parts.filter(p=>p.role==='shelf'||p.role==='bottom');
    const g=new T.LatheGeometry([[1,0],[21,0],[22,3],[3,5],[3,41],[11,46],[20,59],[23,80],[21,96],[19,96],[21,80],[18,61],[9,49],[0,46]].map(([x,y])=>new T.Vector2(x,y)),14);
    const mat=new T.MeshStandardMaterial({color:'#c6d7d5',metalness:.20,roughness:.15,transparent:true,opacity:.53,side:T.DoubleSide});
    let first=true;
    for(const p of shelves)for(let i=0;i<3;i++){
      const glass=new T.Mesh(g,mat);
      glass.position.set(p.x+p.sx*(i+1)/4,p.y+p.sy+.3,p.z+p.sz*.65);
      const size=Math.min(1.20,w/500);
      glass.scale.setScalar(size);
      glass.userData.ownGeometry=glass.userData.ownMaterial=first;
      first=false;
      root.add(glass);
    }
    if(first){g.dispose();mat.dispose();}
  }
}

export function oven(frame, moving, x, y, z, w, h, d, m, isMicro=false) {
  const edge=Math.min(29,w*.06,h*.08);
  const ctrl=Math.min(isMicro?57:86,h*.24);
  const insideW=w-2*edge, openH=h-ctrl-edge;
  box(frame,m.dark,x,y,z,w,h,edge);
  box(frame,m.enamel,x,y,z+edge,edge,h,d-edge);
  box(frame,m.enamel,x+w-edge,y,z+edge,edge,h,d-edge);
  box(frame,m.enamel,x+edge,y,z+edge,insideW,edge,d-edge);
  box(frame,m.dark,x,y+h-ctrl,z,w,ctrl,d);
  for(const t of [.36,.62]) {
    box(frame,m.rim,x+edge+7,y+edge+openH*t,z+28,insideW-14,6,d-62);
  }
  const front=z+d;
  box(frame,m.iron,x,y+h-ctrl,front,w,ctrl,13);
  const controlY=y+h-ctrl*.5;
  for(const t of [.12,.88]) rod(frame,m.rim,v3(x+w*t,controlY,front+14),v3(x+w*t,controlY,front+25),Math.min(18,ctrl*.27));
  box(frame,m.glass,x+w*.38,controlY-ctrl*.18,front+14,w*.24,ctrl*.36,3);
  box(frame,m.steel,x+w*.45,controlY-1,front+17,w*.10,2,1);
  box(moving,m.iron,x,y,front,w,h-ctrl-3,16);
  box(moving,m.rim,x+edge*.65,y+edge*.65,front+16,w-edge*1.3,openH-edge*.35,3);
  box(moving,m.glass,x+edge*.85,y+edge*.85,front+19,w-edge*1.7,openH-edge*.80,4);
  pull(moving,m.steel,x+w/2,y+h-ctrl-33,front+22,true,Math.min(w*.72,360));
}

// The cooktop is a ceramic plate with independently sized induction zones.
export function hob(frame, x, y, z, w, d, m) {
  box(frame,m.iron,x,y,z,w,5,d);
  const glass=box(frame,m.glass,x+3,y+5,z+3,w-6,3,d-6);
  if (!glass) return;
  for(const [u,v,r] of [[.26,.30,.14],[.70,.28,.16],[.29,.69,.18],[.72,.67,.13]]) {
    const geom=new T.TorusGeometry(Math.min(w,d)*r,1.65,5,36);
    const ring=new T.Mesh(geom,m.rim);
    ring.rotation.x=-Math.PI/2;
    ring.position.set(x+u*w,y+9.5,z+v*d);
    ring.userData.ownGeometry=true;
    frame.add(ring);
  }
  for(let i=0;i<4;i++) box(frame,m.rim,x+w*(.60+i*.047),y+8,z+d*.92,w*.026,2,2);
}

// Sink walls, sloped base, drain and gooseneck tap remain visible from above.
export function sink(frame,x,y,z,w,d,m) {
  const rim=clamp(w*.027,7,17);
  const depth=Math.min(156,Math.min(w,d)*.38);
  const t=4;
  for(const px of [x,x+w-rim]) box(frame,m.steel,px,y,z,rim,4,d);
  for(const pz of [z,z+d-rim]) box(frame,m.steel,x+rim,y,pz,w-2*rim,4,rim);
  box(frame,m.rim,x+rim,y-depth,z+rim,w-2*rim,t,d-2*rim);
  for(const px of [x+rim,x+w-rim-t])box(frame,m.rim,px,y-depth,z+rim,t,depth,d-2*rim);
  for(const pz of [z+rim,z+d-rim-t])box(frame,m.steel,x+rim,y-depth,pz,w-2*rim,depth,t);
  const cx=x+w*.49, cz=z+d*.53;
  rod(frame,m.steel,v3(cx,y-depth+t,cz),v3(cx,y-depth+t+3,cz),Math.min(26,d*.12));
  rod(frame,m.iron,v3(cx,y-depth+t+3,cz),v3(cx,y-depth+t+4,cz),Math.min(13,d*.07));
  const baseZ=z+rim*.55, height=Math.min(278,w*.60), reach=Math.min(148,d*.39);
  rod(frame,m.steel,v3(cx,y+3,baseZ),v3(cx,y+height*.65,baseZ),9);
  const curve=new T.CubicBezierCurve3(v3(cx,y+height*.65,baseZ),v3(cx,y+height*1.12,baseZ),v3(cx,y+height*1.15,baseZ+reach),v3(cx,y+height*.7,baseZ+reach));
  const tube=new T.Mesh(new T.TubeGeometry(curve,18,8,10,false),m.steel);
  tube.userData.ownGeometry=true;
  frame.add(tube);
  rod(frame,m.steel,v3(cx+6,y+33,baseZ),v3(cx+36,y+66,baseZ),4);
}

export function applianceShell(root,mod,makeFront,m,finish=null) {
  const {w,h,d}=mod;
  const t=Math.max(5,Math.min(36,w*.06,d*.07,h*.08));
  if(mod.kind==='hood'){
    const canopy=Math.min(105,h);
    box(root,m.iron,0,4,0,w,canopy-4,d);
    if(h>canopy)box(root,m.steel,w*.27,canopy,0,w*.46,h-canopy,d*.48);
    box(root,m.rim,w*.08,0,d*.12,w*.84,4,d*.65);
    for(let i=1;i<=12;i++)box(root,m.dark,w*i/13-2,-1,d*.16,4,2,d*.54);
    box(root,m.glass,w*.69,canopy*.22,d-1,w*.23,canopy*.25,2);
    return;
  }
  if(mod.kind==='builtInOven'){
    const moving=makeFront('appliance:oven','Pech eshigi',v3(0,0,d),'bottom');
    oven(root,moving,0,0,0,w,h,d,m);
    return;
  }
  box(root,m.interior,0,0,0,w,h,t);
  for(const px of [0,w-t]) box(root,finish||m.steel,px,0,t,t,h,d-t);
  for(const py of [0,h-t]) box(root,m.interior,t,py,t,w-2*t,t,d-t);
  if(mod.kind==='fridge') {
    const low=h*.32;
    for(const y of [low,low+(h-low)*.25,low+(h-low)*.51,low+(h-low)*.76]) {
      box(root,m.interior,t+3,y,t+5,w-2*t-6,9,d-t-31);
    }
    for (const [i,y,sh] of [[0,3,low-6],[1,low+3,h-low-6]]) {
      const leaf=makeFront('appliance:fridge'+i,i?'Sovutgich eshigi':'Muzlatgich eshigi',v3(3,y,d+17),'left');
      box(leaf,finish||m.steel,2,y,d,w-4,sh,20);
      pull(leaf,m.iron,w-39,i?y+sh*.31:y+sh*.65,d+20,false,Math.min(220,sh*.38));
    }
  } else {
    const leaf=makeFront('appliance:dishwasher','Idish yuvish mashinasi eshigi',v3(0,0,d+20),'bottom');
    box(leaf,m.steel,2,3,d,w-4,h-6,22);
    box(leaf,m.dark,3,h-100,d+22,w-6,48,3);
    pull(leaf,m.steel,w/2,h-83,d+24,true,Math.min(260,w*.65));
    for(const y of [h*.23,h*.53]) {
      for(let i=0;i<8;i++) rod(root,m.rim,v3(t+10+i*(w-2*t-20)/7,y,t+20),v3(t+10+i*(w-2*t-20)/7,y,d-20),3);
      box(root,m.rim,t+6,y,d-29,w-2*t-12,11,8);
    }
  }
}


