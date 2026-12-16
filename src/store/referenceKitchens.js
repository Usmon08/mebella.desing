import {createModule,defaultSettings} from '../core/catalog.js';

export const referenceKitchens = [
  {name:'Kaşmir va eman · L oshxona',size:'4 350 mm · L shakl',file:'01-kashmir-eman-l'},
  {name:'Eman va oq · 3 600 mm oshxona',size:'3 600 mm · to‘g‘ri qator',file:'02-eman-oq-3600'},
  {name:'Oq va shisha · 4 240 mm oshxona',size:'3 640 + 600 mm · to‘g‘ri qator',file:'03-oq-shisha-4240'},
  {name:'Zaytun va vitrina · 3 000 mm oshxona',size:'3 000 × 2 710 mm',file:'04-zaytun-vitrina-3000'},
  {name:'Orolli L oshxona · 3 000 × 2 400 mm',size:'1 500 × 750 mm orol',file:'05-orolli-l-3000-2400'}
];

const quartz={id:'sample-quartz',name:'Iliq oq kvarts',type:'Stoleshnitsa',maker:'Namuna katalog',
  color:'#E4DBCC',thickness:38,w:4100,h:900,price:0,grain:false};
const lightOak='egger1';
const walnut='egger4';
const upperWhite='mdf0';
const noHandle={facadeStyle:'gola'};

function cabinet(id,name,w,options={}){
  return {...createModule(id),name,w,...options};
}
function lower(id,name,w,h,front,options={}){
  return cabinet(id,name,w,{h,body:front,front,worktop:quartz.id,...options});
}
function upper(id,name,w,h,front,options={}){
  return cabinet(id,name,w,{h,d:350,body:front,front,y:1500,...options});
}
function hood(w,y,d=420,h=90,frontOffset=0){
  return cabinet('mod70','Dudburon',w,{y,z:frontOffset,d,h});
}

function run([x,z,rotation],...items){
  return items.map(module=>{
    const placed={...module,x:x+(rotation===0?0:module.z*(rotation===90?1:-1)),
      z:z+(rotation===0?module.z:0),rotation};
    if(rotation===0)x+=module.w;
    else z+=rotation===90?-module.w:module.w;
    return placed;
  });
}

function cashmere(){
  const h=850, pale='mdf2';
  return {room:{w:4490,h:2550,d:3300},modules:[
    ...run([0,0,0],
      lower('mod5','Burchak tutashuv shkafi',600,h,walnut,{...noHandle,doors:1}),
      lower('mod8','Ziravor tortmalari',450,h,walnut,{...noHandle,drawers:2}),
      lower('mod11','Plita va qozon tortmalari',900,h,walnut,{...noHandle,drawers:2,hasHob:true}),
      lower('mod3','Idishlar shkafi',450,h,walnut,noHandle),
      lower('mod3','Idishlar shkafi',450,h,walnut,noHandle),
      cabinet('mod22','Pech va mikroto‘lqinli penal',600,{h:2450,d:640,front:pale,body:walnut,
        hasOven:true,hasMicrowave:true,drawers:2,doors:1,shelves:1}),
      cabinet('mod58','Grafit sovutgich',900,{h:1850,front:'graphite'})),
    ...run([0,2350,90],
      lower('mod5','Deraza yonidagi pastki shkaf',650,h,walnut,noHandle),
      lower('mod19','Deraza osti moykasi',800,h,walnut,noHandle),
      lower('mod1','Burchak oldi shkafi',300,h,walnut,noHandle)),
    ...run([150,0,0],
      upper('mod14','Kaşmir osma shkaf',450,900,pale),
      upper('mod21','Ziravorlar uchun ochiq tokcha',450,900,walnut,{shelves:3}),
      upper('mod17','Dudburon ustidagi shkaf',900,900,pale),
      upper('mod17','Osma idish javoni',900,900,pale)),
    ...run([1200,0,0],hood(600,1420,380,80)),
    ...run([3450,0,0],upper('mod57','Sovutgich ustidagi antresol',900,600,pale,{y:1850,d:600})),
    ...run([0,2250,90],cabinet('mod68','Moyka ustidagi deraza',1450,{y:950,h:1390,body:'graphite'}))
  ]};
}

function oakAndWhite(){
  const h=900, pale='white';
  return {room:{w:3730,h:2530,d:2770},modules:[
    ...run([0,0,0],
      cabinet('mod22','Ikki texnikali baland penal',600,{h:2450,d:600,body:lightOak,front:pale,
        hasOven:true,hasMicrowave:true,doors:2,drawers:0,shelves:1}),
      lower('mod10','Oq uch tortmali shkaf',600,h,pale,noHandle),
      lower('mod10','Oq chuqur tortmalar',600,h,pale,{...noHandle,drawers:2}),
      lower('mod5','Oq ikki eshikli shkaf',600,h,pale,noHandle),
      lower('mod5','Tayyorlash zonasi',600,h,pale,noHandle),
      lower('mod19','Qora moyka shkafi',600,h,pale,noHandle)),
    ...run([600,0,0],
      ...Array.from({length:5},(_,i)=>upper('mod14','Eman osma shkafi '+(i+1),600,900,lightOak,{y:1550,d:330})))
  ]};
}

function glassAndWhite(){
  const h=850, top={worktop:'worktop'};
  const glazed=(w,tall,lift=false)=>upper('mod14','Romli shisha shkaf',w,tall,'white',
    {y:1570,d:350,glassFront:true,...(lift?{liftType:'gas',shelves:0}:{})});
  const liftRow=()=>[glazed(900,350,true),glazed(600,350,true)];
  return {room:{w:4390,h:2460,d:3000},modules:[
    ...run([0,0,0],
      lower('mod19','900 mm moyka shkafi',900,h,upperWhite,top),
      lower('mod5','600 mm idish shkafi',600,h,upperWhite,{...top,doors:1}),
      lower('mod1','340 mm butilka shkafi',340,h,upperWhite,top),
      lower('mod10','Uch tortmali shkaf',600,h,upperWhite,top),
      lower('mod10','Plita ostidagi ikki tortma',600,h,upperWhite,{...top,drawers:2,hasHob:true}),
      lower('mod10','Uch tortmali chet shkaf',600,h,upperWhite,top),
      cabinet('mod22','2 270 mm texnika penali',600,{h:2270,d:600,front:upperWhite,body:'white',
        hasOven:true,hasMicrowave:true,doors:1,drawers:1,shelves:1})),
    ...run([0,0,0],...liftRow()),
    ...run([0,0,0],...liftRow().map(m=>({...m,y:1920}))),
    ...run([1500,0,0],{...glazed(940,700),doors:2}),
    ...run([2440,0,0],hood(600,1550,470,720)),
    ...run([3040,0,0],glazed(600,700))
  ]};
}

function olive(){
  const h=910, sage='mdf3';
  return {room:{w:3130,h:2710,d:2750},modules:[
    ...run([0,0,0],
      lower('mod5','Zaytun chap shkafi',600,h,sage,{...noHandle,doors:1}),
      lower('mod5','Zaytun idishlar shkafi',600,h,sage,{...noHandle,doors:1}),
      lower('mod11','900 mm plita va chuqur tortmalar',900,h,sage,{...noHandle,drawers:2,hasHob:true}),
      lower('mod5','Zaytun o‘ng shkafi',600,h,sage,{...noHandle,doors:1}),
      lower('mod1','300 mm chet shkaf',300,h,sage,noHandle)),
    ...run([0,0,0],
      upper('mod13','Chap oq osma shkaf',400,700,upperWhite,{y:1510}),
      upper('mod13','Chap shisha vitrina',400,700,'graphite',{y:1510,body:lightOak,glassFront:true,shelves:2}),
      upper('mod13','Oq osma shkaf',400,700,upperWhite,{y:1510}),
      upper('mod17','Dudburon usti shkafi',900,485,upperWhite,{y:1725}),
      upper('mod13','O‘ng shisha vitrina',400,700,'graphite',{y:1510,body:lightOak,glassFront:true,shelves:2}),
      upper('mod14','O‘ng oq osma shkaf',500,700,upperWhite,{y:1510})),
    ...run([1200,0,0],hood(900,1615,405,110)),
    ...run([0,0,0],
      ...Array.from({length:6},(_,i)=>upper('mod56','Zaytun antresoli '+(i+1),500,500,sage,
        {y:2210,d:380,antresolDoorOpening:'top'})))
  ]};
}

function island(){
  const pale='mdf2',h=900;
  return {room:{w:3000,h:2710,d:3400},modules:[
    ...run([0,0,0],
      lower('mod5','Chap tayyorlash shkafi',600,h,lightOak,noHandle),
      lower('mod10','Plita ostidagi tortmalar',600,h,lightOak,{...noHandle,hasHob:true}),
      lower('mod10','Uch tortmali saqlash bloki',600,h,lightOak,noHandle),
      lower('mod5','O‘ng tayyorlash shkafi',600,h,lightOak,noHandle),
      lower('mod5','L burchak tutashuv shkafi',600,h,lightOak,{...noHandle,doors:1})),
    ...run([3000,600,-90],
      lower('mod19','Deraza osti moykasi',600,h,lightOak,noHandle),
      lower('mod5','O‘ng qanot shkafi',600,h,lightOak,noHandle),
      cabinet('mod58','O‘ng qanot sovutgichi',600,{z:15,d:585,h:2100,front:'graphite'})),
    ...run([0,0,0],
      upper('mod15','Chap osma shkaf',600,700,pale,{y:1530}),
      upper('mod15','Dudburon ustidagi osma shkaf',600,700,pale,{y:1530}),
      upper('mod15','Osma shkaf A',600,700,pale,{y:1530}),
      upper('mod15','Osma shkaf B',600,700,pale,{y:1530}),
      upper('mod15','O‘ng osma shkaf',600,700,pale,{y:1530})),
    ...run([600,0,0],hood(600,1450,400,80)),
    ...run([3000,800,-90],cabinet('mod68','Moyka ustidagi deraza',900,{y:1020,h:1100,body:'graphite'})),
    ...run([3000,1800,-90],upper('mod56','Sovutgich usti antresoli',600,440,lightOak,{y:2100,d:580})),
    ...run([100,1570,0],
      lower('mod5','Orol chap saqlash shkafi',750,862,lightOak,{...noHandle,worktop:null}),
      lower('mod10','Orol o‘ng tortmali shkafi',750,862,lightOak,{...noHandle,worktop:null})),
    ...run([100,0,0],cabinet('mod61','Orol kvarts usti 1 500 × 750',1500,{h:38,d:750,y:862,z:1570,
      front:quartz.id,worktop:quartz.id}))
  ]};
}

const designs=[cashmere,oakAndWhite,glassAndWhite,olive,island];

export function referenceKitchen(name){
  const index=referenceKitchens.findIndex(item=>item.name===name);
  if(index<0)return null;
  const {modules,room}=designs[index]();
  return {
    format:'Mebel3D',version:2,jobId:crypto.randomUUID(),name,modules,room,
    materials:[{...quartz}],
    settings:{...defaultSettings,lowerCabinetLayout:1},
    customCatalog:[]
  };
}

