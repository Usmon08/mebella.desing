import * as T from './vendor/three.module.min.js';
import {partOffset} from '../core/partPositions.js';
import {addBoardMesh} from './module.js';
import {freeTree,v3} from './surfaces.js';

export class PartEditor {
  constructor(module,parts,exploded,surfaces){
    this.module=module;
    this.parts=parts;
    this.exploded=exploded;
    this.root=new T.Group();
    this.root.position.set(module.x||0,module.y||0,module.z||0);
    this.root.rotation.y=T.MathUtils.degToRad(module.rotation||0);
    this.meshes=new Map();
    for(const part of parts){
      const mesh=addBoardMesh(this.root,part,surfaces);
      if(!mesh)continue;
      if(exploded){
        const offset=partOffset(module,part.id);
        const displacement=v3(
          part.x-offset.x+(part.sx-module.w)/2,
          part.y-offset.y+(part.sy-module.h)/2,
          part.z-offset.z+(part.sz-module.d)/2
        ).multiplyScalar(.48);
        mesh.position.add(displacement);
      }
      this.meshes.set(part.id,mesh);
    }
    this.bounds=new T.Box3().setFromObject(this.root);
  }

  select(partId){
    if(this.selectedId===partId)return;
    if(this.outline){
      freeTree(this.outline);
      this.outline=null;
    }
    this.selectedId=partId;
    const mesh=this.meshes.get(partId);
    if(!mesh)return;
    const outline=new T.LineSegments(
      new T.EdgesGeometry(mesh.geometry,25),
      new T.LineBasicMaterial({color:'#ffbf5c',depthTest:false,depthWrite:false})
    );
    outline.userData.ownGeometry=outline.userData.ownMaterial=true;
    outline.renderOrder=20;
    outline.scale.copy(mesh.scale);
    outline.position.copy(mesh.position);
    this.outline=outline;
    this.root.add(outline);
  }

  moveMesh(mesh,position){
    mesh.position.copy(position);
    if(this.selectedId===mesh.userData.partId)this.outline?.position.copy(position);
  }

  dispose(){freeTree(this.root);}
}
