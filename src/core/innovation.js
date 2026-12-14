import {analyzeWithStock} from './offcuts.js';
import {productionReview} from './productionReview.js';
import {placementIssue} from '../scene/placement.js';
import {catalog,createModule} from './catalog.js';

const roomOf=project=>project.room||project.settings?.room||{};

export function stockFitSuggestions(project,stock,analysis,selected){
  if(!selected||!stock?.pieces?.length)return [];
  if(!['base','drawer','sink','oven','open','corner'].includes(selected.kind))return [];
  const currentNew=analysis.sheets.filter(sheet=>!sheet.offcutId&&!sheet.pricedByArea).length;
  const currentOffcuts=analysis.sheets.filter(sheet=>sheet.offcutId).length;
  const currentPrice=Number(analysis.totals?.total)||0;
  const candidates=[];
  for(const delta of [-120,-80,-40,40,80,120]){
    const width=Math.round((Number(selected.w)+delta)/10)*10;
    if(width<250||width>1500)continue;
    const candidate={...selected,w:width};
    if(placementIssue(candidate,project.modules,roomOf(project)))continue;
    try{
      const copy={...project,modules:project.modules.map(m=>m.id===selected.id?candidate:m)};
      const result=analyzeWithStock(copy,stock).analysis;
      if(result.unplaced.length)continue;
      const newSheets=result.sheets.filter(sheet=>!sheet.offcutId&&!sheet.pricedByArea).length;
      const usedOffcuts=result.sheets.filter(sheet=>sheet.offcutId).length;
      const estimate=Math.round(currentPrice-(Number(result.totals?.total)||0));
      if(newSheets>=currentNew && usedOffcuts<=currentOffcuts && estimate<=0)continue;
      candidates.push({width,newSheets,usedOffcuts,estimate,
        detail:newSheets<currentNew?(currentNew-newSheets)+' ta yangi list kamroq':
          usedOffcuts>currentOffcuts?(usedOffcuts-currentOffcuts)+' ta qoldiq ko‘proq':
          'Taxminiy xarajat '+estimate.toLocaleString('uz-UZ')+' so‘m kamroq'});
    }catch{
      // A candidate rejected by the cutting engine is not offered to the user.
    }
  }
  return candidates.sort((a,b)=>a.newSheets-b.newSheets||b.usedOffcuts-a.usedOffcuts||
    b.estimate-a.estimate||Math.abs(a.width-selected.w)-Math.abs(b.width-selected.w)).slice(0,4);
}

export function usageClearance(project,analysis){
  const issues=productionReview(project,analysis)
    .filter(issue=>issue.type==='Eshikning ochilishi')
    .map(issue=>({...issue,type:'Eshik'}));
  const room=roomOf(project);
  for(const module of project.modules){
    if(!['base','drawer','sink','oven','corner','open','tall','fridge','dishwasher'].includes(module.kind))continue;
    const reach=module.drawers>0?Math.min(700,Math.max(350,Number(module.runnerLen)||450)):600;
    const candidate={
      id:'clearance-'+module.id,name:module.name+' oldi',kind:'panel',
      x:(Number(module.x)||0)+(Number(module.d)||0)*Math.sin((Number(module.rotation)||0)*Math.PI/180),
      y:Number(module.y)||0,
      z:(Number(module.z)||0)+(Number(module.d)||0)*Math.cos((Number(module.rotation)||0)*Math.PI/180),
      w:Number(module.w)||600,h:Math.min(850,Number(module.h)||850),d:reach,
      rotation:Number(module.rotation)||0
    };
    const obstruction=placementIssue(candidate,project.modules,room);
    if(obstruction)issues.push({moduleId:module.id,moduleName:module.name,
      type:module.drawers>0?'Tortma':'Old bo‘shliq',
      message:obstruction.message+' Ochilish uchun taxminan '+reach+' mm joy kerak.'});
  }
  return issues;
}

function commandWidth(text){
  const match=text.match(/\b(\d{2,4})\s*(mm|sm|cm)?\b/i);
  if(!match)return null;
  const value=Number(match[1])*(match[2]&&match[2]!=='mm'?10:1);
  return value>=150&&value<=3000?value:null;
}
function commandKind(text){
  if(/idish\s*yuvish|posudomoyka/.test(text))return 'dishwasher';
  if(/muzlatgich|xolodilnik/.test(text))return 'fridge';
  if(/moyka|rakovina/.test(text))return 'sink';
  if(/tortma|yashik/.test(text))return 'drawer';
  if(/pech|duxovka/.test(text))return 'oven';
  if(/yuqori|tepa\s*shkaf/.test(text))return 'wall';
  if(/pastki|shkaf|tumba|modul/.test(text))return 'base';
  return null;
}
export function voicePlan(input,project,selected){
  const text=String(input||'').trim().toLocaleLowerCase('uz-UZ').replace(/[’‘`\u02BB\u02BC]/g,"'");
  if(!text)return {error:'Buyruqni ayting yoki yozing.'};
  const width=commandWidth(text);
  if(/\b(eni|enini|kengligi)\b/.test(text)&&/qil|o'zgartir|sozla/.test(text)){
    if(!selected)return {error:'Avval o‘lchami o‘zgartiriladigan modulni tanlang.'};
    if(!width)return {error:'Enni millimetrda kiriting. Masalan: “enini 700 mm qil”.'};
    const candidate={...selected,w:width};
    const issue=placementIssue(candidate,project.modules,roomOf(project));
    if(issue)return {error:issue.message};
    return {type:'resize',id:selected.id,width,label:selected.name+' eni '+width+' mm bo‘ladi.'};
  }
  if(!/qo'sh|joyla|qo'y|o'rnat/.test(text))
    return {error:'Masalan: “600 mm tortma qo‘sh” yoki “enini 700 mm qil”.'};
  const kind=commandKind(text);
  if(!kind)return {error:'Modul turi aniqlanmadi. Moyka, tortma, pech, muzlatgich yoki shkaf deb ayting.'};
  const possible=catalog.filter(item=>item.kind===kind && (kind!=='wall'||item.category==='Yuqori modul'));
  if(!possible.length)return {error:'Bu turdagi modul katalogda topilmadi.'};
  const chosen=possible.sort((a,b)=>Math.abs(a.w-(width||600))-Math.abs(b.w-(width||600)))[0];
  const module=createModule(chosen);
  if(width)module.w=width;
  if(selected && /o'ngiga|yoniga/.test(text) && (selected.rotation||0)===0){
    module.x=(selected.x||0)+selected.w;
    module.z=selected.z||0;
    module.y=module.kind==='wall'?(module.y||1450):(selected.y||0);
  }else{
    const peers=project.modules.filter(item=>Math.abs((item.y||0)-(module.y||0))<60 &&
      Math.abs((item.z||0)-(module.z||0))<80 && (item.rotation||0)===0);
    module.x=Math.max(0,...peers.map(item=>(item.x||0)+(item.w||0)));
  }
  if(project.modules.length>=500)return {error:'Loyihada 500 ta modul chegarasiga yetilgan.'};
  const issue=placementIssue(module,project.modules,roomOf(project));
  if(issue)return {error:issue.message+' Buyruqni yoki joylashuvni o‘zgartiring.'};
  return {type:'add',module,label:module.name+' '+module.w+' mm o‘lchamda qo‘shiladi.'};
}

export function kitchenRoutes(project){
  const wanted=[['sink','Moyka'],['fridge','Muzlatgich'],['oven','Pech']];
  const found=wanted.map(([kind,label])=>{
    const module=project.modules.find(item=>item.kind===kind || (kind==='oven'&&item.hasOven));
    if(!module)return null;
    const angle=(Number(module.rotation)||0)*Math.PI/180;
    const x=(Number(module.x)||0)+(Number(module.w)||0)*Math.cos(angle)/2+
      (Number(module.d)||0)*Math.sin(angle)/2;
    const z=(Number(module.z)||0)-(Number(module.w)||0)*Math.sin(angle)/2+
      (Number(module.d)||0)*Math.cos(angle)/2;
    return {kind,label,x,z};
  }).filter(Boolean);
  const routes=[];
  for(let i=0;i<found.length;i++)for(let j=i+1;j<found.length;j++){
    const a=found[i],b=found[j];
    routes.push({label:a.label+' ↔ '+b.label,meters:Math.round(Math.hypot(a.x-b.x,a.z-b.z)/100)/10});
  }
  return routes;
}
