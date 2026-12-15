import {expect, it} from 'vitest';
import * as THREE from 'three';
import {awake, household} from '../src/simulation/Household';
import {HouseLife} from '../src/rendering/HouseLife';
import {scheduleColor} from '../src/rendering/HouseLights';

it('keeps stable hours across midnight and sends them to the window and shutter shaders',()=>{
  const early=household(11),late=household(980);
  expect(household(980)).toEqual(late);
  expect(awake(early,23)).toBe(false);
  expect(awake(late,.2)).toBe(true);
  expect(awake(late,3)).toBe(false);
  expect(awake(early,early.wake+.01)).toBe(true);
  expect(scheduleColor(late).toArray()).toEqual([late.wake,late.bed,late.seed]);
});

it('limits household sounds to the street side and clears them when a block leaves',()=>{
  const homes=new HouseLife(new THREE.Vector4(),{value:0});
  const parent=new THREE.Group(), scene=new THREE.Scene();
  scene.add(parent);
  const win={x:0,y:4.95,z:0,angle:0,home:household(65)};
  homes.mount(parent,[win],[],[]);
  const winter={hour:12,rain:false,snow:false,season:3};
  const street={x:0,z:5};
  expect(homes.update(street,winter,1,true,false)).toBe(win);
  expect(homes.materials.smoke.visible).toBe(true);
  expect(homes.update({x:0,z:-5},winter,2,true,false)).toBeUndefined();
  expect(homes.update(street,{...winter,hour:3},3,true,false)).toBeUndefined();
  homes.update(street,winter,4,false,false);
  expect(homes.materials.smoke.visible).toBe(false);
  homes.update(street,winter,5,true,true);
  expect(homes.materials.smoke.visible).toBe(false);
  parent.removeFromParent();
  expect(homes.update(street,winter,5.01,true,false)).toBeUndefined();
});

it('reuses balcony figures and takes them indoors in rain, Eco and at night',async()=>{
  const {readFileSync}=await import('node:fs');
  const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
  const {installVillage}=await import('../src/world/village');
  const bytes=readFileSync('public/models/village.glb');
  installVillage((await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'')).scene);
  const homes=new HouseLife(new THREE.Vector4(),{value:0});
  const parent=new THREE.Group(), p={x:0,z:6};
  const day={hour:13,rain:false,snow:false,season:1};
  homes.mount(parent,[{x:0,y:4.95,z:0,angle:0,home:household(42),balcony:true}],[],[]);
  homes.update(p,day,1,true,false);
  const visitor=parent.children[0];
  expect(visitor).toBeDefined();
  homes.update(p,{...day,rain:true},1.01,true,false);
  expect(parent.children).toHaveLength(0);
  homes.update(p,day,2,true,false);
  expect(parent.children[0]).toBe(visitor);
  homes.update(p,day,2.1,false,false);
  expect(parent.children).toHaveLength(0);
  homes.update(p,{...day,hour:3},3,true,false);
  expect(parent.children).toHaveLength(0);
});
