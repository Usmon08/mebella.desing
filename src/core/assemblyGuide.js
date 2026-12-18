import {edgeCodes,edgeSegments,edgeThicknessAt} from './edgebandEngine.js';
import {holesByPart} from './partQr.js';

const priority=new Map([
  ['bottom',0],['left',1],['right',1],['back',2],['partition',2],
  ['top',2],['rail',2],['shelf',3],['drawerBottom',4],['drawerSide',5],['drawerEnd',5],
  ['door',6],['drawerFront',6],['filler',6],['plinth',7],['worktop',8]
]);
const fields=['id','code','moduleId','moduleName','name','material','role','plane','grainAxis',
  'x','y','z','sx','sy','sz','w','h','t','outline','cutouts'];
const pick=(row,keys)=>Object.fromEntries(keys.filter(key=>row[key]!==undefined).map(key=>[key,row[key]]));

export function assemblySnapshot(project,analysis){
  const holes=holesByPart(analysis.holes);
  const moduleOrder=new Map(project.modules.map((module,index)=>[module.id,index]));
  const parts=[...analysis.parts].sort((a,b)=>
    moduleOrder.get(a.moduleId)-moduleOrder.get(b.moduleId) ||
    (priority.get(a.role)??3)-(priority.get(b.role)??3));
  const materialsUsed=new Set(parts.map(part=>part.material));
  return {
    kind:'assembly-guide-v1',
    modules:project.modules.map(module=>pick(module,['id','x','y','z','w','h','d','rotation'])),
    materials:analysis.materials.filter(material=>materialsUsed.has(material.id))
      .map(material=>pick(material,['id','name','color','grain','type','thickness'])),
    parts:parts.map(part=>({
      ...pick(part,fields),
      edges:edgeSegments(part).map(edge=>edge.side).filter((side,index,sides)=>sides.indexOf(side)===index)
        .map(side=>[edgeCodes[side],edgeThicknessAt(part,side)]),
      holes:(holes.get(part.id)||[]).map(hole=>pick(hole,['type','label','face','x','y','diameter','depth'])),
    })),
  };
}

export function assemblyLink(origin,token,partCode){
  const url=new URL('/',origin);
  url.searchParams.set('assembly',token);
  if(partCode)url.searchParams.set('part',partCode);
  return url.href;
}
