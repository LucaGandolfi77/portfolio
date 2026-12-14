import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { beforeAll, expect, it } from 'vitest';
import { cloneState, createInitialState, sanitizeState } from '../src/core/GameState';
import { readAppearance, randomPortrait, complexions, hairColors, cuts } from '../src/game/appearance';
import { applyPortrait } from '../src/rendering/Portrait';
import { installVillage, villagePerson, StreetDetails } from '../src/world/village';
import { terraces } from '../src/world/cafes';
import { CollisionWorld, buildCityColliders } from '../src/data/colliders';
import { cafeLife } from '../src/rendering/CafeLife';
import { serviceAt } from '../src/simulation/CafeService';
beforeAll(async () => {
  const bytes = readFileSync('public/models/village.glb');
  installVillage((await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '')).scene);
});
it('keeps old saves readable, validates the choices and clones the appearance independently', () => {
  const state = createInitialState();
  state.started = true;
  const old = readAppearance();
  expect(readAppearance({ skin: -1, hair: 999, cut: 'unknown' as never })).toEqual(old);
  const draft = randomPortrait({ appearance: old, outfit: 'linen' }, () => 0.77);
  expect(draft.appearance.hair).not.toBe(old.hair);
  state.life.appearance = draft.appearance;
  state.life.home.outfit = draft.outfit;
  const copy = cloneState(state);
  copy.life.appearance.skin = 1;
  expect(state.life.appearance.skin).not.toBe(1);
  const loaded = sanitizeState(JSON.parse(JSON.stringify(state)))!;
  expect(loaded.life.appearance).toEqual(draft.appearance);
  expect(loaded.life.home.outfit).toBe(draft.outfit);
  expect(sanitizeState({ ...state, life: {} })!.life.appearance).toEqual(old);
});
it('changes skin, hair, accessories and clothes without touching other players', () => {
  const avatar = villagePerson('player')!;
  const other = villagePerson('player')!;
  const colors = (group: THREE.Object3D) => {
    const seen = new Set<number>();
    group.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const attr = o.geometry.getAttribute('color');
      const c = new THREE.Color();
      for (let i = 0; i < attr.count; i++) seen.add(c.fromBufferAttribute(attr, i).getHex());
    });
    return seen;
  };
  const original = colors(other.group);
  for (let i = 0; i < hairColors.length; i++) {
    const appearance = readAppearance({
      skin: i,
      hair: i,
      cut: cuts[i % 4],
      glasses: true,
      beard: i % 2 === 0
    });
    applyPortrait(avatar.group, { appearance, outfit: i % 2 ? 'rose' : 'moss' });
    expect(colors(avatar.head!).has(complexions[i])).toBe(true);
    expect(colors(avatar.head!).has(hairColors[i])).toBe(true);
    expect(colors(avatar.leftForearm!).has(complexions[i])).toBe(true);
    expect(avatar.group.getObjectsByProperty('name', 'personal')).toHaveLength(1);
  }
  expect(colors(other.group)).toEqual(original);
  applyPortrait(avatar.group, { appearance: readAppearance({ beard: false }), outfit: 'linen' });
  expect(colors(avatar.group)).toEqual(original);
});
it('poses customers at both tables, lifts a cup, delivers a pastry and respects closure and accessibility', () => {
  const parent = new THREE.Group();
  const { tables } = terraces(new CollisionWorld(buildCityColliders()), new StreetDetails());
  const update = cafeLife(parent, tables);
  const room = parent.getObjectByName('Dehors_scarlet')!;
  const eye = room.position.clone();
  const frame = (t: number, still = false) => update(eye, t, 17, false, still, false);
  frame(0);
  expect(room.visible).toBe(true);
  expect(room.getObjectsByProperty('name', 'Ospite')).toHaveLength(3);
  expect(room.getObjectByName('Giornale')).toBeDefined();
  for (let i = 1; i <= 4; i++)
    expect(room.getObjectsByProperty('name', 'citizen' + i + '_body')).toHaveLength(1);
  const cups = room.getObjectsByProperty('name', 'Espresso');
  expect(cups).toHaveLength(4);
  const plate = room.getObjectByName('Brioche')!;
  expect(plate.position.y).toBeGreaterThan(1.2);
  frame(7);
  expect(plate.position.y).toBeCloseTo(0.834);
  const first = plate.position.x;
  frame(22);
  expect(first * plate.position.x).toBeLessThan(0);
  frame(8.15);
  expect(cups.some((c) => c.position.y > 1.22)).toBe(true);
  frame(3, true);
  const server = room.getObjectByName('Cameriere')!;
  const place = server.position.clone();
  frame(13, true);
  expect(server.position).toEqual(place);
  update(eye, 13, 22, false, false, false);
  expect(room.visible).toBe(false);
  update(eye, 13, 12, false, false, true);
  expect(room.visible).toBe(false);
  update(eye.clone().addScalar(18), 13, 12, true, false, false);
  expect(room.visible).toBe(false);
});
it('walks around the chairs, faces the table to serve and returns to the door', () => {
  for (const x of [-2.28, 2.28]) {
    for (let i = 0; i < 150; i++) {
      const m = serviceAt(i / 10, x, 2.4);
      expect(Math.hypot(m.x, m.z)).toBeGreaterThan(0.67);
      expect(Math.hypot(m.x - x, m.z - 2.4)).toBeGreaterThan(0.8);
    }
    const arrived = serviceAt(6, x, 2.4);
    expect(Math.cos(arrived.yaw)).toBeCloseTo(-1);
    expect(arrived.x).toBeCloseTo(x);
    expect(serviceAt(14, x, 2.4).z).toBeCloseTo(0);
  }
});
