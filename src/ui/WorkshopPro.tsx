import {tr} from '../i18n'
import {useAccountDocument,legacyValue} from '../../web/accountDocuments'
import React,{useEffect,useMemo,useState} from 'react'
import {readWarehouse,saveWarehouse} from '../../web/warehouse'
import {WarehouseStatus} from './WarehouseStatus'
import {arrangeWall,cloneGroup,visibleEdges,machiningError,templateHoles,flippedDrawingPart,flipHole,toolsForJob,readiness,requirements,inventoryRows,reserveInventory,costing,editCommand,finite} from '../core/workshopPro.js'
import {setPartEdgeBands} from '../core/edgebandEngine.js'
import {storageKey} from '../../web/cloud'
import {drillingDrawing} from '../views/drawings.js'
import {el,table} from '../views/common.js'
import {browserStudio,download} from '../../web/browser'
import {StockPanel} from './StockPanel'
import {readStock,analyzeWithStock} from '../core/offcuts.js'
import qrGenerator from '../share/vendor/qrcode.mjs'
import {analyze} from '../core/index.js'

const names={layout:'Joylashtirish',details:'Detal ishlovi',drilling:'Presadka',nesting:'Raskroy',inventory:'Material ombori',finance:'Moliya va hujjatlar',review:'Tayyorlik',commands:'Matn va AI'}
const labels:any={material:'Material',hardware:'Furnitura',consumables:'Sarf materiallari',edge:'Kromka',cutting:'Kesish',drilling:'Presadka (alohida xizmat)',labor:'Mehnat',delivery:'Transport',extra:'Qo‘shimcha xarajat'}
const money=(n:number)=>Math.round(n).toLocaleString('uz-UZ')+' so‘m'
const read=(key:string,fallback:any)=>{const value=localStorage.getItem(storageKey(key));return value?JSON.parse(value):fallback}
const write=(key:string,value:any)=>localStorage.setItem(storageKey(key),JSON.stringify(value))
function addQrPayload(qr:any,value:string){
 const previous=qrGenerator.stringToBytes
 try{qrGenerator.stringToBytes=(text:string)=>Array.from(new TextEncoder().encode(text));qr.addData(value,'Byte')}
 finally{qrGenerator.stringToBytes=previous}
}
function NumberField({label,value,set,min=0,max=50000}:any){return <label className="form-row">{label}<input type="number" min={min} max={max} step="any" value={value} onChange={e=>set(e.target.value)}/></label>}
async function printSheet(title:string,content:HTMLElement){
 for(const svg of content.querySelectorAll('svg')){svg.style.maxWidth='100%';svg.style.maxHeight='230mm';svg.style.height='auto'}
 const paper=el('div','rp-print',el('h1','',title),content);paper.id='report-print';document.body.append(paper)
 try{await browserStudio.printPdf(title)}finally{paper.remove()}
}
export function WorkshopPro({project,analysis,selected,edit,close,scene,openAI}:any){
 const [tab,Tab]=useState('layout'),[notice,Notice]=useState(''),[busy,Busy]=useState(false)
 const [ids,Ids]=useState<string[]>(selected?[selected.id]:[]),[wall,Wall]=useState('A'),[start,Start]=useState('0'),[gap,Gap]=useState('100')
 const [groupName,GroupName]=useState('Mening modullarim')
 const groupDoc=useAccountDocument<any[]>('module-groups',()=>legacyValue('mebella.moduleGroups.1',[])),groups=groupDoc.value
 const [utility,Utility]=useState<any>({type:'water',name:'Suv',x:0,y:600,z:0})
 const [offcutStock,OffcutStock]=useState(readStock)
 const offcutResult=useMemo(()=>analyzeWithStock(project,offcutStock),[project,offcutStock])
 const [sheetIndex,SheetIndex]=useState(0),[cutIndex,CutIndex]=useState(0)
 const [partId,PartId]=useState(analysis.parts.find((p:any)=>p.moduleId===selected?.id)?.id||analysis.parts[0]?.id||'')
 const part=analysis.parts.find((p:any)=>p.id===partId),module=project.modules.find((m:any)=>m.id===part?.moduleId)
 const [thickness,Thickness]=useState('18'),[edge,Edge]=useState('1'),[grain,Grain]=useState('y')
 const [op,Op]=useState<any>({kind:'groove',x:10,y:10,w:4,h:100,depth:4,toolDiameter:4})
 const drillDoc=useAccountDocument<any[]>('drill-templates',()=>legacyValue('mebella.drillTemplates.1',[])),templates=drillDoc.value
 const [templateName,TemplateName]=useState('Mening presadkam'),[templateIndex,TemplateIndex]=useState('0')
 const [flip,Flip]=useState('x'),[command,Command]=useState(''),[planned,Planned]=useState<any>(null)
 const [stock,Stock]=useState<any>(()=>readWarehouse('materials'))
 const [draftRev,DraftRev]=useState<number|null>(null)
 useEffect(()=>{const refresh=()=>{Stock(readWarehouse('materials'));OffcutStock(readStock())};window.addEventListener('warehouse-updated',refresh);return()=>window.removeEventListener('warehouse-updated',refresh)},[])
 const [payment,Payment]=useState(''),[paymentDate,PaymentDate]=useState(new Date().toLocaleDateString('en-CA'))
 const [draftQty,DraftQty]=useState<Record<string,string>>({}),[draftMinimum,DraftMinimum]=useState<Record<string,string>>({})
 const needs=useMemo(()=>requirements(analysis),[analysis]),rows=inventoryRows(stock,needs,project.jobId)
 const finance=project.settings.workshopFinance||{},cost=costing(analysis,finance)
 const issues=useMemo(()=>tab==='review'?readiness(project,analysis):[],[tab,project,analysis])
 const holes=analysis.holes.filter((h:any)=>h.partId===partId)
 async function run(task:()=>any){Busy(true);Notice('');try{await task()}catch(e:any){Notice(e.message||'Amal bajarilmadi.')}finally{Busy(false)}}
 function setting(key:string,value:any){edit((p:any)=>{p.settings[key]=value})}
 function updateFinance(patch:any){setting('workshopFinance',{...finance,...patch})}
 function detail(change:(d:any)=>void){if(!part||!module)throw Error('Detal tanlang.');edit((p:any)=>{const m=p.modules.find((m:any)=>m.id===module.id);m.detailSettings??={};const d=m.detailSettings[part.id.slice(m.id.length+1)]??={};change(d)})}
 async function stockEdit(change:(s:any)=>any,revision=stock.rev){
  const current=readWarehouse('materials')
  if(current.rev!==revision)throw Error('Ombor yangilangan. Kiritgan qiymatlaringiz yuborilmadi. Yangilashni bosib yangi qoldiqni tekshiring.')
  const next=await saveWarehouse('materials',revision,change(structuredClone(current)))
  Stock(next)
 }
 const selectedList=<div className="pro-module-list"><button onClick={()=>Ids(project.modules.map((m:any)=>m.id))}>Barchasini tanlash</button><button onClick={()=>Ids([])}>Tozalash</button>{project.modules.map((m:any)=><label key={m.id}><input type="checkbox" checked={ids.includes(m.id)} onChange={e=>Ids(e.target.checked?[...ids,m.id]:ids.filter(id=>id!==m.id))}/>{m.name} · {m.w} mm</label>)}</div>
 const partSelect=<label className="form-row">Detal<select value={partId} onChange={e=>PartId(e.target.value)}>{analysis.parts.map((p:any)=><option key={p.id} value={p.id}>{p.code} · {p.moduleName} / {p.name}</option>)}</select></label>
 return <div className="scrim"><section className="dialog wide workshop-pro" role="dialog" aria-modal="true" aria-label={tr("Ustaxona PRO")}><header><h2>{tr("Ustaxona PRO")}</h2><button onClick={close}>{tr("Yopish")}</button></header>
 <nav className="pro-tabs">{Object.entries(names).map(([key,name])=><button className={tab===key?'active':''} key={key} onClick={()=>{Tab(key);Notice('')}}>{name}</button>)}</nav>
 <div className="dialog-body"><fieldset disabled={busy}><div role="status" className="pro-notice">{notice}</div>
 {tab==='layout'&&<>
  {selectedList}<label className="form-row">Devor<select value={wall} onChange={e=>Wall(e.target.value)}><option value="A">Orqa</option><option value="B">{tr("O‘ng")}</option><option value="C">{tr("Old")}</option><option value="D">{tr("Chap")}</option></select></label>
  <NumberField label="Devordagi boshlanish (mm)" value={start} set={Start}/><NumberField label="Orqa bo‘shliq (mm)" value={gap} set={Gap}/>
  <button onClick={()=>run(()=>{const placed=arrangeWall(project,ids,wall,Number(start),Number(gap));edit((p:any)=>p.modules=p.modules.map((m:any)=>placed.find((n:any)=>n.id===m.id)||m));Notice('Tanlangan modullar devor bo‘ylab joylashtirildi.')})}>Devorga joylashtirish</button>
  <button onClick={()=>run(()=>{if(ids.length!==1)throw Error('Burchakka joylash uchun bitta modul tanlang.');const placed=arrangeWall(project,ids,wall,0,Number(gap));edit((p:any)=>p.modules=p.modules.map((m:any)=>placed.find((n:any)=>n.id===m.id)||m))})}>Burchakka moslash</button>
  <label className="form-row">Magnit masofasi (mm)<input type="number" min="1" max="100" value={project.settings.snapThreshold??25} onChange={e=>run(()=>setting('snapThreshold',finite(e.target.value,1,100)))}/></label>
  <label><input type="checkbox" checked={!!project.settings.proTransparent} onChange={e=>setting('proTransparent',e.target.checked)}/> Shaffof korpus</label>
  <label><input type="checkbox" checked={!!project.settings.proCollisions} onChange={e=>setting('proCollisions',e.target.checked)}/> To‘qnashuvlarni qizil ko‘rsatish</label>
  <button onClick={()=>run(()=>{const source=project.modules.filter((m:any)=>ids.includes(m.id));if(!source.length)throw Error('Modul tanlang.');if(source.some((m:any)=>(m.cornerStyle||m.kind==='corner')&&!['l_bifold','upper_corner'].includes(m.cornerStyle)))throw Error('Burchak moduli uchun uning katalogdagi chap/o‘ng variantini tanlang.');if(project.modules.length+source.length>500)throw Error('500 ta modul chegarasi.');const copies=cloneGroup(source,Number(start),Number(gap)).map((m:any)=>({...m,mirrorX:!m.mirrorX,name:m.name+' · simmetrik'}));edit((p:any)=>p.modules.push(...copies));Notice('Simmetrik nusxalar yaratildi. Joylashuv va qo‘lda berilgan presadkani tekshiring.')})}>Simmetrik nusxa yaratish</button>
  <h3>Kommunikatsiyalar</h3><label><input type="checkbox" checked={project.settings.showUtilities!==false} onChange={e=>setting('showUtilities',e.target.checked)}/> Nuqtalarni 3D sahnada ko‘rsatish</label>
  <label className="form-row">{tr("Turi")}<select value={utility.type} onChange={e=>Utility({...utility,type:e.target.value})}><option value="water">Suv · ko‘k</option><option value="electric">Elektr · sariq</option><option value="gas">Gaz · to‘q sariq</option></select></label>
  <label className="form-row">Nom<input value={utility.name} onChange={e=>Utility({...utility,name:e.target.value})}/></label>
  {['x','y','z'].map(k=><NumberField key={k} label={k.toUpperCase()+' (mm)'} value={utility[k]} set={(v:string)=>Utility({...utility,[k]:v})}/>)}
  <button onClick={()=>run(()=>{const point={...utility,id:crypto.randomUUID(),...Object.fromEntries(['x','y','z'].map(k=>[k,finite(utility[k],0,50000)]))};setting('utilities',[...(project.settings.utilities||[]),point])})}>Nuqta qo‘shish</button>
  {(project.settings.utilities||[]).map((u:any)=><div className="pro-row" key={u.id}><span>{u.name} · {u.type} · {u.x}, {u.y}, {u.z} mm</span><button onClick={()=>setting('utilities',project.settings.utilities.filter((v:any)=>v.id!==u.id))}>{tr("O‘chirish")}</button></div>)}
  <hr/><p>{groupDoc.error||(!groupDoc.ready?'Guruhlar yuklanmoqda…':'Hisob kutubxonasi · bulut')}</p><label className="form-row">Guruh nomi<input value={groupName} onChange={e=>GroupName(e.target.value)} maxLength={80}/></label>
  <button disabled={!groupDoc.ready||groupDoc.busy} onClick={()=>run(async()=>{const modules=project.modules.filter((m:any)=>ids.includes(m.id));if(!modules.length||!groupName.trim())throw Error('Modullarni va nomni tanlang.');const next=[...groups,{id:crypto.randomUUID(),name:groupName,modules:structuredClone(modules)}];await groupDoc.commit(next);Notice('Guruh hisobingizga bulutda saqlandi.')})}>Guruhni kutubxonaga saqlash</button>
  {groups.filter(g=>!g.personalTemplate).map(g=><div className="pro-row" key={g.id}><span>{g.name} · {g.modules.length} modul</span><button onClick={()=>run(()=>{if(project.modules.length+g.modules.length>500)throw Error('500 ta modul chegarasi.');const copy=cloneGroup(g.modules,Number(start),Number(gap));edit((p:any)=>p.modules.push(...copy));Notice('Guruh qo‘shildi. Joylashuvni tekshiring.')})}>Loyihaga qo‘shish</button><button disabled={!groupDoc.ready||groupDoc.busy} onClick={()=>run(async()=>{const next=groups.filter(x=>x.id!==g.id);await groupDoc.commit(next)})}>{tr("O‘chirish")}</button></div>)}
 </>}
 {tab==='details'&&<>
  {selectedList}<NumberField label="Korpus qalinligi (mm)" value={thickness} set={Thickness} min={3} max={80}/>
  <button onClick={()=>run(()=>{const t=finite(thickness,3,80);if(!ids.length)throw Error('Modul tanlang.');edit((p:any)=>{for(const m of p.modules)if(ids.includes(m.id))m.thickness=t});Notice('Qalinlik va parametrik detallar qayta hisoblandi. Qo‘lda berilgan detal o‘lchamlarini tekshiring.')})}>Qalinlikni qo‘llash</button>
  <button onClick={()=>run(()=>{edit((p:any)=>{for(const m of p.modules)if(ids.includes(m.id))m.continuousGrain=!m.continuousGrain})})}>Fasad naqshini davom ettirish / o‘chirish</button><p>Naqsh davomiyligi 3D ko‘rinishda. Raskroyda naqsh guruhini bir listda uzluksiz joylash alohida tekshiriladi.</p>
  <h3>Mexanizmlar</h3><p>3D mexanizmlar sxematik. Ishlab chiqarish presadkasi uchun aniq furnitura andozasini tanlang.</p>
  <button onClick={()=>run(()=>{const chosen=project.modules.filter((m:any)=>ids.includes(m.id));if(!chosen.length||chosen.some((m:any)=>m.doors!==2||m.drawers>0||m.sliding||m.liftType||m.category==='Antresol'||m.mirrorX||m.cornerStyle))throw Error('Ikki eshikli, tortmasiz oddiy modulni tanlang.');edit((p:any)=>{for(const m of p.modules)if(ids.includes(m.id))m.folding=!m.folding})})}>Buklanadigan ikki eshik / oddiy eshik</button>
  <button onClick={()=>run(()=>{const chosen=project.modules.filter((m:any)=>ids.includes(m.id));if(!chosen.length||chosen.some((m:any)=>!m.cornerStyle&&m.kind!=='corner'))throw Error('Burchak modulini tanlang.');edit((p:any)=>{for(const m of p.modules)if(ids.includes(m.id)){m.cornerMechanism='carousel';m.shelves=0}})})}>Burchak karuseli</button>
  <button onClick={()=>run(()=>{const chosen=project.modules.filter((m:any)=>ids.includes(m.id));if(!chosen.length||chosen.some((m:any)=>!m.cornerStyle&&m.kind!=='corner'))throw Error('Burchak modulini tanlang.');edit((p:any)=>{for(const m of p.modules)if(ids.includes(m.id)){m.cornerMechanism='basket';m.shelves=0}})})}>Chiqariladigan savat</button>
  <button onClick={()=>edit((p:any)=>{for(const m of p.modules)if(ids.includes(m.id)){delete m.cornerMechanism;m.folding=false}})}>Mexanizmni olib tashlash</button>
  <label className="form-row">Mexanizm uchun furnitura<select defaultValue="" onChange={e=>{const id=e.target.value;edit((p:any)=>{for(const m of p.modules)if(ids.includes(m.id))m.mechanismHardwareId=id})}}><option value="">Katalogdan tanlang</option>{analysis.hardwareCatalog.map((h:any)=><option key={h.id} value={h.id}>{h.name}</option>)}</select></label>
  <hr/>{partSelect}{part&&<><p>{part.w} × {part.h} × {part.t} mm</p>
  <label className="form-row">Tola yo‘nalishi<select value={grain} onChange={e=>Grain(e.target.value)}><option value="x">Eni bo‘ylab</option><option value="y">Bo‘yi bo‘ylab</option><option value="none">Erkin aylantirish</option></select></label><button onClick={()=>run(()=>detail(d=>d.grain=grain))}>Detalga tola yo‘nalishini qo‘llash</button>
  <NumberField label="Taklif qilingan qirralarga kromka (mm)" value={edge} set={Edge} max={5}/><button onClick={()=>run(()=>{const t=finite(edge,.1,5);edit((p:any)=>{const m=p.modules.find((m:any)=>m.id===module.id);setPartEdgeBands(m,part.id,Object.fromEntries(visibleEdges(part).map((s:string)=>[s,t])))})})}>Ko‘rinadigan qirralarga kromka</button><p>Qirralar detal vazifasi bo‘yicha taklif qilinadi. Maxsus konstruksiyada tekshiring.</p>
  <h3>Paz va to‘rtburchak frezalash</h3><p>Ishlov 3D va presadka chizmasida ko‘rsatiladi, JSON reja sifatida saqlanadi. Stanok uchun G-code eksporti yo‘q.</p><label className="form-row">Ishlov<select value={op.kind} onChange={e=>Op({...op,kind:e.target.value})}><option value="groove">Paz</option><option value="pocket">Frezalangan o‘yiq</option></select></label>
  {['x','y','w','h','depth'].map(k=><NumberField key={k} label={({x:'X',y:'Y',w:'Eni',h:'Bo‘yi',depth:'Chuqurligi'} as any)[k]+' (mm)'} value={op[k]} set={(v:string)=>Op({...op,[k]:v})}/>)}
  <NumberField label="Freza diametri (mm)" value={op.toolDiameter} set={(v:string)=>Op({...op,toolDiameter:Number(v)})} min={.1} max={100}/>
  <button onClick={()=>run(()=>{const item={...op,...Object.fromEntries(['x','y','w','h','depth'].map(k=>[k,Number(op[k])])),id:crypto.randomUUID()};const error=machiningError(part,item);if(error)throw Error(error);if(part.outline||part.cutouts?.length)throw Error('Hozircha kesimsiz to‘rtburchak detalni tanlang.');if((part.machining||[]).some((a:any)=>a.x<item.x+item.w&&a.x+a.w>item.x&&a.y<item.y+item.h&&a.y+a.h>item.y))throw Error('Ishlovlar bir-biriga kirib ketmasin.');detail(d=>d.machining=[...(d.machining||[]),item]);Notice('Ishlov saqlandi.')})}>Ishlov qo‘shish</button>
  {(part.machining||[]).map((x:any)=><div className="pro-row" key={x.id}><span>{x.kind} · {x.w} × {x.h}, chuqurlik {x.depth} mm</span><button onClick={()=>run(()=>detail(d=>d.machining=d.machining.filter((v:any)=>v.id!==x.id)))}>{tr("O‘chirish")}</button></div>)}
  <button onClick={()=>download(part.code+'-ishlov.json',JSON.stringify({code:part.code,w:part.w,h:part.h,t:part.t,operations:part.machining||[]},null,2))}>Ishlov rejasini yuklash</button>
  </>}
 </>}
 {tab==='drilling'&&<>
  <label className="form-row">Petlya modeli<select value={project.settings.hingePattern||''} onChange={e=>setting('hingePattern',e.target.value)}><option value="">Umumiy andoza</option><option value="blum-clip">Blum CLIP top BLUMOTION</option><option value="hettich-sensys">Hettich Sensys TH</option></select></label>
  <p>Ishlab chiqarishdan oldin aniq furnitura artikuli chizmasiga mosligini tekshiring.</p>{partSelect}
  <p>{drillDoc.error||(!drillDoc.ready?'Andozalar yuklanmoqda…':'Presadka andozalari · bulut')}</p><label className="form-row">Andoza nomi<input value={templateName} onChange={e=>TemplateName(e.target.value)}/></label>
  <button disabled={!drillDoc.ready||drillDoc.busy} onClick={()=>run(async()=>{if(!holes.length||!templateName.trim())throw Error('Teshikli detal va andoza nomi kerak.');const next=[...templates,{id:crypto.randomUUID(),name:templateName,anchor:'left',holes:holes.map(({x,y,diameter,depth,face,label}:any)=>({x,y,diameter,depth,face,label}))}];await drillDoc.commit(next);Notice('Presadka andozasi bulutga saqlandi.')})}>Shu detal presadkasini andoza qilish</button>
  <label className="form-row">Andoza<select value={templateIndex} onChange={e=>TemplateIndex(e.target.value)}>{templates.map((t,i)=><option key={t.id} value={i}>{t.name}</option>)}</select></label>
  <button disabled={!part||!templates.length} onClick={()=>run(()=>{const added=templateHoles(part,templates[Number(templateIndex)],holes);edit((p:any)=>{const m=p.modules.find((m:any)=>m.id===module.id);m.holes=[...(m.holes||[]),...added]});Notice('Andoza qo‘shimcha teshiklar sifatida qo‘llandi. Mavjud teshiklarni tekshiring.')})}>Tanlangan detalga qo‘shish</button>
  <label className="form-row">Ag‘darish o‘qi<select value={flip} onChange={e=>Flip(e.target.value)}><option value="x">Chap ↔ o‘ng</option><option value="y">Past ↔ yuqori</option></select></label>
  <button disabled={!part} onClick={()=>run(()=>printSheet(part.code+' · ag‘darish sxemasi',el('div','',el('p','',flip==='x'?'Chap va o‘ng almashadi. X = eni − X.':'Past va yuqori almashadi. Y = bo‘yi − Y.'),drillingDrawing(flippedDrawingPart(part,flip),holes.map((h:any)=>flipHole(part,h,flip))))))}>Ag‘darish sxemasi PDF</button>
  <h3>Kerakli asboblar</h3><table><thead><tr><th>Asbob</th><th>Ishlov soni</th><th>Chuqurliklar, mm</th></tr></thead><tbody>{toolsForJob(analysis).map((t:any)=><tr key={t.name}><td>{t.name}</td><td>{t.count}</td><td>{t.depths.join(', ')}</td></tr>)}</tbody></table>
 </>}
 {tab==='inventory'&&<>
  <WarehouseStatus onRefresh={()=>{Stock(readWarehouse('materials'));DraftQty({});DraftMinimum({});DraftRev(null)}}/>
  <p>Ombor hisobingizga bulutda saqlanadi. Boshqa qurilmadan kirganda ham ko‘rinadi. Yangilash tugmasi saqlanmagan maydonlarni bulutdagi qiymatlar bilan almashtiradi.</p>
  <div className="pro-table"><table><thead><tr><th>{tr("Material")}</th><th>Kerak</th><th>Jami qoldiq</th><th>Minimum</th><th>Boshqa buyurtmaga band</th><th>Yetishmaydi</th></tr></thead><tbody>{rows.map((r:any)=><tr key={r.key}><td>{r.name}{r.low?' ⚠':''}</td><td>{r.qty} {r.unit}</td><td><input aria-label={r.name+' qoldiq'} type="number" min="0" value={draftQty[r.key]??r.quantity} onChange={e=>{DraftRev(v=>v??stock.rev);DraftQty({...draftQty,[r.key]:e.target.value})}}/></td><td><input aria-label={r.name+' minimum'} type="number" min="0" value={draftMinimum[r.key]??r.minimum} onChange={e=>{DraftRev(v=>v??stock.rev);DraftMinimum({...draftMinimum,[r.key]:e.target.value})}}/></td><td>{r.reserved}</td><td>{r.missing.toFixed(3)}</td></tr>)}</tbody></table></div>
  <button onClick={()=>run(async()=>{await stockEdit(s=>{for(const r of rows){const quantity=finite(draftQty[r.key]??r.quantity,0,1e9),minimum=finite(draftMinimum[r.key]??r.minimum,0,1e9);const reserved=Object.values(s.reservations).reduce((sum:number,v:any)=>sum+(v[r.key]||0),0);if(quantity<reserved)throw Error(r.name+': jami band miqdordan kam qoldiq kiritib bo‘lmaydi.');s.items[r.key]={quantity,minimum,name:r.name,unit:r.unit}}return s},draftRev??stock.rev);DraftQty({});DraftMinimum({});DraftRev(null);Notice('Ombor saqlandi.')})}>Qoldiqlarni saqlash</button>
  <button onClick={()=>run(async()=>{await stockEdit(s=>reserveInventory(s,needs,project.jobId));Notice('Materiallar shu buyurtmaga band qilindi.')})}>Buyurtmaga band qilish</button>
  <button onClick={()=>run(async()=>{await stockEdit(s=>{delete s.reservations[project.jobId];return s});Notice('Buyurtma bandi yechildi.')})}>Bandni yechish</button>
  <button onClick={()=>download('yetishmayotgan-materiallar.json',JSON.stringify(rows.filter((r:any)=>r.missing>0),null,2))}>Yetishmayotgan materiallar</button>
  <button onClick={()=>download('ombor-zaxira.json',JSON.stringify(stock,null,2))}>Ombor zaxirasini yuklash</button>
 </>}
 {tab==='nesting'&&<>
  <label><input type="checkbox" checked={project.settings.allowRotation!==false} onChange={e=>setting('allowRotation',e.target.checked)}/> Tolasiz detallarni aylantirishga ruxsat</label><p>Tola yo‘nalishi berilgan detallar yo‘nalishini saqlaydi.</p>
  <StockPanel project={project} state={offcutStock} signature={offcutResult.signature} cut={offcutResult.cut} analysis={offcutResult.analysis}/>
  <button onClick={()=>OffcutStock(readStock())}>Ombor va raskroyni yangilash</button>
  <button onClick={()=>run(()=>{
    const content=el('div','');for(const piece of offcutStock.pieces){const card=el('section','',el('h2','',piece.material),el('p','',`${piece.w} × ${piece.h} × ${piece.t} mm`),el('p','',piece.location||''));const qr=qrGenerator(0,'M');addQrPayload(qr,JSON.stringify({type:'MEBELLA-offcut',id:piece.id,material:piece.material,w:piece.w,h:piece.h,t:piece.t}));qr.make();const svg=new DOMParser().parseFromString(qr.createSvgTag({cellSize:3,margin:12}),'image/svg+xml').documentElement;card.append(document.importNode(svg,true));card.style.breakInside='avoid';content.append(card)}if(!offcutStock.pieces.length)throw Error('Omborda qoldiq yo‘q.');return printSheet('Qoldiq etiketkalari',content)
  })}>Qoldiqlar uchun QR etiketka PDF</button>
  <h3>Kesish ketma-ketligi</h3><button onClick={()=>setting('algorithm','panelSaw')}>Stanok uchun kesish algoritmini tanlash</button><p>Stanok algoritmi haqiqiy ajraladigan bo‘laklar, trim va arra izini hisoblaydi. Operator stanokdagi sozlamalarni tekshirishi shart.</p>
  <label className="form-row">List<select value={sheetIndex} onChange={e=>{SheetIndex(Number(e.target.value));CutIndex(0)}}>{analysis.sheets.map((s:any,i:number)=><option key={s.id} value={i}>{s.number} · {s.materialName}</option>)}</select></label>
  {(()=>{const sheet=analysis.sheets[sheetIndex],cuts=sheet?.cuts||[];if(!sheet)return null;const cut=cuts[Math.min(cutIndex,cuts.length-1)];return <><svg viewBox={`0 0 ${sheet.w} ${sheet.h}`} style={{width:'100%',maxHeight:350,background:'#f7f3e8'}}>{sheet.items.map((p:any)=><g key={p.partId}><rect x={p.x} y={p.y} width={p.w} height={p.h} fill="#d9c39a" stroke="#333" strokeWidth="3"/><text x={p.x+8} y={p.y+32} fontSize="25" fill="#222">{p.code}</text></g>)}{cut&&<line x1={cut.x1} y1={cut.y1} x2={cut.x2} y2={cut.y2} stroke="#e22" strokeWidth="8"/>}</svg>{cuts.length>0?<><input aria-label="Kesish qadami" type="range" min="0" max={cuts.length-1} value={Math.min(cutIndex,cuts.length-1)} onChange={e=>CutIndex(Number(e.target.value))}/><p>{cutIndex+1} / {cuts.length} — {cut?.kind==='trim'?'Chet tozalash · ':''}{cut?.axis} bo‘yicha {cut?.position} mm {cut?.length!=null?' · rez '+cut.length+' mm':''}</p></>:<p>Ketma-ketlik uchun yuqoridagi algoritmni tanlang.</p>}</>})()}
 </>}
 {tab==='finance'&&<>
  <p>Bo‘sh amaldagi xarajatlar o‘rniga smeta qiymati ishlatiladi. {cost.complete?'Barcha xarajatlar kiritilgan.':'Tannarx hozircha aralash hisob.'}</p>
  <table><thead><tr><th>Xarajat</th><th>{tr("Smeta")}</th><th>Amalda</th></tr></thead><tbody>{cost.rows.map((r:any)=><tr key={r.key}><td>{labels[r.key]}</td><td>{money(r.estimate)}</td><td><input type="number" min="0" value={finance.actual?.[r.key]??''} placeholder="Smetadan" onChange={e=>run(()=>{const actual={...finance.actual};if(e.target.value==='')delete actual[r.key];else actual[r.key]=finite(e.target.value,0,1e12);updateFinance({actual})})}/></td></tr>)}</tbody></table>
  <NumberField label={tr("Sotuv narxi")} value={finance.sale??analysis.totals.total} set={(v:string)=>run(()=>updateFinance({sale:finite(v,0,1e12)}))} max={1e12}/>
  <p>Buyurtma tannarxi {money(cost.orderCost)} · Alohida presadka xarajati {money(cost.drillingCost)}</p>
  <p>Sexning haqiqiy tannarxi {money(cost.cost)} · Foyda {money(cost.profit)} · Qoldiq to‘lov {money(cost.balance)}. Presadka sotuv narxiga qo‘shilmaydi.</p>
  <h3>Narx paketlari</h3>{['Ekonom','Standart','Premium'].map((name,i)=><NumberField key={name} label={name+' ustama (%)'} value={finance.markups?.[i]??[10,25,40][i]} max={1000} set={(v:string)=>run(()=>{const next=[...(finance.markups||[10,25,40])];next[i]=finite(v,0,1000);updateFinance({markups:next})})}/>)}
  {['Ekonom','Standart','Premium'].map((name,i)=><div key={name}>{['body','front'].map(field=><label className="form-row" key={field}>{name} · {field==='body'?'Korpus':'Fasad'}<select aria-label={name+' · '+(field==='body'?'Korpus':'Fasad')} value={finance.packageMaterials?.[i]?.[field]||''} onChange={e=>{const next=[...(finance.packageMaterials||[{},{},{}])];next[i]={...next[i],[field]:e.target.value};updateFinance({packageMaterials:next})}}><option value="">Loyihadagidek</option>{analysis.materials.filter((m:any)=>m.id!=='hdf'&&m.type!=='Stoleshnitsa'&&m.type!=='Shisha').map((m:any)=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label>)}</div>)}
  <button onClick={()=>run(()=>{const rows=['Ekonom','Standart','Premium'].map((name,i)=>{const variant=structuredClone(project),materials=finance.packageMaterials?.[i]||{};for(const m of variant.modules){if(materials.body)m.body=materials.body;if(materials.front)m.front=materials.front}const calculated=analyze(variant);if(calculated.unplaced.length)throw Error(name+': ayrim detallar listga sig‘madi.');const base=cost.orderCost+calculated.totals.subtotal-analysis.totals.subtotal;return [name,['body','front'].map(k=>analysis.materials.find((m:any)=>m.id===materials[k])?.name||'Loyihadagidek').join(' / '),money(base*(1+(finance.markups?.[i]??[10,25,40][i])/100))]});return printSheet('Uch narx paketi · '+project.name,el('div','',el('p','','Material variantlari bo‘yicha taxminiy taklif. Presadka xizmati narxga kirmaydi. Furnitura va konstruksiya loyihadagidek.'),table(['Paket','Korpus / fasad','Taklif'],rows)))})}>Narx taklifi PDF</button>
  <h3>To‘lovlar</h3><NumberField label="To‘lov miqdori" value={payment} set={Payment} max={1e12}/><label className="form-row">{tr("Sana")}<input type="date" value={paymentDate} onChange={e=>PaymentDate(e.target.value)}/></label>
  <button onClick={()=>run(()=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(paymentDate))throw Error('Sana kiriting.');const amount=finite(payment,.01,1e12);updateFinance({payments:[...(finance.payments||[]),{id:crypto.randomUUID(),date:paymentDate,amount}]});Payment('')})}>To‘lovni qayd qilish</button>
  <button onClick={()=>run(()=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(paymentDate))throw Error('Sana kiriting.');const amount=finite(payment,.01,1e12),plan=finance.paymentPlan||[];if(plan.reduce((s:number,p:any)=>s+p.amount,0)+amount>cost.sale)throw Error('Rejalashtirilgan to‘lovlar sotuv narxidan oshmasin.');updateFinance({paymentPlan:[...plan,{id:crypto.randomUUID(),date:paymentDate,amount}].sort((a:any,b:any)=>a.date.localeCompare(b.date))});Payment('')})}>Shu sanaga to‘lov rejalash</button>
  {(finance.paymentPlan||[]).length>0&&<><h3>To‘lov jadvali</h3>{(()=>{let paid=cost.paid;return finance.paymentPlan.map((x:any)=>{const remainder=Math.max(0,x.amount-paid);paid=Math.max(0,paid-x.amount);return <div className="pro-row" key={x.id}><span>{x.date} · {money(x.amount)} · {remainder?('Qoldi '+money(remainder)):'To‘langan'}</span><button onClick={()=>updateFinance({paymentPlan:finance.paymentPlan.filter((v:any)=>v.id!==x.id)})}>Rejadan olib tashlash</button></div>})})()}</>}
  {(finance.payments||[]).map((x:any)=><div className="pro-row" key={x.id}><span>{x.date} · {money(x.amount)}</span><button onClick={()=>updateFinance({payments:finance.payments.filter((v:any)=>v.id!==x.id)})}>{tr("Bekor qilish")}</button></div>)}
  <h3>Shartnoma va montaj</h3>{[['customer','Mijoz'],['phone','Telefon'],['address','Montaj manzili'],['location','Xarita havolasi'],['access','Kirish va qavat'],['due','Topshirish muddati']].map(([key,label])=><label className="form-row" key={key}>{label}<input value={finance[key]||''} onChange={e=>updateFinance({[key]:e.target.value})}/></label>)}
  <label className="form-row">Kelishilgan shartlar<textarea value={finance.terms||''} onChange={e=>updateFinance({terms:e.target.value})}/></label>
  {(finance.location||finance.address)&&<a href={/^https:\/\//i.test(finance.location||'')?finance.location:'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(finance.address||'')} target="_blank" rel="noopener noreferrer">Montaj manzilini xaritada ochish</a>}
  <button onClick={()=>run(()=>printSheet('Buyurtma shartnomasi · '+project.name,el('div','',table(['Maydon','Qiymat'],[['Mijoz',finance.customer||''],['Telefon',finance.phone||''],['Manzil',finance.address||''],['Muddat',finance.due||''],['Narx',money(cost.sale)],['To‘langan',money(cost.paid)],['Qolgan',money(cost.balance)]]),el('p','',finance.terms||'Kelishilgan shartlar kiritilmagan.'),el('p','','Buyurtmachi imzosi __________________   Ijrochi imzosi __________________'))))}>Shartnoma PDF</button>
  <button onClick={()=>run(()=>{const room=project.room||project.settings.room||{};return printSheet('O‘lchov varaqasi · '+project.name,el('div','',el('p','',finance.address||''),table(['O‘lchov','Reja, mm','Amalda, mm'],[['Xona eni',room.w||'',''],['Xona bo‘yi',room.d||'',''],['Balandlik',room.h||'',''],['Diagonal 1','',''],['Diagonal 2','',''],['Suv nuqtasi','',''],['Elektr nuqtasi','',''],['Gaz nuqtasi','','']]),el('p','','O‘lchovchi __________________ Sana __________________')));})}>O‘lchov varaqasi PDF</button>
 </>}
 {tab==='review'&&<><p>{issues.length} ta tekshiriladigan holat. Tekshiruv geometrik va hisob qoidalari asosida ishlaydi.</p>{issues.map((i:any,index:number)=><article className="property-set" key={index}><strong>{i.severity==='error'?'⛔':'⚠'} {i.type} · {i.code||i.moduleName||''}</strong><p>{i.message}</p>{i.moduleId&&<button onClick={()=>{scene?.focusModule(i.moduleId);close()}}>3D sahnada ko‘rsatish</button>}</article>)}{!issues.length&&<p>Tekshirilgan qoidalar bo‘yicha muammo topilmadi.</p>}</>}
 {tab==='commands'&&<><p>Masalan: “chapdagi shkafni 100 mm kengaytir”, “balandligini 900 mm qil”.</p><label className="form-row">Buyruq<input value={command} onChange={e=>{Command(e.target.value);Planned(null)}}/></label>
  <button onClick={()=>run(()=>{Planned(editCommand(command,project,selected))})}>Natijani ko‘rish</button>{planned&&<p>{planned.label} <button onClick={()=>run(()=>{const plan=editCommand(command,project,selected);edit((p:any)=>Object.assign(p.modules.find((m:any)=>m.id===plan.id),plan.patch));Planned(null)})}>Qo‘llash</button></p>}
  <button onClick={()=>openAI('Loyihadagi o‘lcham va konstruksiyani saqlab, tannarxni kamaytiradigan material va furnitura muqobillarini taklif qil. Narxlar noma’lum bo‘lsa taxminiy summani fakt sifatida yozma.')}>AI bilan tannarxni kamaytirish</button>
  <button onClick={()=>openAI('Loyihadagi korpus va fasad ranglariga mos uchta fasad-ruchka uslubini tavsiya qil. Har variantning rang, material va ruchka turini ko‘rsat.')}>AI bilan fasad va ruchka tanlash</button>
 </>}
 </fieldset></div></section></div>
}
