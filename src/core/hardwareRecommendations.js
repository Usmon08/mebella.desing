import {productionDrillError} from './productionChecks.js';

/** Geometry-based recommendation only. An actual supplier article, load,
 * mounting and fixing chart cannot be inferred from the generic catalog. */
export function hardwareRecommendations(module,analysis){
 if(!module)return [];
 const parts=analysis.parts.filter(p=>p.moduleId===module.id);
 const holes=analysis.holes.filter(h=>h.moduleId===module.id);
 const catalog=new Map(analysis.hardwareCatalog.map(h=>[h.id,h]));
 const rows=[],add=(kind,title,detail,status='check',items=[])=>rows.push({kind,title,detail,status,items:items.map(id=>catalog.get(id)).filter(Boolean).map(({id,name})=>({id,name}))});
 const doors=parts.filter(p=>p.role==='door');
 if(doors.length){
   const folding=module.folding||module.cornerMechanism;
   const side=doors.filter(p=>['left','right'].includes(p.hingeSide||'left'));
   const lift=doors.filter(p=>p.hingeSide==='top');
   const slide=doors.filter(p=>p.hingeSide==='slide');
   const sideIds=new Set(side.map(p=>p.id));
   const sideHoles=holes.filter(h=>sideIds.has(h.partId)&&h.type==='hinge');
   const cups=sideHoles.filter(h=>h.diameter===35);
   const invalid=sideHoles.filter(h=>productionDrillError(parts.find(p=>p.id===h.partId),h));
   if(folding)add('mechanism','Burchak/buklama mexanizmi','Qanot geometriyasi va ochilish burchagiga mos maxsus mexanizm tanlang. Artikul, yuk va presadka andozasi alohida tasdiqlanadi.');
   else if(side.length){
     const sizes=side.map(p=>p.t);
     const missing=side.filter(p=>!cups.some(h=>h.partId===p.id));
     const blocked=invalid.length>0||missing.length>0;
     const pattern=({generic:'umumiy andoza','blum-clip':'45 × 9,5 mm andoza','hettich-sensys':'52 × 5,5 mm andoza'})[analysis.settings.hingePattern||'generic']||'umumiy andoza';
     add('hinge','Yon ochiladigan eshiklar · Ø35 petlya',side.length+' qanot; '+cups.length+' kosacha; fasad '+Math.min(...sizes)+'–'+Math.max(...sizes)+' mm, '+pattern+'. '+(blocked?'Kosacha yetishmaydi yoki petlya teshigi kontur/oyna kesimi bilan kesishadi. Avval presadkani tuzating.':'Kosacha o‘lchami bo‘yicha nomzod. Fasad vazni, qoplash turi, ochilish burchagi va mahkamlash chizmasini haqiqiy artikulda tekshiring.'),blocked?'blocked':'check',blocked?[]:['hinge','softHinge']);
   }
   if(lift.length)add('lift','Ko‘tarma eshik · ko‘tarish mexanizmi',lift.length+' qanot. Kuch (N) fasad vazni, markazi va ochilish geometriyasiga bog‘liq. Katalogdagi 80 N qiymati avtomatik mos deb olinmaydi.','check',['lift']);
   if(slide.length)add('slideDoor','Kupe eshigi · surilma rels to‘plami',slide.length+' qanot; profil, rels uzunligi, fasad og‘irligi va qalinligini to‘plam pasportidan tekshiring.','check',['coupe']);
 }
 const drawerSides=parts.filter(p=>p.role==='drawerSide');
 if(drawerSides.length||module.drawers>0){
   const shortest=Math.min(...drawerSides.map(p=>p.sz));
   const intended=Number(module.runnerLen)||450;
   const cap=Number.isFinite(shortest)?Math.floor(shortest):0;
   const groups=new Map();for(const p of drawerSides)groups.set(p.drawerIndex,(groups.get(p.drawerIndex)||0)+1);
   const pairCount=[...groups.values()].filter(n=>n>=2).length;
   const blocked=cap<intended||!pairCount||[...groups.values()].some(n=>n<2);
   const items=blocked?[]:intended===450?['slide']:[]; // 500 mm tandem is NOT interchangeable without construction change
   add('drawer','Tortma relsi · '+(blocked?(cap>0?'≤ '+cap+' mm': 'joy yetarli emas'):intended+' mm'),pairCount+' juft yon devor aniqlandi. '+(blocked?'Loyihadagi '+intended+' mm relsga sig‘maydi: tortma yonining haqiqiy chuqurligi '+cap+' mm. Qisqaroq nominal rels yoki yangi konstruksiya tanlang.':'Eng qisqa yon devor '+cap+' mm. Loyihadagi rels uzunligi '+intended+' mm dan oshmasin.')+' Modelning yon oralig‘i, mahkamlash va yuk jadvalini tekshiring; yashirin rels oddiy teleskopik relsga avtomatik almashtirilmaydi.',blocked?'blocked':'check',items);
 }
 return rows;
}
