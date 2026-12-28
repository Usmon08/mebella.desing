export function antresolDoorOpening(module) {
  const opening=module.antresolDoorOpening;
  return opening==='left'||opening==='right'?opening:'top';
}

export function doorHingeSide(module,index) {
  if(module.category==='Antresol')return antresolDoorOpening(module);
  if(module.sliding)return 'slide';
  if(module.liftType)return 'top';
  return index%2?'right':'left';
}

// Model-local hinge sides are stored before the existing mirror transform.
// Apply only to the single ordinary side-hinged leaf, never special L,
// sliding, lift-up or paired/bifold door geometry.
export function singleDoorCandidate(module,parts) {
  if(module.category==='Antresol'||module.cornerStyle||module.kind==='corner'||module.folding||module.sliding||module.liftType)return undefined;
  const expected=module.tvSpec?.components?.reduce((sum,c)=>sum+(c.type==='cabinet'?(c.doors||0):0),0)
    ?? module.layoutSpec?.bays?.filter(b=>b.doors||b.glass||b.sliding).length
    ?? (module.kind==='door'?1:module.doors);
  if(expected!==1)return undefined;
  const doors=parts.filter(p=>p.role==='door');
  const p=doors.length===1?doors[0]:undefined;
  return p&&p.plane==='xy'&&['left','right'].includes(p.hingeSide)?p:undefined;
}
export function applySingleDoorHinge(module,parts) {
  const candidate=singleDoorCandidate(module,parts);
  if(candidate&&['left','right'].includes(module.singleDoorHingeSide))candidate.hingeSide=module.singleDoorHingeSide;
  return parts;
}
export function storedSingleDoorHingeSide(module,side) {
  return module.mirrorX?(side==='left'?'right':'left'):side;
}
