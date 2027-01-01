import { el, n, money, formatArea, dimensions, section, summary, table, field, select, numeric, check, note, empty, button, materialMap, matName } from './common.js';
import { sheetDrawing } from './drawings.js';
import {panelSawOptions} from '../core/panelSawEngine.js';
import {sheetMaterialTypes,sheetProfile} from '../core/sheetProfiles.js';
import {sheetSize} from '../core/nestingEngine.js';
import {offcutSavings} from '../core/offcutSavings.js';
import {compareGibLabResult} from './gibCompare.js';
import {csvText,panelSawCutRows,panelSawRemnantRows} from './exports.js';
import {edgeCodes,edgeThicknessAt} from '../core/edgebandEngine.js';
import {drillingServiceRows} from '../core/mirosServices.js';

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
      ...(sheet.pricedByArea ? ['Smetada m² bo‘yicha'] : []),
      ...(sheet.panelSaw?[sheet.cutCount+' rez · '+n(sheet.cutLength)+' m','Qayta ishlatiladigan qoldiq '+n(sheet.remnantArea)+' m²','Chiqindi '+n(sheet.scrapArea)+' m²',...(sheet.stackSize?['Bir xil xarita paketi '+sheet.stackId+' · '+sheet.stackSize+' list']:[])]:[])].join(' · ')));
  const rows = sheet.items.map((item, i) => {
    const p = partsById.get(item.partId);
    return [i + 1,item.code || p?.code || '',el('span', 'rp-stacked', el('strong', '', item.partName || p?.name), el('small', '', p?.moduleName || '')),
      n(item.x), n(item.y), dimensions(item.w, item.h), item.rotated ? '90°' : '0°'];
  });
  const grid = table(['№','Detal kodi', 'Detal', 'X', 'Y', 'W × H, mm', 'Burilish'], rows);
  if (print) card.append(grid);
  else card.append(el('details', 'rp-details', el('summary', '', 'Joylashuv koordinatalari (' + rows.length + ')'), grid));
  if(sheet.panelSaw){
    const cutGrid=table(['Qadam','Tur','Yo‘nalish','Chegara, mm','Rez, mm','Arra egallagan eni'],sheet.cuts.map(c=>[c.step,c.kind==='trim'?'Chet tozalash':'Detal',c.axis==='X'?'Ko‘ndalang':'Uzunasiga',n(c.position),n(c.length),n(c.kerf)]));
    const leftovers=table(['Qoldiq №','O‘lcham, mm','Maydon m²','Holat'],sheet.remnants.map((r,i)=>[i+1,dimensions(r.w,r.h),n(r.w*r.h/1e6),r.reusable?'Omborga':'Chiqindi']));
    card.append(el('details','rp-details',el('summary','','Kesish ketma-ketligi ('+sheet.cutCount+')'),note('X/Y koordinatasi listning chap-tepa burchagidan. Chegara arraning detal tomonidagi qirrasi; stanok postprotsessori emas.'),cutGrid),el('details','rp-details',el('summary','','Haqiqiy ajralgan qoldiqlar ('+sheet.remnants.length+')'),leftovers));
  }
  return card;
}
export function unplacedBlock(a, materials) {
  if (!a.unplaced?.length) return null;
  return el('div', 'rp-alert', el('strong', '', 'Listga sig‘magan detallar · ' + a.unplaced.length),
    table(['Detal kodi','Modul', 'Detal', 'Material', 'O‘lcham, mm'], a.unplaced.map(p => [p.code,p.moduleName, p.name, matName(materials, p.material), dimensions(p.w, p.h)])));
}
function sheetProfileForm(a, settings, api) {
  const fields=[['w','List uzunligi (mm)',1,20000],['h','List kengligi (mm)',1,20000],
    ['price','List narxi (so‘m)',0,1e9]];
  const inputs=sheetMaterialTypes.map(type=>{
    const sample=a.materials.find(material=>material.type===type);
    const size=sample ? sheetSize(sample,{...settings,sheetProfiles:undefined}) : {};
    return [type,fields.map(([key,label,min,max])=>{
      const input=numeric(settings.sheetProfiles?.[type]?.[key] ?? '',min,max);
      input.required=false;
      input.placeholder=key==='price' ? 'Material narxi' : String(size[key] ?? 'Katalog');
      input.setAttribute('aria-label',type+' '+label);
      return [key,input];
    })];
  });
  const submit=el('button','rp-btn','List sozlamalarini qo‘llash');
  submit.type='submit';
  const form=el('form','',
    note('Tur bo‘yicha narx shu turdagi barcha listlarga qo‘llanadi. Bo‘sh maydon odatiy o‘lcham yoki materialning o‘z narxini ishlatadi.'),
    note('Qo‘llangan qiymatlar hisobingizda saqlanadi va yangi loyihalarda avtomatik ishlatiladi.'),
    table(['Material turi',...fields.map(([,label])=>label)],inputs.map(([type,entries])=>[type,...entries.map(([,input])=>input)])),submit);
  form.onsubmit=event=>{
    event.preventDefault();
    if (!form.reportValidity()) return;
    const sheetProfiles=Object.fromEntries(inputs.map(([type,entries])=>[type,Object.fromEntries(
      entries.filter(([,input])=>input.value!=='').map(([key,input])=>[key,input.valueAsNumber])
    )]));
    api.changeSettings({sheetProfiles});
  };
  return el('details','rp-details rp-formbox',el('summary','','Material turlari · list o‘lchami va narxi'),form);
}

export function nestingPanel(project, a, api, state={}) {
  const settings = a.settings || project.settings;
  const mats = materialMap(a), partLookup = new Map(a.parts.map(p => [p.id, p]));
  const kerf = numeric(settings.kerf, 0, 20), margin = numeric(settings.margin, 0, 100);
  const alg = select([['panelSaw','Stanok · GibLab uslubida'],['maxrects','MaxRects (avvalgi)'], ['guillotine','Guillotine (avvalgi)']], settings.algorithm);
  const rotate = check('Tolasiz detalni 90° burish', settings.allowRotation);
  const width = numeric(settings.sheetW ?? '', 1, 20000), height = numeric(settings.sheetH ?? '', 1, 20000);
  for (const input of [width,height]) {input.required = false; input.placeholder = 'Katalog';}
  const o=panelSawOptions(settings);
  const sawInputs=[
    ['sawTrimLeft','Chap chet (arrasiz, mm)',o.left,0,100],
    ['sawTrimRight','O‘ng chet (arrasiz, mm)',o.right,0,100],
    ['sawTrimTop','Tepa chet (arrasiz, mm)',o.top,0,100],
    ['sawTrimBottom','Past chet (arrasiz, mm)',o.bottom,0,100],
    ['sawMaxTurns','Yo‘nalish almashuvi, ko‘pi bilan',o.maxTurns,0,20],
    ['sawMinStrip','Qisqich uchun minimal dastlabki tasma, mm',o.minStrip,0,20000],
    ['sawMaxCutLength','Maksimal rez uzunligi (0 = cheksiz), mm',o.maxLength,0,20000],
    ['sawMinPruning','Minimal kesib tashlanadigan qirra, mm',o.minPruning,0,100],
    ['sawRemnantLong','Qoldiq uzun tomoni min., mm',o.minLong,1,20000],
    ['sawRemnantShort','Qoldiq qisqa tomoni min., mm',o.minShort,1,20000],
    ['sawRemnantArea','Qoldiq maydoni min., m²',o.minArea,0,400],
    ['sawPackageHeight','Paket balandligi (0 = bitta list), mm',o.stackHeight,0,500],
    ['sawPackageFill','Paket uchun bandlik min., %',o.stackFill,0,100],
    ['sawEstimatedFill','Oldindan bandlik hisob foizi',settings.sawEstimatedFill??90,0,100],
    ['sawCutUnitPrice','Raspil birlik narxi, so‘m',settings.sawCutUnitPrice??0,0,1000000000]
  ].map(([key,label,v,min,max])=>[key,label,numeric(v,min,max,key==='sawMaxTurns'?1:'any')]);
  const direction=select([['auto','Avtomatik'],['length','Uzunasiga'],['width','Ko‘ndalang']],o.first);
  const texture=check('Tola yo‘nalishini saqlash',o.grain),trimOffcuts=check('Qoldiq chetini ham tozalash',settings.sawTrimOffcuts!==false);
  const cutBilling=select([['sheet','List bo‘yicha (amaldagi tarif)'],['length','Haqiqiy rez metri'],['perimeter','Detal perimetri'],['netArea','Sof material m²'],['partArea','Detal m²']],settings.sawCutBilling||'sheet');
  const matBilling=select([['sheet','Butun list narxi'],['netArea','Foydali qoldiqni chegirib m²']],settings.sawMaterialBilling||'sheet');
  const advanced=el('div','rp-controls rp-panel-saw-settings',field('Birinchi rez yo‘nalishi',direction),texture,trimOffcuts,
    ...sawInputs.map(([,label,input])=>field(label,input)),field('Raspil narxlash',cutBilling),field('Material narxlash',matBilling),
    note('Stanok parametrlari sexdagi haqiqiy arra va qisqichga mos kiritilsin. 0 chet — o‘sha tomonda trim kesilmaydi. Paket faqat aynan bir xil xaritalar uchun tavsiya.'));
  const form = el('form', 'rp-controls', field('Algoritm', alg), field('Arra izi, mm', kerf), field('Avvalgi algoritm chet zaxirasi, mm', margin),
    field('Umumiy list uzunligi, mm', width), field('Umumiy list kengligi, mm', height), rotate,advanced);
  const toggle=()=>{const enabled=alg.value==='panelSaw';advanced.hidden=!enabled;advanced.querySelectorAll('input,select').forEach(i=>i.disabled=!enabled);kerf.min=enabled?'0.1':'0'};
  alg.onchange=toggle;toggle();
  const apply = el('button', 'rp-btn', 'Qo‘llash');
  apply.type = 'submit';
  form.append(apply);
  form.onsubmit = event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const params={kerf:kerf.valueAsNumber,margin:margin.valueAsNumber,algorithm:alg.value,
      allowRotation:rotate.querySelector('input').checked,sheetW:width.value===''?null:width.valueAsNumber,sheetH:height.value===''?null:height.valueAsNumber};
    if(alg.value==='panelSaw')Object.assign(params,Object.fromEntries(sawInputs.map(([k,,input])=>[k,input.valueAsNumber])),{sawFirstCut:direction.value,sawRespectGrain:texture.querySelector('input').checked,sawTrimOffcuts:trimOffcuts.querySelector('input').checked,sawCutBilling:cutBilling.value,sawMaterialBilling:matBilling.value});
    api.changeSettings(params);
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
  const savings=offcutSavings(a);
  const savingsPanel=section('Ombor qoldig‘idan avtomatik raskroy · tejamkorlik',
    note('Ombordagi material turi, qalinligi, o‘lchami va tola yo‘nalishiga mos qoldiqlar avtomatik tanlanadi. Ombor kesim tasdiqlanmaguncha o‘zgarmaydi.'),
    summary([['Ishlatilgan qoldiq',savings.offcuts],['Qoldiqdan kesilgan detal maydoni',formatArea(savings.reusedArea)+' m²'],
      ['Yangi list · qoldiq bilan',savings.newWith],['Yangi list · qoldiqsiz',savings.newWithout]]),
    savings.complete?summary([['Yangi list xaridi farqi',money(savings.stockWithout-savings.stockWith)],
      ['Smetadagi list-material farqi',money(savings.chargeWithout-savings.chargeWith)]])
      :note('Ikkala variantda ham barcha detallar sig‘ishi zarur. Hozir joylangan: '+savings.placed+'/'+savings.requested+' (qoldiq bilan), '+savings.baselinePlaced+'/'+savings.requested+' (qoldiqsiz). Shuning uchun pul tejalishi tasdiqlanmaydi.'),
    savings.complete?el('details','rp-details',el('summary','','Material va qalinlik bo‘yicha'),
      table(['Material','Qoldiq soni','Qoldiqdan detal, m²','Qoldiqsiz → qoldiqli yangi list','List xaridi farqi','Smeta material farqi'],
        savings.rows.map(r=>[matName(mats,r.material)+' · '+n(r.thickness)+' mm',r.offcuts,formatArea(r.reusedArea),r.newWithout+' → '+r.newWith,money(r.stockWithout-r.stockWith),money(r.chargeWithout-r.chargeWith)]))):null,
    note('Farq bir xil kesim sozlamalari va katalog narxida hisoblangan: qoldiqsiz reja minus joriy reja. Manfiy farq qo‘shimcha xarajatni bildiradi. Qoldiqdan detal maydoni sof geometrik qiymat. List xaridi qiymati va smeta material hisobi alohida; xizmat, ustama yoki haqiqiy to‘lov emas.'));
  const saw=settings.algorithm==='panelSaw';
  const comparison=el('div','rp-note');
  const compareFile=el('input','rp-input');Object.assign(compareFile,{type:'file',accept:'.project,.xml,application/xml,text/xml'});
  compareFile.setAttribute('aria-label','Hisoblangan GibLab loyiha fayli');
  compareFile.onchange=async()=>{const file=compareFile.files?.[0];if(!file)return;comparison.replaceChildren(note('GibLab natijasi o‘qilmoqda…'));try{
    if(file.size>20*1024*1024)throw Error('Fayl 20 MB dan oshdi.');
    const result=compareGibLabResult(await file.text(),a);
    const value=v=>v==null?'—':n(v);
    comparison.replaceChildren(note(result.calculated?'Kirish parametrlarining bir qismi va barcha detallar joylashgani tekshiriladi. Sonlar teng bo‘lsa ham, kesish xaritasi aynan teng degani emas. GibLab rez birligini dasturda tekshiring.':'GibLab dasturida Raskroit tugmasini bosib, hisoblangan .project faylini saqlang.'),
      table(['Material','Kirish mosmi','Barcha detallar','Mebella list','GibLab list','Mebella detal','GibLab detal','Mebella band %','GibLab band %','Mebella rez m','GibLab rez (fayl qiymati)'],result.rows.map(r=>[r.name+' '+r.thick+' mm',r.sameInput?'Mos (qisman)':'Farqli',r.complete?'Ha':'Yo‘q / noma’lum',r.localSheets,value(r.gibSheets),r.localParts+'/'+r.requested,value(r.gibParts)+'/'+r.requested,value(r.localFill),value(r.gibFill),value(r.localLength),value(r.gibLengthRaw)])),
      ...result.issues.map(s=>note(s)));
  }catch(e){comparison.replaceChildren(note(e.message||'Fayl o‘qilmadi.'))}};
  const comparePanel=el('details','rp-details rp-formbox',el('summary','','GibLab natijasini solishtirish'),note('MEBELLA .project faylini GibLab’da oching, raskroyni hisoblang, saqlang va shu yerga yuklang. Fayl tashqi serverga yuborilmaydi.'),compareFile,comparison);
  return [summary([['Yangi to‘liq list',a.sheets.filter(s=>!s.offcutId&&!s.pricedByArea).length],['m² material listlari',a.sheets.filter(s=>s.pricedByArea).length],['Ombor qoldig‘i',a.sheets.filter(s=>s.offcutId).length],['Joylangan',a.sheets.reduce((s,b)=>s+b.items.length,0)],['Jami band emas',n(a.totals.wastePct)+'%'],
    ...(saw?[['Rez uzunligi',n(a.sheets.reduce((v,s)=>v+(s.cutLength||0),0))+' m'],['Foydali qoldiq',n(a.sheets.reduce((v,s)=>v+(s.remnantArea||0),0))+' m²'],['Chiqindi',n(a.sheets.reduce((v,s)=>v+(s.scrapArea||0),0))+' m²']]:[])]),
    el('div','rp-actions',button('Qoldiq plitalar ombori',api.inventory),...(!saw?[button('Stanok uchun optimallashtirish',()=>api.changeSettings({algorithm:'panelSaw'}))]:[button('Kesish ketma-ketligi CSV',()=>api.saveFile('kesish-ketma-ketligi.csv',csvText(panelSawCutRows(a.sheets)))),button('Qoldiqlar CSV',()=>api.saveFile('qoldiqlar.csv',csvText(panelSawRemnantRows(a.sheets))))])),
    saw?note('Oldindan taxminiy material sarfi: '+n(a.totals.area*(2-(Math.max(0,Math.min(100,settings.sawEstimatedFill??90)))/100))+' m² (detal maydoni × (2 − bandlik/100)). Haqiqiy xarita va smeta bu taxmindan alohida hisoblanadi.'):null,
    saw?note('Chet zaxirasi arradan tashqari hisoblanadi. Masalan, 1200×1000 listda 20 mm tozalash va 10 mm arra: ishchi maydon 1140×940 mm. Mustaqil optimizator, GibLabning ichki natijasi bilan aynan tengligi tasdiqlanmagan. Egri/L shakllar to‘rtburchak zagotovka bo‘yicha; yakuniy kontur alohida ishlanadi.'):null,
    sheetProfileForm(a,settings,api),savingsPanel,el('details', 'rp-details rp-formbox', el('summary', '', 'Kesish sozlamalari'), form),saw?comparePanel:null,
    unplacedBlock(a, mats), a.sheets.length ? el('div','rp-cut-workspace',main,rail) : empty('Joylangan listlar yo‘q.')];
}
export function costRows(a) {
  const t = a.totals;
  return [['List materiallari', t.sheetMaterial], ['Stoleshnitsa (m²)', t.worktop], ['Oyna (m²)', t.glass], ['Furnitura', t.hardware],
    ['Buyurtma sarf materiallari', t.consumables], ['Kromka xizmati', t.edge], ['Raspil xizmati', t.cutting], ['Ish haqi', t.labor],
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
export const drillingCostHeaders=['Xizmat turi','Teshiklar soni','1 dona narxi (UZS)','Jami (UZS)'];
export function drillingCostRows(holes,rates) {
  return drillingServiceRows(holes,rates,true).map(row=>[row.label,row.qty,row.rate,row.total]);
}
export function drillingCostExport(holes,rates){
  const rows=drillingCostRows(holes,rates);
  return [drillingCostHeaders,...rows,['Jami (buyurtma narxiga kirmaydi)',rows.reduce((sum,row)=>sum+row[1],0),'',rows.reduce((sum,row)=>sum+row[3],0)]];
}
export const drillingPartHeaders=['Detal kodi','Modul','Detal','Oddiy teshik','Petlya kosachasi','Teshiklar jami','Xizmat haqi (UZS)'];
export function drillingPartCostRows(a,rates) {
  const byPart=new Map();
  for(const h of a.holes){if(!byPart.has(h.partId))byPart.set(h.partId,[]);byPart.get(h.partId).push(h);}
  return a.parts.flatMap(part=>{
    const holes=byPart.get(part.id)||[];
    if(!holes.length)return [];
    const rows=drillingServiceRows(holes,rates,true);
    return [[part.code,part.moduleName,part.name,rows.find(r=>r.key==='standard').qty,rows.find(r=>r.key==='hinge').qty,holes.length,rows.reduce((sum,r)=>sum+r.total,0)]];
  });
}
export function drillingCostReport(holes,rates,title='Presadka · alohida hisob-kitob') {
  const rows=drillingCostExport(holes,rates);
  return section(title,summary([['Teshiklar',holes.length],['Presadka xizmati jami',money(rows.at(-1)[3])]]),
    note('Alohida xizmat: buyurtma narxi, smeta jami va ustamaga qo‘shilmaydi. Furnitura materiallari smetada qoladi.'),
    table(drillingCostHeaders,rows.slice(1).map(([label,qty,rate,total])=>[label,qty,rate===''?'—':money(rate),money(total)])));
}
export function drillingCostSettings(a,project,api){
  const settings=a.settings||project.settings;
  const rows=drillingServiceRows(a.holes,settings.drillingPrices,true);
  if(!api.changeSettings)return null;
  return settingsForm('Presadka tariflari · so‘m / teshik',rows.map(row=>[row.key,row.label,row.rate]),
    v=>api.changeSettings({drillingPrices:{...settings.drillingPrices,...v}}));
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
    sheetProfileForm(a,settings,api),
    settingsForm('Material bo‘yicha list narxlari · so‘m / list',matIds.filter(id=>{
      const material=mats.get(id);
      return !material || !Number.isFinite(sheetProfile(material,settings)?.price);
    }).map(id => [id,matName(mats,id),settings.materialPrices?.[id] ?? mats.get(id)?.price]),
      v => api.changeSettings({materialPrices:{...settings.materialPrices,...v}})),
    settingsForm('MIROS raspil · so‘m / list', [...new Map(a.cuttingRows.map(row=>[row.material,[row.material,matName(mats,row.material),row.rate]]))].values(),
      v => api.changeSettings({cuttingPrices:{...settings.cuttingPrices,...v}})),
    settingsForm('MIROS kromka · so‘m / metr',a.edgeRows.map(row=>[row.key,row.label,row.rate]),
      v => api.changeSettings({edgeServicePrices:{...settings.edgeServicePrices,...v}})),
    settingsForm('Stoleshnitsa narxlari · so‘m / m²',a.worktopCosts.map(row => [row.material,matName(mats,row.material),row.price]),
      v => api.changeSettings({worktopPrices:{...settings.worktopPrices,...v}})),
    settingsForm('Oyna narxlari · so‘m / m²',a.glassCosts.map(row => [row.material,matName(mats,row.material),row.price]),
      v => api.changeSettings({glassPrices:{...settings.glassPrices,...v}})),
    settingsForm('Furnitura narxlari · so‘m / birlik',a.hardware.map(h => [h.id,h.name,h.price]),
      v => api.changeSettings({hardwarePrices:{...settings.hardwarePrices,...v}})),
    section('Xarajatlar',table(['Xarajat','Qiymat'],costRows(a).map(([k,v]) => [k,money(v)]))),
    a.cuttingRows.length ? section('Raspil',table(['Material','List №','Birlik','Miqdor','Birlik narxi','Jami'],a.cuttingRows.map(row=>[matName(mats,row.material),row.number,({sheet:'list',length:'m rez',perimeter:'m perimetr',netArea:'sof m²',partArea:'detal m²'})[row.basis||'sheet'],n(row.quantity??1),money(row.unitRate??row.rate),money(row.rate)]))) : null,
    a.edgeRows.length ? section('Kromka xizmati',table(['Turi','Metr (zaxira bilan)','1 m narxi','Jami'],a.edgeRows.map(row=>[row.label,n(row.meters),money(row.rate),money(row.total)]))) : null,
    note('Presadka xizmatining hisob-kitobi Presadka bo‘limida alohida. Buyurtma narxi va ustamaga kiritilmagan.'),
    note('MIROS Wood Works praysi · 08.09.2026. Standart raspil va tekis Huali kromka narxlari qo‘llandi. Murakkab kesimlar va shoshilinch tariflar uchun narxlarni qo‘lda moslang.'),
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

