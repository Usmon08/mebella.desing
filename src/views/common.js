import {tr} from '../i18n/language.js'
const numericFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
const priceFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });
export const n = value => numericFormat.format(Number(value) || 0);
const areaFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 6 });
export const formatArea = value => areaFormat.format(Number(value) || 0);
export const money = value => priceFormat.format(Number(value) || 0) + ' so‘m';
export const dimensions = (...values) => values.map(n).join(' × ');
export function el(tag, className, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  for (const child of children.flat()) if (child !== null && child !== undefined) node.append(child);
  return node;
}
export function button(label, action, primary = false) {
  const node = el('button', 'rp-btn' + (primary ? ' rp-primary' : ''), tr(label));
  node.type = 'button';
  node.addEventListener('click', action);
  return node;
}
export function section(title, ...children) {
  return el('section', 'rp-section', el('h3', 'rp-h3', tr(title)), ...children);
}
export function summary(items) {
  return el('div', 'rp-metrics', items.map(([label, value]) =>
    el('div', 'rp-metric', el('span', '', tr(label)), el('strong', '', value))));
}
export function table(headings, rows) {
  const grid = el('table', 'rp-table',
    el('thead', '', el('tr', '', headings.map(h => el('th', '', tr(h))))),
    el('tbody', '', rows.map(row => el('tr', '', row.map(c => el('td', '', c))))));
  return el('div', 'rp-scroll', grid);
}
export function field(label, control) {
  return el('label', 'rp-field', el('span', '', tr(label)), control);
}
export function select(choices, value, change) {
  const input = el('select', 'rp-input', choices.map(([id, name]) => {
    const option = el('option', '', name);
    option.value = id;
    return option;
  }));
  input.value = value;
  if (change) input.addEventListener('change', () => change(input.value));
  return input;
}
export function numeric(value, min, max, step = 'any') {
  const input = el('input', 'rp-input');
  Object.assign(input, { type: 'number', value, min, max, step, required: true });
  return input;
}
export function check(label, checked, change) {
  const input = el('input', '');
  Object.assign(input, { type: 'checkbox', checked });
  if (change) input.addEventListener('change', () => change(input.checked));
  return el('label', 'rp-check', input, tr(label));
}
export function empty(label) { return el('p', 'rp-empty', tr(label)); }
export function note(label) { return el('p', 'rp-note', tr(label)); }
export const materialMap = analysis => new Map((analysis.materials || []).map(m => [m.id, m]));
export const matName = (lookup, id) => lookup.get(id)?.name || id;
export function safeName(value) {
  return String(value || 'loyiha').replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').replace(/[. ]+$/g, '').slice(0, 75) || 'loyiha';
}
export function saveButton(label, api, filename, content, primary = false) {
  const btn = button(label, async () => {
    btn.disabled = true;
    try {
      const full = filename();
      const dot = full.lastIndexOf('.');
      const name = dot > 0 ? full.slice(0,dot).slice(0,110) + full.slice(dot) : full.slice(0,110);
      await api.saveFile(name, await content());
    } catch (error) {
      const line = el('p', 'rp-alert', 'Fayl saqlanmadi. ' + String(error?.message || error));
      line.setAttribute('role', 'alert');
      btn.parentElement?.after(line);
    } finally { btn.disabled = false; }
  }, primary);
  return btn;
}
