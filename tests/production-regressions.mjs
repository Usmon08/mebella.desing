import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaultSettings } from '../src/core/catalog.js';
import { nestParts } from '../src/core/nestingEngine.js';
import { gibRows } from '../src/views/exports.js';
import { gibProject } from '../src/views/gibProject.js';

const oak = { id: 'oak', name: 'Oak', w: 100, h: 100, grain: true };
const glass = { id: 'glass', name: 'Glass', type: 'Shisha', w: 150, h: 120 };
const materials = [oak, glass];
const stock = new Map(materials.map(material => [material.id, material]));
const project = { name: 'Workshop', settings: { kerf: 3, margin: 5 } };
const part = (code, overrides = {}) => ({
  id: code, code, material: 'oak', w: 50, h: 30, t: 18, moduleName: 'Cabinet', name: 'Panel', ...overrides,
});

test('new projects default to guillotine cutting', () => {
  assert.equal(defaultSettings.algorithm, 'guillotine');
});

test('guillotine fits a job on one sheet where longest-side ordering needed two', () => {
  const settings = { algorithm: 'guillotine', kerf: 2, margin: 2, allowRotation: false };
  const dimensions = [[50, 55], [51, 22], [21, 24], [44, 44]];
  const parts = Object.freeze(dimensions.map(([w, h], i) =>
    Object.freeze(part(String(i), { w, h }))));
  const result = nestParts(parts, stock, settings);
  assert.deepEqual(result.unplaced, []);
  assert.equal(result.sheets.length, 1);
  const [{ items }] = result.sheets;
  assert.deepEqual(items.map(item => item.partId).sort(), parts.map(p => p.id));
  for (const [i, item] of items.entries()) {
    assert.equal(item.rotated, false);
    assert.deepEqual([item.w, item.h], dimensions[Number(item.partId)]);
    assert.ok(item.x >= 2 && item.y >= 2 && item.x + item.w <= 98 && item.y + item.h <= 98);
    for (const other of items.slice(i + 1)) {
      assert.ok(item.x + item.w + 2 <= other.x || other.x + other.w + 2 <= item.x ||
        item.y + item.h + 2 <= other.y || other.y + other.h + 2 <= item.y,
      `Missing kerf between ${item.partId} and ${other.partId}`);
    }
  }
  assert.deepEqual(nestParts(parts, stock, settings), result);
});

test('the chosen packing reuses an offcut without buying an extra sheet', () => {
  const parts = [[50, 55], [51, 22], [21, 24], [44, 44]].map(([w, h], i) =>
    part(String(i), { w, h }));
  const offcuts = Object.freeze([Object.freeze({ id: 'remnant', material: 'oak', t: 18, w: 46, h: 58 })]);
  const result = nestParts(parts, stock, {
    algorithm: 'guillotine', kerf: 2, margin: 2, allowRotation: false,
  }, offcuts);
  assert.deepEqual(result.unplaced, []);
  assert.equal(result.sheets.filter(sheet => !sheet.offcutId).length, 1);
  assert.deepEqual(result.sheets.flatMap(sheet => sheet.offcutId ?? []), ['remnant']);
  assert.deepEqual(result.sheets.flatMap(sheet => sheet.items.map(item => item.partId)).sort(),
    parts.map(p => p.id));
});

test('GibLab rows honor part-level grain and rotate the edge bands with the blank', () => {
  const edges = { top: 1, bottom: 2, left: 3, right: 4 };
  const parts = [
    part('no-grain', { grain: false, grainAxis: 'y', edges }),
    part('explicit-grain', { material: 'glass', grain: true, grainAxis: 'y', edges }),
    part('inherited-grain', { grainAxis: 'y', edges }),
    part('lengthwise-grain', { grainAxis: 'x', edges }),
  ];
  const rows = gibRows(parts, stock);
  assert.deepEqual(rows.map(row => row.slice(2, 10)), [
    [50, 30, 1, 0, 1, 2, 3, 4],
    [30, 50, 1, 1, 3, 4, 2, 1],
    [30, 50, 1, 1, 3, 4, 2, 1],
    [50, 30, 1, 1, 1, 2, 3, 4],
  ]);
});

// Read the fields used by these assertions without depending on attribute order or generated IDs.
function elements(xml, name) {
  const pattern = new RegExp(`<${name}\\b([^<>]*?)(?:\\s*/>|>([\\s\\S]*?)</${name}>)`, 'g');
  return [...xml.matchAll(pattern)].map(([, attributes, body = '']) => ({
    attrs: Object.fromEntries([...attributes.matchAll(/([\w.]+)="([^"]*)"/g)]
      .map(([, key, value]) => [key, value])),
    body,
  }));
}
const ofType = (xml, name, type) => elements(xml, name).filter(({ attrs }) => attrs.typeId === type);
const partIds = xml => elements(xml, 'part').map(({ attrs }) => attrs.id);
const exportProject = (parts, settings, filter) => gibProject(project, { parts, materials, settings }, filter);

test('project XML groups cuts by material and thickness and links them to the correct sheet and saw', () => {
  const xml = exportProject([
    part('oak-18a'), part('oak-18b'), part('oak-22', { t: 22 }), part('glass-18', { material: 'glass' }),
  ], { sheetW: 200, sheetH: 160, kerf: '4.5', margin: 7 });
  const [root] = elements(xml, 'project');
  assert.match(xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
  assert.equal(root.attrs.version, '1');
  assert.equal(root.attrs.currency, 'UZS');
  const [product] = ofType(xml, 'good', 'product');
  const parts = elements(product.body, 'part');
  const ids = Object.fromEntries(parts.map(({ attrs }) => [attrs.name.split(' · ')[0], attrs.id]));
  const [saw] = ofType(xml, 'good', 'tool.cutting');
  assert.equal(saw.attrs.swSawthick, '4.5');

  const sheets = ofType(xml, 'good', 'sheet');
  const cuts = ofType(xml, 'operation', 'CS');
  assert.equal(sheets.length, 3);
  assert.equal(cuts.length, 3);
  for (const [material, t, l, w, codes] of [
    ['oak', '18', '200', '160', ['oak-18a', 'oak-18b']],
    ['oak', '22', '200', '160', ['oak-22']],
    ['glass', '18', '150', '120', ['glass-18']],
  ]) {
    const sheet = sheets.find(({ attrs }) => attrs.code === material && attrs.t === t);
    assert.ok(sheet, `Missing sheet for ${material}, ${t} mm`);
    assert.deepEqual([sheet.attrs.l, sheet.attrs.w], [l, w]);
    const cut = cuts.find(({ body }) => elements(body, 'material')[0]?.attrs.id === sheet.attrs.id);
    assert.ok(cut, `Missing cutting operation for ${material}, ${t} mm`);
    assert.deepEqual([cut.attrs.tool1, cut.attrs.cTrimL, cut.attrs.cTrimW], [saw.attrs.id, '7', '7']);
    assert.equal(partIds(sheet.body).length, 1);
    assert.deepEqual(partIds(cut.body).sort(), [...codes.map(code => ids[code]), ...partIds(sheet.body)].sort());
  }
});

test('project XML links rotated edges to matching band operations and lists each part only once per band', () => {
  const xml = exportProject([
    part('L-blank', { grainAxis: 'y', edges: { left: 2, right: 2, top: 1, innerTop: 3 },
      outline: [[0, 0], [50, 0], [50, 10], [20, 10], [20, 30], [0, 30]],
      outlineEdgeKeys: ['top', 'right', 'innerTop', 'innerRight', 'bottom', 'left'] }),
    part('plain', { grain: false, edges: { top: 2 } }),
  ]);
  const [product] = ofType(xml, 'good', 'product');
  const [rotated, plain] = elements(product.body, 'part').map(({ attrs }) => attrs);
  assert.deepEqual([rotated.l, rotated.w, rotated.txt, rotated.count], ['30', '50', 'true', '1']);
  assert.deepEqual([plain.l, plain.w, plain.txt], ['50', '30', 'false']);
  const [tool] = ofType(xml, 'good', 'tool.edgeline');
  const bands = ofType(xml, 'good', 'band');
  const operations = ofType(xml, 'operation', 'EL');
  assert.equal(bands.length, 2);
  assert.equal(operations.length, 2);
  for (const [thickness, expectedParts, references] of [
    ['2', [rotated.id, plain.id], [rotated.elt, rotated.elb, plain.elt]],
    ['1', [rotated.id], [rotated.elr]],
  ]) {
    const band = bands.find(({ attrs }) => attrs.t === thickness);
    assert.ok(band, `Missing ${thickness} mm band`);
    assert.deepEqual([band.attrs.w, band.attrs.unit], ['22', 'm']);
    const operation = operations.find(({ body }) => elements(body, 'material')[0]?.attrs.id === band.attrs.id);
    assert.ok(operation, `Missing operation for ${thickness} mm band`);
    assert.equal(operation.attrs.tool1, tool.attrs.id);
    assert.deepEqual(partIds(operation.body).sort(), expectedParts.sort());
    for (const reference of references) assert.equal(reference, '@operation#' + operation.attrs.id);
  }
  assert.equal(rotated.ell, undefined);
});

test('filtered exports omit unrelated parts, sheets, and bands, even if an excluded part has no material', () => {
  const parts = [
    part('keep', { material: 'glass' }),
    part('omit', { edges: { top: 2 } }),
    part('missing', { material: 'unknown' }),
  ];
  const xml = exportProject(parts, { allowRotation: false }, 'glass');
  const [product] = ofType(xml, 'good', 'product');
  const kept = elements(product.body, 'part');
  assert.equal(kept.length, 1);
  assert.match(kept[0].attrs.name, /^keep · /);
  assert.equal(kept[0].attrs.txt, 'true');
  assert.deepEqual(ofType(xml, 'good', 'sheet').map(({ attrs }) => attrs.code), ['glass']);
  assert.deepEqual(elements(xml, 'operation').map(({ attrs }) => attrs.typeId), ['CS']);
  assert.equal(ofType(xml, 'good', 'band').length, 0);

  const empty = exportProject(parts, {}, 'absent');
  assert.deepEqual(partIds(empty), []);
  assert.deepEqual(elements(empty, 'operation'), []);
});

test('project XML escapes names, preserves line endings, and removes forbidden control characters', () => {
  const name = 'A & <B> "C"\r\n\u0001';
  const xml = gibProject({ ...project, name }, { materials, parts: [part('a', { name })] });
  assert.equal(elements(xml, 'project')[0].attrs.description, 'A &amp; &lt;B&gt; &quot;C&quot;&#13;&#10;');
  const [product] = ofType(xml, 'good', 'product');
  assert.equal(elements(product.body, 'part')[0].attrs.name,
    'a · Cabinet / A &amp; &lt;B&gt; &quot;C&quot;&#13;&#10;');
  assert.equal(ofType(xml, 'good', 'tool.cutting')[0].attrs.swSawthick, '3');
  const [cut] = ofType(xml, 'operation', 'CS');
  assert.deepEqual([cut.attrs.cTrimL, cut.attrs.cTrimW], ['5', '5']);
});

test('project XML rejects missing materials, invalid part dimensions, and invalid stock sizes', () => {
  assert.throws(() => exportProject([part('missing', { material: 'unknown' })]), /material topilmadi: unknown/);
  for (const dimensions of [{ w: 0 }, { h: -1 }, { t: Infinity }, { w: '50' }, { h: NaN }]) {
    assert.throws(() => exportProject([part('bad-panel', dimensions)]), /detal o‘lchami noto‘g‘ri: bad-panel/);
  }
  assert.throws(() => exportProject([part('a')], { sheetW: -1 }), /list o‘lchami noto‘g‘ri/);
});
