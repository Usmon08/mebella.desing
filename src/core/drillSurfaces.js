import {edgeDrill} from './drillGeometry.js';

// Keep existing project and CNC coordinates. Only the displayed view changes.
// Face 1 is the existing XNC front group; face 2 is the existing reverse group.
export const drillSurfaces=[
 {id:'all',label:'Barcha yuzalar'},
 {id:'front',label:'Old yuza',face:'Ichki yuza'},
 {id:'back',label:'Orqa yuza',face:'Tashqi yuza'},
 {id:'left',label:'Chap qirra',face:'Chap qirra'},
 {id:'right',label:'O‘ng qirra',face:'O‘ng qirra'},
 {id:'top',label:'Yuqori qirra',face:'Yuqori qirra'},
 {id:'bottom',label:'Pastki qirra',face:'Pastki qirra'},
];
export const surfaceById=id=>drillSurfaces.find(s=>s.id===id)||drillSurfaces[0];
export function drillSurface(hole){
 const d=edgeDrill(hole);
 if(d)return d.dx>0?'left':d.dx<0?'right':d.dy<0?'top':'bottom';
 return /^(Tashqi|O[‘’']?ng yuza)/i.test(hole.face||'')?'back':'front';
}
export const holesOnSurface=(holes,surface)=>surface==='all'?holes:holes.filter(h=>drillSurface(h)===surface);
export const isEdgeSurface=id=>['left','right','top','bottom'].includes(id);
export function surfaceDimensions(part,surface){
 return isEdgeSurface(surface)?{w:['left','right'].includes(surface)?part.h:part.w,h:part.t}:{w:part.w,h:part.h};
}
export function surfacePoint(part,hole,surface){
 if(isEdgeSurface(surface))return {x:['left','right'].includes(surface)?hole.y:hole.x,y:part.t/2};
 return {x:surface==='back'?part.w-hole.x:hole.x,y:hole.y};
}
// When switching to an edge, lock only its entry coordinate and keep the other
// axis editable. Old/Orqa and Yuqori/Pastki qirra are legacy aliases.
export function fixedEntry(part,face){
 const d=edgeDrill({face});
 if(!d)return {};
 return d.dx?{x:d.dx>0?0:part.w}:{y:d.dy>0?0:part.h};
}
export function newHoleOnSurface(part,surface){
 const face=surfaceById(surface).face||'Ichki yuza';
 return {label:'Qo‘shimcha teshik',face,x:Math.min(50,part.w/2),y:Math.min(50,part.h/2),diameter:Math.min(5,part.t,part.w,part.h),depth:Math.min(10,part.t),...fixedEntry(part,face)};
}
// Manual storage is unmirrored; the engine mirrors it when rebuilding the part.
// The editor receives/display coordinates of the already mirrored part.
export function storedManualHole(part,module,hole){
 if(!module.mirrorX||part.plane==='zy')return hole;
 const face=({'Chap qirra':'O‘ng qirra','O‘ng qirra':'Chap qirra'}[hole.face]||hole.face);
 return {...hole,face,x:Math.round((part.w-hole.x)*100)/100};
}
