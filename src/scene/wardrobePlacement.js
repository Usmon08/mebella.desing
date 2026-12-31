import {placementIssue} from './placement.js';

export const isWardrobeSection = module => String(module?.templateId || module?.id || '').startsWith('garderob-');

const angle = module => (Number(module.rotation) || 0) * Math.PI / 180;
const along = (a, b, aw, bw) => Math.min(a + aw, b + bw) - Math.max(a, b);
const world = (host, x, y, z) => {
  const c = Math.cos(angle(host)), s = Math.sin(angle(host));
  return {x: (host.x || 0) + x*c + z*s, y: (host.y || 0) + y, z: (host.z || 0) - x*s + z*c};
};
const parallel = (a, b) => Math.cos(angle(a) - angle(b)) > .999999;
const depthOffset = (depth, front, rear) => Math.abs(depth-front) < Math.abs(depth-rear) ? front : rear;
const relative = (module, host) => {
  const dx = (module.x || 0) - (host.x || 0), dz = (module.z || 0) - (host.z || 0);
  const c = Math.cos(angle(host)), s = Math.sin(angle(host));
  return {x:dx*c-dz*s, y:(module.y || 0)-(host.y || 0), z:dx*s+dz*c};
};

export function snapWardrobeSection(module, modules, room, limit = 45) {
  if (!isWardrobeSection(module)) return null;
  const candidates = [];
  for (const host of modules) {
    if (host.id === module.id || !isWardrobeSection(host) || !parallel(module, host)) continue;
    const {x,y,z} = relative(module,host);
    const alignedZ = depthOffset(z, host.d-module.d, 0);
    if (Math.abs(z-alignedZ) > limit) continue;
    const tryPosition = (nx, ny) => {
      const distance = Math.hypot(nx-x, ny-y, alignedZ-z);
      if (distance <= limit * Math.sqrt(3) && Math.abs(nx-x) <= limit && Math.abs(ny-y) <= limit) {
        candidates.push({distance, position:world(host,nx,ny,alignedZ)});
      }
    };
    if (along(y,0,module.h,host.h) > 0) {
      const top = host.h-module.h;
      tryPosition(-module.w,Math.abs(y) <= Math.abs(y-top) ? 0 : top);
      tryPosition(host.w,Math.abs(y) <= Math.abs(y-top) ? 0 : top);
    }
    if (along(x,0,module.w,host.w) > 0) {
      const right = host.w-module.w;
      tryPosition(Math.abs(x) <= Math.abs(x-right) ? 0 : right,host.h);
      tryPosition(Math.abs(x) <= Math.abs(x-right) ? 0 : right,-module.h);
    }
  }
  candidates.sort((a,b) => a.distance-b.distance);
  return candidates.find(({position}) => !placementIssue({...module,...position},modules,room))?.position ?? null;
}

export function seatWardrobeSection(module, selected, modules, room) {
  if (!isWardrobeSection(module) || !isWardrobeSection(selected) || !parallel(module,selected)) return null;
  // Templates carry their nominal tier. Seat successive tiers on the actual
  // cabinet edge so this also works after the lower cabinet has been resized.
  const movingTier = module.installHeight || 0, fixedTier = selected.installHeight || 0;
  const tiers = [0,600,1800];
  const movingIndex = tiers.indexOf(movingTier), fixedIndex = tiers.indexOf(fixedTier);
  if (movingIndex < 0 || fixedIndex < 0) return null;
  const difference = movingIndex - fixedIndex;
  if (Math.abs(difference) !== 1) return null;
  const position = world(selected,0,difference > 0 ? selected.h : -module.h,0);
  return placementIssue({...module,...position},modules,room) ? null : position;
}

export function resizeWardrobeNeighbors(module, patch, modules) {
  const positions = new Map();
  if (!isWardrobeSection(module)) return positions;
  const sections = modules.filter(other => other.id !== module.id && isWardrobeSection(other) && parallel(module,other));
  for (const [axis, size] of [['x','w'],['y','h']]) {
    const change = Number(patch[size])-module[size];
    if (!Number.isFinite(change) || !change) continue;
    const visited = new Set();
    const queue = [module];
    for (const host of queue) {
      for (const other of sections) {
        if (visited.has(other.id)) continue;
        const {x,y,z} = relative(other,host);
        const face = axis === 'x' ? x : y;
        const cross = axis === 'x' ? along(y,0,other.h,host.h) : along(x,0,other.w,host.w);
        if (Math.abs(face-host[size]) > 1 || cross <= 1 || along(z,0,other.d,host.d) <= 1) continue;
        visited.add(other.id);
        queue.push(other);
        const old = positions.get(other.id) || other;
        positions.set(other.id,world({...other,...old},axis==='x'?change:0,axis==='y'?change:0,0));
      }
    }
  }
  return positions;
}
