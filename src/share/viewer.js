import {FurnitureScene} from '../scene/index.js';

function enablePinch(scene) {
  const canvas=scene.renderer.domElement;
  const points=new Map();
  let pinching=false,length=0;
  const distance=()=>{
    const [a,b]=points.values();
    return b ? Math.hypot(b.x-a.x,b.y-a.y) : 0;
  };
  canvas.addEventListener('pointerdown',event=>{
    if(event.pointerType!=='touch')return;
    points.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if(points.size<2)return;
    pinching=true;
    if(scene.gesture)scene.pointerEnd({pointerId:scene.gesture.id},true);
    for(const id of points.keys())canvas.setPointerCapture(id);
    length=distance();
    event.stopImmediatePropagation();
  },true);
  canvas.addEventListener('pointermove',event=>{
    if(!points.has(event.pointerId))return;
    points.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if(!pinching)return;
    const next=distance();
    if(length>0&&next>0)scene.zoom(next/length);
    length=next;
    event.stopImmediatePropagation();
  },true);
  const end=event=>{
    if(!points.delete(event.pointerId)||!pinching)return;
    length=distance();
    if(!points.size)pinching=false;
    event.stopImmediatePropagation();
  };
  canvas.addEventListener('pointerup',end,true);
  canvas.addEventListener('pointercancel',end,true);
}

const mount=document.querySelector('.customer-scene');
const state=document.querySelector('#viewer-status');
try{
  const project=JSON.parse(document.querySelector('#customer-project').textContent);
  document.querySelector('#customer-title').textContent=project.name;
  const scene=new FurnitureScene(mount);
  scene.update(project);
  scene.setDisplay({grid:false,dimensions:false});
  scene.setTool('open');
  enablePinch(scene);
  for(const button of document.querySelectorAll('[data-view]')){
    button.addEventListener('click',()=>{
      for(const item of document.querySelectorAll('[data-view]'))item.setAttribute('aria-pressed',String(item===button));
      scene.setView(button.dataset.view);
    });
  }
  document.querySelector('#zoom-in').addEventListener('click',()=>scene.zoom(1.2));
  document.querySelector('#zoom-out').addEventListener('click',()=>scene.zoom(1/1.2));
  document.querySelector('#fit-view').addEventListener('click',()=>scene.resetView());
  state.textContent='Burish uchun sudrang, yaqinlashtirish uchun ikki barmoqdan foydalaning. Eshik yoki tortmani ochish uchun ustiga bosing.';
  document.documentElement.dataset.ready='true';
}catch(error){
  state.textContent='3D ko‘rinishni yuklab bo‘lmadi.';
  document.documentElement.dataset.ready='false';
  console.error(error);
}
