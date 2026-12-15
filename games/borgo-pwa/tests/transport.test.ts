import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { transportIds, transportCatalog, readGarage } from '../src/data/transport';
import { VEHICLES } from '../src/data/town';
import { buildCityColliders, CollisionWorld } from '../src/data/colliders';
import { createVehicleMotion, stepVehicle } from '../src/entities/Vehicle';
import { installTransportModels, TransportRig } from '../src/rendering/TransportModels';
import { readLife } from '../src/game/life';

describe('Borgo transport collection', () => {
  it('places each new vehicle on a free footprint', () => {
    const world = new CollisionWorld(buildCityColliders());
    const added = VEHICLES.filter(v => v.model);
    expect(added).toHaveLength(transportIds.length);
    for (const v of added) {
      expect(v.kind).toBe(transportCatalog[v.model!].kind);
      expect(world.isFree(v.x,v.z,transportCatalog[v.model!].radius)).toBe(true);
    }
  });

  it('persists and validates garage styles from older or edited saves', () => {
    const garage = readGarage({
      'transport-bus':{color:0xabcdef,accessory:'rack',radio:'jazz'},
      'transport-van':{color:-1}, 'bad':{color:1}
    });
    expect(garage).toEqual({'transport-bus':{color:0xabcdef,accessory:'rack',radio:'jazz'}});
    expect(readLife({garage}).garage).toEqual(garage);
    expect(readLife().garage).toEqual({});
    expect(readLife({cockpit:true}).cockpit).toBe(true);
  });

  it('uses model-specific limits and ramps steering', () => {
    const world = {move: (p: {x:number;z:number}, d: {x:number;z:number}) =>
      ({x:p.x+d.x,z:p.z+d.z,collided:false})};
    const bus = createVehicleMotion(0,0,0);
    for (let i=0;i<200;i++) stepVehicle(bus,'car',{throttle:1,steer:1,brake:false},.05,world,1,'bus');
    expect(bus.speed).toBeCloseTo(transportCatalog.bus.speed);
    expect(bus.steering).toBeCloseTo(1);
    stepVehicle(bus,'car',{throttle:0,steer:0,brake:true},.05,world,1,'bus');
    expect(bus.speed).toBeLessThan(transportCatalog.bus.speed);
    expect(bus.steering).toBeLessThan(1);
  });

  it('loads articulated Blender models and keeps per-vehicle finishes independent', async () => {
    const bytes = readFileSync('public/models/transport-collection.glb');
    const data = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength) as ArrayBuffer,'');
    installTransportModels(data.scene);
    for (const id of transportIds) expect(TransportRig.create(id)).not.toBeNull();
    const a=TransportRig.create('taxi')!, b=TransportRig.create('taxi')!;
    a.style({color:0x123456,accessory:'rack',radio:'jazz'});
    b.style({color:0xffcc00,accessory:'none',radio:'borgo'});
    const colors=(rig:TransportRig) => {
      const out:number[]=[];
      rig.group.traverse(o=>{if(o instanceof THREE.Mesh && o.material instanceof THREE.MeshStandardMaterial &&
        o.material.name.startsWith('paint')) out.push(o.material.color.getHex());});
      return out;
    };
    expect(colors(a)).toContain(0x123456);
    expect(colors(b)).toContain(0xffcc00);
    a.board(); a.update(.2,4,1,true,true);
    let door:THREE.Object3D|undefined;
    a.group.traverse(o=>{if (!(o instanceof THREE.Mesh) && o.name.startsWith('door_left')) door=o;});
    expect(door?.rotation.y).toBeGreaterThan(0);
  });
});
