import * as T from './vendor/three.module.min.js';
import {OBB} from 'three/addons/math/OBB.js';
import {applyMotion} from './module.js';
import {obstacleBox} from '../core/roomPlan2d.js';
import {cornerBoxes} from '../core/cornerGeometry.js';
const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
function shape(bounds,matrix){
  const center=bounds.getCenter(vec()).applyMatrix4(matrix);
  const half=bounds.getSize(vec()).multiplyScalar(.5);
  const rotation=new T.Matrix3().setFromMatrix4(new T.Matrix4().extractRotation(matrix));
  return new OBB(center,half,rotation);
}
function box(x,y,z,w,h,d){return new T.Box3(vec(x,y,z),vec(x+w,y+h,z+d))}
function movingBounds(front){
  front.pivot.updateWorldMatrix(true,true);
  const inverse=front.pivot.matrixWorld.clone().invert(),bounds=new T.Box3();
  front.content.traverse(mesh=>{
    if(!mesh.isMesh)return;
    for(let parent=mesh;parent&&parent!==front.content;parent=parent.parent){
      if(parent===front.foldFollower?.pivot)return;
    }
    if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
    bounds.union(mesh.geometry.boundingBox.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,mesh.matrixWorld)));
  });
  return bounds;
}
const samples=61;
function pose(front,value){
  const probe={...front,value,pivot:new T.Group(),foldFollower:null,hingeLinks:[],arms:[],
    foldLeader:front.foldLeader?{...front.foldLeader,value}:null};
  applyMotion(probe);probe.pivot.updateMatrix();
  const matrix=probe.pivot.matrix;
  if(!front.foldLeader)return matrix;
  const origin=front.foldLeader.origin;
  return pose(front.foldLeader,value).multiply(new T.Matrix4().makeTranslation(-origin.x,-origin.y,-origin.z)).multiply(matrix);
}

export function installationChecks(scene,project){
  const objects=[],results=[],moving=[];
  const add=(id,name,bounds,matrix=new T.Matrix4())=>objects.push({id,name,obb:shape(bounds,matrix),bounds:bounds.clone().applyMatrix4(matrix)});
  for(const [id,e] of scene.entries){
    e.root.updateWorldMatrix(true,true);
    for(const {x,z,w,d} of cornerBoxes(e.mod,scene.stockCatalog)){
      add(id,e.mod.name,box(x,0,z,w,e.mod.h,d),e.root.matrixWorld);
    }
  }
  const room=project.room||project.settings.room||{w:6000,h:2800,d:4000};
  for(const item of project.settings.obstacles||[]){const o=obstacleBox(item,room);add(o.id,o.name,box(o.x,o.y,o.z,o.w,o.h,o.d))}
  if(room&&[room.w,room.h,room.d].every(v=>Number.isFinite(v)&&v>0)){
    const {w,h,d}=room;
    add('wall-left','Chap devor',box(-500,0,0,500,h,d));add('wall-right','O‘ng devor',box(w,0,0,500,h,d));
    add('wall-back','Orqa devor',box(0,0,-500,w,h,500));add('wall-front','Old devor',box(0,0,d,w,h,500));
    add('wall-top','Shift',box(0,h,0,w,500,d));add('wall-floor','Pol',box(0,-500,0,w,500,d));
  }
  for(const [id,e] of scene.entries){

    for(const f of e.fronts.values()){
      const bounds=movingBounds(f);if(bounds.isEmpty())continue;
      if(f.mode==='carousel')continue;
      const swept=new T.Box3();
      const frames=Array.from({length:samples},(_,step)=>{
        const mat=new T.Matrix4().multiplyMatrices(e.root.matrixWorld,pose(f,step/(samples-1)));
        const volume=shape(bounds,mat);
        volume.halfSize.subScalar(.8).max(vec(.01,.01,.01));
        const world=bounds.clone().applyMatrix4(mat);swept.union(world);
        return {obb:volume,bounds:world};
      });
      const item={id,key:f.key,module:e.mod.name,front:f.label,frames,swept,f};
      moving.push(item);
      const found=new Set();
      for(const obj of objects){
        if(obj.id===id||found.has(obj.id)||!swept.intersectsBox(obj.bounds))continue;
        const step=frames.findIndex((frame,i)=>i>0&&frame.obb.intersectsOBB(obj.obb));
        if(step>0){
          results.push({id,key:f.key,module:e.mod.name,front:f.label,obstacle:obj.name,
            area:frames[step].bounds.clone().intersect(obj.bounds),step});
          found.add(obj.id);
        }
      }
    }
  }
  for(let i=0;i<moving.length;i++)for(let j=i+1;j<moving.length;j++){
    const a=moving[i],b=moving[j];
    if(!a.swept.intersectsBox(b.swept)||a.f.foldFollower===b.f||b.f.foldFollower===a.f)continue;
    const last=samples-1;
    const collision=(x,y)=>x.bounds.intersectsBox(y.bounds)&&x.obb.intersectsOBB(y.obb);
    for(let step=1;step<samples;step++){
      const pairs=[[a.frames[step],b.frames[step]],[a.frames[step],b.frames[last]],[a.frames[last],b.frames[step]]];
      const pair=pairs.find(([x,y])=>collision(x,y));
      if(!pair)continue;
      results.push({id:a.id,key:a.key,module:a.module,front:a.front,obstacle:b.module+' · '+b.front,
        area:pair[0].bounds.clone().intersect(pair[1].bounds),step});
      break;
    }
  }
  return results;
}
export function showChecks(scene,project,hit,showObstacles=true){
  const group=new T.Group();
  const outline=(bounds,color)=>{
    const helper=new T.Box3Helper(bounds,color);helper.material.depthTest=false;helper.renderOrder=10;group.add(helper);
  };
  const room=project.room||project.settings.room||{w:6000,h:2800,d:4000};
  if(showObstacles)for(const item of project.settings.obstacles||[]){const o=obstacleBox(item,room);outline(box(o.x,o.y,o.z,o.w,o.h,o.d),0xffbd53)}
  for(const row of (Array.isArray(hit)?hit:hit?[hit]:[])){
    if(!row.area.isEmpty())outline(row.area.clone().expandByScalar(8),0xff403d);
  }
  scene.scene.add(group);scene.invalidate();
  return ()=>{group.removeFromParent();group.traverse(obj=>{obj.geometry?.dispose();obj.material?.dispose()});scene.invalidate()};
}

