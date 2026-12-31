function pick(value,keys) {
  return Object.fromEntries(keys.filter(key=>value?.[key]!==undefined).map(key=>[key,value[key]]));
}

const moduleFields=['id','templateId','kind','w','h','d','x','y','z','rotation','thickness',
  'body','front','back','worktop','leg','shelves','doors','drawers','gap','category',
  'cornerStyle','hasOven','hasMicrowave','hasHob','glassFront','liftType','antresolDoorOpening','sliding','runnerLen','frontRailDepth','rearRailDepth','rearWallGap','bottomJoint','facadeStyle'];
const worktopFields=['moduleId','partId','shape','topL','topD','sinkEnabled','sinkX','sinkW','sinkD',
  'hobEnabled','hobX','hobW','hobD'];

// Retain the model's exact parametric inputs while omitting estimates, contacts,
// post-processing coordinates, and unused project settings.
export function customerSnapshot(project) {
  const modules=project.modules.map((module,index)=>{
    const result={...pick(module,moduleFields),name:module.kind==='panel' ? module.name : 'Modul '+(index+1)};
    if(module.partMaterials)result.partMaterials=module.partMaterials;
    if(module.partDimensions)result.partDimensions=module.partDimensions;
    if(module.manualParts)result.manualParts=module.manualParts;
    if(module.partOffsets)result.partOffsets=module.partOffsets;
    if(module.partEdgeBands)result.partEdgeBands=module.partEdgeBands;
    if(Array.isArray(module.overrides))result.overrides=module.overrides.map(rule=>
      pick(rule,['partId','key','w','h','material','removed','edge']));
    if(Array.isArray(module.holes))result.holes=module.holes.map(hole=>pick(hole,['partId','part']));
    if(module.extraHardware)result.extraHardware=module.extraHardware;
    if(Array.isArray(module.hardwareOverride))result.hardwareOverride=module.hardwareOverride.map(item=>pick(item,['id','qty','count']));
    return result;
  });
  const materials=(project.materials||[]).map(material=>pick(material,['id','type','color','grain','thickness','w','h']));
  const settings=pick(project.settings,['gap','margin','sheetW','kitchenStyle','carcassThickness']);
  if(project.settings?.worktop)settings.worktop=pick(project.settings.worktop,worktopFields);
  return {
    name:String(project.name||'Mebel loyihasi').slice(0,160),
    modules,materials,settings,room:pick(project.room||project.settings?.room,['w','h','d'])
  };
}

