const widths = [300, 450, 600];
const depth = 560;

// A 600 mm base, 1200 mm middle and 400 mm top form a 2200 mm column.
const sections = [
  { id: 'shoes', name: 'Poyabzal tokchasi', kind: 'tall', h: 600, y: 0, shelves: 2 },
  { id: 'drawers', name: '3 tortmali taglik', kind: 'tall', h: 600, y: 0, drawers: 3 },
  { id: 'shelves', name: '4 tokchali bo‘lim', kind: 'tall', h: 1200, y: 600, shelves: 4 },
  { id: 'open-rod', name: 'Ochiq kiyim osish bo‘limi', kind: 'wardrobe', h: 1200, y: 600 },
  { id: 'door-rod', name: 'Eshikli kiyim osish bo‘limi', kind: 'wardrobe', h: 1200, y: 600, doors: 1 },
  { id: 'top', name: 'Yuqori yopiq bo‘lim', kind: 'tall', h: 400, y: 1800, doors: 1 },
];

export const wardrobeModules = sections.flatMap(section => widths.map(w => ({
  id: `garderob-${section.id}-${w}`,
  name: `Garderob · ${section.name} ${w}`,
  category: 'Shkaf',
  kind: section.kind,
  w, h: section.h, d: depth,
  installHeight: section.y,
  leg: 0,
  doors: section.doors ?? 0,
  drawers: section.drawers ?? 0,
  shelves: section.shelves ?? 0,
})));
