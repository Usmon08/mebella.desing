import * as T from './vendor/three.module.min.js';
import { freeTree, glowTexture } from './surfaces.js';

function mesh(parent,geometry,material,ownMaterial=false){
  const item=new T.Mesh(geometry,material);
  item.userData.ownGeometry=true;
  item.userData.ownMaterial=ownMaterial;
  parent.add(item);
  return item;
}

function tileLines(parent, size, step, color, opacity, y, x, z) {
  const pos=[];
  const n=Math.floor(size/step);
  for(let i=-n;i<=n;i++){
    pos.push(i*step,y,-size, i*step,y,size, -size,y,i*step, size,y,i*step);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  const m=new T.LineBasicMaterial({color,transparent:true,opacity,depthWrite:false});
  const lines=new T.LineSegments(g,m);
  lines.userData.ownGeometry=lines.userData.ownMaterial=true;
  lines.position.set(x,0,z);
  parent.add(lines);
}

function shadowTexture() {
  const c=document.createElement('canvas');
  c.width=c.height=96;
  const ctx=c.getContext('2d');
  const px=ctx.createImageData(96,96);
  for(let y=0;y<96;y++) for(let x=0;x<96;x++){
    const edge=Math.min(x,y,95-x,95-y)/13;
    px.data[4*(y*96+x)+3]=Math.round(135*Math.min(1,Math.max(0,edge))**1.5);
  }
  ctx.putImageData(px,0,0);
  return new T.CanvasTexture(c);
}

function backsplashTexture(){
  const c=document.createElement('canvas');
  c.width=768;c.height=384;
  const ctx=c.getContext('2d');
  let state=3948;
  const rnd=()=>((state=(1664525*state+1013904223)>>>0)/4294967296);
  const gradient=ctx.createLinearGradient(0,0,768,350);
  gradient.addColorStop(0,'#43403d');gradient.addColorStop(.50,'#393634');gradient.addColorStop(1,'#393736');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,768,384);
  function vein(x,y,dx,steps,weight,branch){
    ctx.beginPath();ctx.moveTo(x,y);
    const nodes=[];
    for(let i=0;i<steps;i++){
      x+=dx+(rnd()-.5)*12;y+=5+(rnd()-.5)*12;
      ctx.lineTo(x,y);nodes.push([x,y]);
    }
    ctx.strokeStyle='rgba(191,169,138,'+weight+')';
    ctx.lineWidth=branch?.54:.90;ctx.stroke();
    if(!branch && steps>10){
      const at=nodes[Math.floor(steps*.55)];
      vein(at[0],at[1],dx+3+(rnd()-.5)*8,Math.floor(steps*.42),weight*.7,true);
    }
  }
  for(let i=0;i<10;i++)vein(rnd()*850-45,rnd()*420-70,(rnd()-.5)*11,12+Math.floor(rnd()*36),.2+rnd()*.23,false);
  const tex=new T.CanvasTexture(c);
  tex.colorSpace=T.SRGBColorSpace;
  tex.wrapS=tex.wrapT=T.MirroredRepeatWrapping;
  return tex;
}

// Adjacent upper units share a single pool of light on their common backsplash.
function consecutiveRanges(mods,predicate){
  const sorted=mods.filter(predicate).filter(m=>Math.abs((m.rotation||0)%360)<.03)
    .map(m=>({left:m.x||0,right:(m.x||0)+m.w,y:m.y||0,z:m.z||0,d:m.d,h:m.h}))
    .sort((a,b)=>a.y-b.y || a.z-b.z || a.left-b.left);
  const runs=[];
  for(const m of sorted){
    const prev=runs.at(-1);
    if(prev && Math.abs(prev.y-m.y)<1 && Math.abs(prev.z-m.z)<1 && Math.abs(prev.h-m.h)<1 && Math.abs(prev.right-m.left)<3)prev.right=m.right;
    else runs.push({...m});
  }
  return runs;
}

export class Room {
  constructor(scene) {
    this.scene=scene;
    this.glow=new T.MeshBasicMaterial({color:0xffffff,map:glowTexture(),transparent:true,depthWrite:false});
    this.footprint=new T.MeshBasicMaterial({map:shadowTexture(),transparent:true,depthWrite:false});
    this.splashMaterial=new T.MeshStandardMaterial({color:'#d9d3cc',map:backsplashTexture(),roughness:.50});
  }

  update(bounds,mods,room={}) {
    if(this.root)freeTree(this.root);
    this.root=new T.Group();
    this.scene.add(this.root);
    const bounded=[room.w,room.h,room.d].every(v=>Number.isFinite(+v)&&+v>0);
    const floorY=bounded?-3:Math.min(0,bounds.min.y)-3;
    const backZ=bounded?-12:bounds.min.z-42;
    const cx=(bounds.min.x+bounds.max.x)/2;
    const span=Math.max(bounds.max.x-bounds.min.x, bounds.max.z-bounds.min.z,6000,+room.w||0,+room.d||0);
    const extent=Math.min(65000,Math.max(span*4,16000));
    const floor=mesh(this.root,new T.PlaneGeometry(bounded?+room.w:extent*2,bounded?+room.d:extent*2),
      new T.MeshStandardMaterial({color:'#d0c8bb',roughness:.92}),true);
    floor.rotation.x=-Math.PI/2;
    floor.position.set(bounded?room.w/2:cx,floorY,bounded?room.d/2:backZ);
    floor.receiveShadow=true;
    floor.renderOrder=-4;
    const wallH=bounded?+room.h:extent;
    this.wall=mesh(this.root,new T.PlaneGeometry(bounded?+room.w:extent*2,wallH),
      new T.MeshStandardMaterial({color:'#e7e0d5',roughness:.97}),true);
    this.wall.position.set(bounded?room.w/2:cx,wallH/2+floorY,backZ);
    this.wall.receiveShadow=true;
    this.wall.renderOrder=-3;
    this.sideWalls=[];
    if(bounded){
      for(const [x,angle] of [[-4,Math.PI/2],[+room.w+4,-Math.PI/2]]){
        const side=mesh(this.root,new T.PlaneGeometry(+room.d,wallH),this.wall.material);
        side.position.set(x,wallH/2+floorY,+room.d/2);
        side.rotation.y=angle;
        side.receiveShadow=true;
        this.sideWalls.push(side);
      }
    }
    this.grid=new T.Group();
    this.root.add(this.grid);
    // Major floor lines are aligned to the shared 0,0 origin.
    const gridX=Math.round(cx/500)*500, gridZ=Math.round((backZ+1000)/500)*500;
    const gridExtent=Math.min(13500,Math.max(4500,span*1.4));
    if(bounded){
      const points=[];
      for(let x=0;x<room.w;x+=500)points.push(x,floorY+1,0,x,floorY+1,+room.d);
      for(let z=0;z<room.d;z+=500)points.push(0,floorY+1,z,+room.w,floorY+1,z);
      points.push(+room.w,floorY+1,0,+room.w,floorY+1,+room.d,0,floorY+1,+room.d,+room.w,floorY+1,+room.d);
      const geometry=new T.BufferGeometry();
      geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
      const lines=new T.LineSegments(geometry,new T.LineBasicMaterial({color:'#a29890',opacity:.22,transparent:true}));
      lines.userData.ownGeometry=lines.userData.ownMaterial=true;
      this.grid.add(lines);
    }else{
      tileLines(this.grid,gridExtent,500,'#a29890',.18,floorY+1,gridX,gridZ);
      tileLines(this.grid,gridExtent,100,'#9c9793',.043,floorY+.8,gridX,gridZ);
    }
    this.lightPools=new T.Group();
    this.root.add(this.lightPools);
    for(const mod of mods){
      const angle=T.MathUtils.degToRad(mod.rotation||0);
      if(Math.abs((mod.y||0)-floorY)<12){
        const group=new T.Group();
        this.root.add(group);
        group.position.set(mod.x||0,floorY+1.3,mod.z||0);
        group.rotation.y=angle;
        const pad=65;
        const s=mesh(group,new T.PlaneGeometry(mod.w+2*pad,mod.d+2*pad),this.footprint);
        s.position.set(mod.w*.5,0,mod.d*.5);
        s.rotation.x=-Math.PI/2;
        s.renderOrder=-1;
      }
    }
    const isUpper=m=>['wall','open'].includes(m.kind) && (m.y||0)>600;
    const upper=consecutiveRanges(mods,isUpper);
    const litUpper=consecutiveRanges(mods,m=>isUpper(m) && m.category!=='Antresol');
    for(const run of consecutiveRanges(mods,m=>['base','sink','oven','drawer'].includes(m.kind) && m.worktop)){
      if(run.z-backZ>250)continue;
      const above=upper.filter(u=>u.left<run.right && run.left<u.right && Math.abs(u.z-run.z)<30 && u.y>run.y+run.h);
      if(!above.length)continue;
      const height=Math.min(...above.map(u=>u.y))-run.y-run.h;
      const geometry=new T.PlaneGeometry(run.right-run.left,height);
      const uv=geometry.getAttribute('uv');
      for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*(run.right-run.left)/1250,uv.getY(i)*height/625);
      const slab=mesh(this.lightPools,geometry,this.splashMaterial);
      slab.position.set((run.left+run.right)/2,run.y+run.h+height/2,run.z-7);
      slab.receiveShadow=false;
    }
    for(const u of litUpper){
      if(u.z-backZ>250)continue;
      const height=Math.min(595,u.y-floorY),width=u.right-u.left;
      if(height>0){
        const light=mesh(this.lightPools,new T.PlaneGeometry(width+28,height),this.glow);
        light.position.set((u.left+u.right)/2,u.y-height/2,u.z-5);
      }
      const strip=mesh(this.lightPools,new T.BoxGeometry(Math.max(1,width-22),5,8),new T.MeshBasicMaterial({color:'#fbd39b'}),true);
      strip.position.set((u.left+u.right)/2,u.y-1,u.z+u.d*.80);
    }
  }

  show(view,eye,target,grid) {
    if(!this.root)return;
    this.grid.visible=grid!==false && (view==='3d'||view==='top');
    this.wall.visible=view==='3d' && eye.z>target.z && (eye.y-target.y)<(eye.z-target.z)*4;
    for(const side of this.sideWalls)side.visible=view==='3d';
    this.lightPools.visible=this.wall.visible;
  }
}

