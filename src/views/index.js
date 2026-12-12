import {holesByPart} from '../core/partQr.js';
import {partLabel,replacementCard} from './productionPrint.js';
import {assemblyCard} from './assemblyCard.js';
import { el, n, money, dimensions, section, summary, table, field, select, empty, note, button, materialMap, matName, safeName, saveButton } from './common.js';
import { partsTable, partsPanel, sheetCard, unplacedBlock, nestingPanel, estimatePanel, costRows, worktopHeaders, worktopCostRows, worktopCostTable, consumableHeaders, consumableCostRows, consumableCostTable } from './tables.js';
import { drillingDrawing, svgText } from './drawings.js';
import {drillEditor,deleteDrill,resetDrills} from './drillEditor.js';
import { gibRows, compactRows, gibHeaders, compactHeaders, gibCSV, csvText, partDXF } from './exports.js';
import { worktopPanel } from './worktop.js';
import { estimateXlsx, productionZip } from './archive.js';

const titles = {parts:'Detallar va kromka',drilling:'Presadka chizmalari',nesting:'Raskroy xaritalari',estimate:'Buyurtma smetasi',giblab:'GibLab eksporti',worktop:'Stoleshnitsa'};
const stateByContainer = new WeakMap();

function paperHeader(project,title) {
  return el('header','rp-paper-head',el('span','','MEBEL3D PRO'),el('h1','',project.name),el('p','',title));
}
function attachPrintReport(paper) {
  document.getElementById('report-print')?.remove();
  paper.id = 'report-print';
  document.body.append(paper);
  return paper;
}
function stage(project,title,content) {
  return attachPrintReport(el('article','rp-print',paperHeader(project,title),content));
}
export function stageAssemblyCards(project,analysis,modules) {
  const cards=modules.map((module,index)=>{
    const position=modules.length>1?' · '+(index+1)+' / '+modules.length:'';
    return el('section','rp-assembly-card',el('div','rp-assembly-content',
      paperHeader(project,'Yig‘ish kartasi · '+module.name+position),
      assemblyCard(project,analysis,module)));
  });
  const paper=attachPrintReport(el('article','rp-print rp-assembly rp-assembly-sizing',cards));
  try {
    // Measure at the printable A4 width with the same typography as the PDF.
    const page=cards[0].getBoundingClientRect();
    for(const card of cards) {
      const content=card.firstElementChild;
      const {width,height}=content.getBoundingClientRect();
      const scale=Math.min(1,(page.height-2)/height);
      card.style.setProperty('--card-scale',String(scale));
      card.style.setProperty('--card-left',Math.max(0,(page.width-width*scale)/(2*scale))+'px');
    }
  }catch(error){
    paper.remove();
    throw error;
  }finally{
    paper.classList.remove('rp-assembly-sizing');
  }
  return paper;
}
export function stagePartLabels(project,analysis,parts) {
  const materials=materialMap(analysis), drilling=holesByPart(analysis.holes);
  return stage(project,'Detal etiketkalari',el('div','rp-tag-grid',
    parts.map(part=>partLabel(part,materials,project.name,drilling.get(part.id)))));
}
export function stageReplacementCard(project,analysis,part) {
  return stage(project,'Detalni qayta ishlab chiqarish · '+part.code,replacementCard(project,analysis,part));
}
export function stageProjectPrint(project, a) {
  const mats = materialMap(a), partLookup = new Map(a.parts.map(p => [p.id,p]));
  const content = [summary([['Modullar',project.modules.length],['Detallar',a.parts.length],['Listlar',a.sheets.length],['Jami',money(a.totals.total)]]),
    section('Smeta',table(['Xarajat','Qiymat'],costRows(a).map(([label,v]) => [label,money(v)])))];
  const warnings = unplacedBlock(a,mats);
  if (a.worktopCosts.length) content.push(section('Stoleshnitsa',worktopCostTable(a)));
  if (a.consumables.length) content.push(section('Buyurtma sarf materiallari',consumableCostTable(a)));
  if (warnings) content.push(warnings);
  if (a.hardware.length) content.push(section('Furnitura',table(['Nomi','Miqdor','Birlik','Birlik narxi','Summa'],
    a.hardware.map(h => [h.name,n(h.qty),h.unit,money(h.price),money(h.total)]))));
  if (a.parts.length) content.push(section('Detallar va kromka · mm',partsTable(a.parts,mats)));
  for (const sheet of a.sheets) content.push(sheetCard(sheet,mats,partLookup,a.settings || project.settings,true));
  return stage(project,'Ishlab chiqarish hisoboti',content);
}
function printButton(label, project, api, content) {
  const btn = button(label,() => {
    content();
    return api.print();
  });
  btn.dataset.printReport = 'true';
  return btn;
}
function drillingPanel(project,a,api,state) {
  if (!a.parts.length) return [empty('Presadka chizmasi uchun loyihaga modul qo‘shing.')];
  const byPart = new Map();
  for (const hole of a.holes) {
    if (!byPart.has(hole.partId)) byPart.set(hole.partId,[]);
    byPart.get(hole.partId).push(hole);
  }
  const selected = a.parts.find(p => p.id === state.part) || a.parts.find(p => byPart.has(p.id)) || a.parts[0];
  const picker = select(a.parts.map(p => [p.id,p.code+' · '+p.moduleName + ' / ' + p.name + ' ('+(byPart.get(p.id)?.length || 0)+')']),selected.id);
  const scale = select([['1','1:1'],['0.5','1:2'],['0.25','1:4'],['0.1','1:10']],state.drillScale || '1',v => state.drillScale = v);
  const area = el('div','');
  const openEditor=id=>{
    state.drillEditing=id;
    draw();
    const form=area.querySelector('form');
    form?.scrollIntoView({block:'start',behavior:'instant'});
    form?.querySelector('input')?.focus({preventScroll:true});
  };
  const draw = () => {
    state.part = picker.value;
    const part = a.parts.find(p => p.id === picker.value) || selected;
    const holes = byPart.get(part.id) || [];
    const mod=project.modules.find(m=>m.id===part.moduleId);
    const finish=()=>{state.drillEditing=null;draw();};
    const validType = type => ({confirmat:'Konfirmat',dowel:'Shkant',hinge:'Petlya',shelf:'Raf tutqichi',runner:'Rels',handle:'Ruchka'}[type] || type);
    const figure = section(part.code+' · '+part.moduleName + ' / ' + part.name,
      el('div','rp-figure rp-drill-figure',drillingDrawing(part,holes)),
      note('0,0 chap pastki burchakda. X o‘ngga, Y yuqoriga o‘sadi. Qirra teshiklarida X/Y — kirish nuqtasi: X=0 chap, X=eni o‘ng qirra. Teshik o‘qi qalinlikning yarmida ('+n(part.t/2)+' mm). Punktir chuqurlikni, strelka teshish yo‘nalishini bildiradi. Barcha o‘lchamlar mm.'));
    const schedule = section('Teshik koordinatalari', holes.length ? table(['№','Teshik','Yuza','X','Y','Ø','Chuqurlik',...(api.updateModule?['Tahrir']:[])],
      holes.map((h,i) => [i+1,h.label || validType(h.type),h.face,n(h.x),n(h.y),n(h.diameter),typeof h.depth === 'number' ? n(h.depth) : h.depth,
        ...(api.updateModule?[el('div','rp-actions',button('Tahrirlash',()=>openEditor(h.id)),button('O‘chirish',()=>{deleteDrill(mod,h,api);state.drillEditing=null;}))]:[])])) :
      empty('Bu detalda presadka teshiklari yo‘q.'));
    const stem = part.code+'_presadka';
    const tools = el('div','rp-actions',
      saveButton('SVG yuklash',api,() => stem+'.svg',() => svgText(drillingDrawing(part,holes,Number(scale.value)))),
      saveButton('DXF yuklash',api,() => stem+'.dxf',() => partDXF(part,holes)),
      printButton('Chizmani A4 bosish',project,api,() => stage(project,'Presadka · '+part.name,[figure.cloneNode(true),schedule.cloneNode(true)])));
    if (api.select) tools.append(button('Modulni 3D sahnada ochish',() => api.select(part.moduleId)));
    if(api.updateModule)tools.append(button('Teshik qo‘shish',()=>openEditor('new'),true),button('Avtomatik presadkaga qaytarish',()=>{resetDrills(mod,part,api);state.drillEditing=null;}));
    const editing=holes.find(h=>h.id===state.drillEditing);
    area.replaceChildren(summary([['Zagotovka',dimensions(part.w,part.h,part.t)+' mm'],['Teshiklar',holes.length]]),tools,
      ...(api.updateModule&&(editing||state.drillEditing==='new')?[drillEditor(part,editing,mod,api,finish)]:[]),figure,schedule);
  };
  picker.onchange = ()=>{state.drillEditing=null;draw();};
  draw();
  return [el('div','rp-controls',field('Detal',picker),field('SVG masshtabi',scale)),area];
}
function gibPanel(project,a,api,state) {
  const materials = materialMap(a);
  const rows = gibRows(a.parts,materials);
  const matPick = select([['','Barcha materiallar'],...[...new Set(a.parts.map(p => p.material))].map(id => [id,matName(materials,id)])],state.gibMaterial || '');
  const sep = select([[';','Nuqtali vergul (;)'],[',','Vergul (,)'],['\t','Tabulyatsiya']],state.gibSep || ';');
  const layout = select([['full','Kod va material · 11 ustun'],['compact','Ixcham · 9 ustun']],state.gibLayout || 'full');
  const content = el('div','');
  const update = () => {
    Object.assign(state,{gibMaterial:matPick.value,gibSep:sep.value,gibLayout:layout.value});
    const compact = layout.value === 'compact';
    const subset = rows.filter((row,i) => !matPick.value || a.parts[i].material === matPick.value);
    const exportBtn = saveButton('GibLab CSV yuklash',api,() => safeName(project.name)+'_giblab.csv',() => gibCSV(subset,sep.value,compact),true);
    exportBtn.disabled = subset.length === 0;
    const display = compact ? compactRows(subset) : subset;
    content.replaceChildren(el('div','rp-actions',exportBtn,el('span','rp-caption',n(subset.length)+' qator · UTF-8 BOM')),
      note('Har qator bitta zagotovka. Tola bo‘ylama yo‘nalishda beriladi. Kromka qalinligi millimetrda, 0 — qoplamasiz tomon.'),
      ...(a.parts.some(part=>part.outlineEdgeKeys)
        ? [note('L-shaklli detallarning ichki qirralari Excel faylidagi Detallar varag‘ida I1 va I2 ustunlarida ko‘rsatiladi.')] : []),
      subset.length ? table(compact ? compactHeaders : gibHeaders,display) : empty('Eksport uchun detallar yo‘q.'));
  };
  matPick.onchange = sep.onchange = layout.onchange = update;
  update();
  return [el('div','rp-controls',field('Import shabloni',layout),field('Ajratgich',sep),field('Material',matPick)),content];
}
export function renderReport(container,mode,project,analysis,api) {
  const a = analysis;
  const state = stateByContainer.get(container) || {};
  stateByContainer.set(container,state);
  const printCurrent = producer => printButton('Chizmani A4 bosish',project,api,() => stage(project,titles[mode],producer()));
  const modes = {
    parts: () => partsPanel(project,a,api),
    drilling: () => drillingPanel(project,a,api,state),
    nesting: () => nestingPanel(project,a,api),
    estimate: () => estimatePanel(project,a,api),
    giblab: () => gibPanel(project,a,api,state),
    worktop: () => worktopPanel(project,a,api,printCurrent)
  };
  const actions = el('div','rp-actions');
  if (['parts','estimate','nesting'].includes(mode)) {
    actions.append(printButton('A4 loyiha hisoboti',project,api,() => stageProjectPrint(project,a)));
    actions.append(printButton('Joriy hisobotni bosish',project,api,() => {
      if (mode === 'nesting') {
        const mats=materialMap(a), byId=new Map(a.parts.map(p => [p.id,p]));
        return stage(project,titles[mode],[unplacedBlock(a,mats),...a.sheets.map(s=>sheetCard(s,mats,byId,a.settings||project.settings,true))].filter(Boolean));
      }
      const current=container.querySelector('.rp-report-body').cloneNode(true);
      current.querySelectorAll('.rp-controls,.rp-actions,.rp-formbox').forEach(node=>node.remove());
      current.querySelectorAll('.rp-module-link').forEach(node=>node.replaceWith(el('small','',node.textContent)));
      return stage(project,titles[mode],[current]);
    }));
  }
  if (mode === 'estimate') {
    actions.append(saveButton('Excel yuklash',api,() => safeName(project.name)+'_smeta.xlsx',() => estimateXlsx(project,a),true),
      saveButton('Ishlab chiqarish ZIP',api,() => safeName(project.name)+'_ishlab-chiqarish.zip',() => productionZip(project,a)));
    actions.append(saveButton('CSV yuklash',api,() => safeName(project.name)+'_smeta.csv',
      () => csvText([['Xarajat','Qiymat (UZS)'],...costRows(a),[],worktopHeaders,...worktopCostRows(a),
        [],['Furnitura','Miqdor','Birlik','Narxi (UZS)','Summa (UZS)'],
        ...a.hardware.map(h => [h.name,h.qty,h.unit,h.price,h.total]),
        [],consumableHeaders,...consumableCostRows(a)])));
  }
  const content = (modes[mode] || modes.parts)().filter(Boolean);
  container.replaceChildren(el('article','rp-root',
    el('header','rp-head',el('div','',el('div','rp-project',project.name),el('h2','rp-title',titles[mode] || titles.parts)),actions),el('div','rp-report-body',content)));
}
