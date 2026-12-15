import {catalog,createModule} from '../core/index.js'
import {nextPosition} from './project'
// Adapted from gemini-code-1796063869819.html. Parse locally and preview before committing.
export function parseLayout(input:string){
  const normalized=String(input||'').toLocaleLowerCase().replace(/(\d),(\d)\s*(m|м|metr)\b/g,'$1.$2 $3')
  const target=normalized.match(/(?:^|\s)(\d+(?:\.\d+)?)\s*(millimetr(?:li|lik)?|millimeter(?:s)?|mm|santimetr(?:li|lik)?|centimeter(?:s)?|cm|sm|metr(?:li|lik)?|meter(?:s)?|m|м)(?=\s|[:,;.!?]|$)/)
  const unit=target?.[2]||''
  const maxWidth=target?Math.round(Number(target[1])*((/^(mm|millimetr|millimeter)/.test(unit))?1:(/^(cm|sm|santimetr|centimeter)/.test(unit))?10:1000)):0
  const segments=normalized.replace(target?.[0]||'\u0000',' ').replace(/\s+va\s+/g,',').split(/[,;:\n•●▪]+/).map(value=>value.replace(/^\s*[-–—]\s*/,' ').trim())
  const out:any[]=[]
  for(const seg of segments){
    const group= /ant[er]*resol|antresol/.test(seg)?'Antresol':/yuqori|верх/.test(seg)?'Yuqori modul':undefined
    const kind=/tortma|yashik|ящик/.test(seg)?'drawer':/burchak|угол/.test(seg)?'corner':/penal|ustun/.test(seg)?'tall':/pech|duxovka/.test(seg)?'oven':/rakovina|moyka/.test(seg)?'sink':group?'wall':/pastki|shkaf|tumba|modul/.test(seg)?'base':null
    if(!kind)continue
    const count=Math.min(20,Number(seg.match(/(?:^|\s)(\d+)\s*(?:ta|dona|шт|x|×)\b/)?.[1]||1))
    const sizes=seg.match(/(\d{2,4})\s*[xх×*]\s*(\d{2,4})/)||seg.match(/\b(\d{2,4})\b(?!\s*(?:ta|dona))/)
    let w=sizes?Number(sizes[1]):(kind==='corner'?900:600)
    if(w<150)w*=10
    const def=catalog.filter((d:any)=>(group?d.category===group:true)&&d.kind===kind).sort((a:any,b:any)=>Math.abs(a.w-w)-Math.abs(b.w-w))[0]
    if(!def)continue
    for(let i=0;i<count && out.length<90;i++){
      const m=createModule(def);m.w=Math.min(6000,Math.max(150,w));if(sizes?.[2])m.h=Number(sizes[2]);Object.assign(m,nextPosition(out,m));out.push(m)
    }
  }
  if(maxWidth>=300&&maxWidth<=15000){
    let rest=maxWidth-out.filter(m=>m.y<100).reduce((s,m)=>s+m.w,0)
    while(rest>=250&&out.length<90){const w=[600,500,450,400,300].find(w=>w<=rest)??rest;const m=createModule(catalog.find((d:any)=>d.id==='mod5'));m.w=w;Object.assign(m,nextPosition(out,m));out.push(m);rest-=w}
  }
  return out
}

