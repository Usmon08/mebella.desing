/** Uses permanent part identity, so sorting or removing a module does not renumber other parts. */
export function partCode(id) {
  let hash=0xcbf29ce484222325n;
  const input=String(id);
  for(let i=0;i<input.length;i++){
    hash=BigInt.asUintN(64,(hash^BigInt(input.charCodeAt(i)))*0x100000001b3n);
  }
  return 'D-'+(hash % (36n**10n)).toString(36).toUpperCase().padStart(10,'0');
}
