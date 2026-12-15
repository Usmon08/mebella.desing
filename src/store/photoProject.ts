import {catalog,createModule} from '../core/index.js'

const finishes:Record<string,string>={
  white:'mdf0',cream:'mdf6',oak:'oak',walnut:'walnut',gray:'gray',graphite:'graphite',green:'mdf3',blue:'mdf4'
}
const labels:Record<string,string>={base:'Pastki shkaf',drawer:'Tortmali shkaf',sink:'Moyka shkafi',oven:'Pech shkafi',fridge:'Sovutgich uchun penal',tall:'Penal',wall:'Yuqori shkaf',hood:'Havo tortgich yonidagi yuqori modul'}

function safeWidth(value:any){
  const width=Math.round(Number(value)||600)
  return Math.max(300,Math.min(1200,width))
}

function fitRun(rows:any[],wallWidth:number,kind:'base'|'wall'){
  const source=Array.isArray(rows)?rows.slice(0,18):[]
  const maxCount=Math.max(1,Math.floor(wallWidth/300))
  const selected=source.slice(0,maxCount)
  let widths=selected.map(row=>safeWidth(row.width_mm))
  let total=widths.reduce((a,b)=>a+b,0)
  if(total>wallWidth){
    const ratio=wallWidth/total
    widths=widths.map(width=>Math.max(300,Math.floor(width*ratio/10)*10))
    while(widths.reduce((a,b)=>a+b,0)>wallWidth){
      const i=widths.findIndex(width=>width>300)
      if(i<0)break
      widths[i]-=10
    }
    total=widths.reduce((a,b)=>a+b,0)
  }
  const output=selected.map((row,i)=>({
    kind:kind==='wall'?'wall':(['drawer','sink','oven','fridge','tall'].includes(row.kind)?row.kind:'base'),
    width:widths[i],color:finishes[row.color]||'mdf0',label:labels[row.kind]||labels[kind]
  }))
  if(kind==='base'){
    let remaining=wallWidth-total
    while(remaining>=300&&output.length<18){
      const width=Math.min(900,Math.max(300,Math.floor(remaining/10)*10))
      output.push({kind:'base',width,color:finishes[selected.at(-1)?.color]||'mdf0',label:labels.base})
      remaining-=width
    }
    if(remaining>=100&&output.length){output[output.length-1].width+=remaining}
  }
  return output
}

function templateFor(kind:string,width:number){
  const target=kind==='hood'?'wall':kind==='fridge'&&!catalog.some((row:any)=>row.kind==='fridge')?'tall':kind
  const candidates=catalog.filter((row:any)=>row.kind===target)
  const pool=candidates.length?candidates:catalog.filter((row:any)=>row.kind==='base')
  return pool.slice().sort((a:any,b:any)=>Math.abs(a.w-width)-Math.abs(b.w-width))[0]||catalog[0]
}

export function buildPhotoProject(result:any,wallWidth:number){
  const width=Math.round(Number(wallWidth))
  if(!result||!Number.isInteger(width)||width<1800||width>6000)throw new Error('Devor uzunligi 1800–6000 mm bo‘lsin.')
  const base=fitRun(result.baseModules,width,'base')
  const upper=fitRun(result.wallModules,width,'wall')
  if(!base.length)throw new Error('Suratdan shkaf modullari tuzilmadi. Boshqa rakursdagi suratni sinab ko‘ring.')
  const modules:any[]=[]
  let x=0
  for(const row of base){
    const def=templateFor(row.kind,row.width)
    const module=createModule(def)
    module.name=`${row.label} ${row.width}`
    module.w=row.width
    module.x=x
    module.y=0
    module.z=100
    module.front=row.color
    modules.push(module)
    x+=row.width
  }
  x=0
  for(const row of upper){
    const def=templateFor('wall',row.width)
    const module=createModule(def)
    module.name=`${row.label} ${row.width}`
    module.w=row.width
    module.h=def.h||720
    module.x=x
    module.y=1450
    module.z=0
    module.front=row.color
    modules.push(module)
    x+=row.width
  }
  return {
    name:'Suratdan oshxona qoralamasi',
    room:{w:Math.max(width,3000),h:2600,d:3000},
    modules,
    observation:String(result.observation||'AI suratdagi ko‘rinadigan shkaflarni taxminan joylashtirdi.').slice(0,600),
    confidence:['past','o‘rta','yuqori'].includes(result.confidence)?result.confidence:'o‘rta'
  }
}

