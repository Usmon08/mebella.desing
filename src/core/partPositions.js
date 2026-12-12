export const partAxes = ['x','y','z'];
export const PART_MOVEMENT_LIMIT = 50000;

export function partKey(module, partId) {
  const prefix = module.id+'/';
  const key = partId.startsWith(prefix) ? partId.slice(prefix.length) : '';
  return /^[a-zA-Z]+[0-9]+$/.test(key) ? key : null;
}

function clampPosition(value) {
  return Math.min(PART_MOVEMENT_LIMIT,Math.max(-PART_MOVEMENT_LIMIT,value));
}

export function partOffset(module,partId) {
  const key = partKey(module,partId);
  const saved = key ? module.partOffsets?.[key] : null;
  const coordinate = axis => Number.isFinite(saved?.[axis]) ? clampPosition(saved[axis]) : 0;
  return {x:coordinate('x'),y:coordinate('y'),z:coordinate('z')};
}

// Local offsets preserve edits when the module is moved, rotated, or copied.
// An absent offset restores the parametric position without touching sizes.
export function translatePart(module,partId,delta) {
  const key = partKey(module,partId);
  if (!key) return;
  const previous = partOffset(module,partId);
  const next = Object.fromEntries(partAxes.map(axis=>{
    const move = Number.isFinite(delta?.[axis]) ? delta[axis] : 0;
    return [axis,delta ? Math.round(clampPosition(previous[axis]+move)*100)/100 : 0];
  }));
  if (partAxes.every(axis=>previous[axis]===next[axis])) return;
  const offsets = {...module.partOffsets};
  if (partAxes.some(axis=>next[axis]!==0)) offsets[key]=next;
  else delete offsets[key];
  if (Object.keys(offsets).length) module.partOffsets=offsets;
  else delete module.partOffsets;
}
