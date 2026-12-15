import * as THREE from 'three';
import { GeoBatch, staticMaterial } from './batch';
import { makeTabby } from '../rendering/EffectsManager';
import { QUEST_ORDER } from '../data/quests';
import { outfits, type OutfitId, type Piece } from '../game/home';
import type { GameState } from '../core/GameState';
import type { InteriorRuntime } from './InteriorManager';
import type { VehicleActor } from './vehicles';
import type { Collider } from '../data/colliders';

// Keep a sparse list of garment vertices. Shared materials and the rest of the rig stay untouched.
const garments = new WeakMap<THREE.Object3D, () => void>();
export function dress(group: THREE.Object3D, outfit: OutfitId) {
  if (garments.has(group)) garments.get(group)!();
  const from = outfits.linen.colors.map((c) => new THREE.Color(c));
  const to = outfits[outfit].colors.map((c) => new THREE.Color(c));
  const undo: (() => void)[] = [];
  if (outfit !== 'linen')
    group.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const attr = o.geometry.getAttribute('color');
      if (!attr) return;
      const v = new THREE.Color();
      const matches: number[] = [];
      for (let i = 0; i < attr.count; i++) {
        v.fromBufferAttribute(attr, i);
        const n = from.findIndex(
          (c) => Math.abs(c.r - v.r) + Math.abs(c.g - v.g) + Math.abs(c.b - v.b) < 0.00003
        );
        if (n < 0) continue;
        matches.push(i, n);
        attr.setXYZ(i, to[n].r, to[n].g, to[n].b);
      }
      if (!matches.length) return;
      attr.needsUpdate = true;
      undo.push(() => {
        for (let j = 0; j < matches.length; j += 2) {
          const c = from[matches[j + 1]];
          attr.setXYZ(matches[j], c.r, c.g, c.b);
        }
        attr.needsUpdate = true;
      });
    });
  garments.set(group, () => undo.forEach((f) => f()));
}

export function buildApartment(room: InteriorRuntime) {
  const root = new THREE.Group();
  root.position.x = 5500;
  room.group.add(root);
  const wood = 0x71442b,
    brass = 0xd6ac63,
    ivory = 0xffedc9,
    green = 0x38695f,
    red = 0xb2462e;
  function model(draw: (b: GeoBatch) => void) {
    const b = new GeoBatch();
    draw(b);
    const mesh = b.build(staticMaterial())!;
    root.add(mesh);
    return mesh;
  }
  model((b) => {
    // Walnut wardrobe, glazed balcony doors and the reading wall.
    b.box(0.74, 2.52, 2, -5.43, 1.38, 2.54, wood);
    for (const z of [2.05, 3.03]) {
      b.box(0.08, 2.22, 0.91, -5.03, 1.37, z, 0x966143);
      b.sphere(0.06, -4.95, 1.2, z + (z < 2.5 ? 0.34 : -0.34), brass);
    }
    b.box(0.12, 2.85, 2.22, -5.72, 1.55, 0, green);
    for (const z of [-0.49, 0.49]) {
      b.box(0.08, 2.16, 0.85, -5.64, 1.75, z, 0x9ec9cb);
      for (const y of [1.32, 2.1]) b.box(0.08, 0.06, 0.86, -5.58, y, z, ivory);
    }
    b.box(2.65, 2.62, 0.25, -2.95, 1.43, 4.59, wood);
    for (const y of [0.24, 0.88, 1.52, 2.16, 2.76]) b.box(2.84, 0.09, 0.69, -2.95, y, 4.42, 0xaa7650);
    for (const x of [-4.3, -1.6]) b.box(0.1, 2.61, 0.66, x, 1.47, 4.42, wood);
    for (let i = 0; i < 15; i++) {
      const high = 0.35 + (i % 3) * 0.065;
      b.box(
        0.145,
        high,
        0.39,
        -4.1 + 0.16 * i,
        0.29 + high / 2,
        4.32,
        [red, green, brass, 0x41546f][i % 4]
      );
    }
    // Calendar, pet bed and brass photo frames.
    b.box(0.08, 1.12, 0.96, 5.78, 1.65, -2, ivory);
    b.box(0.1, 0.24, 1, 5.75, 2.12, -2, red);
    for (let i = 0; i < 28; i++)
      b.box(
        0.04,
        0.08,
        0.07,
        5.71,
        1.87 - 0.16 * Math.floor(i / 7),
        -2.36 + (i % 7) * 0.12,
        i % 7 === 6 ? red : wood
      );
    b.cylinder(0.73, 0.65, 0.25, 18, 3.6, 0.245, 3.05, 0xb78552);
    b.cylinder(0.59, 0.59, 0.1, 18, 3.6, 0.39, 3.05, green);
    for (const x of [-1.8, 0, 1.8])
      for (const y of [1.32, 2.5]) {
        b.box(1.63, 1.09, 0.06, x, y, -4.79, wood);
        b.box(1.56, 1.02, 0.04, x, y, -4.74, ivory);
        // Small printed landscapes behind the removable photographs.
        const warm = y > 2;
        b.box(1.43, 0.89, 0.012, x, y, -4.714, warm ? 0xe5b680 : 0x91b3ad);
        b.cylinder(0.14, 0.14, 0.006, 16, x + 0.35, y + 0.18, -4.705, ivory, Math.PI / 2);
        for (let j = -3; j <= 3; j++) {
          const height = 0.14 + (0.5 + 0.5 * Math.cos(j * 2.7 + x + y)) * 0.23;
          b.box(
            0.193,
            height,
            0.007,
            x + j * 0.2,
            y - 0.44 + height / 2,
            -4.705,
            [green, red, wood][(j + 3) % 3]
          );
          b.box(0.038, 0.054, 0.006, x + j * 0.2, y - 0.44 + height - 0.08, -4.7, ivory);
        }
      }
    // Garage floor, shutter, parking lines, tools.
    b.box(7.84, 0.04, 9.7, 10, 0.14, 0, 0x727578);
    b.box(6.6, 2.8, 0.12, 10, 1.57, -4.76, 0x3f5154);
    for (let i = 0; i < 12; i++) b.box(6.55, 0.045, 0.09, 10, 0.33 + i * 0.22, -4.66, 0x849396);
    for (const x of [7, 10.8, 13.2]) b.box(0.07, 0.02, 4.8, x, 0.17, -2.1, brass);
    b.box(3.3, 1, 0.75, 10, 0.65, 4.25, red);
    for (let i = 0; i < 4; i++) b.box(3, 0.03, 0.05, 10, 0.37 + i * 0.2, 3.86, brass);
  });
  const items: Record<Piece, THREE.Mesh> = {
    fern: model((b) => {
      b.cylinder(0.32, 0.23, 0.55, 10, 4.86, 0.42, -4, 0xb86440);
      b.cylinder(0.055, 0.075, 1.15, 7, 4.86, 1.15, -4, wood);
      for (let i = 0; i < 8; i++)
        b.sphere(
          0.36,
          4.86 + 0.25 * Math.sin(i * 2),
          1.26 + i * 0.13,
          -4 + 0.23 * Math.cos(i * 2),
          i % 2 ? 0x63814d : green,
          1,
          0.68
        );
    }),
    lamp: model((b) => {
      b.cylinder(0.3, 0.34, 0.1, 16, -4.8, 0.19, -3.94, brass);
      b.cylinder(0.04, 0.04, 1.76, 8, -4.8, 1, -3.94, brass);
      b.cylinder(0.27, 0.44, 0.49, 12, -4.8, 1.92, -3.94, 0xffc574);
    }),
    chair: model((b) => {
      b.box(1.35, 0.49, 1.19, 4.76, 0.46, 3.56, green);
      b.box(1.38, 1.16, 0.26, 4.76, 0.84, 4.06, green);
      for (const x of [4.15, 5.37]) b.box(0.22, 0.6, 1.05, x, 0.74, 3.53, green);
      b.box(0.62, 0.54, 0.22, 4.78, 0.93, 3.8, brass);
    }),
    clock: model((b) => {
      b.box(0.8, 1.52, 0.23, -3.62, 2.02, -4.68, wood);
      b.cylinder(0.33, 0.33, 0.06, 18, -3.62, 2.36, -4.53, ivory, Math.PI / 2);

      b.box(0.024, 0.54, 0.03, -3.62, 1.78, -4.51, brass);
      b.sphere(0.12, -3.62, 1.52, -4.51, brass, 1);
    }),
    pennants: model((b) => {
      for (let i = -9; i <= 9; i++)
        b.cone(0.192, 0.34, 4, i * 0.54, 3.09 + i * i * 0.003, -4.12, [red, ivory, green][(i + 9) % 3]);
    })
  };
  const hands = [0.15, 0.25].map((length, i) => {
    const hand = model((b) => b.box(0.032, length, 0.025, 0, length / 2, 0, wood));
    hand.position.set(-3.62, 2.36, -4.47 + i * 0.02);
    return hand;
  });
  let state: GameState | undefined;
  let stroke = -10;
  const bulb = new THREE.PointLight(0xffbb60, 3, 4);
  bulb.position.set(-4.65, 1.7, -3.6);
  root.add(bulb);
  const souvenirs = QUEST_ORDER.map((id, i) =>
    model((b) => {
      const x = -3.96 + (i % 4) * 0.67,
        y = i < 4 ? 0.98 : 1.62,
        z = 4.31;
      if (id === 'bread') b.sphere(0.25, x, y + 0.12, z, 0xd59342, 1, 0.58);
      if (id === 'letters' || id === 'newspaper' || id === 'book') {
        b.box(0.45, 0.37, 0.09, x, y + 0.18, z, id === 'book' ? green : ivory);
        for (let j = 0; j < 3; j++)
          b.box(0.31, 0.025, 0.02, x, y + 0.12 + 0.07 * j, z - 0.05, id === 'book' ? brass : wood);
        if (id === 'letters') b.sphere(0.068, x, y + 0.18, z - 0.06, red);
      }
      if (id === 'flowers') {
        b.cylinder(0.09, 0.12, 0.19, 8, x, y + 0.1, z, green);
        for (let j = -1; j < 2; j++)
          b.sphere(0.1, x + j * 0.1, y + 0.31 - 0.07 * Math.abs(j), z, j ? red : brass, 1);
      }
      if (id === 'coffee') {
        b.cylinder(0.15, 0.1, 0.23, 12, x, y + 0.12, z, ivory);
        b.cylinder(0.13, 0.13, 0.01, 12, x, y + 0.24, z, wood);
        b.sphere(0.07, x + 0.15, y + 0.13, z, brass);
      }
      if (id === 'bell') {
        b.cylinder(0.09, 0.19, 0.28, 12, x, y + 0.2, z, brass);
        b.sphere(0.065, x, y + 0.37, z, brass);
      }
    })
  );
  const jobSouvenirs={
    tazza:model(b=>{
      b.cylinder(.15,.11,.21,14,-3.85,2.93,4.4,ivory);
      b.cylinder(.15,.15,.035,14,-3.85,3.04,4.4,red);
      b.sphere(.06,-3.66,2.94,4.4,brass);
    }),
    tram:model(b=>{
      b.box(.42,.27,.055,-2.95,2.96,4.4,ivory);
      b.box(.31,.035,.065,-2.95,2.98,4.4,red);
    }),
    foglia:model(b=>{
      b.box(.39,.33,.06,-2.05,2.99,4.4,wood);
      b.box(.30,.25,.07,-2.05,2.99,4.4,ivory);
      b.sphere(.105,-2.05,2.99,4.4,green,1,.6);
    })
  };
  const pages = Array.from({ length: 5 }, (_, i) =>
    model((b) =>
      b.box(
        0.38,
        0.34,
        0.09,
        -3.96 + i * 0.49,
        2.39,
        4.31,
        [green, red, 0x324760, 0x799254, 0x633860][i]
      )
    )
  );
  const railTicket = model((b) => {
    b.box(0.39, 0.21, 0.03, -1.98, 1.76, 4.23, ivory);
    b.box(0.3, 0.04, 0.03, -1.98, 1.8, 4.2, red);
  });
  const lantern = model((b) => {
    b.cylinder(0.15, 0.15, 0.36, 8, -2.95, 3.01, 4.35, 0xf5ae34);
    b.cylinder(0.1, 0.22, 0.12, 8, -2.95, 3.24, 4.35, red);
  });
  const cat = makeTabby();
  cat.position.set(3.6, 0.46, 3.05);
  cat.rotation.y = -2.2;
  root.add(cat);
  const display = new THREE.Group();
  root.add(display);
  return {
    sync(s: GameState, vehicles: VehicleActor[]) {
      state = s;
      const h = s.life.home;
      for (const [key, mesh] of Object.entries(items)) mesh.visible = h.displayed.includes(key as Piece);
      for(const [id,mesh] of Object.entries(jobSouvenirs))
        mesh.visible=s.life.jobs.souvenir.some(k=>k===id);
      bulb.visible = items.lamp.visible;
      railTicket.visible = s.life.ticket !== 'hidden';
      lantern.visible = s.festival.phase === 'done';
      cat.visible = h.cat && s.life.metCat;
      souvenirs.forEach((mesh, i) => (mesh.visible = s.quests[QUEST_ORDER[i]] === 'done'));
      const count = Object.values(s.life.mailbox).filter((v) => v === 'sent').length;
      pages.forEach((mesh, i) => (mesh.visible = i < count));
      const dynamic: Collider[] = [];
      if (items.chair.visible) dynamic.push({ kind: 'box', x: 5504.76, z: 3.56, hw: 0.72, hd: 0.61 });
      if (items.fern.visible) dynamic.push({ kind: 'circle', x: 5504.86, z: -4, r: 0.32 });
      if (items.lamp.visible) dynamic.push({ kind: 'circle', x: 5495.2, z: -3.94, r: 0.32 });
      room.colliders.setDynamic(dynamic);
      display.clear();
      for (const kind of ['car', 'bike'] as const) {
        const actor =
          vehicles.find((a) => a.kind === kind && a.spec.id === h[kind]) ??
          vehicles.find((a) => a.kind === kind);
        if (!actor) continue;
        const copy = actor.group.clone();
        copy.position.set(kind === 'car' ? 8.9 : 12, 0.18, -2.15);
        copy.rotation.set(0, 0, 0);
        if (actor.spec.model === 'bus' || actor.spec.model === 'garbage') copy.scale.setScalar(.38);
        else if (actor.spec.model === 'van' || actor.spec.model === 'tractor') copy.scale.setScalar(.65);
        copy.visible = true;
        display.add(copy);
      }
    },
    pet(time: number) {
      stroke = time;
    },
    tick(time: number) {
      const happy = Math.max(0, 1 - (time - stroke) / 3);
      cat.scale.y = 1 + 0.025 * Math.sin(time * 3);
      cat.rotation.y = -2.2 + happy * Math.sin(time * 7) * 0.4;
      cat.position.y = 0.46 + happy * 0.12 * Math.abs(Math.sin(time * 5));
      if (!state) return;
      const minute = 1020 + state.elapsed + state.life.offset;
      hands.forEach((hand, i) => {
        hand.visible = items.clock.visible;
        hand.rotation.z = (-2 * Math.PI * minute) / (i ? 60 : 720);
      });
    }
  };
}

export function balconyRail() {
  const b = new GeoBatch();
  b.box(3.2, 0.18, 5, -0.5, -1.62, 0, 0x965744);
  for (const height of [-0.61, -1.36]) b.box(0.09, 0.085, 5, 1.05, height, 0, 0x36453e);
  for (let i = -12; i <= 12; i++) b.box(0.035, 1, 0.035, 1.05, -1.05, i * 0.2, 0x36453e);
  for (const z of [-1.6, 1.6]) {
    b.box(0.34, 0.32, 1, 1.1, -0.72, z, 0xa85532);
    for (let i = -2; i <= 2; i++) {
      b.sphere(0.17, 1.1, -0.53, z + i * 0.19, 0x447248);
      b.sphere(0.095, 1.1, -0.42, z + i * 0.19, i % 2 ? 0xf78e80 : 0xc3332d, 1);
    }
  }
  const rail = b.build(staticMaterial())!;
  rail.position.set(-314, 14, 18);
  rail.visible = false;
  return rail;
}
