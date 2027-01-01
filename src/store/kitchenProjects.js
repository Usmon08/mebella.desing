import {createModule,materials} from '../core/catalog.js'
import {LOWER_CABINET_WALL_GAP} from '../core/lowerCabinet.js'

export const KITCHEN_HEIGHT=2850
const lowerHeight=860,upperY=1520,loftY=2300,hoodY=1590,hoodHeight=100
const lowerCorner=900,upperCorner=600,runDepth=600
const widths=[2500,3000,3150,3300,3450,3600,3800,4000,4250,4500]
export const kitchenShapes={straight:'To‘g‘ri',l:'L shakli',u:'П shakli'}
const layouts=[
  ['straight','Markaziy tayyorlash'],
  ['straight','Sovutgichli qator'],
  ['l','Chap qanot'],
  ['l','O‘ng qanot'],
  ['u','Ikki qanot'],
]
const finishes=[
  ['Eman va oq','oak','mdf0'],['Yong‘oq va kaşmir','walnut','mdf2'],
  ['Grafit va eman','graphite','egger1'],['Zaytun va Sonoma','mdf3','sonoma'],
  ['Okean va qum','mdf4','mdf6'],['Krem va venge','cream','wenge'],
  ['Tuman va akril','mdf7','acrylic-white'],['Bordo va oq','mdf5','white'],
  ['Kulrang va vintage','graywood','vintage'],['Qora va marmar','mdf1','marble'],
]
const colors=new Map(materials.map(material=>[material.id,material.color]))
export const kitchenProjects=widths.flatMap((width,index)=>layouts.flatMap(([shape,label],layout)=>[2,3].map(levels=>{
  const [finish,lower,upper]=finishes[(index+layout+(levels===3?3:0))%finishes.length]
  const left=layout===2||layout===4, right=layout===3||layout===4
  const leftDepth=left?2400+(index%4)*200:0
  const rightDepth=right?2400+((index+2)%4)*200:0
  const name=finish+' · '+label+' · '+width+' mm · '+levels+' qavat'
  const dimensions=shape==='straight'?String(width):[width,Math.max(leftDepth,rightDepth)].join(' × ')
  return {name,size:dimensions+' × '+KITCHEN_HEIGHT+' mm · '+kitchenShapes[shape],shape,levels,width,layout,leftDepth,rightDepth,lower,upper}
})))
const projectByName=new Map(kitchenProjects.map(project=>[project.name,project]))

const slot=(kind,w)=>({kind,w})
function storage(w,kind='base'){
  if(w===0)return []
  const count=Math.ceil(w/800), step=Math.floor(w/count/50)*50
  return Array.from({length:count},(_,i)=>slot(kind,i===count-1?w-step*i:step))
}

function runs(plan){
  const {width,layout,leftDepth,rightDepth}=plan
  const x=leftDepth?lowerCorner:0, mainWidth=width-x-(rightDepth?lowerCorner:0)
  let back
  if(layout===0)back=[slot('drawers',350),slot('sink',600),...storage(mainWidth-1900),slot('oven',600),slot('base',350)]
  else if(layout===1){
    const end=width>=3300?slot('pantry',600):slot('base',400)
    back=[slot('fridge',600),slot('sink',600),...storage(mainWidth-1800-end.w,'drawers'),slot('oven',600),end]
  }else if(layout===4){
    back=mainWidth<900?[slot('oven',mainWidth)]:[...storage(mainWidth-600,'drawers'),slot('oven',600)]
  }else {
    back=[slot('base',400),slot('oven',600),...storage(mainWidth-1000,'drawers')]
    if(layout===2)back.reverse()
  }
  const side=depth=>[slot('base',400),slot('sink',600),...storage(depth-lowerCorner-1000,'drawers')]
  const right=rightDepth?(layout===4
    ?[slot('drawers',600),...storage(rightDepth-lowerCorner-(width>=3300?1200:600)),...(width>=3300?[slot('fridge',600)]:[])]
    :side(rightDepth)):[]
  return {x,back,left:leftDepth?side(leftDepth):[],right}
}

const lowerStock={
  base:['mod5','Idish shkafi'],drawers:['mod10','Tortmali shkaf'],
  sink:['mod19','Moyka shkafi'],oven:['mod18','Pech va plita'],
  pantry:['mod22','Baland penal'],fridge:['mod58','Sovutgich']
}

export function collectionKitchen(name){
  const plan=projectByName.get(name)
  if(!plan)return null
  const {width,levels,leftDepth,rightDepth,lower,upper}=plan
  const {x,back,left,right}=runs(plan)
  const modules=[]
  const add=(id,name,w,options)=>modules.push({...createModule(id),name,w,...options})
  const regularTop=levels===3?loftY:KITCHEN_HEIGHT
  const board={body:'white',front:upper}
  function bay({kind,w},position,wallPosition){
    const [id,title]=lowerStock[kind]
    if(kind==='fridge'||kind==='pantry'){
      const h=kind==='fridge'?1900:2250
      add(id,title,w,{...position,h,d:500,body:'white',front:kind==='fridge'?'graphite':lower,worktop:null})
      add('mod56','Ustki saqlash shkafi',w,{...position,...board,y:h,h:KITCHEN_HEIGHT-h,d:500,antresolDoorOpening:'top'})
      return
    }
    add(id,title,w,{...position,body:'white',front:lower,h:lowerHeight,
      doors:kind==='base'||kind==='sink'?(w<650?1:2):0})
    wallBay(w,wallPosition,kind==='oven')
  }
  function wallBay(w,position,aboveHob=false){
    const y=aboveHob?hoodY+hoodHeight:upperY
    if(aboveHob)add('mod70','Dudburon',w,{...position,y:hoodY,h:hoodHeight})
    add('mod15',aboveHob?'Dudburon usti shkafi':'Osma shkaf',w,
      {...position,...board,y,h:regularTop-y,d:350,shelves:levels===2?3:2,doors:w<550?1:2})
    if(levels===3)add('mod56','Antresol',w,{...position,...board,y:loftY,h:KITCHEN_HEIGHT-loftY,d:375,antresolDoorOpening:'top'})
  }
  function corner(isRight){
    const edge=isRight?width:0
    add('mbl-22','Pastki L burchak',800,{x:isRight?edge-lowerCorner:LOWER_CABINET_WALL_GAP,z:LOWER_CABINET_WALL_GAP,
      h:lowerHeight,d:800,mirrorX:isRight,body:'white',front:lower,worktop:null})
    add('mod61','Burchak stoleshnitsasi · orqa',lowerCorner,{x:isRight?edge-lowerCorner:0,y:lowerHeight,z:0,d:runDepth})
    add('mod61','Burchak stoleshnitsasi · yon',runDepth,{x:isRight?edge-runDepth:0,y:lowerHeight,z:runDepth,d:lowerCorner-runDepth})
    const upperPosition={x:isRight?edge-upperCorner:0,z:0,mirrorX:isRight}
    add('mbl-41','Osma L burchak',upperCorner,{...upperPosition,...board,y:upperY,h:regularTop-upperY,d:upperCorner})
    if(levels===3)add('mbl-41','L burchak antresoli',upperCorner,{...upperPosition,...board,
      category:'Antresol',y:loftY,h:KITCHEN_HEIGHT-loftY,d:upperCorner})
    wallBay(lowerCorner-upperCorner,{x:isRight?edge-lowerCorner:upperCorner,z:0,rotation:0})
    wallBay(lowerCorner-upperCorner,{x:edge,z:isRight?upperCorner:lowerCorner,rotation:isRight?-90:90})
  }
  let cursor=x
  for(const item of back){
    bay(item,{x:cursor,z:LOWER_CABINET_WALL_GAP},{x:cursor,z:0})
    cursor+=item.w
  }
  for(const isRight of [false,true]){
    const side=isRight?right:left
    if(!side.length)continue
    corner(isRight)
    const rotation=isRight?-90:90
    cursor=isRight?lowerCorner:leftDepth
    for(const item of (isRight?side:[...side].reverse())){
      bay(item,{x:isRight?width-LOWER_CABINET_WALL_GAP:LOWER_CABINET_WALL_GAP,z:cursor,rotation},
        {x:isRight?width:0,z:cursor,rotation})
      cursor+=isRight?item.w:-item.w
    }
  }
  return {modules,room:{w:width,h:KITCHEN_HEIGHT,d:Math.max(leftDepth,rightDepth,1950)+650}}
}

export function kitchenPlanPreview(plan){
  const {width,leftDepth,rightDepth,lower}=plan
  const {x,back,left,right}=runs(plan), depth=Math.max(leftDepth,rightDepth,1400)
  const blocks=[]
  const segment=(x,z,w,d,kind)=>blocks.push({
    x:x/width*100,z:z/depth*100,w:w/width*100,d:d/depth*100,
    color:kind==='oven'||kind==='fridge'?'#303339':kind==='sink'?'#929A9D':colors.get(lower)
  })
  let cursor=x
  for(const {kind,w} of back){segment(cursor,0,w,runDepth,kind);cursor+=w}
  for(const isRight of [false,true]){
    const side=isRight?right:left
    if(!side.length)continue
    const sideX=isRight?width-runDepth:0
    segment(isRight?width-lowerCorner:0,0,lowerCorner,runDepth,'corner')
    segment(sideX,runDepth,runDepth,lowerCorner-runDepth,'corner')
    cursor=lowerCorner
    for(const {kind,w} of side){segment(sideX,cursor,runDepth,w,kind);cursor+=w}
  }
  return {ratio:width/depth,blocks}
}
