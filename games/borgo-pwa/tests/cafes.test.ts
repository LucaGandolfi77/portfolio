import { beforeAll, expect, it } from 'vitest';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { readFileSync } from 'node:fs';
import { buildCityColliders, CollisionWorld } from '../src/data/colliders';
import { STREET_LABELS, ZONES } from '../src/data/town';
import { INTERIORS } from '../src/data/interiors';
import { ShopLights, terraces } from '../src/world/cafes';
import { motifs, tileSites } from '../src/world/mosaics';
import { installVillage, StreetDetails, villagePerson } from '../src/world/village';
import outfits from '../src/content/outfits.json';

async function model(name: string) {
  const source = readFileSync('public/models/' + name + '.glb');
  return (await new GLTFLoader().parseAsync(Uint8Array.from(source).buffer, '')).scene;
}
beforeAll(async () => installVillage(await model('village')));
const base = buildCityColliders();
it('leaves room for approaching every café', () => {
  const details = new StreetDetails();
  const { tables, obstacles } = terraces(new CollisionWorld(base), details);
  const city = new CollisionWorld([...base, ...obstacles]);
  expect(tables).toHaveLength(20);
  for (const shop of INTERIORS.filter((s) => s.isBar)) {
    expect(
      tables.some((t) => t.id === shop.id),
      shop.id
    ).toBe(true);
    expect(city.isFree(shop.exterior.x, shop.exterior.z, 0.34), shop.id).toBe(true);
  }
  for (const table of tables) expect(city.isFree(table.x, table.z, 0.34)).toBe(false);
  expect(details.place('balcone', 0, 4, 0, 0)).toBe(true);
});
it('provides a separate walkable tile with an original motif for every zone', () => {
  const sites = tileSites(new CollisionWorld(base));

  expect(sites).toHaveLength(ZONES.length);
  expect(new Set(sites.map((s) => motifs[s.zone.id])).size).toBe(ZONES.length);
  for (const { zone, x, z } of sites) {
    expect(motifs[zone.id]).toBeTruthy();
    expect(STREET_LABELS.every((p) => Math.hypot(x - p.x, z - p.z) > 1.55)).toBe(true);
  }
});
it('keeps player hair uncovered and the vest free of the satchel', () => {
  expect(outfits.player.hat).toBe('none');
  expect(outfits.player).not.toHaveProperty('satchel');
  const player = villagePerson('player')!;
  expect(new THREE.Box3().setFromObject(player.head!).getSize(new THREE.Vector3()).x).toBeLessThan(0.5);
  const torso = player.body.children.find((n) => n instanceof THREE.Mesh)!;
  expect(new THREE.Box3().setFromObject(torso).min.x).toBeGreaterThan(-0.31);
});
it('lights glass after a late load and fades it at dawn', () => {
  const lights = new ShopLights();
  const pane = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
  pane.name = 'BarDehors_glass_warm';
  lights.setDusk(1);
  lights.register(pane);
  expect(pane.material.emissiveIntensity).toBeGreaterThan(1);
  lights.setDusk(0);
  expect(pane.material.emissiveIntensity).toBe(0);
});
