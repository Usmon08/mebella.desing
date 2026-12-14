const flag=(text,key)=>{
  const match=String(text||'').match(new RegExp('^\\s*'+key+'\\s*:\\s*(yes|no)\\b','im'));
  return match ? match[1].toLowerCase()==='yes' : null;
};
export function photoFeatures(text){
  const keys=['sink','oven','fridge','drawers','upper'];
  const values=Object.fromEntries(keys.map(key=>[key,flag(text,key)]));
  return keys.every(key=>values[key]!==null) ? values : null;
}
export function photoProject(text,wallWidth){
  const seen=photoFeatures(text);
  const width=Number(wallWidth);
  if(!seen || !Object.values(seen).some(Boolean))return null;
  if(!Number.isInteger(width)||width<1800||width>6000)return null;
  const items=[];let used=0;
  const add=(templateId,w,name,kind)=>{
    if(used+w>width)return false;
    items.push({id:crypto.randomUUID(),templateId,name,kind,x:used,y:0,z:100,w,rotation:0});
    used+=w;return true;
  };
  if(seen.fridge)add('mod58',600,'Sovutgich','fridge');
  if(seen.sink)add('mod19',800,'Rakovina shkafi','sink');
  if(seen.oven)add('mod18',600,'Pech shkafi','oven');
  if(seen.drawers)add('mod10',600,'Tortmali shkaf','drawer');
  const sizes=[[800,'mod6'],[600,'mod5'],[500,'mod4'],[400,'mod2'],[300,'mod1']];
  while(width-used>=300 && items.length<10){
    const choice=sizes.find(([size])=>size<=width-used && (width-used-size===0||width-used-size>=300));
    if(!choice)break;
    add(choice[1],choice[0],'Pastki shkaf','base');
  }
  const lower=items.slice(),upper=[];
  if(seen.upper)for(const item of lower){
    if(item.kind==='fridge')continue;
    const templateId=item.w>=800?'mod16':item.w>=600?'mod15':item.w>=500?'mod14':item.w>=400?'mod13':'mod12';
    upper.push({id:crypto.randomUUID(),templateId,name:'Yuqori shkaf',kind:'wall',
      x:item.x,y:1450,z:0,w:item.w,rotation:0});
  }
  return {format:'Mebel3D',version:2,name:'Suratdan qoralama — tekshirish kerak',
    room:{w:width,h:2600,d:3000},modules:[...lower,...upper],
    settings:{kitchenStyle:'handles'},customCatalog:[]};
}
