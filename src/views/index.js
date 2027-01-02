import {tr} from '../i18n/language.js'
import {gibProject} from './gibProject.js';
import {holesByPart} from '../core/partQr.js';
import {partLabel,replacementCard} from './productionPrint.js';
import {assemblyCard} from './assemblyCard.js';
import { el, n, money, dimensions, section, summary, table, field, select, empty, note, button, materialMap, matName, safeName, saveButton } from './common.js';
import { partsTable, partsPanel, sheetCard, unplacedBlock, nestingPanel, estimatePanel, costRows, worktopHeaders, worktopCostRows, worktopCostTable, glassCostTable, consumableHeaders, consumableCostRows, consumableCostTable, drillingCostReport, drillingCostSettings, drillingCostExport } from './tables.js';
import { drillingDrawing, mountingDrawing, svgText } from './drawings.js';
import {installationPoints,utilityTypes} from '../core/installationPlan.js';
import {drillEditor,deleteDrill,resetDrills} from './drillEditor.js';
import {drillSurfaces,surfaceById,holesOnSurface,isEdgeSurface} from '../core/drillSurfaces.js';
import { gibRows, compactRows, gibHeaders, compactHeaders, gibCSV, csvText, partDXF } from './exports.js';
import { worktopPanel } from './worktop.js';
import { estimateXlsx, productionZip, drillingCostXlsx } from './archive.js';

const titles = {parts:'Detallar va kromka',drilling:'Presadka chizmalari',nesting:'Raskroy xaritalari',estimate:'Buyurtma smetasi',giblab:'GibLab eksporti',worktop:'Stoleshnitsa'};
const stateByContainer = new WeakMap();

function paperHeader(project,title) {
  return el('header','rp-paper-head',el('span','','MEBEL3D PRO'),el('h1','',project.name),el('p','',tr(title)));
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
export function stageMountingPlan(project){
  const room=project.room||project.settings?.room||{w:6000,h:2800,d:4000};
  const points=installationPoints(project,room);
  const paper=stage(project,'Montaj chizmasi',[
    note('Xona eni × chuqurligi × balandligi · '+dimensions(room.w,room.d,room.h)+' mm'),
    mountingDrawing(project,room,points),
    note('Devor boshidan masofa A va D da chapdan, B va C da orqa devordan olinadi. Balandlik tayyor poldan o‘lchanadi.'),
    points.length?table(['№','Montaj nuqtasi','Devor','Devordagi masofa (mm)','Poldan (mm)','X / Z (mm)'],
      points.map((p,i)=>[String(i+1),utilityTypes[p.type]||p.name||'Nuqta',p.wall||'—',p.wall?n(p.offset):'—',n(p.y),n(p.x)+' / '+n(p.z)])):
      note('Montaj nuqtalari kiritilmagan.')
  ]);
  paper.classList.add('rp-mounting');
  return paper;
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
export function stagePartLabels(project,analysis,parts,guideLink) {
  const materials=materialMap(analysis), drilling=holesByPart(analysis.holes);
  return stage(project,'Detal etiketkalari',el('div','rp-tag-grid',
    parts.map(part=>partLabel(part,materials,project.name,drilling.get(part.id),guideLink?.(part)))));
}
export function stageReplacementCard(project,analysis,part) {
  return stage(project,'Detalni qayta ishlab chiqarish · '+part.code,replacementCard(project,analysis,part));
}
export function stageProjectPrint(project, a) {
  const mats = materialMap(a), partLookup = new Map(a.parts.map(p => [p.id,p]));
  const content = [summary([['Modullar',project.modules.length],['Detallar',a.parts.length],['Listlar',a.sheets.length],['Jami',money(a.totals.total)]]),
    section('Smeta',table(['Xarajat','Qiymat'],costRows(a).map(([label,v]) => [label,money(v)]))),note('Presadka xizmati alohida hisoblanadi, buyurtma narxiga kirmaydi.')];
  const warnings = unplacedBlock(a,mats);
  if (a.worktopCosts.length) content.push(section('Stoleshnitsa',worktopCostTable(a)));
  if (a.glassCosts.length) content.push(section('Oyna',glassCostTable(a)));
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
  const rates=(a.settings||project.settings)?.drillingPrices;
  const withDowels=a.settings?.useDowels!==false;
  const hingePattern=select([['generic','Umumiy andoza'],['blum-clip','Blum CLIP top BLUMOTION · 45 × 9,5'],['hettich-sensys','Hettich Sensys TH · 52 × 5,5']],a.settings?.hingePattern||'generic',v=>api.changeSettings({hingePattern:v}));
  const dowelButtons=[[true,'Shkant bilan'],[false,'Shkantsiz']].map(([enabled,label])=>{
    const control=button(label,()=>{if(withDowels!==enabled)api.changeSettings({useDowels:enabled});});
    control.setAttribute('aria-pressed',String(withDowels===enabled));
    return control;
  });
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
    const allHoles=byPart.get(part.id)||[];
    const surface=surfaceById(state.drillSurface).id;
    const holes=holesOnSurface(allHoles,surface);
    const surfaceName=tr(surfaceById(surface).label);
    const surfaceTabs=el('div','rp-drill-surfaces');
    surfaceTabs.setAttribute('role','group');surfaceTabs.setAttribute('aria-label',tr('Presadka yuzasi'));
    for(const item of drillSurfaces){
      const control=button(item.label,()=>{state.drillSurface=item.id;state.drillEditing=null;draw();});
      control.setAttribute('aria-pressed',String(item.id===surface));control.dataset.surface=item.id;
      control.append(el('small','',String(holesOnSurface(allHoles,item.id).length)));
      surfaceTabs.append(control);
    }
    const mod=project.modules.find(m=>m.id===part.moduleId);
    const finish=()=>{state.drillEditing=null;draw();};
    const validType = type => ({confirmat:'Konfirmat',dowel:'Shkant',hinge:'Petlya',shelf:'Raf tutqichi',runner:'Rels',handle:'Ruchka'}[type] || type);
    const figure = section(part.code+' · '+part.moduleName+' / '+part.name+' · '+surfaceName,
      el('div','rp-figure rp-drill-figure',drillingDrawing(part,allHoles,1,surface)),
      note(isEdgeSurface(surface)?`Qirra ${n(part.t)} mm · teshik markazi ${n(part.t/2)} mm. Jadvaldagi X/Y — asl detal koordinatalari, chuqurlik qirradan ichkariga.`:
        surface==='back'?'Orqa yuza: X o‘ngdan chapga, Y pastdan yuqoriga. Jadval va eksportda old yuzaning asl X/Y koordinatalari saqlanadi.':
        '0,0 chap pastki burchakda. X o‘ngga, Y yuqoriga o‘sadi. Qirra teshiklarida X/Y — kirish nuqtasi. Teshik o‘qi qalinlikning yarmida ('+n(part.t/2)+' mm). Barcha o‘lchamlar mm.')); 
    const schedule = section('Teshik koordinatalari', holes.length ? table(['№','Teshik','Yuza','X','Y','Ø','Chuqurlik',...(api.updateModule?['Tahrir']:[])],
      holes.map((h,i) => [i+1,h.label || validType(h.type),tr(h.face==='Tashqi yuza'?'Orqa yuza · tashqi':h.face==='Ichki yuza'?'Old yuza · ichki':h.face),n(h.x),n(h.y),n(h.diameter),typeof h.depth === 'number' ? n(h.depth) : h.depth,
        ...(api.updateModule?[el('div','rp-actions',button('Tahrirlash',()=>openEditor(h.id)),button('O‘chirish',()=>{deleteDrill(mod,h,api);state.drillEditing=null;}))]:[])])) :
      empty('Bu detalda presadka teshiklari yo‘q.'));
    schedule.classList.add('rp-drill-schedule');
    const stem = part.code+'_presadka';
    const viewStem=surface==='all'?stem:stem+'_'+surface;
    const tools = el('div','rp-actions',
      saveButton('SVG yuklash',api,() => viewStem+'.svg',() => svgText(drillingDrawing(part,allHoles,Number(scale.value),surface))),
      saveButton('DXF · barcha yuzalar',api,() => stem+'.dxf',() => partDXF(part,allHoles)),
      printButton('Chizmani A4 bosish',project,api,() => stage(project,'Presadka · '+part.name+' · '+surfaceName,[figure.cloneNode(true),schedule.cloneNode(true)])));
    if (api.select) tools.append(button('Modulni 3D sahnada ochish',() => api.select(part.moduleId)));
    if(api.updateModule){tools.append(button('Teshik qo‘shish',()=>openEditor('new'),true));if(surface==='all')tools.append(button('Avtomatik presadkaga qaytarish',()=>{resetDrills(mod,part,api);state.drillEditing=null;}));}
    const editing=holes.find(h=>h.id===state.drillEditing);
    area.replaceChildren(summary([['Zagotovka',dimensions(part.w,part.h,part.t)+' mm'],['Teshiklar',`${holes.length} / ${allHoles.length}`],['Detal presadkasi · alohida',money(drillingCostExport(allHoles,rates).at(-1)[3])]]),surfaceTabs,tools,
      ...(api.updateModule&&(editing||state.drillEditing==='new')?[drillEditor(part,editing,mod,api,finish,surface)]:[]),figure,schedule);
  };
  picker.onchange = ()=>{state.drillEditing=null;draw();};
  draw();
  const costPanel=el('details','rp-details rp-formbox',el('summary','','Presadka hisob-kitobi · '+money(a.totals.drilling)+' (alohida)'),
    drillingCostReport(a.holes,rates,'Butun loyiha · presadka hisobi'),
    drillingCostSettings(a,project,api),el('div','rp-actions',
      saveButton('Presadka hisobi Excel',api,()=>safeName(project.name)+'_presadka-hisob.xlsx',()=>drillingCostXlsx(project,a),true),
      saveButton('Presadka hisobi CSV',api,()=>safeName(project.name)+'_presadka-hisob.csv',()=>csvText(drillingCostExport(a.holes,rates))),
      printButton('Presadka hisobini A4 bosish',project,api,()=>stage(project,'Presadka · alohida hisob-kitob',[drillingCostReport(a.holes,rates)]))));
  costPanel.open=Boolean(state.drillingCostOpen);
  costPanel.ontoggle=()=>{state.drillingCostOpen=costPanel.open;};
  return [costPanel,
    el('div','rp-controls',field('Detal',picker),field('Petlya presadka andozasi',hingePattern),field('SVG masshtabi',scale),
    el('div','rp-dowel-toggle',el('span','','Shkant'),el('div','rp-actions',dowelButtons))),area];
}
function gibPanel(project,a,api,state) {
  const materials=materialMap(a),picker=select([['','Barcha materiallar'],...[...new Set(a.parts.map(p=>p.material))].map(id=>[id,matName(materials,id)])],state.gibMaterial||'');
  const content=el('div','');
  const update=()=>{
    state.gibMaterial=picker.value;
    const parts=a.parts.filter(p=>!picker.value||p.material===picker.value),rows=gibRows(parts,materials);
    const download=saveButton('GibLab .project yuklash',api,()=>safeName(project.name)+'_giblab.project',()=>gibProject(project,a,picker.value),true);
    download.disabled=!parts.length;
    content.replaceChildren(el('div','rp-actions',download,el('span','rp-caption',parts.length+' detal · XML .project')),
      note('GibLab loyiha fayli: detallar, materiallar, list va Stanok rejimidagi mavjud qoldiqlar, trim, tola, arra izi va kromka. GibLab o‘z optimizatorida qayta hisoblaydi; MEBELLA xaritasining aynan o‘zi emas.'),
      ...(parts.some(p=>p.outlineEdgeKeys)?[note('L-shaklli detallar tashqi to‘rtburchak zagotovka bilan eksport qilinadi. Kontur va ichki ishlovlar ishlab chiqarish ZIPidagi DXFda saqlanadi.')]:[]),
      parts.length?table(gibHeaders,rows):empty('Eksport uchun detallar yo‘q.'));
  };
  picker.onchange=update;update();return [el('div','rp-controls',field('Material',picker)),content];
}
export function focusReportPart(container,partId){
  if(!container||!partId)return;
  const state=stateByContainer.get(container)||{};
  state.part=partId;state.drillEditing=null;
  stateByContainer.set(container,state);
}

export function renderReport(container,mode,project,analysis,api) {
  const a = analysis;
  const state = stateByContainer.get(container) || {};
  stateByContainer.set(container,state);
  const printCurrent = producer => printButton('Chizmani A4 bosish',project,api,() => stage(project,tr(titles[mode]),producer()));
  const modes = {
    parts: () => partsPanel(project,a,api),
    drilling: () => drillingPanel(project,a,api,state),
    nesting: () => nestingPanel(project,a,api,state),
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
        return stage(project,tr(titles[mode]),[unplacedBlock(a,mats),...a.sheets.map(s=>sheetCard(s,mats,byId,a.settings||project.settings,true))].filter(Boolean));
      }
      const current=container.querySelector('.rp-report-body').cloneNode(true);
      current.querySelectorAll('.rp-controls,.rp-actions,.rp-formbox').forEach(node=>node.remove());
      current.querySelectorAll('.rp-module-link').forEach(node=>node.replaceWith(el('small','',node.textContent)));
      return stage(project,tr(titles[mode]),[current]);
    }));
  }
  if (mode === 'estimate') {
    if(api.compareFacades)actions.append(button('Fasad narxlarini solishtirish',api.compareFacades));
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
    el('header','rp-head',el('div','',el('div','rp-project',project.name),el('h2','rp-title',tr(titles[mode]) || titles.parts)),actions),el('div','rp-report-body',content)));
}

