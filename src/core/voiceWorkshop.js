// Voice-only local actions use recognized speech, not arbitrary AI-generated patches.
const normalize=v=>String(v??'').normalize('NFKC').toLowerCase().replace(/[’‘ʼʻ`´]/g,"'").replace(/[.!?]+$/,'').replace(/\s+/g,' ').trim();
const units={bir:1,ikki:2,uch:3,"to'rt":4,besh:5,olti:6,yetti:7,sakkiz:8,"to'qqiz":9};
const tens={"o'n":10,yigirma:20,"o'ttiz":30,qirq:40,ellik:50,oltmish:60,yetmish:70,sakson:80,"to'qson":90};
function wordsNumber(value){
 const t=value.trim();if(/^\d+(?:[.,]\d+)?$/.test(t))return Number(t.replace(',','.'));
 let sum=0,group=0;
 for(const w of t.split(' ')){if(Object.hasOwn(units,w))group+=units[w];else if(Object.hasOwn(tens,w))group+=tens[w];else if(w==='yuz')group=(group||1)*100;else if(w==='ming'){sum+=(group||1)*1000;group=0}else return NaN;}
 return sum+group;
}
const mm=(value,unit)=>wordsNumber(value)*(unit==='sm'||unit==='cm'||unit==='santimetr'?10:unit==='metr'||unit==='m'?1000:1);
export function parseWorkshopVoice(raw){
 let s=normalize(raw).replace(/ millimetr/g,' mm').replace(/ santimetr/g,' sm').replace(/ millimetrga/g,' mm ga');
 if(!s||s.length>250)throw Error('Bitta qisqa, aniq ovozli buyruq ayting.');
 if(/^(?:orqaga qaytar|qaytar|bekor qil|undo)$/.test(s))return {kind:'undo'};
 if(/^(?:takrorla|oldinga qaytar|redo)$/.test(s))return {kind:'redo'};
 if(/^(?:erkin|yangi erkin) modul(?:ni)? (?:yarat|qo'sh|och)$/.test(s))return {kind:'assembly'};
 const select=s.match(/^(?:detal(?:ni)?\s+(.+?)|(.+?)\s*(?:inchi|chi)?\s+detal(?:ni)?) (?:ni )?tanla$/);
 if(select){const n=wordsNumber(select[1]||select[2]);if(Number.isInteger(n)&&n>=1&&n<=1000)return {kind:'selectPart',index:n};}
 const add=s.match(/^(?:(tik|yotiq|gorizontal|yon|vertikal) )?detal(?:ni)? (?:qo'sh|joyla|yarat)$/);
 if(add)return {kind:'append',plane:add[1]==='yon'?'zy':['yotiq','gorizontal'].includes(add[1])?'xz':'xy'};
 const size=s.match(/^(?:(?:tanlangan )?detal(?:ning|ni)? )?(enini|eni|kengligini|bo'yini|bo'yi|balandligini|balandligi|chuqurligini|chuqurligi|qalinligini|qalinligi) (.+?)\s*(mm|sm|cm|metr|m)?\s*(?:ga )?(qil|sozla|o'zgartir|oshir|kamaytir)$/);
 if(size){
   const value=mm(size[2].trim(),size[3]);
   if(!Number.isFinite(value)||value<=0||value>15000)throw Error('O‘lchamni aniq millimetrda ayting.');
   const axis=/bo'y|baland/.test(size[1])?'sy':/chuqur/.test(size[1])?'sz':/qalin/.test(size[1])?'thickness':'sx';
   return {kind:'resize',axis,value,relative:size[4]==='oshir'?1:size[4]==='kamaytir'?-1:0,explicitPart:/^(?:tanlangan )?detal/.test(s)};
 }
 const move=s.match(/^detal(?:ni|ning)? (x|y|z)(?:ni)? (.+?)\s*(mm|sm|cm|metr|m)?\s*(?:ga )?(qil|sozla|siljit)$/);
 if(move){const value=mm(move[2],move[3]);if(!Number.isFinite(value)||Math.abs(value)>50000)throw Error('Detal joyini millimetrda ayting.');return {kind:'movePart',axis:move[1],value,relative:move[4]==='siljit'};}
 const addCabinet=s.match(/^(.+?)\s*(mm|sm|cm|metr|m)?\s+(pastki shkaf|pastki modul|yuqori shkaf|yuqori modul|moyka|rakovina|tortma|pech|muzlatgich|shkaf|modul)\s+(?:qo'sh|qo'y|joyla)$/);
 if(addCabinet){const w=mm(addCabinet[1],addCabinet[2]);if(!Number.isFinite(w)||w<=0||w>15000)throw Error('Modul enini aniq ayting.');return {kind:'catalog',width:w,name:addCabinet[3]}}
 // Existing validated module action parser handles exact material and hinge requests.
 if(/^(?:eshikni |fasadni |korpusni |chapdagi |o'ngdagi |tanlangan modul)/.test(s))return {kind:'moduleAction',command:s};
 throw Error('Buyruq tushunilmadi. “Detal 2 ni tanla”, “detal enini 650 mm qil”, “yotiq detal qo‘sh”, “erkin modul yarat” deb ayting.');
}
export const thicknessAxis=part=>part.plane==='xy'?'sz':part.plane==='xz'?'sy':'sx';
