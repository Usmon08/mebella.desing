const panel=(x,y,w,h,mat='mdf2',z=40,round=0)=>({type:'panel',x,y,z,w,h,d:18,mat,round});
const slats=(x,w,h=2600,mat='walnut',step=45)=>({type:'slats',x,y:0,z:0,w,h,d:35,mat,step});
const cabinet=(x,y,w,h,doors=1,drawers=0,mat='walnut',front='mdf2',extra={})=>({type:'cabinet',x,y,z:60,w,h,d:400,doors,drawers,mat,front,...extra});
const shelf=(x,y,w,mat='walnut')=>({type:'panel',x,y,z:40,w,h:28,d:300,mat});
const screen=(x,y,w=1500)=>({type:'screen',x,y,z:115,w,h:w*9/16,d:28,mat:'mdf1'});
const tower=(x,y,w,h,mat='walnut',glass=false)=>cabinet(x,y,w,h,glass?1:0,0,mat,mat,{shelves:4,glass,d:300,lit:true});
const row=(x,y,w,h,n,mat,front,extra={})=>Array.from({length:n},(_,i)=>cabinet(x+i*w/n,y,w/n,h,1,0,mat,front,{...extra,roundLeft:i===0&&!extra.outerRightOnly?extra.radius:0,roundRight:i===n-1&&!extra.outerLeftOnly?extra.radius:0}));
const designs=[
 ['Travertin va yong‘oq — 01',3000,2600,[slats(0,780),panel(300,850,2500,1500,'cream'),...row(0,250,3000,420,5,'walnut','walnut',{radius:160}),screen(650,1130,1850)]],
 ['Eman vitrina 2700 — 02',2700,2500,[panel(300,850,1750,1100,'sonoma'),slats(300,350,1950,'oak'),shelf(0,2240,1950,'sonoma'),tower(2350,450,350,2050,'sonoma',true),cabinet(0,0,650,450,1,0,'sonoma','white'),...Array.from({length:3},(_,i)=>[cabinet(650+i*450,0,450,260,0,1,'sonoma','white'),cabinet(650+i*450,260,450,190,0,0,'sonoma','white')]).flat(),cabinet(2000,0,700,450,1,0,'sonoma','white'),screen(700,1020,1250)]],
 ['Yoritilgan premium devor — 03',3300,2700,[slats(0,700,2700),panel(700,800,2150,1200),panel(700,2020,2150,680),tower(2850,700,450,2000),...row(0,270,1200,400,2,'walnut','white'),cabinet(1200,270,1200,400,2,0,'walnut','walnut',{glass:true}),...row(2400,270,900,400,2,'walnut','white'),screen(950,1000,1700)]],
 ['Marmar simmetriya — 04',3200,2700,[slats(0,750,2700),slats(2450,750,2700),panel(750,0,1700,2700,'marble'),...row(0,270,3200,360,4,'mdf2','mdf2'),screen(900,900,1400)]],
 ['O‘ng reyka travertin — 05',3000,2600,[slats(2000,1000),panel(200,850,2500,1500,'cream'),...row(0,250,3000,420,3,'walnut','walnut',{radius:160}),screen(650,1120,1700)]],
 ['Grafit marmar kompozitsiya — 06',3000,2700,[slats(250,1000,2700,'gray'),panel(850,900,1700,1250,'marble'),tower(2550,650,450,2050,'gray'),panel(0,0,3000,90,'graphite',60),cabinet(0,90,900,530,0,2,'gray','gray'),cabinet(900,90,650,530,2,0,'gray','gray'),cabinet(1550,90,900,530,0,2,'gray','gray'),cabinet(2450,90,550,530,1,0,'gray','gray'),shelf(0,620,3000,'marble'),screen(1050,1120,1300)]],
 ['Kapsula va qora vitrina — 07',3200,2400,[panel(130,400,2940,1950,'walnut',15,150),panel(150,420,2900,1910,'mdf2',38,130),tower(2680,580,480,1800,'walnut',true),...row(0,250,1200,360,2,'walnut','mdf2',{radius:160,outerLeftOnly:true}),cabinet(1200,250,700,360,0,2,'walnut','mdf2'),...row(1900,250,1300,360,2,'walnut','mdf2',{radius:160,outerRightOnly:true}),screen(800,950,1500)]],
 ['Chap vitrina 2800 — 08',2800,2400,[slats(2100,700,2400,'oak'),tower(0,550,350,1850,'sonoma',true),panel(700,850,1600,1100,'white'),...row(100,200,2600,350,5,'sonoma','white'),shelf(100,550,2600,'sonoma'),screen(780,1040,1440)]],
 ['Radius marmar va kutubxona — 09',3200,2700,[slats(100,3100,2700,'vintage'),{...panel(350,850,2300,1450,'marble',65,650),roundRight:false},tower(2700,650,500,2050,'vintage'),shelf(650,2400,1200,'vintage'),...row(0,180,1250,420,2,'vintage','mdf2',{radius:190,outerLeftOnly:true}),cabinet(1250,180,700,420,0,0,'vintage','mdf2',{shelves:1}),...row(1950,180,1250,420,2,'vintage','mdf2'),panel(160,0,55,180,'vintage',150),panel(3000,0,55,180,'vintage',150),screen(800,1110,1600)]],
 ['Vertikal qanotli modern — 10',3000,2600,[slats(0,1000,2600,'walnut',300),panel(1000,950,2000,1250,'graphite'),...row(0,0,2700,480,3,'mdf2','mdf2'),shelf(1000,720,2000,'graphite'),panel(2950,0,50,720,'graphite',60),screen(1400,1200,1400)]]
];
export const tvUnits=designs.map(([name,w,h,components],i)=>({id:'tv-reference-'+String(i+1).padStart(2,'0'),name,category:'TV zona',kind:'open',w,h,d:460,leg:0,installHeight:0,doors:0,drawers:0,shelves:0,body:'walnut',front:'mdf2',tvSpec:{w,h,d:460,reference:i+1,measured:[1,7].includes(i),components}}));
export function roundedOutline(w,h,r,left=true,right=true){
 r=Math.min(r,w/2,h/2);const out=[];
 for(const [cx,cy,start,on] of [[w-r,r,-90,right],[w-r,h-r,0,right],[r,h-r,90,left],[r,r,180,left]]){
  if(!on){out.push([cx<w/2?0:w,cy<h/2?0:h]);continue;}
  for(let i=0;i<=12;i++){const a=(start+i*90/12)*Math.PI/180;out.push([cx+r*Math.cos(a),cy+r*Math.sin(a)]);}
 }return out;
}

