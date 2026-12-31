// Independent guillotine optimizer for sheet saws. Public GibLab documentation describes
// the trim/kerf and operator constraints, not its proprietary search algorithm.
// Rectangles are real material, never inflated by a virtual blade on their far edges.
const E=1e-6,area=r=>r.w*r.h,positive=r=>r.w>E&&r.h>E;
const cap=(v,lo,hi,fallback)=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(+v)?Math.min(hi,Math.max(lo,+v)):fallback;
const rect=(x,y,w,h,last=null,turns=0)=>({x,y,w:Math.max(0,w),h:Math.max(0,h),last,turns});
const plain=({x,y,w,h})=>({x,y,w,h});
const smaller=(a,b)=>{for(let i=0;i<a.length;i++){if(Math.abs(a[i]-b[i])>E)return a[i]<b[i]}return false};
export function panelSawOptions(settings,offcut=false){
 const k=cap(settings.kerf,.1,20,4),m=cap(settings.margin,0,100,10);
 const trim=!(offcut&&settings.sawTrimOffcuts===false);
 const left=trim?cap(settings.sawTrimLeft,0,100,m):0,top=trim?cap(settings.sawTrimTop,0,100,m):0;
 return {kerf:k,left,top,right:trim?cap(settings.sawTrimRight,0,100,left):0,bottom:trim?cap(settings.sawTrimBottom,0,100,top):0,
  first:['length','width'].includes(settings.sawFirstCut)?settings.sawFirstCut:'auto',
  maxTurns:Math.floor(cap(settings.sawMaxTurns,0,20,6)),minStrip:cap(settings.sawMinStrip,0,20000,0),
  maxLength:cap(settings.sawMaxCutLength,0,20000,0),minPruning:cap(settings.sawMinPruning,0,100,0),
  stackHeight:cap(settings.sawPackageHeight,0,500,0),stackFill:cap(settings.sawPackageFill,0,100,90),
  grain:settings.sawRespectGrain!==false,rotation:settings.allowRotation!==false,
  minLong:cap(settings.sawRemnantLong,1,20000,300),minShort:cap(settings.sawRemnantShort,1,20000,150),
  minArea:cap(settings.sawRemnantArea,0,400,0)};
}
export function usableSheet(w,h,settings,offcut=false){
 const o=panelSawOptions(settings,offcut),edge=v=>v>0?v+o.kerf:0;
 return {x:edge(o.left),y:edge(o.top),w:w-edge(o.left)-edge(o.right),h:h-edge(o.top)-edge(o.bottom)};
}
export function usableRemnant(r,o){
 return Math.max(r.w,r.h)+E>=Math.max(o.minLong,o.minShort)&&Math.min(r.w,r.h)+E>=Math.min(o.minLong,o.minShort)&&area(r)/1e6+E>=o.minArea;
}
function slice(r,axis,amount,o,kind='part'){
 // First child is on the left/top. amount is the finished distance to the blade edge.
 const dim=axis==='X'?r.w:r.h,span=axis==='X'?r.h:r.w;
 if(amount<-E||amount>dim+E)return null;
 amount=Math.min(dim,Math.max(0,amount));
 if(dim-amount<=E)return {first:r,second:null,cut:null};
 const k=Math.min(o.kerf,dim-amount),rest=dim-amount-k;
 const turns=r.last&&r.last!==axis?r.turns+1:r.turns;
 if(kind!=='trim'){
  if(o.maxLength>0&&span>o.maxLength+E)return null;
  if(o.minPruning>0&&dim-amount+E<o.minPruning+o.kerf)return null;
  if(turns>o.maxTurns)return null;
  const forced=o.first==='length'?'Y':o.first==='width'?'X':null;
  if(!r.last&&forced&&axis!==forced)return null;
  if((!r.last||r.turns===0&&r.last===axis)&&o.minStrip>0&&amount+E<o.minStrip)return null;
 }
 // A machine maximum also applies to trim cuts.
 if(kind==='trim'&&o.maxLength>0&&span>o.maxLength+E)return null;
 const last=kind==='trim'?null:axis,directionTurns=kind==='trim'?0:turns;
 const head=axis==='X'?rect(r.x,r.y,amount,r.h,last,directionTurns):rect(r.x,r.y,r.w,amount,last,directionTurns);
 const tail=axis==='X'?rect(r.x+amount+k,r.y,rest,r.h,last,directionTurns):rect(r.x,r.y+amount+k,r.w,rest,last,directionTurns);
 const position=(axis==='X'?r.x:r.y)+amount; // near edge of blade, not centre-line
 const cut={axis,position,kind,kerf:k,length:span,turns:directionTurns,parent:plain(r),first:plain(head),second:plain(tail),
  x1:axis==='X'?position:r.x,y1:axis==='Y'?position:r.y,x2:axis==='X'?position:r.x+r.w,y2:axis==='Y'?position:r.y+r.h};
 return {first:head,second:positive(tail)?tail:null,cut};
}
function trimSheet(w,h,o){
 let root=rect(0,0,w,h),cuts=[],trimArea=0;
 const steps=[['X',o.left,true],['X',o.right,false],['Y',o.top,true],['Y',o.bottom,false]];
 for(const [axis,margin,near] of steps){
  if(!margin)continue;
  if(o.minPruning>0&&margin+E<o.minPruning)return null;
  const dim=axis==='X'?root.w:root.h;
  const amount=near?margin:dim-margin-o.kerf;
  if(amount<=E||dim-amount<=E)return null;
  const result=slice(root,axis,amount,o,'trim');
  if(!result?.cut||!result.second)return null;
  trimArea+=area(near?result.first:result.second);
  cuts.push({...result.cut,discard:near?'first':'second'});root=near?result.second:result.first;
 }
 return positive(root)?{root,cuts,trimArea}:null;
}
function turnsFor(p,o){
 if(p.grain&&o.grain)return [p.grainAxis==='y'];
 return o.rotation&&p.w!==p.h?[false,true]:[false];
}
function candidate(r,p,rotated,axis,o,strategy){
 const w=rotated?p.h:p.w,h=rotated?p.w:p.h;
 if(w>r.w+E||h>r.h+E)return null;
 const a=slice(r,axis,axis==='X'?w:h,o);if(!a)return null;
 const secondAxis=axis==='X'?'Y':'X',b=slice(a.first,secondAxis,secondAxis==='X'?w:h,o);if(!b)return null;
 if(Math.abs(b.first.w-w)>E||Math.abs(b.first.h-h)>E)return null;
 const free=[a.second,b.second].filter(Boolean);
 const cuts=[a.cut,b.cut].filter(Boolean);
 const dx=r.w-w,dy=r.h-h,largest=Math.max(0,...free.filter(v=>usableRemnant(v,o)).map(area));
 const length=cuts.reduce((s,c)=>s+c.length,0),waste=area(r)-w*h;
 const score=strategy===0?[Math.min(dx,dy),Math.max(dx,dy),length,-largest]:
  strategy===1?[waste,-largest,length,Math.min(dx,dy)]:
  strategy===2?[length,waste,-largest,Math.min(dx,dy)]:
  [Math.min(dx,dy),Math.max(dx,dy),axis===(dx>dy?'X':'Y')?0:1,length,-largest];
 return {r,w,h,rotated,free,cuts,part:b.first,score};
}
function bestFit(bin,p,strategy,axisPref){
 let best=null;
 for(const r of bin.free)for(const rotated of turnsFor(p,bin.o)){
  for(const axis of axisPref==='Y'?['Y','X']:['X','Y']){
   const c=candidate(r,p,rotated,axis,bin.o,strategy);
   if(c&&(!best||smaller(c.score,best.score)))best=c;
  }
 }
 return best;
}
function makeBin(mat,p,w,h,settings,offcut){
 const o=panelSawOptions(settings,Boolean(offcut)),trim=trimSheet(w,h,o);
 if(!trim||!positive(trim.root))return null;
 const sheet={material:mat.id,materialName:mat.name,thickness:p.t,w,h,offcutId:offcut?.id,location:offcut?.location,
  price:offcut?0:mat.price,pricedByArea:p.role==='worktop'||p.role==='glass',items:[],cuts:trim.cuts,usedArea:0,
  usable:plain(trim.root),trimArea:trim.trimArea/1e6,panelSaw:true};
 return {o,free:[trim.root],sheet};
}
function finish(bin){
 const s=bin.sheet;
 s.remnants=bin.free.filter(positive).map(r=>({...plain(r),reusable:usableRemnant(r,bin.o)}));
 s.remnantArea=s.remnants.filter(r=>r.reusable).reduce((a,b)=>a+area(b)/1e6,0);
 s.kerfArea=s.cuts.reduce((a,b)=>a+b.kerf*b.length/1e6,0);
 s.cutLength=s.cuts.reduce((a,b)=>a+b.length,0)/1000;
 s.cutCount=s.cuts.length;
 s.turnCount=Math.max(0,...s.cuts.map(c=>c.turns||0));
 s.scrapArea=Math.max(0,s.w*s.h/1e6-s.usedArea-s.remnantArea);
 s.wastePct=100*(1-s.usedArea/(s.w*s.h/1e6));
 s.cuts=s.cuts.map((c,i)=>({...c,step:i+1}));
 return s;
}
function once(parts,stock,settings,offcuts,compare,strategy,axisPref,size){
 const available=[...offcuts].filter(p=>Number.isFinite(p.w)&&Number.isFinite(p.h)&&p.w>0&&p.h>0).sort((a,b)=>area(a)-area(b)||String(a.id).localeCompare(String(b.id)));
 const groups=new Map(),bins=[],unplaced=[];
 for(const p of [...parts].sort(compare)){
  const mat=stock.get(p.material),priced=p.role==='worktop'||p.role==='glass';
  const dims=mat?size(mat,settings):{},w=dims.w,h=dims.h;
  if(!mat||![w,h,p.w,p.h,p.t].every(v=>Number.isFinite(v)&&v>0)){unplaced.push({...p,reason:'Material yoki o‘lcham noto‘g‘ri'});continue;}
  if((p.manualDimensions||p.manualAssembly||p.manualMaterial)&&Math.abs((Number(mat.thickness)||p.t)-p.t)>.01){unplaced.push({...p,reason:'Detal qalinligiga mos katalog materiali tanlanmagan'});continue;}
  const groupKey=JSON.stringify([p.material,p.t,w,h,priced]);let group=groups.get(groupKey);
  if(!group){group=[];groups.set(groupKey,group)}
  let winner=null;
  const choose=(existing)=>{for(const b of existing){const c=bestFit(b,p,strategy,axisPref);if(c&&(!winner||smaller(c.score,winner.c.score)))winner={b,c};if(winner&&strategy===3)break}};
  choose(group.filter(b=>b.sheet.offcutId));
  if(!winner&&!priced){
   for(const offcut of available){if(offcut.material!==p.material||offcut.t!==p.t)continue;
    const b=makeBin(mat,p,offcut.w,offcut.h,settings,offcut);if(!b)continue;
    const c=bestFit(b,p,strategy,axisPref);if(c){winner={b,c};available.splice(available.indexOf(offcut),1);group.push(b);bins.push(b);break}
   }
  }
  if(!winner)choose(group.filter(b=>!b.sheet.offcutId));
  if(!winner){
   const b=makeBin(mat,p,w,h,settings),c=b&&bestFit(b,p,strategy,axisPref);
   if(!c){unplaced.push({...p,reason:'Ishchi list yoki stanok chekloviga sig‘maydi'});continue}
   winner={b,c};group.push(b);bins.push(b);
  }
  const {b,c}=winner,s=b.sheet;
  b.free=[...b.free.filter(r=>r!==c.r),...c.free];
  s.cuts.push(...c.cuts);
  s.items.push({partId:p.id,code:p.code,partName:p.name,moduleId:p.moduleId,moduleName:p.moduleName,x:c.part.x,y:c.part.y,w:c.w,h:c.h,rotated:c.rotated});
  s.usedArea+=c.w*c.h/1e6;
 }
 const sheets=bins.map((b,i)=>({...finish(b),number:i+1,id:'sheet-'+(i+1)}));
 // Suggest identical full-sheet layouts as a stack; no automatic machine dispatch.
 const stacks=new Map(),config=panelSawOptions(settings);
 if(config.stackHeight>0){
  for(const s of sheets){
   if(s.offcutId||s.pricedByArea||100-s.wastePct+E<config.stackFill)continue;
   const limit=Math.floor(config.stackHeight/s.thickness);if(limit<2)continue;
   const key=JSON.stringify([s.material,s.thickness,s.w,s.h,s.items.map(p=>[p.x,p.y,p.w,p.h]),s.cuts.map(c=>[c.axis,c.position,c.x1,c.y1,c.x2,c.y2,c.kerf])]);
   if(!stacks.has(key))stacks.set(key,[]);stacks.get(key).push(s);
  }
  let number=0;
  for(const group of stacks.values()){
   const n=Math.floor(config.stackHeight/group[0].thickness);
   for(let i=0;i<group.length;i+=n){const batch=group.slice(i,i+n);if(batch.length<2)continue;number++;batch.forEach((s,j)=>Object.assign(s,{stackId:number,stackIndex:j+1,stackSize:batch.length}));}
  }
 }
 return {sheets,unplaced};
}
export function panelSawNest(parts,stock,settings,offcuts,size){
 const longest=(a,b)=>Math.max(b.w,b.h)-Math.max(a.w,a.h)||area(b)-area(a);
 const sorts=[longest,(a,b)=>area(b)-area(a)||longest(a,b),(a,b)=>b.h-a.h||b.w-a.w,(a,b)=>b.w-a.w||b.h-a.h,(a,b)=>Math.min(b.w,b.h)-Math.min(a.w,a.h)||longest(a,b)];
 const combos=parts.length>1000?[[0,0,'X'],[1,1,'Y']]:parts.length>400?[[0,0,'X'],[1,1,'Y'],[2,0,'Y'],[3,1,'X']]:sorts.flatMap((_,i)=>[[i,0,'X'],[i,1,'Y'],[i,2,i%2?'X':'Y'],[i,3,'X']]);
 const score=r=>[r.unplaced.length,r.sheets.filter(s=>!s.offcutId&&!s.pricedByArea).length,
  r.sheets.filter(s=>!s.offcutId).reduce((sum,s)=>sum+s.w*s.h,0),
  r.sheets.reduce((sum,s)=>sum+s.scrapArea,0),
  r.sheets.reduce((sum,s)=>sum+s.cutLength,0),r.sheets.length];
 let best=null;
 for(const [sort,strategy,axis] of combos){
  const result=once(parts,stock,settings,offcuts,sorts[sort],strategy,axis,size);
  if(!best||smaller(score(result),score(best)))best=result;
 }
 return best||{sheets:[],unplaced:[]};
}
