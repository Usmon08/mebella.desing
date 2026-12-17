// 143 additional, dimensioned library templates. Every row is a usable
// parametric module; families vary in function, size, opening and shelf count.
export function generate143Modules(){
  const rows=[];
  const push=(name,category,kind,w,h,d,options={})=>rows.push({
    id:`extra-${String(rows.length+1).padStart(3,'0')}`,name,category,kind,w,h,d,
    leg:options.leg??0,doors:options.doors??0,drawers:options.drawers??0,
    shelves:options.shelves??0,installHeight:options.installHeight??0,
    ...(options.runnerLen?{runnerLen:options.runnerLen}:{}),
    thumb:options.thumb,
  });
  for(const shelves of [1,2])for(const w of [250,350,550,650,750,850])
    push(`Pastki ${shelves} tokchali shkaf ${w}`,'Pastki modul','base',w,860,500,
      {leg:100,doors:w>=650?2:1,shelves,thumb:w>=650?'mod6':'mod5'});
  for(const drawers of [2,3,4])for(const w of [250,350,550,650,750,850])
    push(`Pastki ${drawers} tortmali ${w}`,'Pastki modul','drawer',w,860,500,
      {leg:100,drawers,runnerLen:450,thumb:'mod10'});
  for(const w of [350,450,550,650,750,850,950,1050])
    push(`Moyka osti shkafi ${w}`,'Pastki modul','sink',w,860,500,
      {leg:100,doors:w>=700?2:1,thumb:'mod19'});
  for(const h of [360,600,900])for(const w of [250,350,450,550,650,750,850,950,1050,1150])
    push(`Yuqori eshikli ${w} × ${h}`,'Yuqori modul','wall',w,h,320,
      {doors:w>=700?2:1,shelves:h>=600?1:0,installHeight:1450,thumb:'mod15'});
  for(const h of [600,720,900])for(const w of [300,400,500,600])
    push(`Yuqori ochiq tokcha ${w} × ${h}`,'Yuqori modul','open',w,h,320,
      {shelves:h>=900?3:2,installHeight:1450,thumb:'mod21'});
  for(const h of [360,450,600])for(const w of [350,450,550,650,750,850])
    push(`Antresol ${w} × ${h}`,'Antresol','wall',w,h,560,
      {doors:w>=700?2:1,installHeight:2200,thumb:'mod57'});
  for(const h of [1900,2100,2300])for(const w of [350,450,550,650,750])
    push(`Penal tokchali ${w} × ${h}`,'Shkaf','tall',w,h,560,
      {leg:100,doors:w>=650?2:1,shelves:h>=2300?5:4,thumb:'mod22'});
  for(const h of [2000,2200,2400])for(const w of [650,850,1050,1250,1450])
    push(`Kiyim shkafi ${w} × ${h}`,'Shkaf','wardrobe',w,h,600,
      {doors:w>=1250?3:2,shelves:h>=2400?5:4,thumb:'mod27'});
  for(const style of ['eshikli','tortmali'])for(const w of [900,1100,1300,1700,1900])
    push(`TV tumba ${style} ${w}`,'TV zona',style==='tortmali'?'drawer':'base',w,480,420,
      {doors:style==='eshikli'?(w>=1300?3:2):0,drawers:style==='tortmali'?3:0,thumb:style==='eshikli'?'mod36':'mod39'});
  for(const w of [900,1500,2100,2700,3300])
    push(`Stoleshnitsa ${w}`,'Stoleshnitsalar','countertop',w,38,600,
      {installHeight:822,thumb:'mod62'});
  if(rows.length!==143)throw Error(`143 modul o‘rniga ${rows.length} ta yaratildi.`);
  return rows;
}

