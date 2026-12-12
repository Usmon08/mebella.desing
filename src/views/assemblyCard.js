import {el,section,table,dimensions,n} from './common.js';

const svgNS='http://www.w3.org/2000/svg';
function svgNode(tag,attrs,text){
  const node=document.createElementNS(svgNS,tag);
  for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);
  if(text!=null)node.textContent=text;
  return node;
}
function pointInside([x,y],polygon){
  let inside=false;
  for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
    const [ax,ay]=polygon[i], [bx,by]=polygon[j];
    if((ay>y)!==(by>y) && x<(bx-ax)*(y-ay)/(by-ay)+ax)inside=!inside;
  }
  return inside;
}

function calloutAnchor(entry,occludingFaces){
  const faces=entry.faces;
  const outline=faces[faces.length-1];
  const average=outline.reduce(([x,y],[a,b])=>[x+a/outline.length,y+b/outline.length],[0,0]);
  const candidates=[average];
  for(let i=0;i<outline.length;i++){
    const [x,y]=outline[i], [nx,ny]=outline[(i+1)%outline.length];
    candidates.push([.75*(x+nx)/2+.25*average[0],.75*(y+ny)/2+.25*average[1]]);
  }
  return candidates.find(point=>faces.some(face=>pointInside(point,face)) &&
    !occludingFaces.some(face=>pointInside(point,face)))||average;
}

function explodedView(module,parts,startIndex){
  const spread=Math.min(340,Math.max(100,Math.min(module.w,module.h)*.4));
  const project=(x,y,z)=>[(x+z)*.82,-y+(z-x)*.33];
  const entries=parts.map((p,index)=>{
    const cx=p.x+p.sx/2,cy=p.y+p.sy/2,cz=p.z+p.sz/2;
    const dx=(cx/module.w-.5)*2*spread,dy=(cy/module.h-.5)*2*spread,dz=(cz/module.d-.5)*2*spread;
    const base=p.outline||[[0,0],[p.w,0],[p.w,p.h],[0,p.h]];
    const point=([u,v],t)=>{
      const coords=p.plane==='xy'?[u,v,t]:p.plane==='xz'?[u,t,v]:[t,v,u];
      return project(p.x+dx+coords[0],p.y+dy+coords[1],p.z+dz+coords[2]);
    };
    const near=base.map(p=>point(p,0)),far=base.map(q=>point(q,p.t));
    const faces=[...near.map((point,i)=>[point,near[(i+1)%near.length],far[(i+1)%far.length],far[i]]),far];
    const center=project(cx+dx,cy+dy,cz+dz);
    return {faces,center,index:startIndex+index,depth:-(cx+dx)+(cz+dz)+(cy+dy)*.66,group:p.plane};
  }).sort((a,b)=>a.depth-b.depth);
  const points=entries.flatMap(entry=>entry.faces.flat());
  const min=(axis)=>Math.min(...points.map(p=>p[axis]));
  const max=(axis)=>Math.max(...points.map(p=>p[axis]));
  const minX=min(0), minY=min(1);
  const scale=Math.min(690/Math.max(1,max(0)-minX),410/Math.max(1,max(1)-minY));
  const svg=svgNode('svg',{viewBox:'0 0 820 475',width:'100%',height:'auto',role:'img','aria-label':'Ajratilgan yig‘ish chizmasi'});
  const left=(820-(max(0)-minX)*scale)/2, top=(475-(max(1)-minY)*scale)/2;
  const sx=x=>left+(x-minX)*scale,sy=y=>top+(y-minY)*scale;
  for(const entry of entries){
    const color={xy:'#dcb98b',xz:'#eee0c4',zy:'#c9d6dd'}[entry.group];
    for(const face of entry.faces)svg.append(svgNode('polygon',{points:face.map(([x,y])=>sx(x)+','+sy(y)).join(' '),fill:color,stroke:'#515a60','stroke-width':1}));
  }
  const labels=entries.map((entry,i)=>{
    const [x,y]=calloutAnchor(entry,entries.slice(i+1).flatMap(v=>v.faces));
    return {x:sx(x),y:sy(y),index:entry.index};
  });
  for(const leftSide of [true,false]){
    const column=labels.filter(label=>(label.x<410)===leftSide).sort((a,b)=>a.y-b.y);
    const x=leftSide?33:787;
    const step=Math.min(30,414/Math.max(1,column.length-1));
    const start=column.length===1?Math.min(440,Math.max(35,column[0].y)):(475-step*(column.length-1))/2;
    column.forEach((label,i)=>{
      const y=start+i*step;
      svg.append(svgNode('polyline',{points:[x+(leftSide?10:-10),y].join(',')+' '+
        [x+(leftSide?27:-27),y].join(',')+' '+[label.x,label.y].join(','),
        stroke:'#314d5b','stroke-width':1,fill:'none'}));
      svg.append(svgNode('circle',{cx:label.x,cy:label.y,r:2.3,fill:'#314d5b'}),
        svgNode('circle',{cx:x,cy:y,r:10,fill:'#243f50'}),
        svgNode('text',{x,y:y+3.6,'text-anchor':'middle',fill:'#fff','font-size':10},String(label.index+1)));
    });
  }
  return svg;
}

export function assemblyCard(project,analysis,module){
  const materials=new Map(analysis.materials.map(mat=>[mat.id,mat]));
  const parts=analysis.parts.filter(part=>part.moduleId===module.id && part.role!=='worktop');
  const sharedPlinth=analysis.parts.find(part=>part.role==='plinth' && part.moduleId!==module.id && part.memberIds?.includes(module.id));
  const hardware=analysis.moduleHardware[module.id]||[];
  const diagramCount=Math.ceil(parts.length/24);
  const groupSize=Math.ceil(parts.length/Math.max(1,diagramCount));
  const diagrams=Array.from({length:diagramCount},(_,i)=>{
    const first=i*groupSize;
    return section('Detallarning ajratilgan ko‘rinishi'+(i?' · '+(i+1):''),
      el('div','rp-figure',explodedView(module,parts.slice(first,first+groupSize),first)));
  });
  return [
    el('p','rp-note','Modul o‘lchami: '+dimensions(module.w,module.h,module.d)+' mm'),
    ...(sharedPlinth?[el('p','rp-note','Umumiy sokol: '+sharedPlinth.code+' · '+sharedPlinth.moduleName)]:[]),
    ...(diagrams.length?[el('div','rp-assembly-diagrams',diagrams)]:[]),

    section('Detallar · mm',parts.length?table(['№','Detal kodi','Detal','O‘lcham','Material'],parts.map((p,i)=>[
      i+1,p.code,p.name,dimensions(p.w,p.h,p.t),materials.get(p.material)?.name||p.material
    ])):el('p','rp-note','Bu modulda list detallari yo‘q.')),
    section('Furnitura',hardware.length?table(['Nomi','Miqdori'],hardware.map(h=>[
      h.name||h.id,n(h.qty)+' '+(h.unit||'dona')
    ])):el('p','rp-note','Furnitura belgilanmagan.'))
  ];
}
