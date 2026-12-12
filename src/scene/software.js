import * as T from './vendor/three.module.min.js';

const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const sun=new T.Vector3(-.48,1.03,1.28).normalize();
const fill=new T.Vector3(-.73,.33,.60).normalize();

function clipPoint(a,b,t) {
  return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t,w:a.w+(b.w-a.w)*t,
    u:a.u+(b.u-a.u)*t,v:a.v+(b.v-a.v)*t};
}
const near=v=>v.z+v.w;
function clipNear(vertices){
  const out=[];
  let a=vertices[vertices.length-1],d0=near(a);
  for(const b of vertices){
    const d1=near(b);
    if((d1>=0)!==(d0>=0))out.push(clipPoint(a,b,d0/(d0-d1)));
    if(d1>=0)out.push(b);
    a=b;d0=d1;
  }
  return out;
}
function wrap(v,mode) {
  if(mode===T.ClampToEdgeWrapping)return clamp(v,0,.999999);
  const whole=Math.floor(v),rest=v-whole;
  return mode===T.MirroredRepeatWrapping && Math.abs(whole)%2===1 ? 1-rest : rest;
}

// A small depth-buffered renderer keeps the same triangle meshes, picking,
// transforms and dimensional projection on Windows systems without WebGL2.
export class SoftwareRenderer {
  constructor(){
    this.domElement=document.createElement('canvas');
    this.ctx=this.domElement.getContext('2d',{alpha:false});
    this.textureCache=new WeakMap();
  }
  setSize(w,h) {
    const ratio=Math.min(1,Math.sqrt(570000/(w*h)));
    this.width=this.domElement.width=Math.max(1,Math.round(w*ratio));
    this.height=this.domElement.height=Math.max(1,Math.round(h*ratio));
    this.image=this.ctx.createImageData(this.width,this.height);
    this.pixels=new Uint32Array(this.image.data.buffer);
    this.depth=new Float64Array(this.width*this.height);
  }
  map(texture) {
    if(!texture?.image?.getContext)return null;
    if(!this.textureCache.has(texture)){
      const c=texture.image;
      const im=c.getContext('2d').getImageData(0,0,c.width,c.height);
      this.textureCache.set(texture,{data:im.data,w:im.width,h:im.height,flip:texture.flipY,ws:texture.wrapS,wt:texture.wrapT});
    }
    return this.textureCache.get(texture);
  }
  project(v) {
    const inv=1/v.w;
    return {x:(v.x*inv+1)*this.width/2,y:(1-v.y*inv)*this.height/2,z:v.z*inv,q:inv,uq:v.u*inv,vq:v.v*inv};
  }
  drawTriangle(a,b,c,paint) {
    const area=(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
    if(Math.abs(area)<.025 || (!paint.twoSide && area>=0))return;
    const x0=Math.max(0,Math.floor(Math.min(a.x,b.x,c.x))),x1=Math.min(this.width-1,Math.ceil(Math.max(a.x,b.x,c.x)));
    const y0=Math.max(0,Math.floor(Math.min(a.y,b.y,c.y))),y1=Math.min(this.height-1,Math.ceil(Math.max(a.y,b.y,c.y)));
    if(x0>x1||y0>y1)return;
    const ux=(c.y-a.y)/area, uy=(a.x-c.x)/area;
    const vx=(a.y-b.y)/area, vy=(b.x-a.x)/area;
    const dz1=b.z-a.z,dz2=c.z-a.z;
    const dq1=b.q-a.q,dq2=c.q-a.q;
    const du1=b.uq-a.uq,du2=c.uq-a.uq,dv1=b.vq-a.vq,dv2=c.vq-a.vq;
    const map=paint.map;
    for(let y=y0;y<=y1;y++){
      let u=(x0+.5-a.x)*ux+(y+.5-a.y)*uy;
      let v=(x0+.5-a.x)*vx+(y+.5-a.y)*vy;
      for(let x=x0,i=y*this.width+x0;x<=x1;x++,i++,u+=ux,v+=vx){
        if(u<-.00001||v<-.00001||u+v>1.00001)continue;
        const z=a.z+u*dz1+v*dz2;
        if(z<-1||z>1||z>this.depth[i]+1e-11)continue;
        let r=paint.r,g=paint.g,b=paint.b,alpha=paint.alpha;
        if(map){
          const q=a.q+u*dq1+v*dq2;
          const tu=wrap((a.uq+u*du1+v*du2)/q,map.ws);
          let tv=wrap((a.vq+u*dv1+v*dv2)/q,map.wt);
          if(map.flip)tv=1-tv;
          const j=4*(Math.min(map.w-1,(tu*map.w)|0)+map.w*Math.min(map.h-1,(tv*map.h)|0));
          r*=map.data[j]/255;g*=map.data[j+1]/255;b*=map.data[j+2]/255;alpha*=map.data[j+3]/255;
        }
        if(alpha<.012)continue;
        if(alpha<.998) {
          const bg=this.pixels[i];
          r=alpha*r+(1-alpha)*(bg&255);g=alpha*g+(1-alpha)*((bg>>8)&255);b=alpha*b+(1-alpha)*((bg>>16)&255);
        }
        this.pixels[i]=0xff000000|(clamp(b,0,255)<<16)|(clamp(g,0,255)<<8)|clamp(r,0,255);
        if(paint.write)this.depth[i]=z;
      }
    }
  }
  drawLine(a,b,mat) {
    const da=near(a),db=near(b);
    if(da<0&&db<0)return;
    if(da<0)a=clipPoint(a,b,da/(da-db));else if(db<0)b=clipPoint(b,a,db/(db-da));
    a=this.project(a);b=this.project(b);
    const dx=b.x-a.x,dy=b.y-a.y;
    let from=0,to=1;
    for(const [p,q] of [[-dx,a.x],[dx,this.width-1-a.x],[-dy,a.y],[dy,this.height-1-a.y]]){
      if(p===0 && q<0)return;
      if(p<0)from=Math.max(from,q/p);else if(p>0)to=Math.min(to,q/p);
    }
    if(from>to)return;
    const steps=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))*(to-from)));
    const hex=mat.color.getHex(),rr=(hex>>16)&255,gg=(hex>>8)&255,bb=hex&255,alpha=mat.opacity;
    for(let j=0;j<=steps;j++){
      const t=from+(to-from)*j/steps,x=Math.round(a.x+t*dx),y=Math.round(a.y+t*dy);
      if(x<0||y<0||x>=this.width||y>=this.height)continue;
      const idx=y*this.width+x,z=a.z+t*(b.z-a.z);
      if(z>this.depth[idx]+3e-7 || z>1 || z< -1)continue;
      const prev=this.pixels[idx];
      this.pixels[idx]=0xff000000|((bb*alpha+((prev>>>16)&255)*(1-alpha))<<16)
        |((gg*alpha+((prev>>>8)&255)*(1-alpha))<<8)|(rr*alpha+(prev&255)*(1-alpha));
    }
  }
  render(scene,camera) {
    if(!this.image)this.setSize(1,1);
    scene.updateMatrixWorld();
    const bg=scene.background.getHex();
    this.pixels.fill(0xff000000|((bg&255)<<16)|(bg&0xff00)|(bg>>16));
    this.depth.fill(2);
    const pv=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    const frustum=new T.Frustum().setFromProjectionMatrix(pv);
    const transparent=[],lines=[];
    const normal=new T.Vector3(),nm=new T.Matrix3(),mvp=new T.Matrix4();
    scene.traverseVisible(node=>{
      if(!(node.isMesh||node.isLineSegments)||!frustum.intersectsObject(node))return;
      const geom=node.geometry,mat=node.material;
      if(!geom?.attributes.position || !mat?.visible)return;
      const positions=geom.attributes.position,ns=geom.attributes.normal,uv=geom.attributes.uv,index=geom.index?.array;
      const count=index?index.length:positions.count;
      const el=mvp.multiplyMatrices(pv,node.matrixWorld).elements;
      nm.getNormalMatrix(node.matrixWorld);
      const vertices=new Array(positions.count);
      for(let i=0;i<positions.count;i++){
        const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i);
        vertices[i]={x:el[0]*x+el[4]*y+el[8]*z+el[12],y:el[1]*x+el[5]*y+el[9]*z+el[13],
          z:el[2]*x+el[6]*y+el[10]*z+el[14],w:el[3]*x+el[7]*y+el[11]*z+el[15],u:uv?.getX(i)||0,v:uv?.getY(i)||0};
      }
      if(node.isLineSegments) {
        for(let i=0;i<count;i+=2)lines.push([vertices[index?index[i]:i],vertices[index?index[i+1]:i+1],mat]);
        return;
      }
      const hex=mat.color.getHex(),map=this.map(mat.map);
      const paint={map,alpha:mat.opacity,twoSide:mat.side===T.DoubleSide,write:mat.depthWrite!==false};
      for(let i=0;i<count;i+=3) {
        const ia=index?index[i]:i,ib=index?index[i+1]:i+1,ic=index?index[i+2]:i+2;
        const va=vertices[ia],vb=vertices[ib],vc=vertices[ic];
        if(near(va)<0 && near(vb)<0 && near(vc)<0)continue;
        const poly=near(va)<0||near(vb)<0||near(vc)<0?clipNear([va,vb,vc]):[va,vb,vc];
        if(poly.length<3)continue;
        const projected=poly.map(v=>this.project(v));
        let lighting=1;
        if(!mat.isMeshBasicMaterial && ns) {
          normal.set(ns.getX(ia)+ns.getX(ib)+ns.getX(ic),ns.getY(ia)+ns.getY(ib)+ns.getY(ic),ns.getZ(ia)+ns.getZ(ib)+ns.getZ(ic)).applyNormalMatrix(nm);
          lighting=.57+.40*Math.max(0,normal.dot(sun))+.11*Math.max(0,normal.dot(fill))+.035*normal.y;
        }
        const color={...paint,r:((hex>>16)&255)*lighting,g:((hex>>8)&255)*lighting,b:(hex&255)*lighting};
        for(let j=1;j<projected.length-1;j++){
          const tri=[projected[0],projected[j],projected[j+1],color];
          if(mat.transparent)transparent.push(tri);else this.drawTriangle(...tri);
        }
      }
    });
    transparent.sort((a,b)=>(b[0].z+b[1].z+b[2].z)-(a[0].z+a[1].z+a[2].z));
    for(const tri of transparent)this.drawTriangle(...tri);
    for(const line of lines)this.drawLine(...line);
    this.ctx.putImageData(this.image,0,0);
  }
}

