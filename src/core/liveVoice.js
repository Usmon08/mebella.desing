import {parseWorkshopVoice} from './voiceWorkshop.js'
import {partsForModule,isAppliance} from './parametricEngine.js'
import {placementIssue} from '../scene/placement.js'

const clean=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/[’‘ʼʻ`´]/g,"'").replace(/\s+/g,' ').trim()
const numbers={bir:1,ikki:2,uch:3,"to'rt":4,besh:5,olti:6,yetti:7,sakkiz:8,"to'qqiz":9,"o'n":10,yigirma:20,"o'ttiz":30,qirq:40,ellik:50,oltmish:60,yetmish:70,sakson:80,"to'qson":90}
const wordPattern=Object.keys(numbers).concat('yuz','ming').join('|')
function numericWords(s){
 return s.replace(new RegExp("\\b(?:"+wordPattern+")(?:\\s+(?:"+wordPattern+"))*\\b","g"),words=>{
  let total=0,g=0;for(const w of words.split(' ')){if(w==='ming'){total+=(g||1)*1000;g=0}else if(w==='yuz')g=(g||1)*100;else g+=numbers[w]||0}return String(total+g)
 })
}
const toMM=(n,u)=>Number(n.replace(',','.'))*({sm:10,cm:10,dm:100,m:1000,metr:1000}[u]||1)
const dimensionPattern=/(\d+(?:[.,]\d+)?)\s*(millimetr|santimetr|metr|mm|sm|cm|dm|m)(?:lik|li|ga)?\b/g
export function splitVoiceCommands(text){
 const s=clean(text);if(!s||s.length>800)throw Error('Buyruqni qisqaroq ayting.')
 const commands=s.replace(/\b(?:va\s+)?(?:undan\s+keyin|keyin\s+esa|so'ngra|so'ng|keyin)\b/g,';').split(/[;!?]|\.(?=\s|$)|(?<=qo'y|qo'sh|joyla|och|yarat|qil)\s+va\s+/).map(q=>q.trim().replace(/^(?:birinchi bo'lib|avval|endi|iltimos|va)\s+/,'')).filter(Boolean)
 if(commands.length>12)throw Error('Bir buyruqda 12 tadan ortiq amal bo‘lmasin.')
 return commands
}
const kindOf=s=>/moy[kg]a|rakovina|moygi/.test(s)?'sink':/tort[mn]a|tortnali/.test(s)?'drawer':/antresol/.test(s)?'antresol':/yuqori|osma/.test(s)?'wall':/muzlatgich|sovutgich/.test(s)?'fridge':/idish yuv/.test(s)?'dishwasher':/duxovka|pech/.test(s)?'oven':/burchak/.test(s)?'corner':/penal|baland shkaf/.test(s)?'tall':/shkaf|modul|tumba|ishka/.test(s)?'base':null
export function parseLiveAction(raw){
 let s=numericWords(clean(raw).replace(/\b(bir|ikki|uch|to'rt|besh|olti|yetti|sakkiz|to'qqiz)ta\b/g,'$1 ta')).replace(/millimetr/g,'mm').replace(/santimetr/g,'sm').replace(/([0-9])\s*ta\s*(tort[mn]a(?:li)?)/g,'$1 $2').replace(/[.!?]+$/,'')
 if(/^(?:yangi|bo'sh|yangi bo'sh) loyiha(?:ni)? (?:och|yarat|boshl[aa])$/.test(s))return {kind:'new'}
 if(/^(?:to'xtat|stop|yetarli|tinglashni to'xtat)$/.test(s))return {kind:'stop'}
 const selection=s.match(/^(?:modul|shkaf)(?:ni)?\s+(\d+)\s*(?:ni\s+)?tanla$|^(\d+)\s*(?:chi|inchi|-)\s*(?:modul|shkaf)(?:ni)?\s+tanla$/)
 if(selection)return {kind:'selectModule',index:Number(selection[1]||selection[2])}
 if(/^(?:oxirgi|so'nggi) modul(?:ni)? tanla$/.test(s))return {kind:'selectModule',index:-1}
 if(/^(?:tanlangan|oxirgi) modul(?:ni)? (?:o'chir|olib tashla)$/.test(s))return {kind:'removeSelected',last:/^oxirgi/.test(s)}
 if(/^(?:3d|uch o'lchamli) (?:ko'rinish|sahna)(?:ga)? (?:o't|ko'rsat)$/.test(s))return {kind:'view'}
 if(/^(?:hammasini|loyihani) ko'rsat$/.test(s))return {kind:'view'}
 const room=s.match(/^xona(?:ni|ning)?\s+(eni|balandligi|bo'yi|chuqurligi)\s*(\d+(?:[.,]\d+)?)\s*(mm|sm|cm|dm|metr|m)\s*(?:ga )?(?:qil|sozla|o'zgartir)$/)
 if(room){const axis=room[1]==='eni'?'w':room[1]==='chuqurligi'?'d':'h',value=toMM(room[2],room[3]);if(value<500||value>50000)throw Error('Xona o‘lchami 500–50000 mm bo‘lsin.');return {kind:'roomSize',axis,value}}
 const pos=s.match(/^(?:tanlangan )?(?:modul|shkaf)(?:ni|ning)?\s+(x|y|z)\s*(?:ni)?\s*(\d+(?:[.,]\d+)?)\s*(mm|sm|cm|dm|m|metr)\s*(?:ga )?(?:qil|sozla|joyla)$/)
 if(pos)return {kind:'moveModule',axis:pos[1],value:toMM(pos[2],pos[3])}
 const turn=s.match(/^(?:tanlangan )?(?:modul|shkaf)(?:ni)?\s+(\d+)\s*(?:gradus|daraja)\s*(?:ga )?bur$/)
 if(turn)return {kind:'rotateModule',value:Number(turn[1])%360}
 const kind=kindOf(s)
 if(kind&&/(?:qo'sh|qo'y|joyla|o'rnat)(?:ing|inglar|asiz)?$/.test(s)){
   const dimensions=[...s.matchAll(dimensionPattern)].map(m=>({index:m.index,value:toMM(m[1],m[2]),raw:m[0]}));
   const explicitWidth=s.match(/(?:eni|kengligi)\s*(\d+(?:[.,]\d+)?)\s*(mm|sm|cm|dm|m|metr)\b/)
   const width=explicitWidth?toMM(explicitWidth[1],explicitWidth[2]):dimensions[0]?.value
   if(!Number.isFinite(width)||width<150||width>3000)throw Error(width<150?'Modul eni '+width+' mm dedingiz. Masalan 800 mm yoki 80 sm deb aniq qayta ayting.':'Modul enini 150–3000 mm oralig‘ida ayting.')
   const height=s.match(/(?:balandligi|bo'yi)\s*(\d+(?:[.,]\d+)?)\s*(mm|sm|cm|dm|m|metr)\b/)
   const depth=s.match(/chuqurligi\s*(\d+(?:[.,]\d+)?)\s*(mm|sm|cm|dm|m|metr)\b/)
   const drawers=s.match(/(\d+)\s*(?:ta\s*)?tort[mn]a(?:li)?\b/)
   const doors=s.match(/(\d+)\s*(?:ta\s*)?eshikli\b/)
   if(dimensions.length>1&&!height&&!depth&&!explicitWidth)throw Error('Eni, balandligi va chuqurligini alohida nomlab ayting.')
   const count=drawers?Number(drawers[1]):undefined,doorCount=doors?Number(doors[1]):undefined
   if(count!==undefined&&(!Number.isInteger(count)||count<1||count>12))throw Error('Tortmalar soni 1–12 ta bo‘lsin.')
   if(doorCount!==undefined&&(!Number.isInteger(doorCount)||doorCount<1||doorCount>4))throw Error('Eshiklar soni 1–4 ta bo‘lsin.')
   if(count&&doorCount)throw Error('Tortma va eshik aralash modulni katalogdan aniq tanlang.')
   const direction=/chapiga|chap\s+tomoniga|chap\s+yoniga/.test(s)?'left':/ustiga|tepasiga/.test(s)?'above':/tagiga|ostiga/.test(s)?'below':/o'ngiga|o'ng\s+tomoniga|yoniga|yonidan/.test(s)?'right':'auto'
   return {kind:'addModule',moduleKind:kind,width,drawers:count,doors:doorCount,height:height?toMM(height[1],height[2]):undefined,depth:depth?toMM(depth[1],depth[2]):undefined,direction}
 }
 // Preserve selected-detail, material, hinge, undo and other validated voice commands.
 return {kind:'legacy',text:raw,action:parseWorkshopVoice(raw)}
}
export function planLiveCommands(raw){return splitVoiceCommands(raw).map(parseLiveAction)}
export function makeVoiceModule(action,project,selected,defs,create,nextPosition,stock){
 if(action.kind!=='addModule')throw Error('Noto‘g‘ri modul buyrug‘i.')
 if(project.modules.length>=500)throw Error('Loyiha modul chegarasiga yetdi.')
 const k=action.moduleKind
 const matching=defs.filter(d=>k==='antresol'?d.category==='Antresol':d.kind===k&&(['base','drawer','sink','oven','corner'].includes(k)?d.category==='Pastki modul':k==='wall'?d.category==='Yuqori modul':true))
 const weight=d=>Math.abs(d.w-action.width)+(action.drawers!==undefined&&d.drawers!==action.drawers?50000:0)+(action.doors!==undefined&&d.doors!==action.doors?50000:0)
 const def=matching.sort((a,b)=>weight(a)-weight(b)||String(a.id).localeCompare(String(b.id)))[0]
 if(!def)throw Error('Mos modul katalogda yo‘q.')
 if(k==='corner'&&def.w!==action.width)throw Error('L-burchak uchun 800, 900 yoki 1000 mm katalog andozasini ayting.')
 if(action.height!==undefined&&(!Number.isFinite(action.height)||action.height<150||action.height>6000))throw Error('Balandlik 150–6000 mm bo‘lsin.')
 if(action.depth!==undefined&&(!Number.isFinite(action.depth)||action.depth<100||action.depth>3000))throw Error('Chuqurlik 100–3000 mm bo‘lsin.')
 const m=create({...def,w:action.width,...(action.height?{h:action.height}:{}),...(action.depth?{d:action.depth}:{}),...(action.drawers?{drawers:action.drawers,doors:0}:{}),...(action.doors?{doors:action.doors}:{})},project)
 m.w=action.width;if(action.height)m.h=action.height;if(action.depth)m.d=action.depth
 if(action.drawers){m.drawers=action.drawers;m.doors=0;m.name=action.drawers+' tortmali '+m.w+' mm'}
 else if(action.doors){m.doors=action.doors;m.name=action.doors+' eshikli '+m.w+' mm '+(k==='wall'?'yuqori shkaf':'shkaf')}
 else if(k!=='corner')m.name=({sink:'Moyka shkafi',drawer:'Tortmali shkaf',base:'Pastki shkaf',wall:'Yuqori shkaf',antresol:'Antresol',tall:'Penal',oven:'Pech shkafi',fridge:'Sovutgich',dishwasher:'Idish yuvish mashinasi'}[k]||def.name)+' '+m.w+' mm'
 const dir=action.direction, anchor=selected||null
 if(dir!=='auto'){
   if(!anchor)throw Error('Joylashuv uchun avval modul tanlang.')
   if(Math.abs((anchor.rotation||0)%360)>.001)throw Error('Burilgan modul yoniga joylashni qo‘lda aniq belgilang.')
   m.x=dir==='left'?anchor.x-m.w:dir==='right'?anchor.x+anchor.w:anchor.x
   m.z=anchor.z;m.y=dir==='above'?anchor.y+anchor.h:dir==='below'?anchor.y-m.h:anchor.y
 }else Object.assign(m,nextPosition(project.modules,m))
 // Normal default row placement stays in line; never silently relocate an explicit placement.
 const room=project.room||project.settings?.room,hit=placementIssue(m,project.modules,room,stock)
 if(hit)throw Error(hit.message)
 const parts=partsForModule(m,project,stock)
 if(!isAppliance(m)&&(!parts.length||parts.some(p=>!['w','h','t'].every(k=>Number.isFinite(p[k])&&p[k]>0))))throw Error('Modul konstruksiyasi noto‘g‘ri; boshqa o‘lcham tanlang.')
 if(action.doors!==undefined&&parts.filter(p=>p.role==='door').length!==action.doors)throw Error('Bu andozada ko‘rsatilgan eshiklar soni yig‘ilmadi.')
 if(action.drawers!==undefined&&parts.filter(p=>p.role==='drawerFront').length!==action.drawers)throw Error('Bu o‘lchamdagi tortmalarni katalog andozasi yig‘a olmadi.')
 return m
}
