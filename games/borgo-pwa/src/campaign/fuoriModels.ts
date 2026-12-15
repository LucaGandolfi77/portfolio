import type * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

let model:Promise<THREE.Object3D|null>|null=null;
export function loadFuoriModel():Promise<THREE.Object3D|null> {
  if(!model) model=new GLTFLoader().loadAsync(import.meta.env.BASE_URL+'models/fuori-onda.glb')
    .then(g=>g.scene).catch(()=>null);
  return model;
}
