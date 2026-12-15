import * as people from '../src/world/person';
import { VehicleFleet, createBike } from '../src/world/vehicles';
import { VEHICLES } from '../src/data/town';
import { vi, beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as THREE from 'three';
import wardrobe from '../src/content/outfits.json';
import { createPerson, animateWalk, animateIdle, type PersonLook } from '../src/world/person';
import {
  installVillage,
  vehiclePart,
  StreetDetails,
  streetFurniture,
  villageObstacles,
  villageAnimal,
  villagePerson
} from '../src/world/village';
import { GeoBatch } from '../src/world/batch';
import { outfits } from '../src/game/home';
import { dress } from '../src/world/home';
import { buildCityColliders, CollisionWorld } from '../src/data/colliders';
import { INTERIORS } from '../src/data/interiors';
import { nuts, snowSite } from '../src/simulation/Seasons';
import type { CityRender } from '../src/world/city';
import { ContentLayer } from '../src/rendering/ContentLayer';
import { bundled, emptyPack } from '../src/content/catalog';

describe('Blender village export', () => {
  beforeAll(async () => {
    const bytes = readFileSync('public/models/village.glb');
    const gltf = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
    installVillage(gltf.scene);
  });
  it('keeps the game pivots and ground contact for each costume', () => {
    for (const name of Object.keys(wardrobe) as PersonLook[]) {
      const rig = villagePerson(name)!;
      expect(rig, name).toBeDefined();
      expect(rig.head?.parent).toBe(rig.body);
      expect(rig.leftShin?.parent).toBe(rig.leftLeg);
      expect(rig.rightForearm?.parent).toBe(rig.rightArm);
      const bounds = new THREE.Box3().setFromObject(rig.group);
      expect(bounds.min.y).toBeCloseTo(0, 3);
      expect(bounds.max.y).toBeGreaterThan(1.95);
      expect(bounds.max.y).toBeLessThan(2.2);
      animateWalk(rig, 1, 1);
      expect(rig.leftLeg.rotation.x).not.toBe(0);
      animateIdle(rig, 0);
      expect(rig.leftLeg.rotation.x).toBe(0);
    }
  });
  it('recolours all four player fabrics independently of the bicycle rider', () => {
    const player = villagePerson('player')!,
      rider = villagePerson('player')!;
    const colors = (group: THREE.Group) => {
      const seen = new Set<number>();
      const color = new THREE.Color();
      group.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          const attr = o.geometry.getAttribute('color');
          for (let i = 0; i < attr.count; i++) seen.add(color.fromBufferAttribute(attr, i).getHex());
        }
      });
      return seen;
    };
    const original = colors(player.group);
    for (const outfit of ['indigo', 'moss', 'rose'] as const) {
      dress(player.group, outfit);
      const dressed = colors(player.group);
      for (const color of outfits[outfit].colors)
        expect(dressed.has(color), color.toString(16)).toBe(true);
      expect(colors(rider.group)).toEqual(original);
    }
    dress(player.group, 'linen');
    expect(colors(player.group)).toEqual(original);
  });
  it('renders street furniture in batches and reuses animal geometry', () => {
    const scene = new THREE.Scene();
    const furniture = [
      'bench',
      'bench',
      'drinking_water',
      'bus_stop',
      'bicycle_parking',
      'waste_basket',
      'bollard'
    ].map((type, x) => ({ type, x, z: 2 }));
    const street = streetFurniture(
      scene,
      { furniture, lamps: [{ x: 1, z: 2 }] } as CityRender,
      new GeoBatch()
    );
    expect(street.pending).toEqual([]);
    expect(street.lamps).toEqual([]);
    expect(street.place('planter', 3, 4)).toBe(true);
    street.mount();
    const batches=scene.children.filter((o):o is THREE.InstancedMesh=>o instanceof THREE.InstancedMesh);
    expect(batches.length).toBeGreaterThan(8); // Separate spatial batches can be culled.
    expect(batches.filter(o=>o.name==='Borgo_bench').reduce((n,o)=>n+o.count,0)).toBe(3);
    expect(batches.every(o=>o.count>0)).toBe(true);
    for (const kind of ['tabby', 'pigeon'] as const) {
      const first = villageAnimal(kind)!;
      expect(first.geometry).toBe(villageAnimal(kind)?.geometry);
    }
  });
  it('leaves enough room for entering the cathedral and seasonal play', () => {
    const world = new CollisionWorld(buildCityColliders(villageObstacles()));
    for (const p of [...nuts, snowSite, INTERIORS.find((i) => i.id === 'duomo')!.exterior]) {
      expect(world.isFree(p.x, p.z, 0.34)).toBe(true);
    }
  });
  it('does not dispose shared meshes when leaving an editor preview', () => {
    const layer = new ContentLayer();
    layer.load(bundled);
    const elio = createPerson('elio');
    let disposed = 0;
    elio.group.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.addEventListener('dispose', () => disposed++);
    });
    layer.load(emptyPack());
    expect(disposed).toBe(0);
  });

  it('keeps spinning wheels on the ground and preserves both car designs', ({ onTestFinished }) => {
    const shadow = vi.spyOn(people, 'createBlobShadow').mockImplementation(() => new THREE.Mesh());
    onTestFinished(() => { shadow.mockRestore(); });
    const fleet = new VehicleFleet(new THREE.Scene(), [], VEHICLES);
    const cars = fleet.actors.filter((a) => a.kind === 'car' && !a.spec.model);
    fleet.upgradeCarsWithBlender(() => {
      const body = new THREE.Group();
      body.name = 'vintage';
      return body;
    });
    expect(cars.filter((a) => a.group.getObjectByName('berlina'))).toHaveLength(6);
    for (const a of cars) {
      expect(!!a.group.getObjectByName('berlina')).not.toBe(!!a.group.getObjectByName('vintage'));
      const wheels = a.group.getObjectsByProperty('name', 'autoWheel');
      expect(wheels).toHaveLength(4);
      a.motion.speed = 3.4;
      a.syncVisual(0.1);
      expect(wheels[0].parent!.rotation.x).toBeCloseTo(1);
    }
    const bike = createBike(0x447744);
    expect(bike.wheels).toHaveLength(2);
    for (const w of bike.wheels) expect(new THREE.Box3().setFromObject(w).min.y).toBeCloseTo(0, 2);
  });
  it('isolates paint colours and shares wheels', () => {
    for (const name of ['berlina', 'cycleFrame'] as const) {
      const a = vehiclePart(name, 0xff0000)!.geometry.getAttribute('color');
      const b = vehiclePart(name, 0x0000ff)!.geometry.getAttribute('color');
      expect(a.getX(0)).toBeCloseTo(1);
      expect(b.getZ(0)).toBeCloseTo(1);
      expect(a.getZ(0)).toBeCloseTo(0);
    }
    expect(vehiclePart('cycleWheel')!.geometry).toBe(vehiclePart('cycleWheel')!.geometry);
  });
  it('batches nearby trees and places facade details facing outwards', () => {
    const scene = new THREE.Scene();
    const kit = new StreetDetails();
    for (const x of [1, 10, 101]) expect(kit.place('platano', x, 0, 0, 0)).toBe(true);
    for (const id of ['awning_sage', 'awning_brick', 'persiane'] as const)
      expect(kit.place(id, 0, 3, 0, Math.PI / 2)).toBe(true);
    kit.mount(scene);
    expect(scene.children).toHaveLength(5);
    const awning = scene.getObjectByName('Borgo_awning_sage') as THREE.InstancedMesh;
    const bounds = new THREE.Box3().setFromObject(awning);
    expect(bounds.max.x).toBeGreaterThan(0.99);
    expect(bounds.min.y).toBeGreaterThan(2.1);
  });
});
