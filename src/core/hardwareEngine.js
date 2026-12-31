import {wardrobeInterior,wardrobeRodFractions,wardrobeRodSpans} from './wardrobeCollection.js';
import { golaRuns } from './kitchenStyle.js';
import { isAppliance } from './parametricEngine.js';

export function hardwareForModule(m,parts,holes) {
  const bill={};
  const add=(id,qty)=>{if(qty>0) bill[id]=(bill[id] || 0)+qty;};
  if(Array.isArray(m.hardwareOverride)) {
    for(const row of m.hardwareOverride) add(row.id,Number(row.qty ?? row.count));
  } else if(isAppliance(m)) add('appliance_'+m.kind,1);
  else {
    const count=r=>parts.filter(p=>p.role===r).length;
    const hinges=holes.filter(v=>v.type==='hinge' && v.diameter===35).length;
    add('hinge',hinges);
    add('handle',parts.filter(p=>['door','drawerFront'].includes(p.role) && (!p.kitchenStyle || p.kitchenStyle==='handles')).length);
    add('gola',golaRuns(parts).reduce((sum,r)=>sum+(r.end-r.start+3)/1000,0));
    if(m.sliding && count('door')) add('coupe',1);
    add('lift',parts.filter(p=>p.role==='door' && p.hingeSide==='top').length*2);
    add('slide',m.facadeStyle==='facadeless'
      ? new Set(parts.filter(p=>p.role==='drawerSide').map(p=>p.drawerIndex)).size : count('drawerFront'));
    if(m.kind!=='table' && m.leg>0) {
      const n=m.w>=1200 || m.cornerStyle ? 6 : 4;
      add('leg',n);
      add('plinth',count('plinth') ? Math.ceil(n/2) : 0);
    }
    add('shelfpin',holes.filter(v=>v.type==='shelf').length);
    add('confirmat',holes.filter(v=>v.type==='confirmat' && v.diameter===7).length);
    add('dowel',holes.filter(v=>v.type==='dowel' && v.face.includes('yuza')).length);
    if(m.category==='Yuqori modul' || m.category==='Antresol') add('hanger',m.w>1100?3:2);
    if(m.templateId==='mod20') add('dryer',1);
    if(m.kind==='wardrobe'){
      const interior=wardrobeInterior(m);
      const length=interior
        ? wardrobeRodFractions(interior).length*wardrobeRodSpans(m).reduce((sum,span)=>sum+span.width,0)
        : Math.max(0,m.w-2*(m.thickness || 16));
      add('rod',length/1000);
    }
    if(m.hasOven || m.kind==='oven') add('appliance_builtInOven',1);
  }
  for(const [id,qty] of Object.entries(m.extraHardware || {})) add(id,Number(qty));
  if((m.folding||m.cornerMechanism)&&m.mechanismHardwareId)add(m.mechanismHardwareId,1);
  return bill;
}
