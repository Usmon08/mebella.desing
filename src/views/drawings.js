import {moduleOutline} from '../core/cornerGeometry.js';
import {partCode} from '../core/partCode.js';
import { dimensions, n } from './common.js';
import { edgeDrill, edgeDrillOutline } from '../core/drillGeometry.js';
import {holesOnSurface,isEdgeSurface,surfaceDimensions,surfacePoint,surfaceById} from '../core/drillSurfaces.js';
import {tr} from '../i18n/language.js';

const ns = 'http://www.w3.org/2000/svg';
const ink = '#293138';
const muted = '#51606a';
const dimensionLine = '#65717a';
function svgEl(name, attrs, text) {
  const node = document.createElementNS(ns, name);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  if (text !== undefined) node.textContent = text;
  return node;
}
function canvas(title, w, h, scale = 1) {
  const unit = Math.max(w, h) / 540;
  const pad = unit * 48;
  const width = w + 2 * pad, height = h + 2 * pad;
  const svg = svgEl('svg', {
    viewBox: [-pad, -pad, width, height].join(' '), width: width * scale + 'mm',
    height: height * scale + 'mm', role: 'img', 'aria-label': title, 'font-family': 'Segoe UI, sans-serif'
  });
  svg.append(svgEl('title', {}, title), svgEl('rect', { x: -pad, y: -pad, width, height, fill: '#f6f4ed' }));
  return { svg, unit };
}
function label(x, y, text, size, opts = {}) {
  return svgEl('text', { x, y, fill: ink, 'font-size': size, 'text-anchor': 'middle', ...opts }, text);
}
export function mountingDrawing(project,room,points){
  const {svg,unit}=canvas('Montaj chizmasi',room.w,room.d);
  svg.setAttribute('width','100%');svg.removeAttribute('height');
  svg.style.maxHeight='124mm';
  svg.append(svgEl('rect',{x:0,y:0,width:room.w,height:room.d,fill:'#f4f8fc',stroke:ink,'stroke-width':2*unit}));
  for(const module of project.modules.filter(m=>m.y<1050&&m.kind!=='countertop')){
    const rad=(module.rotation||0)*Math.PI/180,c=Math.cos(rad),s=Math.sin(rad);
    const coordinates=moduleOutline(module).map(([x,z])=>[(module.x||0)+x*c+z*s,(module.z||0)-x*s+z*c].join(',')).join(' ');
    svg.append(svgEl('polygon',{points:coordinates,fill:'#d4e2ed',stroke:'#456888','stroke-width':unit}));
  }
  svg.append(label(room.w/2,-13*unit,'A · '+n(room.w)+' mm',14*unit),label(-12*unit,room.d/2,'B',14*unit),
    label(room.w+12*unit,room.d/2,'C',14*unit),label(room.w/2,room.d+23*unit,'D · '+n(room.w)+' mm',14*unit));
  const marks=[];
  points.forEach((point,i)=>{
    const moved=(x,z)=>marks.some(([a,b])=>Math.hypot(x-a,z-b)<22*unit);
    let x=point.x,z=point.z;
    for(let step=1;moved(x,z)&&step<=36;step++){
      const radius=Math.ceil(step/8)*23*unit,angle=(step-1)*Math.PI/4;
      x=Math.max(-25*unit,Math.min(room.w+25*unit,point.x+radius*Math.cos(angle)));
      z=Math.max(-24*unit,Math.min(room.d+24*unit,point.z+radius*Math.sin(angle)));
    }
    marks.push([x,z]);
    if(x!==point.x||z!==point.z){
      svg.append(line(point.x,point.z,x,z,'#116854',unit),svgEl('circle',{cx:point.x,cy:point.z,r:2*unit,fill:'#116854'}));
    }
    svg.append(svgEl('circle',{cx:x,cy:z,r:10*unit,fill:'#116854',stroke:'#fff','stroke-width':unit}),
      label(x,z+3.2*unit,String(i+1),9*unit,{fill:'#fff'}));
  });
  return svg;
}
function line(x1, y1, x2, y2, stroke, width, opts = {}) {
  return svgEl('line', { x1, y1, x2, y2, stroke, 'stroke-width': width, ...opts });
}
function measures(svg, w, h, u) {
  const offset = u * 15, tick = u * 3;
  svg.append(line(0, -offset, w, -offset, dimensionLine, u),
    line(0, -offset - tick, 0, -offset + tick, dimensionLine, u),
    line(w, -offset - tick, w, -offset + tick, dimensionLine, u),
    label(w / 2, -offset - u * 4, n(w) + ' mm', u * 10),
    line(-offset, 0, -offset, h, dimensionLine, u),
    line(-offset - tick, 0, -offset + tick, 0, dimensionLine, u),
    line(-offset - tick, h, -offset + tick, h, dimensionLine, u),
    label(-offset - u * 4, h / 2, n(h) + ' mm', u * 10, { transform: 'rotate(-90 ' + (-offset - u * 4) + ' ' + h / 2 + ')' }));
}
function qirraDrawing(part,holes,scale,surface){
  const code=part.code||partCode(part.id),{w,h}=surfaceDimensions(part,surface);
  const name=tr(surfaceById(surface).label),{svg,unit}=canvas(code+' / '+name,w,h,scale);
  svg.setAttribute('data-drill-surface',surface);
  svg.append(label(w/2,-34*unit,code+' · '+name,9*unit,{'font-weight':600}),
    svgEl('rect',{x:0,y:0,width:w,height:h,fill:'#fffdfa',stroke:ink,'stroke-width':unit*.75}),
    line(0,h/2,w,h/2,muted,unit*.35,{'stroke-dasharray':`${unit*3} ${unit*2}`}));
  measures(svg,w,h,unit);
  for(const [i,hole] of holes.entries()){
    const point=surfacePoint(part,hole,surface),cx=point.x,cy=h-point.y,r=hole.diameter/2;
    const group=svgEl('g',{'data-hole':hole.id||String(i+1)});
    group.append(svgEl('title',{},`${hole.face} · Ø${n(hole.diameter)} · X ${n(hole.x)} · Y ${n(hole.y)} · ${n(hole.depth)} mm`),
      svgEl('circle',{cx,cy,r,fill:'#e1e9e6',stroke:'#1e6478','stroke-width':Math.min(r/3,unit)}),
      line(cx,cy,cx,h+unit*8,'#1e6478',unit*.6),label(cx,h+unit*17,String(i+1),unit*8,{fill:'#1e6478'}));
    svg.append(group);
  }
  svg.append(label(w/2,h+unit*34,`${tr('Qalinlik markazi')}: ${n(h/2)} mm · ${tr('Chuqurlik jadvalda')}`,unit*8));
  return svg;
}
export function drillingDrawing(part, holes, scale = 1, surface='all') {
  holes=holesOnSurface(holes,surface);
  if(isEdgeSurface(surface))return qirraDrawing(part,holes,scale,surface);
  const reversed=surface==='back',fx=x=>reversed?part.w-x:x;
  const code=part.code || partCode(part.id);
  const {svg, unit} = canvas(code + ' / ' + part.moduleName + ' / ' + part.name, part.w, part.h, scale);
  svg.setAttribute('data-drill-surface',surface);
  svg.append(label(part.w/2,-34*unit,code+(surface==='all'?'':' · '+tr(surfaceById(surface).label)),10*unit,{'font-weight':600}));
  const panelStyle = { fill: '#fffdfa', stroke: ink, 'stroke-width': unit };
  if (part.outline) {
    const points = part.outline.map(([x,y]) => [fx(x), part.h-y].join(',')).join(' ');
    svg.append(svgEl('polygon',{points,...panelStyle}));
  } else svg.append(svgEl('rect', { x: 0, y: 0, width: part.w, height: part.h, ...panelStyle }));
  for (const cut of part.cutouts || []) svg.append(svgEl('rect', { x:reversed?part.w-cut.x-cut.w:cut.x,y:part.h-cut.y-cut.h,width:cut.w,height:cut.h,fill:'#e4d8c2',stroke:ink,'stroke-width':unit }));
  for(const [i,op] of (reversed?[]:part.machining||[]).entries()){
    if(!['x','y','w','h','depth'].every(k=>Number.isFinite(op[k])))continue;
    svg.append(svgEl('rect',{x:op.x,y:part.h-op.y-op.h,width:op.w,height:op.h,fill:'#d9e7cf',stroke:'#48653c','stroke-width':unit}));
    svg.append(label(op.x+op.w/2,part.h-op.y-op.h/2,`F${i+1}: ${n(op.w)}×${n(op.h)} / ${n(op.depth)} mm`,unit*8));
  }
  measures(svg, part.w, part.h, unit);
  for (const [i, hole] of holes.entries()) {
    const cx = fx(hole.x), cy = part.h - hole.y, r = hole.diameter / 2;
    const color = hole.diameter >= 30 ? '#8a4827' : '#1e6478';
    const group = svgEl('g', {});
    const direction=edgeDrill(hole), outline=edgeDrillOutline(hole);
    group.append(svgEl('title', {}, [i + 1, hole.face, 'Ø' + n(hole.diameter), 'X ' + n(hole.x), 'Y ' + n(hole.y), 'Chuqurlik '+n(hole.depth)].join(' · ')));
    if(outline) {
      group.append(svgEl('polygon',{points:outline.map(([x,y])=>[x,part.h-y].join(',')).join(' '),fill:'#e1e9e6',stroke:color,'stroke-width':unit*.7,'stroke-dasharray':`${unit*3} ${unit*2}`}));
      const ex=cx+direction.dx*hole.depth, ey=cy-direction.dy*hole.depth;
      group.append(line(cx,cy,ex,ey,color,unit*.6),
        line(ex,ey,ex-direction.dx*unit*5-direction.dy*unit*3,ey+direction.dy*unit*5-direction.dx*unit*3,color,unit),
        line(ex,ey,ex-direction.dx*unit*5+direction.dy*unit*3,ey+direction.dy*unit*5+direction.dx*unit*3,color,unit),
        label(ex+direction.dx*unit*9,ey-direction.dy*unit*9+unit*3,String(i+1),unit*9,{fill:color}));
    } else group.append(
      svgEl('circle', { cx, cy, r, fill: '#e1e9e6', stroke: color, 'stroke-width': Math.min(r / 3, unit) }),
      line(cx - r - unit, cy, cx + r + unit, cy, color, unit * 0.46),
      line(cx, cy - r - unit, cx, cy + r + unit, color, unit * 0.46),
      label(cx+r+unit*6,cy-unit*4,String(i+1),unit*9,{fill:color,'text-anchor':'start'}));
    svg.append(group);
  }
  svg.append(label(reversed?part.w:0, part.h + 18 * unit, '0,0', 9 * unit, { 'text-anchor': reversed?'end':'start', fill: muted }));
  svg.append(label(part.w/2,part.h+34*unit,reversed?tr('Orqa yuza: X o‘ngdan chapga, Y pastdan yuqoriga.'):'Doira — yuza; punktir + strelka — qirradan teshish. Raqamlar jadvalga mos.',unit*8));
  return svg;
}
const sheetColors = ['#dec6a4', '#e9d7b9', '#c2d0c1', '#d6bfad', '#b9cdd1', '#d6cfbd'];
export function sheetDrawing(sheet, margin) {
  const { svg, unit } = canvas(sheet.material + ' · ' + sheet.number, sheet.w, sheet.h);
  svg.append(svgEl('rect', { x: 0, y: 0, width: sheet.w, height: sheet.h, fill: '#fffdfa', stroke: ink, 'stroke-width': unit }));
  if(sheet.panelSaw&&sheet.usable){
    const r=sheet.usable;
    svg.append(svgEl('rect',{x:r.x,y:r.y,width:r.w,height:r.h,fill:'#fffdfa',stroke:muted,'stroke-dasharray':[3*unit,2*unit].join(' '),'stroke-width':unit*.75}));
    for(const rem of sheet.remnants||[]){
      svg.append(svgEl('rect',{x:rem.x,y:rem.y,width:rem.w,height:rem.h,fill:rem.reusable?'#c5e4ca':'#e8e5df',stroke:'#798a7c','stroke-width':unit*.45}));
      if(rem.reusable&&rem.w>unit*22&&rem.h>unit*14)svg.append(label(rem.x+rem.w/2,rem.y+rem.h/2,dimensions(Math.floor(rem.w),Math.floor(rem.h)),Math.min(unit*10,rem.w/16,rem.h/4)));
    }
  }else if (margin > 0 && Math.min(sheet.w, sheet.h) > 2 * margin) svg.append(svgEl('rect', {
    x: margin, y: margin, width: sheet.w - 2 * margin, height: sheet.h - 2 * margin,
    fill: 'none', stroke: muted, 'stroke-dasharray': [3 * unit, 2 * unit].join(' '), 'stroke-width': unit * .65
  }));
  sheet.items.forEach((item, i) => {
    const group = svgEl('g', {});
    const code=item.code || partCode(item.partId);
    group.append(svgEl('title', {}, [code, item.partName, dimensions(item.w, item.h), item.rotated ? '90°' : '0°'].join(' · ')),
      svgEl('rect', { x: item.x, y: item.y, width: item.w, height: item.h, fill: '#ffab00', stroke: ink, 'stroke-width': unit * .65 }));
    const font = Math.min(unit*13,item.h*.53,item.w*1.62/code.length);
    if(font>0)group.append(label(item.x+item.w/2,item.y+item.h/2+font*.33,code,font,{'font-weight':600}));
      const size=Math.min(unit*9,item.w*.18,item.h*.19);
      if(size>=unit*2){
        group.append(label(item.x+unit*2,item.y+item.h-unit*2,n(item.w),size,{'text-anchor':'start','font-weight':600}));
        const tx=item.x+item.w-unit*2,ty=item.y+unit*2;
        group.append(label(tx,ty,n(item.h),size,{'text-anchor':'end','dominant-baseline':'hanging','font-weight':600}));
      }
    svg.append(group);
  });
  if(sheet.panelSaw)for(const c of sheet.cuts||[])svg.append(line(c.x1,c.y1,c.x2,c.y2,c.kind==='trim'?'#9b5140':'#68615b',Math.max(unit*.35,c.kerf*.5),{'stroke-dasharray':[unit*2,unit*1.5].join(' ')}));
  measures(svg, sheet.w, sheet.h, unit);
  return svg;
}
export function worktopDrawing(config, result, scale = 1) {
  const {topL: w, topD: h} = config;
  const {svg, unit} = canvas('Stoleshnitsa kesimlari', w, h, scale);
  svg.append(svgEl('rect', { x: 0, y: 0, width: w, height: h, fill: '#e4d8c2', stroke: ink, 'stroke-width': unit }));
  for (const [cut, title] of [[result.sink, 'Moyka'], [result.hob, 'Plita']]) {
    if (!cut) continue;
    const cy = h - (cut.y1 + cut.y2) / 2, cx = (cut.x1 + cut.x2) / 2;
    svg.append(svgEl('rect', { x: cut.x1, y: h - cut.y2, width: cut.cutW, height: cut.cutD, fill: '#fdfbf4', stroke: '#926237', 'stroke-width': unit }),
      line(cut.x1, cy, cut.x2, cy, '#879589', .5 * unit, { 'stroke-dasharray': [3 * unit, 2 * unit].join(' ') }),
      line(cx, h - cut.y2, cx, h - cut.y1, '#879589', .5 * unit, { 'stroke-dasharray': [3 * unit, 2 * unit].join(' ') }),
      label(cx, cy - unit * 3, title, Math.min(unit * 11, cut.cutW * .24)));
  }
  measures(svg, w, h, unit);
  svg.append(label(0, h + 18 * unit, '0,0 · old chet', 9 * unit, { 'text-anchor': 'start' }));
  return svg;
}
export function lDrawing(config, result, scale = 1) {
  const {svg, unit} = canvas('L-shaklli ulanma', config.lenA, config.lenB, scale);
  for (const [index, p] of [result.pieceA, result.pieceB].entries()) {
    const points = p.outline.map(point => {
      const [x,y] = Array.isArray(point) ? point : [point.x, point.y];
      return [x+p.x,y+p.y].join(',');
    }).join(' ');
    svg.append(svgEl('polygon', { points, fill: index ? '#bacfc3' : '#e3d5bb', stroke: ink, 'stroke-width': unit }),
      label(index ? config.depB / 2 : (config.depB + config.lenA) / 2,
        index ? (config.depA + config.lenB) / 2 : config.depA / 2,
        index ? 'B' : 'A', unit * 16, { 'font-weight': 650 }));
  }
  measures(svg, config.lenA, config.lenB, unit);
  return svg;
}
export const svgText = svg => '<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(svg);
