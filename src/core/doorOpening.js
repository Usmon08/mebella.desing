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
