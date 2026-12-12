// Shared by manufacturing calculations and both 3D viewers.
export function kitchenStyle(m, project={}) {
  const selectedStyle=m.facadeStyle || project.settings?.kitchenStyle;
  if(selectedStyle!=='gola' || m.sliding) return 'handles';
  if(m.category==='Yuqori modul' || m.category==='Antresol') return 'upper-overhang';
  if(m.category==='Pastki modul') return 'gola';
  return 'handles';
}
export const GOLA_GAP=30;
export function applyKitchenStyle(parts,m,project) {
  const style=kitchenStyle(m,project);
  for(const p of parts) {
    if(!['door','drawerFront'].includes(p.role))continue;
    p.kitchenStyle=style;
    if(style==='upper-overhang' && p.role==='door') {
      // Preserve the opening's top edge; extend its bottom exactly 20 mm.
      p.y-=21.5; p.sy+=23; p.h=p.sy;
    }
    if(style==='gola') {p.sy=Math.max(1,p.sy-GOLA_GAP);p.h=p.sy;}
  }
  // Recess front edges of horizontal carcass boards behind the profile channel.
  if(style==='gola')for(const p of parts) {
    if(!p.cabinetRail && p.plane==='xz' && !p.outline && ['top','rail','shelf','partition'].includes(p.role)) {
      p.sz=Math.max(1,p.sz-GOLA_GAP);p.h=p.sz;
    }
  }
  return parts;
}
export function golaRuns(parts) {
  const runs=new Map();
  for(const p of parts) {
    if(p.kitchenStyle!=='gola')continue;
    const sideways=p.plane==='zy', y=p.y+p.sy;
    const key=[sideways,y,sideways?p.x:p.z].join(':');
    const start=sideways?p.z:p.x, end=start+(sideways?p.sz:p.sx);
    const old=runs.get(key);
    if(old){old.start=Math.min(old.start,start);old.end=Math.max(old.end,end);}
    else runs.set(key,{sideways,y,start,end,depth:sideways?p.x:p.z});
  }
  return [...runs.values()];
}
