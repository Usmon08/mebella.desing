const materials = [
  ['confirmat', 'Konfirmat'],
  ['nail', 'Mix'],
  ['dowel', 'Shkant'],
  ['screw-16x4', 'Samorez 16×4'],
  ['screw-30x4', 'Samorez 30×4'],
];

export function isOrderConsumable(id) {
  return materials.some(([materialId]) => materialId === id);
}

export function orderConsumables(moduleCount) {
  if (moduleCount === 0) return [];
  const qty = 1;
  const price = 40000;
  return materials.map(([id, name]) => ({id, name, qty, unit: 'kg', price, total: qty * price}));
}
