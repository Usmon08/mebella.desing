import {hasUpperCabinetJoint} from './upperCabinet.js';
import {isLowerCabinet} from './lowerCabinet.js';
// Based on generateDrillingPlan (gemini-code-1796063451491.html).
// X/Y refer to the cutting plane, with the origin at the lower-left of the part.
import {applyDrillEdits,drillError} from './drillEditing.js';
export function hingeStations(length) {
  if (length < 75) return [];
  const n=length>1600 ? 4 : length>900 ? 3 : 2;
  const end=Math.min(100,length*.24);
  return Array.from({length:n},(_,i)=>end+i*(length-2*end)/(n-1));
}
function anchors(depth) {
  const margin=Math.min(50,depth/4);
  return depth>520 ? [margin,depth/2,depth-margin] : [margin,depth-margin];
}
const rnd=n=>Math.round(n*100)/100;
export function drillModule(m, parts, settings={}) {
  const holes=[];
  function add(p,type,label,face,x,y,diameter,depth,extra={}) {
    if(!p || ![x,y,diameter,depth].every(Number.isFinite) || x<0 || y<0 || x>p.w+.01 || y>p.h+.01 || depth<=0 || diameter<=0) return;
    holes.push({id:p.id+'/h'+(holes.length+1),moduleId:m.id,moduleName:m.name,partId:p.id,code:p.code,partName:p.name,
      type,label,face,x:rnd(x),y:rnd(y),diameter,depth:rnd(depth),...extra});
  }
  // A Ø8×30 dowel uses one matching face/edge pair. Keep 6 mm behind the
  // face hole and leave 2 mm in the edge hole for glue.
  // https://easyformstudio.com/docs/web/en/production/c04-cnc/
  function addDowelPair(facePart,faceName,faceX,faceY,edgePart,edgeName,edgeX,edgeY){
    if(!facePart||!edgePart||facePart.t<12||edgePart.t<8)return;
    const faceDepth=Math.min(15,facePart.t-6),edgeDepth=32-faceDepth;
    const first={face:faceName,x:faceX,y:faceY,diameter:8,depth:faceDepth};
    const second={face:edgeName,x:edgeX,y:edgeY,diameter:8,depth:edgeDepth};
    if(drillError(facePart,first)||drillError(edgePart,second))return;
    add(facePart,'dowel','Shkant Ø8×30',faceName,faceX,faceY,8,faceDepth,{mates:edgePart.id});
    add(edgePart,'dowel','Shkant Ø8×30',edgeName,edgeX,edgeY,8,edgeDepth,{mates:facePart.id});
  }
  const upperJoint=hasUpperCabinetJoint(m);
  const deckOutsideSides=part=>part.plane==='xz' && (
    (part.role==='top' && upperJoint) ||
    (part.role==='bottom' && (upperJoint || isLowerCabinet(m) && m.bottomJoint!=='between'))
  );
  for(const deck of parts.filter(deckOutsideSides)){
    const atTop=deck.role==='top';
    for(const side of parts.filter(p=>['left','right','partition'].includes(p.role))){
      const gap=atTop?deck.y-(side.y+side.sy):deck.y+deck.sy-side.y;
      if(Math.abs(gap)>.2 || side.x<deck.x-.01 || side.x+side.sx>deck.x+deck.sx+.01 ||
          side.z<deck.z-.01 || side.z+side.sz>deck.z+deck.sz+.01)continue;
      const points=anchors(side.w);
      for(const [i,v] of points.entries()){
        const alongDepth=side.plane==='zy';
        const x=side.x-deck.x+(alongDepth?side.sx/2:v);
        const z=side.z-deck.z+(alongDepth?v:side.sz/2);
        add(deck,'confirmat','Konfirmat','Tashqi yuza',x,z,7,deck.t,{mates:side.id});
        add(side,'confirmat','Konfirmat yo‘naltirgichi',atTop?'Yuqori qirra':'Pastki qirra',
          v,atTop?side.h:0,5,Math.min(35,side.h/2),{mates:deck.id});
        if((i===0||i===points.length-1)&&side.w>=190){
          const dowelAt=v+(i===0?32:-32);
          const dowelX=side.x-deck.x+(alongDepth?side.sx/2:dowelAt);
          const dowelZ=side.z-deck.z+(alongDepth?dowelAt:side.sz/2);
          addDowelPair(deck,'Tashqi yuza',dowelX,dowelZ,side,atTop?'Yuqori qirra':'Pastki qirra',dowelAt,atTop?side.h:0);
        }
      }
    }
  }
  const sides=parts.filter(p=>['left','right','partition'].includes(p.role) && p.plane==='zy');
  // The two end panels of an L-shaped cabinet meet perpendicular edges of the shelf.
  for(const deck of parts.filter(p=>p.outline && ['bottom','top','shelf'].includes(p.role))){
    if(deckOutsideSides(deck))continue;
    for (const side of parts.filter(p=>p.role==='left' || p.role==='right')) {
      const alongX=side.plane==='xy';
      const origin=alongX?side.x:side.z, deckOrigin=alongX?deck.x:deck.z;
      const lo=Math.max(origin,deckOrigin), hi=Math.min(origin+side.w,deckOrigin+(alongX?deck.w:deck.h));
      if(hi<=lo)continue;
      const left=side.x<deck.x;
      const edge=alongX?'Old qirra':(left?'Chap qirra':'O‘ng qirra');
      for (const v of anchors(hi-lo)) {
        const position=lo+v, sy=deck.y-side.y+(deck.role==='shelf'?-2.5:deck.t/2);
        if(deck.role==='shelf') add(side,'shelf','Burchak tokcha ushlagichi','Ichki yuza',position-origin,sy,5,Math.min(10,side.t-1));
        else {
          add(side,'confirmat','Burchak konfirmati','Ichki yuza',position-origin,sy,7,side.t,{mates:deck.id});
          add(deck,'confirmat','Burchak konfirmat yo‘naltirgichi',edge,
            alongX?position-deckOrigin:left?0:deck.w,alongX?deck.h:position-deckOrigin,5,35,{mates:side.id});
        }
      }
    }
  }
  const horizontals=parts.filter(p=>['bottom','top','rail','shelf'].includes(p.role) && p.plane==='xz' && !p.outline && !deckOutsideSides(p));
  for (const s of sides) {
    for(const p of horizontals) {
      const onLeft = Math.abs(s.x+s.sx-p.x)<.2, onRight=Math.abs(p.x+p.sx-s.x)<.2;
      if(!onLeft && !onRight) continue;
      const face = s.role==='partition' ? (onLeft?'O‘ng yuza':'Chap yuza') : 'Ichki yuza';
      if(p.role==='shelf' && !p.fixed) {
        const margin=Math.min(p.sz/4,60);
        for(const z of [p.z+margin,p.z+p.sz-margin]) add(s,'shelf','Tokcha ushlagichi',face,z-s.z,p.y-s.y-2.5,5,Math.min(s.t-1,10));
        continue;
      }
      const y=p.y+p.sy/2-s.y;
      const edge=onLeft ? 'Chap qirra' : 'O‘ng qirra';
      const points=anchors(p.sz);
      const addConfirmat=v=>{
        add(s,'confirmat','Konfirmat',face,p.z+v-s.z,y,7,s.t,{mates:p.id});
        add(p,'confirmat','Konfirmat yo‘naltirgichi',edge,onLeft?0:p.w,v,5,Math.min(35,p.w/2),{mates:s.id});
      };
      if(p.cabinetRail)addConfirmat(p.sz/2);
      points.forEach((v,i)=>{
        if(!p.cabinetRail)addConfirmat(v);
        if ((i===0 || i===points.length-1) && p.sz>=190) {
          const v2=v+(i===0?32:-32);
          addDowelPair(s,face,p.z+v2-s.z,y,p,edge,onLeft?0:p.w,v2);
        }
      });
    }
  }
  for(const p of parts.filter(p=>p.role==='door')) {
    if(m.folding)continue; // Folding-link drilling must come from its chosen fitting template.
    const side=p.hingeSide, top=side==='top';
    if(side==='slide') continue;
    const stations=hingeStations(top?p.w:p.h);
    const rim=side==='right' ? p.w-22.5 : 22.5;
    // Fixing patterns: Blum CLIP top BLUMOTION 45 x 9.5; Hettich Sensys TH 52 x 5.5.
    // A model must be selected before these coordinates are used for production.
    const pattern=m.personalTemplateSettings ? m.personalTemplateSettings.hingePattern : settings.hingePattern;
    const hinge=pattern==='hettich-sensys' ? {name:'Hettich Sensys TH',pitch:52,offset:5.5} :
      pattern==='blum-clip' ? {name:'Blum CLIP top BLUMOTION',pitch:45,offset:9.5} : null;
    const host=top ? parts.find(q=>q.role==='top' && q.plane==='xz') :
      (p.plane==='xy' ? [...sides].sort((a,b)=>Math.abs(a.x-(p.x+(side==='right'?p.sx:0)))-Math.abs(b.x-(p.x+(side==='right'?p.sx:0))))[0] :
      parts.find(q=>['left','right'].includes(q.role) && q.plane==='xy'));
    for(const center of stations) {
      add(p,'hinge',(hinge?.name||'Petlya')+' kosachasi','Ichki yuza',top?center:rim,top?p.h-22.5:center,35,Math.min(12.5,p.t-1));
      for(const offset of [-(hinge?.pitch||48)/2,(hinge?.pitch||48)/2]) add(p,'hinge',(hinge?.name||'Petlya')+' mahkamlagichi','Ichki yuza',
        top?center+offset:(side==='right'?rim+(hinge?.offset||9.5):rim-(hinge?.offset||9.5)),
        top?p.h-22.5+(hinge?.offset||9.5):center+offset,3,3);
      for(const offset of [-16,16]) {
        if(!host) continue;
        if(top) add(host,'hinge','Petlya javob plankasi','Ichki yuza',p.x-host.x+center+offset,host.h-37,3,3);
        else add(host,'hinge','Petlya javob plankasi','Ichki yuza',p.plane==='zy'&&m.mirrorX?37:host.w-37,p.y+center+offset-host.y,3,3);
      }
    }
  }
  for(const hole of Array.isArray(m.holes)?m.holes:[]) {
    if(!hole)continue;
    const p=parts.find(p=>p.id===hole.partId || p.name===hole.part || p.legacyName===hole.part);
    const mirror=m.mirrorX&&p&&p.plane!=='zy';
    const face=mirror?({'Chap qirra':'O‘ng qirra','O‘ng qirra':'Chap qirra'}[hole.face]||hole.face):hole.face;
    add(p,'custom',hole.label || 'Qo‘shimcha teshik',face || 'Ichki yuza',mirror?p.w-hole.x:+hole.x,+hole.y,+hole.diameter,+hole.depth,{manualId:hole.id});
  }
  return applyDrillEdits(m,parts,holes);
}

