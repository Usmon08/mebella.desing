import {tvUnits} from './tvUnits.js';
import {wardrobeModules} from './wardrobeModules.js';
import {wardrobeCollection} from './wardrobeCollection.js';
import { isLowerCabinet, lowerCabinetDimensions, LOWER_CABINET_WALL_GAP } from './lowerCabinet.js';
import { generate42KitchenTemplates } from './kitchen.js';
import { generate143Modules } from './extraModules.js';
import { designerModules } from './designerModules.js';
import { legacyTemplates, materials, hardwareCatalog } from './stock.js';

export { materials, hardwareCatalog };
export const categories = ['Pastki modul', 'Yuqori modul', 'Antresol', 'Shkaf', 'TV zona', 'Texnikalar', 'Stoleshnitsalar', 'Eshik va oynalar'];
const groups = {base:'base', drawer:'drawer', sink:'sink', corner:'corner', penal:'tall', upper:'wall'};
const kitchen = generate42KitchenTemplates().map(t => ({
  ...t, kind: groups[t.category], category: t.category === 'upper' ? categories[1] : t.category === 'penal' ? categories[3] : categories[0],
  leg: t.sokl, thickness: t.t, installHeight: t.row === 'upper' ? 1450 : 0,
  shelves: t.category === 'penal' ? (t.hasOven ? 1 : 4) : (['base','corner','upper'].includes(t.category) && !t.liftType ? 1 : 0),
}));
export const catalog = [...kitchen, ...legacyTemplates.map(t => ({
  ...t, sliding: t.name.startsWith('Kupe'), hasOven: t.kind === 'oven',
})),...generate143Modules(),...designerModules,...wardrobeModules,...wardrobeCollection.flatMap(set=>set.modules),...tvUnits].map(t => isLowerCabinet(t) ? {...t,...lowerCabinetDimensions(t)} : t);
export const blankPanelTemplate = {
  id:'blank-panel',kind:'panel',category:'Alohida detal',name:'Detal 600 × 600',
  w:600,h:600,d:16,leg:0,shelves:0,doors:0,drawers:0,installHeight:0
};

export const defaultSettings = {
  kitchenStyle:'handles', kerf:4, margin:10, algorithm:'guillotine', allowRotation:true, gap:2,
  useDowels:true,
  edgePrice:4500, edgeWaste:5, laborBasis:'module', labor:180000, laborPerM2:95000, delivery:250000, extra:0, markup:15,
};

export function createModule(def) {
  const t = typeof def === 'string' ? (def===blankPanelTemplate.id ? blankPanelTemplate : catalog.find(x => x.id === def)) : def;
  if (!t) throw new RangeError('Modul topilmadi');
  const isDoor = t.kind === 'door';
  const isWorktop = t.kind === 'countertop';
  const lowerKitchen = t.category === categories[0] && ['base','drawer','sink','corner','oven'].includes(t.kind) &&
    (String(t.id).startsWith('mbl-') || String(t.id).startsWith('extra-') || /^mod(?:[1-9]|1[0189]|24)$/.test(t.id));
  return {
    ...t, id: globalThis.crypto?.randomUUID?.() || 'mod-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2),
    templateId: t.id, x:0, y:t.installHeight || 0, z:isLowerCabinet(t) ? LOWER_CABINET_WALL_GAP : 0, rotation:0,
    leg:t.leg ?? 0, thickness:t.thickness || 16, body:t.body || 'oak',
    front:t.front || (isDoor ? 'mdf2' : t.kind==='window' ? 'glazing' : isWorktop ? 'worktop' : 'oak'), back:t.back || 'hdf',
    worktop: t.worktop ?? (isWorktop || lowerKitchen ? 'worktop' : null),
    runnerLen:t.runnerLen || (t.drawers ? (t.d >= 540 ? 500 : 450) : 0),
    doors:t.doors ?? 0, drawers:t.drawers ?? 0, shelves:t.shelves ?? 0,
    ...(isLowerCabinet(t) ? lowerCabinetDimensions(t) : {}),
  };
}

/** Catalog changes are project-local. Stock rows provide defaults for partial overrides. */
export function effectiveCatalog(stock, override = [], prices = {}) {
  const rows = new Map(stock.map(row => [row.id, row]));
  for (const row of Array.isArray(override) ? override : []) {
    if (row?.id) rows.set(row.id, {...rows.get(row.id), ...Object.fromEntries(Object.entries(row).filter(([,v])=>v!==undefined))});
  }
  return new Map([...rows].map(([id,row]) => [id, {...row, price:Math.max(0, Number(prices?.[id] ?? row.price) || 0)}]));
}

