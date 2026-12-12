import {edgeCodes,edgeThicknessAt,edgeSegments} from './edgebandEngine.js';

const encoder=new TextEncoder();
const shortText=(value,max)=>Array.from(String(value??'').replace(/[\r\n\t]+/g,' ').trim()).slice(0,max).join('');
const mm=value=>String(value);

export function holesByPart(holes) {
  const groups=new Map();
  for(const hole of holes||[]){
    if(!groups.has(hole.partId))groups.set(hole.partId,[]);
    groups.get(hole.partId).push(hole);
  }
  return groups;
}

function groupedCoordinates(holes,fixedAxis) {
  const otherAxis=fixedAxis==='x'?'y':'x';
  const points=new Map();
  for(const hole of holes){
    const fixed=mm(hole[fixedAxis]);
    if(!points.has(fixed))points.set(fixed,[]);
    points.get(fixed).push(mm(hole[otherAxis]));
  }
  return [...points].map(([fixed,others])=>
    fixedAxis.toUpperCase()+'='+fixed+': '+otherAxis.toUpperCase()+'='+others.join(',')).join('; ');
}

export function partQrPayload(part,holes=[]) {
  const sides=[...new Set(edgeSegments(part).map(edge=>edge.side))];
  const edges=sides.map(side=>edgeCodes[side]+'='+mm(edgeThicknessAt(part,side))).join(', ');
  const header=[
    part.code+' | '+shortText(part.name,44),
    'O‘lcham (mm): '+[part.w,part.h,part.t].map(mm).join(' × '),
    'Kromka (mm): '+(edges||'yo‘q'),
  ].join('\n');
  if(!holes.length)return header+'\nPresadka: teshik yo‘q.';

  const drilling='Presadka (mm), X/Y chap pastdan. Teshiklar: '+holes.length;
  const groups=new Map();
  holes.forEach((hole,i)=>{
    const title=shortText(hole.label||hole.type,36)+' • '+shortText(hole.face,24)+
      ' • Ø'+mm(hole.diameter)+' • chuqurlik '+mm(hole.depth);
    if(!groups.has(title))groups.set(title,[]);
    groups.get(title).push({x:hole.x,y:hole.y,number:i+1});
  });
  const sections=[...groups];
  const indexed=[header,drilling,...sections.flatMap(([title,points])=>[title,
    points.map(point=>'#'+point.number+' '+mm(point.x)+'/'+mm(point.y)).join('; ')
  ])].join('\n');
  // Keep the individual numbers in normal labels. Dense panels can share an axis
  // within each group without losing any of the recorded coordinates.
  if(encoder.encode(indexed).length<=850)return indexed;
  const compact=[header,drilling,...sections.flatMap(([title,points])=>{
    const pairs=points.map(point=>mm(point.x)+'/'+mm(point.y)).join('; ');
    const byX=groupedCoordinates(points,'x'),byY=groupedCoordinates(points,'y');
    return [title,[pairs,byX,byY].sort((a,b)=>a.length-b.length)[0]];
  })].join('\n');
  return encoder.encode(compact).length<encoder.encode(indexed).length?compact:indexed;
}
