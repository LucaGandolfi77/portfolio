import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { buildCityColliders, CollisionWorld } from '../src/data/colliders';
import { buildCity } from '../src/world/city';
import { installVillage } from '../src/world/village';

it('streams grouped house details in Fidenza and retires them when switching to Eco', async () => {
  const bytes = readFileSync('public/models/village.glb');
  const pack = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
  installVillage(pack.scene);
  const scene = new THREE.Scene();
  vi.stubGlobal('document', {createElement:()=>({getContext:()=>null})});
  try {
    const city = buildCity(scene, new CollisionWorld(buildCityColliders()));
    const names = ['coppi','posta','bucato','intonaco','pluviale','gronda','antenna','comignolo','aiuola','rattoppo'];
    const seen = new Set<string>();
    const p = {x:-40,z:20};
    let grouped = false;
    for (const x of [-280,-40,320,750]) {
      p.x=x;
      for(let i=0;i<18;i++) city.stream.update(p,'normal',true,true,i/60);
      scene.traverse(obj=>{
        if (!(obj instanceof THREE.InstancedMesh)) return;
        const id=obj.name.slice('Borgo_'.length);
        if (!names.includes(id)) return;
        seen.add(id);
        if (obj.count>1) grouped=true;
        expect(obj.geometry).toBe((pack.scene.getObjectByName(id) as THREE.Mesh).geometry);
        expect(obj.instanceMatrix.array.every(Number.isFinite)).toBe(true);
      });
    }
    expect([...seen].sort()).toEqual(names.sort());
    expect(grouped).toBe(true);
    for(let i=0;i<40;i++) city.stream.update(p,'eco',true,true,1+i/60);
    expect(city.stream.loadedCount).toBeGreaterThan(0);
    for(const id of names) expect(scene.getObjectByName('Borgo_'+id)).toBeUndefined();
    city.stream.clear();
  } finally {
    vi.unstubAllGlobals();
  }
}, 15000);
