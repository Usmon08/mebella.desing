export const utilityTypes={
  water:'Suv',sewer:'Kanalizatsiya',electric:'Rozetka',vent:'Dudburon chiqishi',gas:'Gaz',
};
export const utilityWalls={A:'A — orqa',B:'B — chap',C:'C — o‘ng',D:'D — old'};

export function utilityPosition(point,room){
  const {offset,wall}=point;
  if(wall==='A')return {...point,x:offset,z:0};
  if(wall==='B')return {...point,x:0,z:offset};
  if(wall==='C')return {...point,x:room.w,z:offset};
  if(wall==='D')return {...point,x:offset,z:room.d};
  return point;
}

export function utilityError(point,room){
  if(!Object.hasOwn(utilityWalls,point.wall)||!Object.hasOwn(utilityTypes,point.type))return 'Devor va nuqta turini tanlang.';
  const length=['A','D'].includes(point.wall)?room.w:room.d;
  if(!Number.isFinite(point.offset)||point.offset<0||point.offset>length)return 'Masofa devor uzunligidan oshmasin.';
  if(!Number.isFinite(point.y)||point.y<0||point.y>room.h)return 'Poldan balandlik xonaning ichida bo‘lsin.';
  return '';
}

export function installationPoints(project,room){
  const saved=project.settings?.utilities||[];
  const featureTypes={pipe:'water',socket:'electric',vent:'vent',gas:'gas'};
  const wallFeatures=(project.settings?.obstacles||[]).filter(item=>item.wall&&Object.hasOwn(featureTypes,item.type))
    .map(item=>({...item,type:featureTypes[item.type],offset:Number(item.offset)+Number(item.width)/2,y:Number(item.y)+Number(item.h)/2}));
  return [...saved,...wallFeatures].map(item=>utilityPosition(item,room))
    .filter(point=>[point.x,point.z,point.y].every(Number.isFinite));
}
