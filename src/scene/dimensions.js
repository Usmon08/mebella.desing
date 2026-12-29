import * as T from './vendor/three.module.min.js';
const ns='http://www.w3.org/2000/svg';
const make=(tag,attrs={})=>{
  const el=document.createElementNS(ns,tag);
  for(const [k,v] of Object.entries(attrs)) el.setAttribute(k,String(v));
  return el;
};

export class Dimensions {
  constructor(container,onEdit) {
    this.onEdit=onEdit;
    this.svg=make('svg',{'aria-hidden':'true'});
    Object.assign(this.svg.style,{position:'absolute',inset:'0',width:'100%',height:'100%',pointerEvents:'none',overflow:'hidden',fontFamily:'Segoe UI, sans-serif'});
    this.svg.classList.add('furniture-dimensions');
    this.svg.dataset.sceneOverlay='dimensions';
    container.append(this.svg);
  }
  draw(entry,camera,w,h,view,visible) {
    this.svg.replaceChildren();
    if(!visible || !entry)return;
    const {mod,root}=entry;
    root.updateWorldMatrix(true,false);
    const point=(x,y,z)=>{
      const v=new T.Vector3(x,y,z).applyMatrix4(root.matrixWorld).project(camera);
      return {x:(v.x+1)*w/2,y:(1-v.y)*h/2,z:v.z};
    };
    function line(parent,a,b,color,opacity=1){
      parent.append(make('line',{x1:a.x,y1:a.y,x2:b.x,y2:b.y,stroke:color,'stroke-width':1,opacity}));
    }
    const dimension=(a,b,offset,caption,axis)=>{
      if(a.z < -1 || a.z>1 || b.z < -1 || b.z>1)return;
      const len=Math.hypot(b.x-a.x,b.y-a.y);
      if(len<22)return;
      const ux=(b.x-a.x)/len, uy=(b.y-a.y)/len;
      const nx=-uy,ny=ux;
      const shift=(p,dist)=>({x:p.x+nx*dist,y:p.y+ny*dist});
      const A=shift(a,offset),B=shift(b,offset);
      const mid={x:(A.x+B.x)/2,y:(A.y+B.y)/2};
      if (mid.x < 0 || mid.x>w || mid.y<0 || mid.y>h)return;
      const group=make('g',{'data-label':caption});
      const ink='#ead7b3';
      for(const p of [a,b]){
        line(group,shift(p,Math.sign(offset)*4),shift(p,offset+Math.sign(offset)*5),ink,.65);
        const s=shift(p,offset);
        line(group,{x:s.x-ux*3-nx*3,y:s.y-uy*3-ny*3},{x:s.x+ux*3+nx*3,y:s.y+uy*3+ny*3},ink);
      }
      line(group,A,B,ink,.9);
      const width=caption.length*6.4+12;
      const textGroup=make('g',{transform:'translate('+mid.x+' '+mid.y+')'});
      if(this.onEdit){
        textGroup.style.pointerEvents='all';textGroup.style.cursor='pointer';
        textGroup.dataset.dimensionAxis=axis;
        textGroup.addEventListener('pointerdown',e=>e.stopPropagation());
        textGroup.addEventListener('click',e=>{e.stopPropagation();this.onEdit(mod.id,axis);});
      }
      textGroup.append(make('rect',{x:-width/2,y:-9,width,height:18,rx:3,fill:'#282826',stroke:'#706454','stroke-width':.7}));
      const label=make('text',{'text-anchor':'middle',y:3.4,fill:'#f3e8d4','font-size':10.6,'font-weight':550});
      label.textContent=caption;
      textGroup.append(label);
      group.append(textGroup);
      this.svg.append(group);
    };
    const fmt=n=>new Intl.NumberFormat('uz-UZ',{maximumFractionDigits:1}).format(n);
    const z=mod.d, right=mod.w, top=mod.h;
    if(view!=='side')dimension(point(0,0,z),point(right,0,z),22,fmt(right)+' mm','w');
    if(view!=='top')dimension(point(0,0,z),point(0,top,z),-20,fmt(top)+' mm','h');
    if(view==='top'||view==='side'||view==='3d') dimension(point(right,view==='side'?0:top,z),point(right,view==='side'?0:top,0),15,fmt(z)+' mm','d');
  }
}

