import { el, n, money, formatArea, dimensions, section, summary, table, field, select, numeric, check, note, empty, button, materialMap, matName } from './common.js';
import { sheetDrawing } from './drawings.js';
import {edgeCodes,edgeThicknessAt} from '../core/edgebandEngine.js';

export function partsTable(parts, materials, openModule, editPart) {
  return table(['Detal kodi','Modul / detal', 'Material', 'Uzunlik × kenglik', 'Qalinlik', 'Kromkali tomon', 'Kromka, m'],
    parts.map(p => {
      const edges = Object.entries(edgeCodes)
        .map(([side,code])=>[code,edgeThicknessAt(p,side)]).filter(([,band])=>band>0)
        .map(([code,band])=>code+' '+n(band)+' mm').join(' · ');
      const moduleLabel = openModule ? button(p.moduleName,() => openModule(p.moduleId)) : el('small','',p.moduleName);
      if (openModule) {moduleLabel.className='rp-module-link'; moduleLabel.title='Modulni 3D sahnada ochish';}
      const partLabel = editPart ? button(p.name,()=>editPart(p.moduleId,p.id)) : el('strong','',p.name);
      if(editPart){partLabel.className='rp-module-link rp-part-link';partLabel.title='Detalni 3D sahnada tahrirlash';}
      return [p.code,el('span', 'rp-stacked', partLabel, moduleLabel), matName(materials, p.material),
        dimensions(p.w, p.h), n(p.t), edges || '—', n(p.edgeM)];
    }));
}
export function partsPanel(project, a, api) {
  const materials = materialMap(a);
  const moduleSelect = select([['', 'Barcha modullar'], ...project.modules.map(m => [m.id, m.name])], '');
  const matIds = [...new Set(a.parts.map(p => p.material))];
  const materialSelect = select([['', 'Barcha materiallar'], ...matIds.map(id => [id, matName(materials, id)])], '');
  const query = el('input', 'rp-input');
  Object.assign(query, { type: 'search', placeholder: 'Detal kodi yoki nomi…' });
  const result = el('div', '');
  const apply = () => {
    const term = query.value.trim().toLowerCase();
    const rows = a.parts.filter(p => (!moduleSelect.value || p.moduleId === moduleSelect.value) &&
      (!materialSelect.value || p.material === materialSelect.value) &&
      (!term || [p.code, p.name, p.moduleName, p.id].some(label => String(label).toLowerCase().includes(term))));
    result.replaceChildren(rows.length ? partsTable(rows, materials, api.select, api.editPart) : empty('Mos detal topilmadi.'));
  };
  moduleSelect.onchange = materialSelect.onchange = query.oninput = apply;
  apply();
  return [summary([['Detallar', a.parts.length], ['Maydon', n(a.totals.area) + ' m²'], ['Sof kromka', n(a.parts.reduce((s,p) => s + p.edgeM, 0)) + ' m']]),
    el('div', 'rp-controls', field('Modul', moduleSelect), field('Material', materialSelect), field('Qidiruv', query)),
    note('Zagotovka o‘lchamlari millimetrda. L1 va L2 uzun tomonlar bo‘ylab, B1 va B2 ko‘ndalang tomonlar bo‘ylab berilgan.'), result];
}
export function sheetCard(sheet, materials, partsById, settings, print = false) {
  const mat = materials.get(sheet.material);
  const used = sheet.items.reduce((sum, p) => sum + p.w * p.h, 0);
  const card = el('section', 'rp-sheet',
    el('div', 'rp-sheet-title', el('h3', 'rp-h3', sheet.number + '-list · ' + matName(materials, sheet.material)),
      el('span', 'rp-caption', 'Band ' + n(100 * used / (sheet.w * sheet.h)) + '%')),
    el('div', 'rp-figure rp-sheet-figure', sheetDrawing(sheet, settings.margin)),
    note([dimensions(sheet.w, sheet.h) + ' mm', sheet.items.length + ' detal',
      ...(sheet.offcutId ? ['Ombor qoldig‘i · '+(sheet.location||'Sex')] : []),
      mat?.grain ? 'Tola list uzunligi bo‘ylab' : 'Tolasiz material',
      ...(sheet.pricedByArea ? ['Smetada m² bo‘yicha'] : [])].join(' · ')));
  const rows = sheet.items.map((item, i) => {
    const p = partsById.get(item.partId);
    return [i + 1,item.code || p?.code || '',el('span', 'rp-stacked', el('strong', '', item.partName || p?.name), el('small', '', p?.moduleName || '')),
      n(item.x), n(item.y), dimensions(item.w, item.h), item.rotated ? '90°' : '0°'];
  });
  const grid = table(['№','Detal kodi', 'Detal', 'X', 'Y', 'W × H, mm', 'Burilish'], rows);
  if (print) card.append(grid);
  else card.append(el('details', 'rp-details', el('summary', '', 'Joylashuv koordinatalari (' + rows.length + ')'), grid));
  return card;
}
export function unplacedBlock(a, materials) {
  if (!a.unplaced?.length) return null;
  return el('div', 'rp-alert', el('strong', '', 'Listga sig‘magan detallar · ' + a.unplaced.length),
    table(['Detal kodi','Modul', 'Detal', 'Material', 'O‘lcham, mm'], a.unplaced.map(p => [p.code,p.moduleName, p.name, matName(materials, p.material), dimensions(p.w, p.h)])));
}
export function nestingPanel(project, a, api, state={}) {
  const settings = a.settings || project.settings;
  const mats = materialMap(a), partLookup = new Map(a.parts.map(p => [p.id, p]));
  const kerf = numeric(settings.kerf, 0, 20), margin = numeric(settings.margin, 0, 100);
  const alg = select([['maxrects','MaxRects'], ['guillotine','Guillotine']], settings.algorithm);
  const rotate = check('Tolasiz detalni 90° burish', settings.allowRotation);
  const width = numeric(settings.sheetW ?? '', 1, 20000), height = numeric(settings.sheetH ?? '', 1, 20000);
  for (const input of [width,height]) {input.required = false; input.placeholder = 'Katalog';}
  const form = el('form', 'rp-controls', field('Algoritm', alg), field('Arra izi, mm', kerf), field('Chet zaxirasi, mm', margin),
    field('List uzunligi, mm', width), field('List kengligi, mm', height), rotate);
  const apply = el('button', 'rp-btn', 'Qo‘llash');
  apply.type = 'submit';
  form.append(apply);
  form.onsubmit = event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    api.changeSettings({ kerf: kerf.valueAsNumber, margin: margin.valueAsNumber, algorithm: alg.value,
      allowRotation: rotate.querySelector('input').checked, sheetW: width.value === '' ? null : width.valueAsNumber,
      sheetH: height.value === '' ? null : height.valueAsNumber });
  };
  const main=el('div','rp-cut-main'),rail=el('div','rp-cut-rail'),buttons=[];
  const draw=index=>{
    const sheet=a.sheets[index];if(!sheet)return;
    state.sheetId=sheet.id;
    main.replaceChildren(sheetCard(sheet,mats,partLookup,settings));
    buttons.forEach((b,i)=>{b.classList.toggle('active',i===index);b.setAttribute('aria-pressed',String(i===index))});
  };
  a.sheets.forEach((sheet,index)=>{
    const thumb=button('',()=>draw(index));thumb.classList.add('rp-cut-thumb');thumb.setAttribute('aria-label',sheet.number+'-listni ochish');
    thumb.append(sheetDrawing(sheet,0),el('span','',sheet.number+' · '+dimensions(sheet.w,sheet.h)+' · '+sheet.items.length+' detal'));
    buttons.push(thumb);rail.append(thumb);
  });
  draw(Math.max(0,a.sheets.findIndex(s=>s.id===state.sheetId)));
  return [summary([['Listlar', a.sheets.length], ['Joylangan', a.sheets.reduce((s,b) => s + b.items.length, 0)], ['Qoldiq', n(a.totals.wastePct) + '%']]),
    el('div','rp-actions',button('Qoldiq plitalar ombori',api.inventory),button('Guillotine · rasmga mos kesish',()=>api.changeSettings({algorithm:'guillotine'}))),
    el('details', 'rp-details rp-formbox', el('summary', '', 'Kesish sozlamalari'), form),
    unplacedBlock(a, mats), a.sheets.length ? el('div','rp-cut-workspace',main,rail) : empty('Joylangan listlar yo‘q.')];
}
export function costRows(a) {
  const t = a.totals;
  return [['List materiallari', t.sheetMaterial], ['Stoleshnitsa (m²)', t.worktop], ['Oyna (m²)', t.glass], ['Furnitura', t.hardware],
    ['Buyurtma sarf materiallari', t.consumables], ['Kromka xizmati', t.edge], ['Raspil xizmati', t.cutting], ['Presadka xizmati', t.drilling], ['Ish haqi', t.labor],
    ['Yetkazib berish', t.delivery], ['Qo‘shimcha xarajat', t.extra], ['Ustama', t.markup], ['Jami', t.total]];
}
export const worktopHeaders = ['Stoleshnitsa materiali','Maydon (m²)','1 m² narxi (UZS)','Jami (UZS)'];
export function worktopCostRows(a) {
  const mats = materialMap(a);
  return a.worktopCosts.map(row => [matName(mats,row.material),row.area,row.price,row.total]);
}
export function worktopCostTable(a) {
  return table(worktopHeaders, worktopCostRows(a).map(([name,area,rate,total]) =>
    [name,formatArea(area),money(rate),money(total)]));
}
export const glassHeaders = ['Oyna turi','Maydon (m²)','1 m² narxi (UZS)','Jami (UZS)'];
export function glassCostRows(a) {
  const mats = materialMap(a);
  return a.glassCosts.map(row => [matName(mats,row.material),row.area,row.price,row.total]);
}
export function glassCostTable(a) {
  return table(glassHeaders,glassCostRows(a).map(([name,area,rate,total]) =>
    [name,formatArea(area),money(rate),money(total)]));
}
export const consumableHeaders = ['Sarf materiali', 'Miqdor (kg)', '1 kg narxi (UZS)', 'Jami (UZS)'];
export function consumableCostRows(a) {
  return a.consumables.map(item => [item.name,item.qty,item.price,item.total]);
}
export function consumableCostTable(a) {
  return table(consumableHeaders,consumableCostRows(a).map(([name,qty,price,total]) =>
    [name,n(qty),money(price),money(total)]));
}
function settingsForm(title, rows, onApply, extraFields=[]) {
  if (!rows.length) return null;
  const controls = rows.map(([id,label,value,maximum]) => [id, label, numeric(value ?? 0, 0, maximum ?? 1e9)]);
  const submit = el('button', 'rp-btn', 'Narxlarni qo‘llash');
  submit.type = 'submit';
  const form = el('form', 'rp-controls', extraFields, controls.map(([,l,c]) => field(l,c)), submit);
  form.onsubmit = event => {
    event.preventDefault();
    if (form.reportValidity()) onApply(Object.fromEntries(controls.map(([k,,input]) => [k,input.valueAsNumber])));
  };
  return el('details','rp-details rp-formbox',el('summary','',title),form);
}
export function estimatePanel(project, a, api) {
  const t = a.totals, settings = a.settings || project.settings, mats = materialMap(a);
  const used = new Map();
  for (const s of a.sheets) {
    if (s.pricedByArea||s.offcutId) continue;
    const row = used.get(s.material) || { qty: 0, price: s.price, total: 0 };
    row.qty++; row.total += s.price; used.set(s.material,row);
  }
  const rows = [...used].map(([id,v]) => [matName(mats,id),v.qty,'list',money(v.price),money(v.total)]);
  for(const s of a.sheets.filter(s=>s.offcutId))rows.push([matName(mats,s.material)+' · '+s.location,1,'qoldiq',money(0),money(0)]);
  rows.push(...a.hardware.map(h => [h.name,n(h.qty),h.unit,money(h.price),money(h.total)]));
  const laborBasis=select([['module','Modul bo‘yicha'],['area','Detal maydoni bo‘yicha']],settings.laborBasis || 'module');
  const rateRows = [['edgeWaste','Kromka zaxirasi, %',100],['labor','Ish haqi, so‘m/modul'],
    ['laborPerM2','Ish haqi, so‘m/m²'],['delivery','Yetkazib berish, so‘m'],['extra','Qo‘shimcha, so‘m'],['markup','Ustama, %',1000]];
  const matIds = [...new Set(a.parts.filter(p => p.role !== 'worktop' && p.role !== 'glass').map(p => p.material))];
  return [summary([['Buyurtma qiymati',money(t.total)],['Tannarx',money(t.total - t.markup)],['Ustama',money(t.markup)]]),
    note('Xarid uchun '+a.sheets.filter(s=>!s.pricedByArea&&!s.offcutId).length+' ta yangi list · ombordan '+a.sheets.filter(s=>s.offcutId).length+' ta qoldiq.'),
    a.unplaced.length ? note('Listga sig‘magan detallar bor. Ularni Raskroy bo‘limida tekshiring.') : null,
    settingsForm('Xarajat va ustama sozlamalari', rateRows.map(([k,label,max]) => [k,label,settings[k],max]),
      patch => api.changeSettings({...patch,laborBasis:laborBasis.value}),[field('Ish haqini hisoblash',laborBasis)]),
    settingsForm('List narxlari · so‘m / list',matIds.map(id => [id,matName(mats,id),settings.materialPrices?.[id] ?? mats.get(id)?.price]),
      v => api.changeSettings({materialPrices:{...settings.materialPrices,...v}})),
    settingsForm('MIROS raspil · so‘m / list', [...new Map(a.cuttingRows.map(row=>[row.material,[row.material,matName(mats,row.material),row.rate]]))].values(),
      v => api.changeSettings({cuttingPrices:{...settings.cuttingPrices,...v}})),
    settingsForm('MIROS kromka · so‘m / metr',a.edgeRows.map(row=>[row.key,row.label,row.rate]),
      v => api.changeSettings({edgeServicePrices:{...settings.edgeServicePrices,...v}})),
    settingsForm('MIROS presadka · so‘m / teshik',a.drillingRows.map(row=>[row.key,row.label,row.rate]),
      v => api.changeSettings({drillingPrices:{...settings.drillingPrices,...v}})),
    settingsForm('Stoleshnitsa narxlari · so‘m / m²',a.worktopCosts.map(row => [row.material,matName(mats,row.material),row.price]),
      v => api.changeSettings({worktopPrices:{...settings.worktopPrices,...v}})),
    settingsForm('Oyna narxlari · so‘m / m²',a.glassCosts.map(row => [row.material,matName(mats,row.material),row.price]),
      v => api.changeSettings({glassPrices:{...settings.glassPrices,...v}})),
    settingsForm('Furnitura narxlari · so‘m / birlik',a.hardware.map(h => [h.id,h.name,h.price]),
      v => api.changeSettings({hardwarePrices:{...settings.hardwarePrices,...v}})),
    section('Xarajatlar',table(['Xarajat','Qiymat'],costRows(a).map(([k,v]) => [k,money(v)]))),
    a.cuttingRows.length ? section('Raspil',table(['Material','List №','Narx'],a.cuttingRows.map(row=>[matName(mats,row.material),row.number,money(row.rate)]))) : null,
    a.edgeRows.length ? section('Kromka xizmati',table(['Turi','Metr (zaxira bilan)','1 m narxi','Jami'],a.edgeRows.map(row=>[row.label,n(row.meters),money(row.rate),money(row.total)]))) : null,
    a.drillingRows.length ? section('Presadka',table(['Turi','Teshiklar','1 dona narxi','Jami'],a.drillingRows.map(row=>[row.label,row.qty,money(row.rate),money(row.total)]))) : null,
    note('MIROS Wood Works praysi · 08.09.2026. Standart raspil, tekis Huali kromka va teshik narxlari qo‘llandi. Murakkab kesimlar va shoshilinch tariflar uchun narxlarni qo‘lda moslang.'),
    a.worktopCosts.length ? section('Stoleshnitsa',worktopCostTable(a),
      note('Maydon zagotovkaning uzunligi × chuqurligi bo‘yicha hisoblanadi. Moyka va plita kesimlari uchun ajratilgan joy ham material sarfiga kiradi.')) : null,
    a.glassCosts.length ? section('Oyna',glassCostTable(a),
      a.glassCosts.some(row => settings.glassPrices?.[row.material] == null)
        ? note('Aluframe tarifi kiritilmagan oyna turlari uchun Mebel 3D katalogidagi list narxidan hisoblangan taxminiy m² narxi qo‘llanadi.')
        : null) : null,
    a.consumables.length ? section('Buyurtma sarf materiallari',consumableCostTable(a),
      note('Har bir sarf materialidan buyurtmaga 1 kg hisoblanadi.')) : null,
    section('Material va furnitura',rows.length ? table(['Nomi','Miqdor','Birlik','Narxi','Summa'],rows) : empty('Material sarfi yo‘q.'))];
}

