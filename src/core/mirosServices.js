import {edgeSegments,edgeThicknessAt} from './edgebandEngine.js';

// MIROS Wood Works, 08.09.2026 price card supplied by the user. Standard service column.
export const mirosEdgeRates={thin:3500,medium:4500,thick:6000};
export const mirosDrillRates={standard:800,hinge:900};

export function cuttingRate(material){
  const type=String(material?.type||'').toUpperCase();
  const thickness=Number(material?.thickness)||0;
  if(type.includes('HDF')||type.includes('ДВП'))return 25000;
  if(type.includes('MDF')||type.includes('МДФ')){
    if(thickness<=12)return 38000;
    if(thickness<=19)return 40000;
    if(thickness<=22)return 100000;
    if(thickness<=25)return 130000;
    if(thickness<=30)return 150000;
    return 150000;
  }
  if(type.includes('ACRYL')||type.includes('АКРИЛ'))return 47000;
  return 40000; // LDSP / LMDF standard sheet
}

export function edgeServiceRows(parts,rates={}){
  const groups=new Map();
  for(const part of parts){
    for(const segment of edgeSegments(part)){
      const thickness=edgeThicknessAt(part,segment.side);
      if(!thickness)continue;
      const key=thickness<=0.5?'thin':thickness<=1.1?'medium':'thick';
      const row=groups.get(key)||{key,label:key==='thin'?'Kromka 0,4–0,5 mm':key==='medium'?'Kromka 0,8–1 mm':'Kromka 2 mm va qalin',meters:0,rate:Math.max(0,Number(rates[key]??mirosEdgeRates[key])||0)};
      row.meters+=segment.length/1000;
      groups.set(key,row);
    }
  }
  return [...groups.values()].map(row=>({...row,total:Math.round(row.meters*row.rate)}));
}

export const drillRateLabels={standard:'Presadka teshigi',hinge:'Petlya kosachasi (35 mm)'};
export function drillingServiceRows(holes,rates={},includeEmpty=false){
  const newRow=key=>({key,label:drillRateLabels[key],qty:0,rate:Math.max(0,Number(rates?.[key]??mirosDrillRates[key])||0)});
  const groups=new Map(includeEmpty?Object.keys(mirosDrillRates).map(key=>[key,newRow(key)]):[]);
  for(const hole of holes){
    const key=hole.type==='hinge'&&hole.diameter>=30?'hinge':'standard';
    const row=groups.get(key)||newRow(key);
    row.qty++;
    groups.set(key,row);
  }
  return [...groups.values()].map(row=>({...row,total:row.qty*row.rate}));
}

