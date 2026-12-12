import { computeCountertopCutouts, calculateLShapedCountertop } from '../core/index.js';
import { el, n, formatArea, dimensions, numeric, select, check, field, table, note, section, saveButton, safeName, summary } from './common.js';
import { worktopDrawing, lDrawing, svgText } from './drawings.js';
import { worktopDXF, lDXF } from './exports.js';

const baseConfig = {shape:'straight',moduleId:'',partId:'',topL:2400,topD:600,thick:38,sinkW:500,sinkD:400,sinkX:550,
  sinkEnabled:true,hobW:560,hobD:490,hobX:1650,hobEnabled:true,lenB:1800,depB:600,jointMode:'straight_90'};

export function worktopPanel(project, analysis, api, printDrawing) {
  const stored = project.settings?.worktop || {};
  const tops = analysis.parts.filter(p => p.role === 'worktop');
  const modules = new Map(project.modules.map(m => [m.id,m]));
  const draft = {...baseConfig,...stored};
  function useTop(p, resetCuts) {
    Object.assign(draft,{moduleId:p?.moduleId || '',partId:p?.id || ''});
    if (!p) return;
    Object.assign(draft,{topL:p.w,topD:p.h,thick:p.t});
    if (!resetCuts) return;
    for (const [index,key] of ['sink','hob'].entries()) {
      const cut=p.cutouts?.find(c => c.kind===key);
      draft[key+'Enabled']=!!cut;
      draft[key+'X']=cut ? cut.x+cut.w/2 : Math.round(p.w*(index ? .68 : .32));
      if(cut){draft[key+'W']=cut.w;draft[key+'D']=cut.h;}
    }
  }
  const linked = (draft.partId ? tops.find(p => p.id === draft.partId):tops.find(p => p.moduleId === draft.moduleId));
  if (linked) useTop(linked,false);
  else if (!Object.keys(stored).length && tops.length) useTop(tops[0],true);
  else useTop(null,false);
  let exportScale = 1;
  const formHost = el('div',''), preview = el('div','rp-work-preview');
  const controls = el('div','rp-controls');
  const shape = select([['straight','To‘g‘ri · moyka / plita'],['l','L-shaklli ulanma']],draft.shape, value => {
    draft.shape = value;
    if (value === 'l') useTop(null,false);
    buildForm();
  });
  const scale = select([['1','1:1'],['0.5','1:2'],['0.25','1:4'],['0.1','1:10']], String(exportScale), value => {
    exportScale = Number(value);
  });
  controls.append(field('Chizma turi',shape),field('SVG masshtabi',scale));

  function buildForm() {
    const isL = draft.shape === 'l';
    const form = el('form','rp-work-form');
    const groups = el('div','rp-controls');
    const selected=modules.get(draft.moduleId);
    const derived=!!selected && selected.kind!=='countertop' && !isL;
    if (!isL && tops.length) {
      const link = select([['','Mustaqil chizma'],...tops.map(p => [p.id,p.moduleName+' / '+p.name+' · '+dimensions(p.w,p.h)+' mm'])],draft.partId,id => {
        useTop(tops.find(p => p.id === id),true);
        buildForm();
      });
      groups.append(field('3D stoleshnitsa',link));
    }
    function measure(parent, key, label, max = 20000) {
      const input = numeric(draft[key], 1, max, 'any');
      input.name = key;
      if (derived && ['topL','topD','thick'].includes(key)) input.readOnly=true;
      input.oninput = () => {draft[key] = input.valueAsNumber; draw();};
      parent.append(field(label,input));
    }
    measure(groups,'topL',isL ? 'A devori, mm' : 'Uzunlik, mm');
    measure(groups,'topD',isL ? 'A chuqurligi, mm' : 'Chuqurlik, mm');
    measure(groups,'thick','Qalinlik, mm',250);
    if (isL) {
      measure(groups,'lenB','B devori, mm'); measure(groups,'depB','B chuqurligi, mm');
      const joint = select([['straight_90','To‘g‘ri (90°)'],['miter_45','Diagonal']],draft.jointMode,value => {
        draft.jointMode = value; draw();
      });
      groups.append(field('Ulanma usuli',joint));
    }
    form.append(groups);
    if (derived) form.append(note('Stoleshnitsa o‘lchamlari bog‘langan modullardan olinadi.'));
    if (!isL) for (const [id,title] of [['sink','Moyka'],['hob','Plita']]) {
      const enabled = check(title + ' kesimi', draft[id+'Enabled'], on => {
        draft[id+'Enabled'] = on;
        buildForm();
      });
      const group = el('div','rp-controls',enabled);
      if (draft[id+'Enabled']) {
        measure(group,id+'W','Kesim kengligi, mm');
        measure(group,id+'D','Kesim chuqurligi, mm');
        measure(group,id+'X','Chapdan markaz X, mm');
      }
      form.append(group);
    }
    const submit = el('button','rp-btn rp-primary','Loyihaga qo‘llash');
    submit.type = 'submit';
    form.append(submit);
    form.onsubmit = event => {
      event.preventDefault();
      if (!form.reportValidity() || !valid()) return;
      if (!isL && selected?.kind==='countertop' && (selected.w !== draft.topL || selected.d !== draft.topD || selected.h !== draft.thick)) {
        api.updateModule(selected.id,{w:draft.topL,d:draft.topD,h:draft.thick});
      }
      api.changeSettings({worktop:{...draft}});
    };
    formHost.replaceChildren(form);
    function valid() {
      return form.checkValidity() && (!isL || (draft.lenB > draft.topD && draft.topL > draft.depB));
    }
    function draw() {
      if (!valid()) {
        preview.replaceChildren(el('p','rp-alert',isL ?
          'Musbat o‘lchamlar kiriting. Har bir devor qarama-qarshi qanot chuqurligidan uzun bo‘lishi kerak.' :
          'Kesim va stoleshnitsa uchun musbat o‘lcham kiriting.'));
        return;
      }
      const cfg = isL ? {lenA:draft.topL,depA:draft.topD,lenB:draft.lenB,depB:draft.depB,thick:draft.thick,jointMode:draft.jointMode} : {...draft};
      const result = isL ? calculateLShapedCountertop(cfg) : computeCountertopCutouts(cfg);
      const drawing = isL ? lDrawing : worktopDrawing;
      const dxf = isL ? lDXF : worktopDXF;
      const basename = safeName(project.name) + (isL ? '_L-ulanma' : '_stoleshnitsa');
      const figure = el('div','rp-figure',drawing(cfg,result));
      const tools = el('div','rp-actions',
        saveButton('SVG yuklash',api,() => basename+'.svg',() => svgText(drawing(cfg,result,exportScale))),
        saveButton('DXF yuklash',api,() => basename+'.dxf',() => dxf(cfg,result)));
      const spec = [];
      if (isL) {
        spec.push(summary([['Sof maydon',formatArea(result.areaM2)+' m²'],['Ulanma uzunligi',n(result.joint.seamLengthMm)+' mm'],
          ['Qalinlik',n(cfg.thick)+' mm']]),table(['Qism','Zagotovka, mm'],
          [result.pieceA,result.pieceB].map(p => [p.name,dimensions(p.length,p.width,p.thickness)])),note(result.joint.fasteners));
      } else {
        const cuts = [result.sink,result.hob].filter(Boolean);
        spec.push(summary([['Zagotovka maydoni',formatArea(cfg.topL*cfg.topD/1e6)+' m²']]));
        spec.push(note('Nol nuqta chap old burchakda. X o‘ngga, Y orqa chetga qarab o‘sadi.'));
        if (cuts.length) spec.push(table(['Kesim','W × D, mm','X oraliq, mm','Y oraliq, mm'],cuts.map(c =>
          [c.name,dimensions(c.cutW,c.cutD),n(c.x1)+' … '+n(c.x2),n(c.y1)+' … '+n(c.y2)])));
        if (result.sink && result.hob) spec.push(note('Kesimlar oralig‘i '+n(result.gapBetween)+' mm.'));
        for (const warning of result.warnings || []) spec.push(el('p','rp-alert',warning));
      }
      const panel = section(isL ? 'L-shaklli stoleshnitsa' : 'Stoleshnitsa kesim xaritasi',figure,...spec);
      tools.append(printDrawing(() => [panel.cloneNode(true)]));
      preview.replaceChildren(tools,panel);
    }
    draw();
  }
  buildForm();
  return [controls,el('details','rp-formbox rp-details',el('summary','','Stoleshnitsa o‘lchamlari va kesimlar'),formHost),preview];
}
