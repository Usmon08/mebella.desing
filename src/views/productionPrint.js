import {holesByPart,partQrPayload} from '../core/partQr.js';
import qrGenerator from '../share/vendor/qrcode.mjs';
import {el,section,table,dimensions,n,materialMap,matName} from './common.js';
import {edgeCodes,edgeThicknessAt} from '../core/edgebandEngine.js';
import {drillingDrawing} from './drawings.js';
import {workshopLink} from '../core/projectVersions.js';

const encoder=new TextEncoder();

function textQr(value,correction) {
  const qr=qrGenerator(0,correction);
  const originalEncoder=qrGenerator.stringToBytes;
  try {
    qrGenerator.stringToBytes=text=>Array.from(encoder.encode(text));
    qr.addData(value,'Byte');
  } finally {
    qrGenerator.stringToBytes=originalEncoder;
  }
  qr.make();
  return qr;
}

function qrImage(value,partCode) {
  const bytes=encoder.encode(value).length;
  if(bytes>2953)throw Error(partCode+' detalining presadka ro‘yxati bitta QRga sig‘madi. Teshiklar Presadka PDFida to‘liq bor.');
  const qr=textQr(value,bytes<=2331?'M':'L');
  const img=el('img','rp-part-qr');
  img.src=qr.createDataURL(6,24);
  img.alt='Detal '+partCode+' ma’lumotlari';
  const size=Math.max(24,(qr.getModuleCount()+8)*.45);
  img.style.width=img.style.height=size+'mm';
  return {img,size};
}

export function partLabel(part,materials,projectName,holes=[],guideUrl) {
  const {img,size}=qrImage(guideUrl||partQrPayload(part,holes),part.code);
  const cls='rp-part-tag'+(size>53?' rp-part-tag-large':'');
  return el('article',cls,el('div','rp-part-tag-text',
    el('strong','',part.code),el('b','',part.name),
    el('span','',projectName+' · '+part.moduleName),
    el('span','',dimensions(part.w,part.h,part.t)+' mm · '+matName(materials,part.material)),
    el('small','',guideUrl?'3D joylashuv · O‘lcham · Kromka · Presadka':'O‘lcham · Kromka · Presadka')),
    img);
}

export function labelsDocument(project,analysis) {
  const materials=materialMap(analysis);
  const drilling=holesByPart(analysis.holes);
  const html=document.implementation.createHTMLDocument('Detal etiketkalari');
  html.documentElement.lang='uz';
  const style=html.createElement('style');
  style.textContent='@page{size:A4;margin:12mm}body{font:12px Segoe UI,sans-serif}main{display:grid;grid-template-columns:repeat(2,1fr);gap:3mm}.rp-part-tag{display:flex;justify-content:space-between;align-items:center;min-height:24mm;padding:2mm;border:1px solid #555;break-inside:avoid}.rp-part-tag-large{flex-direction:column;align-items:flex-start;gap:2mm}.rp-part-tag-text{min-width:0}.rp-part-tag-text>*{display:block;overflow-wrap:anywhere}.rp-part-tag-text strong{font-size:14px}.rp-part-qr{flex:none;image-rendering:pixelated}';
  html.head.append(style);
  html.body.append(el('h1','','Detal etiketkalari · '+project.name),
    el('main','',analysis.parts.map(part=>partLabel(part,materials,project.name,drilling.get(part.id)))));
  return '<!doctype html>'+html.documentElement.outerHTML;
}

/** Owner-authenticated status label. The QR contains only opaque release ID + part code. */
export function workshopLabelsDocument(release,origin) {
  if(new Set(release.parts.map(part=>part.code)).size!==release.parts.length)throw Error('Takrorlangan detal kodlari bor. QR uchun avval detallarni tekshiring.');
  const html=document.implementation.createHTMLDocument('Sex QR etiketkalari');
  html.documentElement.lang='uz';
  const style=html.createElement('style');
  style.textContent='@page{size:A4;margin:12mm}body{font:12px Segoe UI,sans-serif}main{display:grid;grid-template-columns:repeat(2,1fr);gap:3mm}.rp-part-tag{display:flex;justify-content:space-between;align-items:center;min-height:24mm;padding:2mm;border:1px solid #555;break-inside:avoid}.rp-part-tag-text{min-width:0}.rp-part-tag-text>*{display:block;overflow-wrap:anywhere}.rp-part-tag-text strong{font-size:14px}.rp-part-qr{flex:none;image-rendering:pixelated}';
  html.head.append(style);
  html.body.append(el('h1','','Sex QR etiketkalari · v'+release.number),
    el('p','','Ushbu versiyaga tegishli holat nazorati. QRni telefon kamerasi orqali oching va loyiha egasining hisobidan kiring. Internet va bulutdagi tasdiqlangan nusxa kerak.'),
    el('main','',release.parts.map(part=>{
      const {img}=qrImage(workshopLink(origin,release.id,part.code),part.code);
      return el('article','rp-part-tag',el('div','rp-part-tag-text',el('strong','',part.code),el('b','',part.name),
        el('span','',part.module+' · '+part.dimensions.join(' × ')+' mm'),el('span','',part.materialName||part.material),
        el('small','','v'+release.number+' · '+release.id.slice(0,8)+' · Sex holati')),img);
    })));
  return '<!doctype html>'+html.documentElement.outerHTML;
}

export function replacementCard(project,analysis,part) {
  const materials=materialMap(analysis);
  const holes=analysis.holes.filter(h=>h.partId===part.id);
  const edges=Object.keys(edgeCodes).map(side=>[edgeCodes[side],n(edgeThicknessAt(part,side))+' mm']);
  return [
    section('Detal · '+part.code,table(['Modul','Detal','Material','O‘lcham, mm'],
      [[part.moduleName,part.name,matName(materials,part.material),dimensions(part.w,part.h,part.t)]])),
    section('Kromka',table(['Qirra','Qalinligi'],edges)),
    section('Presadka · '+part.code,el('div','rp-figure rp-drill-figure',drillingDrawing(part,holes)),
      holes.length?table(['№','Teshik','Yuza','X','Y','Ø','Chuqurlik'],
        holes.map((hole,i)=>[i+1,hole.label||hole.type,hole.face,n(hole.x),n(hole.y),n(hole.diameter),n(hole.depth)])):
        el('p','rp-note','Teshiklar yo‘q.')),
    section('Etiketka',partLabel(part,materials,project.name,holes))
  ];
}
