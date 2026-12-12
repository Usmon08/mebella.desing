// Hole X/Y are entry coordinates on the panel's cutting plane.
// Edge drilling runs parallel to that plane, at half the panel thickness.
export function edgeDrill(hole) {
  if(!/qirra/i.test(hole.face || ''))return null;
  if(/^Chap/i.test(hole.face))return {dx:1,dy:0};
  if(/^O[‘’']?ng/i.test(hole.face))return {dx:-1,dy:0};
  if(/^(Old|Yuqori)/i.test(hole.face))return {dx:0,dy:-1};
  if(/^(Orqa|Pastki)/i.test(hole.face))return {dx:0,dy:1};
  return null;
}
export function edgeDrillOutline(hole) {
  const direction=edgeDrill(hole);
  if(!direction)return null;
  const {dx,dy}=direction, r=hole.diameter/2;
  const ex=hole.x+dx*hole.depth, ey=hole.y+dy*hole.depth;
  return [[hole.x-dy*r,hole.y+dx*r],[ex-dy*r,ey+dx*r],
    [ex+dy*r,ey-dx*r],[hole.x+dy*r,hole.y-dx*r]];
}
