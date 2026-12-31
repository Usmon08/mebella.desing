const cabinetKinds = new Set(['base','drawer','sink','corner','wall','open','oven','tall','wardrobe','table']);
const carcassRoles = new Set(['left','right','bottom','top','partition','shelf','rail','plinth','drawerSide','drawerEnd']);
const boardMaterials = new Set(['LDSP','MDF','FANERA']);

export function projectCarcassThickness(settings) {
  const thickness = settings?.carcassThickness;
  return thickness===16 || thickness===18 ? thickness : null;
}

export const hasCarcass = module => cabinetKinds.has(module?.kind) || Boolean(module?.tvSpec);

export function withCarcassThickness(module, settings) {
  const thickness = projectCarcassThickness(settings);
  return thickness && hasCarcass(module) && module.thickness!==thickness ? {...module,thickness} : module;
}

export function usesProjectBoardThickness(part, module, material) {
  if (!boardMaterials.has(String(material?.type || '').toUpperCase())) return false;
  if (part.role==='panel') return part.t<=80;
  if (module.kind==='table' && part.role==='top') return false;
  return hasCarcass(module) && carcassRoles.has(part.role);
}

export function carcassSizeFits(module, thickness, worktopThickness=0) {
  return !hasCarcass(module) || (
    module.w>2*thickness && module.h-worktopThickness-(module.leg||0)>2*thickness && module.d>thickness
  );
}
