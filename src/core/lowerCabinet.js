export const LOWER_CABINET_DEPTH = 500;
export const LOWER_CABINET_WALL_GAP = 100;
const cabinetKinds = new Set(['base','drawer','sink','corner','oven','open']);

export function isLowerCabinet(module) {
  return module.category === 'Pastki modul' && cabinetKinds.has(module.kind);
}

export function lowerCabinetDimensions(module) {
  return {
    d: module.cornerStyle==='l_bifold' ? module.d : LOWER_CABINET_DEPTH,
    ...(module.drawers ? {runnerLen: Math.min(Number(module.runnerLen) || 450, 450)} : {}),
  };
}
