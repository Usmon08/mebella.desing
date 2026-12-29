import {edgeThicknessAt,rectangularEdgeSides} from '../core/edgebandEngine.js';
import {edgeDrillOutline} from '../core/drillGeometry.js';

// Both import layouts are present in the supplied GibLab prototypes.
export const gibHeaders = ['Kod', 'Nomi', 'Uzunligi', 'Kengligi', 'Soni', 'Tola', 'Kromka_L1', 'Kromka_L2', 'Kromka_B1', 'Kromka_B2', 'Material'];
export const compactHeaders = ['Detal nomi', 'Uzunlik (mm)', 'Kenglik (mm)', 'Soni', 'Tolalar (Grain)', 'Kromka L1', 'Kromka L2', 'Kromka W1', 'Kromka W2'];
const literalText = value => typeof value === 'string' && /^\s*[=+@-]/.test(value) ? "'" + value : String(value ?? '');

export function gibRows(parts, materials) {
  return parts.map(part => {
    const material = materials.get(part.material);
    const grain = part.grain ?? material?.grain;
    const turns = grain && part.grainAxis === 'y';
    // For a lengthwise-grain import, rotate the blank and all four band labels together.
    const sides = turns ? ['left', 'right', 'bottom', 'top'] : rectangularEdgeSides;
    return [part.code || part.id, part.moduleName + ' / ' + part.name, turns ? part.h : part.w,
      turns ? part.w : part.h, 1, grain ? 1 : 0, ...sides.map(side=>edgeThicknessAt(part,side)), material?.name || part.material];
  });
}
export function compactRows(rows) {
  return rows.map(([, name, w, h, qty, grain, ...rest]) =>
    [name, w, h, qty, grain ? 'Ha (1)' : 'Yoq (0)', ...rest.slice(0, 4).map(b => b + 'mm')]);
}
export function csvText(rows, separator = ';', quoteAll = false) {
  const encode = value => {
    const s = literalText(value);
    return quoteAll || s.includes(separator) || /["\r\n]/.test(s) ?
      '"' + s.replace(/"/g, '""') + '"' : s;
  };
  return '\uFEFF' + rows.map(row => row.map(encode).join(separator)).join('\r\n');
}
export function gibCSV(rows, separator = ';', compact = false) {
  if (compact) return csvText([compactHeaders, ...compactRows(rows)], separator, true);
  const quoted = value => '"' + literalText(value).replace(/"/g, '""') + '"';
  const lines = [gibHeaders.join(separator), ...rows.map(row => row.map((v, i) =>
    i === 1 || i === 10 || String(v).includes(separator) || /["\r\n]/.test(String(v)) ? quoted(v) : literalText(v)
  ).join(separator))];
  return '\uFEFF' + lines.join('\r\n');
}
const clean = value => String(value).toUpperCase().replace(/[^A-Z0-9_]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
const coord = value => {
  if (!Number.isFinite(Number(value))) throw new Error('Chizma koordinatasi noto‘g‘ri.');
  return String(Number(Number(value).toFixed(6)));
};
export const rectPoints = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
function polygonLines(points, layer, color = 7) {
  return points.map((p, index) => {
    const next = points[(index + 1) % points.length];
    return [0, 'LINE', 8, layer, 62, color, 10, coord(p[0]), 20, coord(p[1]), 30, 0,
      11, coord(next[0]), 21, coord(next[1]), 31, 0];
  });
}
function makeDXF(entities) {
  const layers = [...new Set(['0', ...entities.map(entity => entity[3])])];
  const lines = [
    0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, 'AC1009', 9, '$INSUNITS', 70, 4, 0, 'ENDSEC',
    0, 'SECTION', 2, 'TABLES', 0, 'TABLE', 2, 'LTYPE', 70, 1,
    0, 'LTYPE', 2, 'CONTINUOUS', 70, 0, 3, 'Solid line', 72, 65, 73, 0, 40, 0, 0, 'ENDTAB',
    0, 'TABLE', 2, 'LAYER', 70, layers.length,
    ...layers.flatMap(layer => [0, 'LAYER', 2, layer, 70, 0, 62, 7, 6, 'CONTINUOUS']),
    0, 'ENDTAB', 0, 'ENDSEC', 0, 'SECTION', 2, 'ENTITIES',
    ...entities.flat(), 0, 'ENDSEC', 0, 'EOF'
  ];
  return lines.join('\r\n') + '\r\n';
}
export function partDXF(part, holes) {
  const entities = polygonLines(part.outline || rectPoints(0, 0, part.w, part.h), 'CONTOUR');
  for (const cut of part.cutouts || []) {
    entities.push(...polygonLines(rectPoints(cut.x, part.h-cut.y-cut.h, cut.w, cut.h), 'CUT_' + clean(cut.kind), 3));
  }
  for (const hole of holes) {
    const depth = String(hole.depth).replace(/teshib\s*\(?(\d+)?\)?/i, (_, v) => 'THRU_' + (v || 'ALL')).replace(/\s*mm/i, '');
    const face = clean(hole.face || 'FACE');
    const layer = 'DRILL_D' + clean(hole.diameter) + '_Z' + clean(depth) + '_' + (face || 'FACE');
    const outline=edgeDrillOutline(hole);
    if(outline) entities.push(...polygonLines(outline,'EDGE_'+layer,4));
    else entities.push([0, 'CIRCLE', 8, layer, 62, 3, 10, coord(hole.x), 20, coord(hole.y), 30, 0, 40, coord(hole.diameter / 2)]);
  }
  return makeDXF(entities);
}
export function worktopDXF(config, result) {
  const entities = polygonLines(rectPoints(0, 0, config.topL, config.topD), 'CONTOUR');
  for (const [id, cut] of [['SINK', result.sink], ['HOB', result.hob]]) {
    if (cut) entities.push(...polygonLines(rectPoints(cut.x1, cut.y1, cut.cutW, cut.cutD), 'CUT_' + id, 3));
  }
  return makeDXF(entities);
}
export function lDXF(config, result) {
  const entities = [];
  for (const [layer, p] of [['PIECE_A', result.pieceA], ['PIECE_B', result.pieceB]]) {
    const points = p.outline.map(point => {
      const [x, y] = Array.isArray(point) ? point : [point.x, point.y];
      return [x + p.x, config.lenB - (p.y + y)];
    });
    entities.push(...polygonLines(points, layer));
  }
  return makeDXF(entities);
}

export function panelSawCutRows(sheets){
 return [['List','Qadam','Tur','O‘q','Detal tomoni chegarasi (mm)','X1','Y1','X2','Y2','Rez uzunligi (mm)','Arra egallagan eni (mm)','Bo‘lak X','Bo‘lak Y','Bo‘lak W','Bo‘lak H'],
 ...sheets.filter(s=>s.panelSaw).flatMap(s=>s.cuts.map(c=>[s.number,c.step,c.kind==='trim'?'Chet tozalash':'Kesish',c.axis,c.position,c.x1,c.y1,c.x2,c.y2,c.length,c.kerf,c.parent.x,c.parent.y,c.parent.w,c.parent.h]))];
}
export function panelSawRemnantRows(sheets){
 return [['List','Material','Qalinlik','X','Y','En','Bo‘y','Omborga qaytarish'],
 ...sheets.filter(s=>s.panelSaw).flatMap(s=>s.remnants.map(r=>[s.number,s.materialName,s.thickness,r.x,r.y,r.w,r.h,r.reusable?'Ha':'Yo‘q']))];
}
