import {createClient} from '@supabase/supabase-js'
import * as Three from '../src/scene/vendor/three.module.min.js'
import {FurnitureScene} from '../src/scene/index.js'
import {addBoardMesh} from '../src/scene/module.js'

declare const __SUPABASE_URL__:string
declare const __SUPABASE_KEY__:string

type Hole={label?:string;type?:string;face:string;x:number;y:number;diameter:number;depth:number}
type Part={id:string;code:string;name:string;moduleId:string;moduleName:string;material:string;
  w:number;h:number;t:number;x:number;y:number;z:number;sx:number;sy:number;sz:number;
  edges:[string,number][];holes:Hole[]}
type Cabinet={id:string;x:number;y:number;z:number;rotation:number;w:number;h:number;d:number}
type Assembly={kind:string;parts:Part[];modules:Cabinet[];materials:{id:string;name:string}[]}

const root=document.getElementById('root')!
const query=new URLSearchParams(location.search)
const token=query.get('assembly')||''
document.body.classList.add('assembly-page')
root.innerHTML=`<main class="assembly-guide">
  <header><img src="/assets/brand-mark.png" alt=""><div><strong>3D yig‘ish qo‘llanmasi</strong><h1>Loyiha yuklanmoqda…</h1></div></header>
  <p class="assembly-status" role="status"></p>
  <div class="assembly-layout" hidden>
    <section class="assembly-model" aria-label="3D yig‘ish modeli">
      <div class="assembly-stage"><div class="assembly-canvas"></div><div class="assembly-numbers"></div></div>
      <div class="assembly-controls">
        <label>Detallarni ajratish <input data-spread type="range" min="0" max="100" value="40"></label>
        <div><label><input data-numbers type="checkbox"> Detal raqamlari</label><button data-fit type="button">Modelga sig‘dirish</button><button data-front type="button" aria-pressed="false">Olddan</button></div>
        <label>Yig‘ish bosqichi <input data-step type="range" min="0" value="0"></label>
        <div><button type="button" data-prev>Oldingi</button><output data-progress></output><button type="button" data-next>Keyingi</button><button type="button" data-all>To‘liq yig‘ish</button></div>
      </div>
    </section>
    <section class="assembly-details">
      <label>Detal<select data-part aria-label="Detal"></select></label>
      <div class="assembly-card"></div>
    </section>
  </div>
</main>`

const element=<T extends HTMLElement=HTMLElement>(selector:string)=>root.querySelector<T>(selector)!
const status=element('.assembly-status')

function appendText(parent:HTMLElement,tag:string,value:string){
  const node=document.createElement(tag)
  node.textContent=value
  parent.append(node)
  return node
}

function renderCard(part:Part,materials:Map<string,string>){
  const card=element('.assembly-card')
  card.replaceChildren()
  appendText(card,'h2',part.name)
  appendText(card,'p',part.moduleName+' · '+part.code)
  appendText(card,'p',[part.w,part.h,part.t].join(' × ')+' mm · '+(materials.get(part.material)||part.material))
  appendText(card,'h3','Kromka')
  appendText(card,'p',part.edges.filter(([,size])=>size>0).map(([edge,size])=>edge+' '+size+' mm').join(' · ')||'Kromka yo‘q.')
  appendText(card,'h3','Presadka')
  if(!part.holes.length){appendText(card,'p','Teshiklar yo‘q.');return}
  appendText(card,'p','X va Y chap pastdan o‘lchanadi. Barcha qiymatlar mm da.')
  const wrap=appendText(card,'div','')
  wrap.className='assembly-table'
  const table=document.createElement('table')
  const head=table.createTHead().insertRow()
  for(const label of ['№','Teshik','Yuza','X','Y','Ø','Chuqurlik'])appendText(head,'th',label)
  const body=table.createTBody()
  part.holes.forEach((hole,index)=>{
    const row=body.insertRow()
    for(const value of [index+1,hole.label||hole.type,hole.face,hole.x,hole.y,hole.diameter,hole.depth]){
      row.insertCell().textContent=String(value??'')
    }
  })
  wrap.append(table)
}

function showAssembly(data:Assembly){
  const viewport=element('.assembly-canvas')
  const labels=element('.assembly-numbers')
  const steps=element<HTMLInputElement>('[data-step]')
  const spread=element<HTMLInputElement>('[data-spread]')
  const numbers=element<HTMLInputElement>('[data-numbers]')
  const picker=element<HTMLSelectElement>('[data-part]')
  const materials=new Map(data.materials.map(material=>[material.id,material.name]))
  const requested=data.parts.findIndex(part=>part.code===query.get('part'))
  let selected=requested<0?0:requested
  let step=data.parts.length
  steps.max=String(data.parts.length)
  steps.value=String(step)

  const scene=new FurnitureScene(viewport,{onRender:positionLabels})
  scene.setDisplay({grid:false,dimensions:false})
  scene.surfaces.setRecords(data.materials)
  const model=new Three.Group()
  const modules=new Map(data.modules.map(module=>{
    const group=new Three.Group()
    group.position.set(module.x||0,module.y||0,module.z||0)
    group.rotation.y=Three.MathUtils.degToRad(module.rotation||0)
    model.add(group)
    return [module.id,{module,group}]
  }))
  const accent=new Three.MeshStandardMaterial({color:'#ffb546',emissive:'#754300',emissiveIntensity:.45})
  const markerLayer=document.createDocumentFragment()
  const entries=data.parts.map((part,index)=>{
    const item=modules.get(part.moduleId)
    if(!item)throw Error('Detalning moduli topilmadi.')
    const mesh=addBoardMesh(item.group,part,scene.surfaces)
    if(!mesh)throw Error('Detalning 3D o‘lchamlari noto‘g‘ri.')
    const {module}=item
    const center=new Three.Vector3(part.x+part.sx/2,part.y+part.sy/2,part.z+part.sz/2)
    const offset=new Three.Vector3(
      center.x/Math.max(1,module.w)-.5,center.y/Math.max(1,module.h)-.5,center.z/Math.max(1,module.d)-.5
    ).multiplyScalar(Math.min(650,Math.max(220,Math.min(module.w,module.h)*.8)))
    const marker=document.createElement('button')
    marker.type='button'
    marker.textContent=String(index+1)
    marker.setAttribute('aria-label','Detal '+(index+1)+' · '+part.name)
    marker.onclick=()=>select(index)
    marker.hidden=true
    markerLayer.append(marker)
    picker.add(new Option((index+1)+' · '+part.name+' · '+part.code,String(index)))
    return {mesh,marker,center,offset,origin:mesh.position.clone(),material:mesh.material,group:item.group}
  })
  labels.append(markerLayer)
  scene.scene.add(model)
  scene.bounds.setFromObject(model).expandByScalar(110)
  scene.resetView()

  function positionLabels(camera:any){
    if(!numbers.checked)return
    const point=new Three.Vector3()
    const amount=Number(spread.value)/100
    entries.forEach(({group,center,offset,marker},index)=>{
      if(index>=step){marker.hidden=true;return}
      point.copy(center).addScaledVector(offset,amount)
      group.localToWorld(point).project(camera)
      marker.hidden=Math.abs(point.x)>1||Math.abs(point.y)>1||Math.abs(point.z)>1
      if(!marker.hidden){
        marker.style.left=((point.x+1)*50)+'%'
        marker.style.top=((1-point.y)*50)+'%'
      }
    })
  }

  function render(){
    const amount=Number(spread.value)/100
    labels.hidden=!numbers.checked
    entries.forEach(({mesh,marker,origin,offset,material},index)=>{
      mesh.visible=index<step
      mesh.position.copy(origin).addScaledVector(offset,amount)
      mesh.material=index===selected?accent:material
      marker.setAttribute('aria-pressed',String(index===selected))
    })
    picker.value=String(selected)
    steps.value=String(step)
    element('[data-progress]').textContent=step+' / '+entries.length
    element<HTMLButtonElement>('[data-prev]').disabled=step===0
    element<HTMLButtonElement>('[data-next]').disabled=step===entries.length
    renderCard(data.parts[selected],materials)
    scene.invalidate()
  }

  function select(index:number){
    selected=index
    step=Math.max(step,index+1)
    render()
  }
  function setStep(value:number){
    step=value
    selected=Math.max(0,value-1)
    render()
  }
  picker.onchange=()=>select(Number(picker.value))
  numbers.onchange=render
  spread.oninput=render
  steps.oninput=()=>setStep(Number(steps.value))
  element('[data-prev]').onclick=()=>setStep(step-1)
  element('[data-next]').onclick=()=>setStep(step+1)
  element('[data-all]').onclick=()=>{spread.value='0';step=entries.length;render()}
  element('[data-fit]').onclick=()=>scene.resetView()
  element('[data-front]').onclick=event=>{
    const button=event.currentTarget as HTMLButtonElement
    const front=button.getAttribute('aria-pressed')!=='true'
    button.setAttribute('aria-pressed',String(front))
    scene.setView(front?'front':'3d')
  }
  if(requested>=0)numbers.checked=true
  render()
}

async function start(){
  if(!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(token))throw Error('Yig‘ish havolasi noto‘g‘ri.')
  if(!__SUPABASE_URL__||!__SUPABASE_KEY__)throw Error('Bulutga ulanish sozlanmagan.')
  const client=createClient(__SUPABASE_URL__,__SUPABASE_KEY__,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}})
  const {data,error}=await client.rpc('mebella_get_client_share',{p_token:token}).maybeSingle()
  const snapshot=data?.snapshot as Assembly|undefined
  if(error||snapshot?.kind!=='assembly-guide-v1'||!snapshot.parts?.length)throw Error('Yig‘ish havolasi topilmadi yoki muddati tugagan.')
  element('h1').textContent=data.project_name
  status.textContent=query.has('part')&&!snapshot.parts.some(part=>part.code===query.get('part'))?'QRdagi detal topilmadi. Ro‘yxatdan detalni tanlang.':''
  element('.assembly-layout').hidden=false
  showAssembly(snapshot)
}

start().catch((error:Error)=>{
  element('h1').textContent='3D yig‘ish ochilmadi'
  element('.assembly-layout').hidden=true
  status.textContent=error.message
})
