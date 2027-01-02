import * as T from './vendor/three.module.min.js';
import { SoftwareRenderer } from './software.js';
import { materials, effectiveCatalog } from '../core/catalog.js';
import { worktopsForScene } from '../core/index.js';
import { Surfaces, freeTree, studioReflection, v3 } from './surfaces.js';
import { buildModule, applyMotion } from './module.js';
import { Room } from './room.js';
import { Dimensions } from './dimensions.js';
import { PartEditor } from './partEditor.js';
import {placementIssue,magneticPosition,sweepPosition} from './placement.js';
import {isWardrobeSection,snapWardrobeSection} from './wardrobePlacement.js';
import {utilityPosition} from '../core/installationPlan.js';

const radians=T.MathUtils.degToRad;
const clamp=T.MathUtils.clamp;
const frameDirection=(yaw,pitch)=>v3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
const axes=['x','y','z'];

function moduleBounds(m) {
  const matrix=new T.Matrix4().makeRotationY(radians(m.rotation||0));
  matrix.setPosition(m.x||0,m.y||0,m.z||0);
  return new T.Box3(v3(0,0,0),v3(m.w,m.h,m.d)).applyMatrix4(matrix);
}
function vertices(b) {
  const out=[];
  for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z])out.push(v3(x,y,z));
  return out;
}

export class FurnitureScene {
  constructor(container, callbacks={}) {
    this.container=container;
    this.callbacks=callbacks;
    this.entries=new Map();
    this.surfaces=new Surfaces();
    this.scene=new T.Scene();
    this.scene.background=new T.Color('#302c29');
    this.scene.fog=new T.FogExp2('#302c29',.00002);
    this.perspective=new T.PerspectiveCamera(35,1,5,100000);
    this.orthographic=new T.OrthographicCamera(-1,1,1,-1,1,100000);
    this.target=v3(0,800,0);
    this.ray=new T.Raycaster();
    this.view='3d';
    this.tool='select';
    this.selectedId=null;
    this.bounds=new T.Box3(v3(0,0,0),v3(3000,2100,600));
    this.options={grid:true,dimensions:true,snap:true,snapThreshold:25};
    this.facadesHidden=false;
    this.yaw=-.40; this.pitch=.20;
    this.distance=6200; this.orthoHeight=3000;
    this.width=1; this.height=1;
    this.raf=0;
    if(getComputedStyle(container).position==='static')container.style.position='relative';
    try {
      this.renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:true});
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.7));
      this.renderer.outputColorSpace=T.SRGBColorSpace;
      this.renderer.shadowMap.enabled=true;
      this.renderer.shadowMap.type=T.PCFSoftShadowMap;
      this.scene.environment=studioReflection();
      this.scene.environmentIntensity=.36;
      this.backend='webgl';
    } catch {
      this.renderer=new SoftwareRenderer();
      this.backend='canvas';
    }
    const surface=this.renderer.domElement;
    surface.dataset.sceneRenderer=this.backend;
    surface.setAttribute('aria-label','Mebel loyihasining interaktiv 3D ko‘rinishi');
    Object.assign(surface.style,{display:'block',width:'100%',height:'100%',touchAction:'none',outline:'none'});
    this.container.append(surface);
    this.dims=new Dimensions(container,(id,axis)=>this.callbacks.onDimensionEdit?.(id,axis));
    this.room=new Room(this.scene);
    this.scene.add(new T.HemisphereLight('#f8ebd7','#a69e96',1.06));
    this.scene.add(new T.AmbientLight('#f3eadd',.29));
    this.keyLight=new T.DirectionalLight('#fff1df',2.1);
    this.keyLight.castShadow=true;
    this.keyLight.shadow.mapSize.set(2048,2048);
    this.keyLight.shadow.bias=-.00018;
    this.keyLight.shadow.normalBias=1.1;
    this.scene.add(this.keyLight,this.keyLight.target);
    const fill=new T.DirectionalLight('#dbe7f3',.72);
    fill.position.set(-3000,2600,4100);
    this.scene.add(fill);
    this.selectionColor='#f4c986';
    this.touches=new Map();
    this.touchZoom=false;
    this.events=new AbortController();
    const ev={signal:this.events.signal};
    surface.addEventListener('pointerdown',e=>this.beginPointer(e),ev);
    surface.addEventListener('pointermove',e=>this.movePointer(e),ev);
    surface.addEventListener('pointerup',e=>this.endPointer(e),ev);
    surface.addEventListener('pointercancel',e=>this.endPointer(e,true),ev);
    surface.addEventListener('lostpointercapture',e=>this.endPointer(e,true),ev);
    surface.addEventListener('contextmenu',e=>e.preventDefault(),ev);
    surface.addEventListener('dblclick',e=>{
      if(this.tool!=='select'||e.button!==0)return;
      const h=this.pick(e);
      if(h?.key)this.toggleFront(h.id,h.key);
    },ev);
    surface.addEventListener('wheel',e=>{
      e.preventDefault();
      const units=e.deltaMode===1?16:e.deltaMode===2?this.height:1;
      this.zoom(Math.exp(clamp(-e.deltaY*units*.0015,-1,1)));
    },{...ev,passive:false});
    this.resizeObserver=new ResizeObserver(()=>this.resize());
    this.resizeObserver.observe(container);
    this.resize();
  }

  get camera(){return this.view==='3d'?this.perspective:this.orthographic;}
  getFronts(id) {
    const e=this.entries.get(id);
    return e?[...e.fronts.values()].map(f=>({key:f.key,label:f.label,open:!!f.target})):[];
  }
  toggleFront(id,key) {
    const f=this.entries.get(id)?.fronts.get(key);
    if(!f)return false;
    f.target=f.target?0:1;
    this.invalidate();
    this.callbacks.onFront?.(id,key);
    return true;
  }

  update(project,selectedId=null) {
    const mods=Array.isArray(project.modules)?project.modules:[];
    this.roomConfig=project.room||project.settings?.room||{};
    const materialToken=JSON.stringify(project.materials||[]);
    const partSettings=JSON.stringify([project.settings?.gap,project.settings?.worktop,project.settings?.cutouts,project.settings?.kitchenStyle||'handles',project.settings?.proTransparent,project.settings?.carcassThickness]);
    const rebuildAll=this.materialToken!==materialToken || this.partSettings!==partSettings;
    if(this.materialToken!==materialToken) {
      this.stockCatalog=effectiveCatalog(materials,project.materials);
      this.surfaces.setRecords([...this.stockCatalog.values()]);
    }
    this.materialToken=materialToken; this.partSettings=partSettings;
    const topToken=JSON.stringify([mods.filter(m=>m.worktop||m.kind==='countertop'||m.leg>0),materialToken,partSettings,project.settings?.margin,project.settings?.sheetW]);
    if(this.topToken!==topToken){
      this.topToken=topToken;
      this.topsByOwner=new Map();
      for(const panel of worktopsForScene(project)){
        if(!this.topsByOwner.has(panel.moduleId))this.topsByOwner.set(panel.moduleId,[]);
        this.topsByOwner.get(panel.moduleId).push(panel);
      }
    }
    const reset=mods.length>0 && !mods.some(m=>this.entries.has(m.id));
    const live=new Set(mods.map(m=>m.id));
    for(const [id,item] of this.entries){
      if(!live.has(id)){freeTree(item.root);this.entries.delete(id);}
    }
    const layout=[];
    for(const mod of mods) {
      const {x,y,z,rotation,...description}=mod;
      const tops=this.topsByOwner.get(mod.id)||[];
      const token=JSON.stringify([description,tops]);
      let e=this.entries.get(mod.id);
      if(!e || token!==e.token || rebuildAll) {
        const old=e;
        e=buildModule(mod,project,this.surfaces,tops);
        if(project.settings?.proTransparent)e.root.traverse(node=>{
          if(!node.isMesh||!node.userData.partId)return;
          node.material=node.material.clone();node.userData.ownMaterial=true;
          node.material.transparent=true;node.material.opacity=.24;node.material.depthWrite=false;
        });
        for(const facade of e.facades)facade.visible=!this.facadesHidden;
        e.token=token;
        if(old){
          for(const [key,f] of e.fronts){
            const previous=old.fronts.get(key);
            if(previous){f.value=previous.value;f.target=previous.target;applyMotion(f);}
          }
          freeTree(old.root);
        }
        this.scene.add(e.root);
        this.entries.set(mod.id,e);
      }
      e.mod=mod;
      e.root.position.set(x||0,y||0,z||0);
      e.root.rotation.y=radians(rotation||0);
      layout.push([mod.id,mod.kind,mod.category,mod.w,mod.h,mod.d,x,y,z,rotation,mod.worktop,mod.partOffsets]);
    }
    const layoutToken=JSON.stringify([layout,project.room,project.settings?.room]);
    if(layoutToken!==this.layoutToken){
      this.layoutToken=layoutToken;
      this.bounds.makeEmpty();
      for(const mod of mods){
        this.bounds.union(moduleBounds(mod));
        if(mod.partOffsets)this.bounds.expandByObject(this.entries.get(mod.id).root);
      }
      const room=project.room||project.settings?.room||{};
      if(this.bounds.isEmpty()){
        if([room.w,room.h,room.d].every(n=>Number.isFinite(+n)&&+n>0))this.bounds.set(v3(0,0,0),v3(+room.w,+room.h,+room.d));
        else this.bounds.set(v3(-1000,0,-400),v3(2000,1600,1000));
      }
      this.room.update(this.bounds,mods,room);
      const c=this.bounds.getCenter(v3(0,0,0));
      const size=this.bounds.getSize(v3(0,0,0));
      const r=Math.max(2400,size.length()*.74);
      this.keyLight.target.position.copy(c);
      this.keyLight.position.copy(c).add(v3(-r*.62,r*1.25,r*1.75));
      Object.assign(this.keyLight.shadow.camera,{left:-r,right:r,top:r,bottom:-r,near:50,far:r*5.2});
      this.keyLight.shadow.camera.updateProjectionMatrix();
    }
    this.selectedId=this.entries.has(selectedId)?selectedId:null;
    if(this.proOverlay)freeTree(this.proOverlay);
    this.proOverlay=new T.Group();this.scene.add(this.proOverlay);
    if(project.settings?.proCollisions)for(const mod of mods){
      if(!placementIssue(mod,mods,this.roomConfig,this.stockCatalog))continue;
      const box=new T.Box3Helper(moduleBounds(mod),0xff3b30);
      box.userData.ownGeometry=true;box.userData.ownMaterial=true;this.proOverlay.add(box);
    }
    if(project.settings?.showUtilities!==false)for(const item of project.settings?.utilities||[]){
      const point=utilityPosition(item,this.roomConfig);
      if(!['x','y','z'].every(k=>Number.isFinite(point[k])))continue;
      const color={water:0x2ba8ff,electric:0xffcf43,gas:0xff8351}[point.type]||0xffffff;
      const mesh=new T.Mesh(new T.SphereGeometry(25,12,8),new T.MeshBasicMaterial({color}));
      mesh.position.set(point.x,point.y,point.z);mesh.userData.ownGeometry=true;mesh.userData.ownMaterial=true;this.proOverlay.add(mesh);
    }
    for(const key of ['grid','dimensions','snap','snapThreshold']){
      if(project.settings?.[key]!=null)this.options[key]=project.settings[key];
    }
    this.updateSelection();
    if(reset || !this.fitted){this.fitted=true;this.resetView();}
    this.invalidate();
  }

  setPartEditor(module,parts,exploded,partId) {
    const previous=this.partEditor;
    if(!module && !previous)return;
    if(!module || previous?.parts!==parts || previous?.exploded!==exploded){
      previous?.dispose();
      this.partEditor=module ? new PartEditor(module,parts,exploded,this.surfaces) : null;
      if(this.partEditor)this.scene.add(this.partEditor.root);
      for(const item of this.entries.values())item.root.visible=!this.partEditor;
      if(this.room.root)this.room.root.visible=!this.partEditor;
      this.scene.background.set(this.partEditor?'#272b30':'#302c29');
      this.updateSelection();
      if(previous?.module.id!==module?.id || previous?.exploded!==exploded)this.resetView();
    }
    this.partEditor?.select(partId);
    this.invalidate();
  }

  updateSelection() {
    const e=this.entries.get(this.selectedId);
    if(this.selectedBox){
      this.selectedBox.geometry.dispose();
      this.selectedBox.material.dispose();
      this.selectedBox.removeFromParent();
      this.selectedBox=null;
    }
    if(!e || this.partEditor)return;
    const {w,h,d}=e.mod;
    const shape=new T.BoxGeometry(w+4,h+4,d+4);
    const edges=new T.EdgesGeometry(shape);
    shape.dispose();
    const pen=new T.LineBasicMaterial({color:this.selectionColor,transparent:true,opacity:.73,depthWrite:false});
    const wire=new T.LineSegments(edges,pen);
    wire.position.set(w/2,h/2,d/2);
    wire.raycast=()=>{};
    e.root.add(wire);
    this.selectedBox=wire;
  }

  setDisplay(options) {
    Object.assign(this.options,options);
    this.invalidate();
  }
  setFacadesHidden(hidden) {
    this.facadesHidden=hidden;
    for(const entry of this.entries.values()){
      for(const facade of entry.facades)facade.visible=!hidden;
    }
    this.invalidate();
  }
  setTool(tool) {
    this.tool=['move','open','select','parts'].includes(tool)?tool:'select';
    this.renderer.domElement.style.cursor=['move','parts'].includes(this.tool)?'move':this.tool==='open'?'pointer':'grab';
  }
  setView(view) {
    if(!['3d','front','top','side'].includes(view))return;
    this.view=view;
    this.resetView();
  }

  resetView() {
    const bounds=this.partEditor?.bounds || this.bounds;
    this.target.copy(bounds.getCenter(v3(0,0,0)));
    this.yaw=-.40; this.pitch=.20;
    this.manualView=false;
    this.fit();
    this.invalidate();
  }
  focusModule(id) {
    const entry=this.entries.get(id);
    if(!entry)return;
    const bounds=moduleBounds(entry.mod);
    this.target.copy(bounds.getCenter(v3(0,0,0)));
    this.fit(bounds);
    this.manualView=true;
    this.invalidate();
  }
  direction() {
    if(this.view==='front')return v3(0,0,1);
    if(this.view==='side')return v3(1,0,0);
    if(this.view==='top')return v3(0,1,0);
    return frameDirection(this.yaw,this.pitch);
  }
  fit(bounds=this.partEditor?.bounds || this.bounds){
    const dir=this.direction(), asp=this.width/Math.max(1,this.height);
    const up=this.view==='top'?v3(0,0,-1):v3(0,1,0);
    const right=up.clone().cross(dir).normalize();
    const vup=dir.clone().cross(right).normalize();
    const tan=Math.tan(radians(this.perspective.fov)/2);
    let dist=450,half=200;
    const margin=1.20;
    for(const v of vertices(bounds)){
      const r=v.sub(this.target);
      const height=Math.max(Math.abs(r.dot(vup)),Math.abs(r.dot(right))/asp);
      dist=Math.max(dist,height*margin/tan+r.dot(dir));
      half=Math.max(half,height*margin);
    }
    this.distance=dist;
    this.orthoHeight=2*half;
    this.positionCamera();
  }
  positionCamera() {
    const c=this.camera;
    const aspect=this.width/Math.max(1,this.height);
    if(this.view==='3d'){
      c.aspect=aspect;
      c.position.copy(this.target).addScaledVector(this.direction(),this.distance);
      c.up.set(0,1,0);
      c.near=Math.max(.5,this.distance*.0009);c.far=Math.max(100000,this.distance*8);
    }else{
      const h=this.orthoHeight*.5;
      Object.assign(c,{left:-h*aspect,right:h*aspect,top:h,bottom:-h});
      c.up.copy(this.view==='top'?v3(0,0,-1):v3(0,1,0));
      c.position.copy(this.target).addScaledVector(this.direction(),45000);
    }
    c.lookAt(this.target);
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    this.room.show(this.view,c.position,this.target,this.options.grid);
  }
  zoom(factor){
    if(!Number.isFinite(factor)||factor<=0)return;
    this.manualView=true;
    if(this.view==='3d') this.distance=clamp(this.distance/factor,140,70000);
    else this.orthoHeight=clamp(this.orthoHeight/factor,100,80000);
    this.positionCamera();
    this.invalidate();
  }
  resize() {
    const w=this.container.clientWidth,h=this.container.clientHeight;
    if(w<2||h<2)return;
    if(w===this.width&&h===this.height)return;
    this.width=w;this.height=h;
    this.renderer.setSize(w,h,false);
    if(this.manualView)this.positionCamera(); else this.fit();
    this.invalidate();
  }
  setRay(e) {
    const r=this.renderer.domElement.getBoundingClientRect();
    if(!r.width||!r.height)return;
    const uv=new T.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);
    this.ray.setFromCamera(uv,this.camera);
  }
  pick(e) {
    this.setRay(e);
    this.scene.updateMatrixWorld(true);
    if(this.partEditor){
      const hit=this.ray.intersectObjects([...this.partEditor.meshes.values()],false)[0];
      return hit ? {id:this.partEditor.module.id,partId:hit.object.userData.partId,point:hit.point} : null;
    }
    const hits=this.ray.intersectObjects([...this.entries.values()].map(item=>item.root),true);
    const hit=this.facadesHidden ? hits.find(({object})=>{
      for(let node=object;node;node=node.parent){
        if(!node.visible)return false;
      }
      return true;
    }) : hits[0];
    if(!hit)return null;
    let node=hit.object, id, key, topMembers;
    while(node){
      if(node.userData.frontKey)key=node.userData.frontKey;
      if(node.userData.moduleId!=null)id=node.userData.moduleId;
      if(node.userData.topMembers)topMembers=node.userData.topMembers;
      node=node.parent;
    }
    if(topMembers){
      for(const member of topMembers){
        const e=this.entries.get(member);
        if(!e)continue;
        const p=e.root.worldToLocal(hit.point.clone());
        if(p.x>=-.2&&p.x<=e.mod.w+.2&&p.z>=-.2&&p.z<=e.mod.d+31){id=member;break;}
      }
    }
    return id!=null?{id,key,point:hit.point}:null;
  }
  touchDistance(){
    const [a,b]=this.touches.values();
    return a&&b?Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)):null;
  }
  beginPointer(e){
    if(e.pointerType!=='touch'){if(!this.touches.size)this.pointerDown(e);return;}
    if(this.gesture && !this.touches.size)return;
    this.touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(this.touches.size===1){this.pointerDown(e);return;}
    // Adding a second finger cancels any uncommitted cabinet/part drag.
    // Keep capture for both fingers and wait for a new gesture after either lifts.
    if(this.gesture)this.pointerEnd({pointerId:this.gesture.id},true,true);
    this.touchZoom=true;
    this.renderer.domElement.setPointerCapture(e.pointerId);
    e.preventDefault();
  }
  movePointer(e){
    if(e.pointerType==='touch'){
      if(!this.touches.has(e.pointerId))return;
      const previous=this.touchDistance();
      this.touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
      const next=this.touchDistance();
      if(this.touchZoom){
        if(previous&&next&&next!==previous)this.zoom(clamp(next/previous,.6,1.6));
        return;
      }
    }
    this.pointerMove(e);
  }
  endPointer(e,cancelled=false){
    if(e.pointerType==='touch'){
      if(!this.touches.delete(e.pointerId))return;
      if(this.touchZoom){
        if(!this.touches.size)this.touchZoom=false;
        return;
      }
    }
    this.pointerEnd(e,cancelled);
  }
  pointerDown(e) {
    if(this.gesture || e.button>2)return;
    const surface=this.renderer.domElement;
    const pan=e.button!==0 || e.shiftKey;
    const hit=pan?null:this.pick(e);
    let mode=pan || this.view!=='3d'?'pan':'orbit';
    if(!pan && this.tool==='move' && hit)mode='move';
    if(!pan && this.tool==='parts' && hit?.partId)mode='part';
    const gesture={id:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,moved:false,hit,mode,primary:!pan};
    this.gesture=gesture;
    if(mode==='part'){
      gesture.editor=this.partEditor;
      gesture.mesh=gesture.editor.meshes.get(hit.partId);
      gesture.original=gesture.mesh.position.clone();
      const normal=this.camera.getWorldDirection(v3(0,0,0));
      gesture.plane=new T.Plane().setFromNormalAndCoplanarPoint(normal,hit.point);
      gesture.anchor=this.ray.ray.intersectPlane(gesture.plane,v3(0,0,0));
      this.callbacks.onPartSelect?.(hit.partId);
    }else if(mode==='move'){
      this.callbacks.onSelect?.(hit.id);
      const item=this.entries.get(hit.id);
      if(!item){this.gesture=null;return;}
      let normal=this.view==='front'?v3(0,0,1):this.view==='side'?v3(1,0,0):v3(0,1,0);
      if(this.view==='3d'&&isWardrobeSection(item.mod)){
        const angle=radians(item.mod.rotation||0);
        const depth=v3(Math.sin(angle),0,Math.cos(angle));
        const sight=this.camera.getWorldDirection(v3(0,0,0));
        normal=Math.abs(depth.dot(sight))>.18?depth:sight;
      }
      gesture.plane=new T.Plane().setFromNormalAndCoplanarPoint(normal,hit.point);
      gesture.original=item.root.position.clone();
      this.setRay(e);
      gesture.anchor=this.ray.ray.intersectPlane(gesture.plane,v3(0,0,0));
    }
    surface.setPointerCapture(e.pointerId);
    surface.style.cursor=mode==='move'||mode==='part'?'move':'grabbing';
    e.preventDefault();
  }
  snapPosition(item,pos) {
    if(!this.options.snap)return pos;
    const modules=[...this.entries.values()].map(e=>e.mod);
    const joined=snapWardrobeSection({...item.mod,x:pos.x,y:pos.y,z:pos.z},modules,this.roomConfig);
    if(joined)return pos.set(joined.x,joined.y,joined.z);
    const allowed=this.view==='front'?['x','y']:this.view==='side'?['y','z']:this.view==='3d'&&isWardrobeSection(item.mod)?['x','y','z']:['x','z'];
    const result=magneticPosition(item.mod,modules,this.roomConfig,this.stockCatalog,pos,allowed,this.options.snapThreshold??25);
    return pos.set(result.x,result.y,result.z);
  }
  // Use the actual animated board meshes of open facades as additional
  // collision solids, not an arbitrary door-clearance zone in front.
  openFrontSolids(entry) {
    const solids=[],seen=new Set();
    for(const front of entry.fronts?.values()||[]){
      if((front.value||front.foldLeader?.value||0)<.001)continue;
      front.content.updateWorldMatrix(true,true);
      front.content.traverseVisible(mesh=>{
        if(!mesh.isMesh||!mesh.userData.partId||seen.has(mesh))return;
        seen.add(mesh);
        if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
        const b=mesh.geometry.boundingBox;
        if(!b||b.isEmpty())return;
        const world=vertices(b).map(v=>v.applyMatrix4(mesh.matrixWorld));
        const direction=v3(1,0,0).transformDirection(mesh.matrixWorld);
        const yaw=Math.atan2(-direction.z,direction.x),c=Math.cos(yaw),s=Math.sin(yaw);
        const xs=world.map(p=>p.x*c-p.z*s),zs=world.map(p=>p.x*s+p.z*c),ys=world.map(p=>p.y);
        const x=Math.min(...xs),z=Math.min(...zs);
        solids.push({id:entry.mod.id+':open:'+solids.length,name:entry.mod.name+' ochilgan fasadi',kind:'panel',
          x:x*c+z*s,z:-x*s+z*c,y:Math.min(...ys),rotation:T.MathUtils.radToDeg(yaw),
          w:Math.max(...xs)-x,d:Math.max(...zs)-z,h:Math.max(...ys)-Math.min(...ys)});
      });
    }
    return solids;
  }
  pointerMove(e) {
    const g=this.gesture;
    if(!g||g.id!==e.pointerId)return;
    if(!g.moved && Math.hypot(e.clientX-g.x,e.clientY-g.y)<4)return;
    g.moved=true;
    const dx=e.clientX-g.lastX,dy=e.clientY-g.lastY;
    g.lastX=e.clientX;g.lastY=e.clientY;
    if(g.mode==='part' && g.anchor && g.editor===this.partEditor){
      this.setRay(e);
      const point=this.ray.ray.intersectPlane(g.plane,v3(0,0,0));
      if(point){
        const delta=point.sub(g.anchor).applyQuaternion(g.editor.root.quaternion.clone().invert());
        const round=this.options.snap ? 1 : 100;
        for(const axis of axes)delta[axis]=Math.round(delta[axis]*round)/round;
        g.editor.moveMesh(g.mesh,g.original.clone().add(delta));
      }
    }else if(g.mode==='move' && g.anchor) {
      const item=this.entries.get(g.hit.id);
      if(!item)return;
      this.setRay(e);
      const point=this.ray.ray.intersectPlane(g.plane,v3(0,0,0));
      if(point){
        const target=this.snapPosition(item,point.sub(g.anchor).add(g.original));
        const obstacles=[...this.entries.values()].flatMap(entry=>entry===item?[entry.mod]:[entry.mod,...this.openFrontSolids(entry)]);
        const next=sweepPosition(item.mod,obstacles,this.roomConfig,this.stockCatalog,item.root.position,target,this.openFrontSolids(item));
        item.root.position.set(next.position.x,next.position.y,next.position.z);
        if(next.issue && !g.blockedNotice){g.blockedNotice=true;this.callbacks.onNotice?.(next.issue.message);}
      }
    }else if(g.mode==='orbit'){
      this.manualView=true;
      this.yaw-=dx*.007;
      this.pitch=clamp(this.pitch+dy*.006,-.32,Math.PI/2-.035);
      this.positionCamera();
    }else if(g.mode==='pan'){
      this.manualView=true;
      const c=this.camera;
      const mm=this.view==='3d'?2*this.distance*Math.tan(radians(this.perspective.fov)/2)/this.height:this.orthoHeight/this.height;
      const right=v3(1,0,0).applyQuaternion(c.quaternion), up=v3(0,1,0).applyQuaternion(c.quaternion);
      this.target.addScaledVector(right,-dx*mm).addScaledVector(up,dy*mm);
      this.positionCamera();
    }
    this.invalidate();
  }
  pointerEnd(e,cancelled=false,retainCapture=false){
    const g=this.gesture;
    if(!g||g.id!==e.pointerId)return;
    this.gesture=null;
    const el=this.renderer.domElement;
    if(!retainCapture&&el.hasPointerCapture(e.pointerId))el.releasePointerCapture(e.pointerId);
    this.setTool(this.tool);
    if(g.mode==='part'){
      if(g.editor!==this.partEditor || !g.moved)return;
      if(cancelled)g.editor.moveMesh(g.mesh,g.original);
      else {
        const delta=g.mesh.position.clone().sub(g.original);
        if(delta.lengthSq()>.000001)this.callbacks.onPartTransform?.(g.hit.id,g.hit.partId,delta);
      }
      this.invalidate();
    }else if(g.mode==='move' && g.moved){
      const item=this.entries.get(g.hit.id);
      if(!item)return;
      if(cancelled){item.root.position.copy(g.original);this.invalidate();return;}
      const pos=item.root.position;
      const patch=Object.fromEntries(axes.map(a=>[a,Math.round(pos[a]*10)/10]));
      if(axes.some(a=>patch[a]!==g.original[a])&&this.callbacks.onTransform?.(g.hit.id,patch)===false){item.root.position.copy(g.original);this.invalidate();}
    }else if(!cancelled && !g.moved && g.primary && !this.partEditor) {
      if(g.mode!=='move')this.callbacks.onSelect?.(g.hit?.id??null);
      if(this.tool==='open' && g.hit?.key)this.toggleFront(g.hit.id,g.hit.key);
    }
  }
  invalidate(){
    if(this.raf)return;
    this.raf=requestAnimationFrame(now=>this.render(now));
  }
  render(now) {
    this.raf=0;
    const dt=Math.min(.09,Math.max(.008,(now-(this.lastFrame || now-16))/1000));
    this.lastFrame=now;
    let animating=false;
    for(const item of this.entries.values())for(const f of item.fronts.values()){
      if(f.value===f.target)continue;
      const step=dt/.52;
      f.value=f.target>f.value?Math.min(f.target,f.value+step):Math.max(f.target,f.value-step);
      applyMotion(f);
      if(f.value!==f.target)animating=true;
    }
    this.positionCamera();
    this.renderer.render(this.scene,this.camera);
    this.callbacks.onRender?.(this.camera);
    this.dims.draw(this.entries.get(this.selectedId),this.camera,this.width,this.height,this.view,this.options.dimensions&&!this.partEditor);
    if(animating)this.invalidate();
  }
  dispose(){
    if(this.proOverlay)freeTree(this.proOverlay);
    if(this.raf)cancelAnimationFrame(this.raf);
    this.resizeObserver.disconnect();this.events.abort();
    this.partEditor?.dispose();
    this.partEditor=null;
    this.selectedId=null;this.updateSelection();
    for(const item of this.entries.values())freeTree(item.root);
    if(this.room.root)freeTree(this.room.root);
    this.room.glow.map.dispose();this.room.glow.dispose();
    this.room.footprint.map.dispose();this.room.footprint.dispose();
    this.room.splashMaterial.map.dispose();this.room.splashMaterial.dispose();
    this.surfaces.cache.forEach(m=>m.dispose());
    this.surfaces.textures.forEach(t=>t.dispose());
    this.keyLight.shadow.dispose();
    this.scene.environment?.dispose();
    this.renderer.dispose?.();
    this.renderer.domElement.remove();this.dims.svg.remove();
  }
}

