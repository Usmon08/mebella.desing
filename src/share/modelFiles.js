import * as T from '../scene/vendor/three.module.min.js';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {USDZExporter} from 'three/addons/exporters/USDZExporter.js';
import {buildModule} from '../scene/module.js';
import {Surfaces,freeTree} from '../scene/surfaces.js';
import {effectiveCatalog,materials} from '../core/catalog.js';
import {worktopsForScene} from '../core/index.js';

export async function createModelFile(project,format) {
  const surfaces=new Surfaces();
  surfaces.setRecords([...effectiveCatalog(materials,project.materials).values()]);
  const tops=new Map();
  for(const top of worktopsForScene(project)){
    if(!tops.has(top.moduleId))tops.set(top.moduleId,[]);
    tops.get(top.moduleId).push(top);
  }
  const scene=new T.Scene(),model=new T.Group();
  scene.add(model);
  try{
    for(const module of project.modules){
      const {root}=buildModule(module,project,surfaces,tops.get(module.id)||[]);
      root.position.set(module.x||0,module.y||0,module.z||0);
      root.rotation.y=T.MathUtils.degToRad(module.rotation||0);
      model.add(root);
    }
    const bounds=new T.Box3().setFromObject(model);
    if(bounds.isEmpty())throw new Error('3D fayl uchun ko‘rinadigan detal yo‘q.');
    const center=bounds.getCenter(new T.Vector3());
    // The editor uses millimetres. glTF and the USDZ scene both use metres.
    model.scale.setScalar(.001);
    model.position.set(-center.x*.001,-bounds.min.y*.001,-center.z*.001);
    scene.updateMatrixWorld(true);
    const bytes=format==='usdz'
      ? await new USDZExporter().parseAsync(scene,{quickLookCompatible:true,maxTextureSize:512})
      : await new GLTFExporter().parseAsync(scene,{binary:true,maxTextureSize:512});
    return new Uint8Array(bytes);
  } finally {
    freeTree(model);
    surfaces.cache.forEach(material=>material.dispose());
    surfaces.textures.forEach(texture=>texture.dispose());
  }
}
