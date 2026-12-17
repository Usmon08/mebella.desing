import * as T from './vendor/three.module.min.js';
import {OBB} from 'three/addons/math/OBB.js';
import {applyMotion} from './module.js';
import {obstacleBox} from '../core/roomPlan2d.js';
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
    if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
    bounds.union(mesh.geometry.boundingBox.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,mesh.matrixWorld)));
  });
  return bounds;
}
export function installationChecks(scene,project){
  const objects=[],results=[];
  const add=(id,name,bounds,matrix=new T.Matrix4())=>objects.push({id,name,obb:shape(bounds,matrix),bounds:bounds.clone().applyMatrix4(matrix)});
  for(const [id,e] of scene.entries){
    e.root.updateWorldMatrix(true,true);
    add(id,e.mod.name,box(0,0,0,e.mod.w,e.mod.h,e.mod.d),e.root.matrixWorld);
  }
  const room=project.room||project.settings.room||{w:6000,h:2800,d:4000};
  for(const item of project.settings.obstacles||[]){const o=obstacleBox(item,room);add(o.id,o.name,box(o.x,o.y,o.z,o.w,o.h,o.d))}
  if(room&&[room.w,room.h,room.d].every(v=>Number.isFinite(v)&&v>0)){
    const {w,h,d}=room;
    add('wall-left','Chap devor',box(-500,0,0,500,h,d));add('wall-right','O‘ng devor',box(w,0,0,500,h,d));
    add('wall-back','Orqa devor',box(0,0,-500,w,h,500));add('wall-front','Old devor',box(0,0,d,w,h,500));
  }
  for(const [id,e] of scene.entries){

    for(const f of e.fronts.values()){
      const bounds=movingBounds(f);if(bounds.isEmpty())continue;
      const radius=Math.max(bounds.min.length(),bounds.max.length(),bounds.getSize(vec()).length())*2+Math.abs(f.travel||0)+100;
      const pivotCenter=f.origin.clone().applyMatrix4(e.root.matrixWorld);
      const near=objects.filter(o=>o.id!==id&&o.bounds.distanceToPoint(pivotCenter)<=radius);
      const probe={...f,pivot:new T.Group(),hingeLinks:[],arms:[]},found=new Set();
      for(let step=0;step<=60;step++){
        probe.value=step/60;applyMotion(probe);probe.pivot.updateMatrix();
        const mat=new T.Matrix4().multiplyMatrices(e.root.matrixWorld,probe.pivot.matrix);
        const volume=shape(bounds,mat);
        volume.halfSize.subScalar(.8).max(vec(.01,.01,.01));
        for(const obj of near){
          if(found.has(obj.id)||!volume.intersectsOBB(obj.obb))continue;
          const area=bounds.clone().applyMatrix4(mat).intersect(obj.bounds);
          results.push({id,key:f.key,module:e.mod.name,front:f.label,obstacle:obj.name,area,step});
          found.add(obj.id);
        }
      }
    }
  }
  return results;
}
export function showChecks(scene,project,hit){
  const group=new T.Group();
  const outline=(bounds,color)=>{
    const helper=new T.Box3Helper(bounds,color);helper.material.depthTest=false;helper.renderOrder=10;group.add(helper);
  };
  const room=project.room||project.settings.room||{w:6000,h:2800,d:4000};
  for(const item of project.settings.obstacles||[]){const o=obstacleBox(item,room);outline(box(o.x,o.y,o.z,o.w,o.h,o.d),0xffbd53)}
  if(hit&&!hit.area.isEmpty())outline(hit.area.clone().expandByScalar(8),0xff403d);
  scene.scene.add(group);scene.invalidate();
  return ()=>{group.removeFromParent();group.traverse(obj=>{obj.geometry?.dispose();obj.material?.dispose()});scene.invalidate()};
}

