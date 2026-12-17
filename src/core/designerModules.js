// Front-elevation layouts. Bay widths are ratios and are scaled inside the carcass.
const shelf=(width,count,extra={})=>({width,shelves:count,...extra});
const hang=(width,drawers=0,extra={})=>({width,rod:true,drawers,...extra});
const layouts=[
  ['3160 mm ochiq garderob · 8 tortma',3160,2170,600,[shelf(200,0),shelf(618,3),hang(762,4),hang(762,4),shelf(818,6)]],
  ['Asimmetrik garderob · ochiq va yopiq',2600,2300,600,[shelf(550,5),hang(900,3),shelf(500,4,{doors:1}),hang(650,0)]],
  ['Ikki osma zonali shkaf',2400,2250,600,[hang(800,2),shelf(500,5),hang(800,2),shelf(300,4)]],
  ['Ochiq kitob va kiyim shkafi',2200,2100,550,[shelf(550,6),hang(1100,3),shelf(550,6)]],
  ['Vitrinali garderob',2000,2200,580,[shelf(600,5,{glass:true}),hang(800,2),shelf(600,5,{glass:true})]],
  ['Oyoq kiyim va kiyim javoni',1800,2150,580,[shelf(450,7),hang(900,3),shelf(450,7)]],
  ['Markaziy komodli garderob',2800,2300,600,[hang(800,0),shelf(400,5),hang(800,5),shelf(400,5),hang(400,0)]],
  ['Uch bo‘lmali kupe shkaf',2700,2400,620,[shelf(850,6,{sliding:true}),hang(1000,2,{sliding:true}),shelf(850,6,{sliding:true})]],
  ['Loft uslubidagi ochiq javon',1900,2100,420,[shelf(450,7),shelf(500,4),shelf(500,6),shelf(450,5)]],
  ['TV va kitob devori',3000,2200,450,[shelf(600,6),shelf(1800,1,{tv:true,drawers:3}),shelf(600,6)]],
  ['Kirish xonasi garderobi',2100,2200,550,[shelf(450,6),hang(900,2),shelf(300,5),hang(450,0)]],
];
export const designerModules=layouts.map(([name,w,h,d,bays],i)=>({
  id:`design-${String(i+1).padStart(2,'0')}`,name,category:i===9?'TV zona':'Shkaf',kind:i===9?'base':'wardrobe',
  w,h,d,leg:0,doors:0,drawers:0,shelves:0,installHeight:0,layoutSpec:{bays},
}));

