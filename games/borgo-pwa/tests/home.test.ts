import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { createInitialState, sanitizeState } from '../src/game/state';
import { credits, furnish, parking, readHome, untilHour, pieces } from '../src/game/home';
import { INTERIOR_ACTIVITIES } from '../src/data/interiors';
import { createInteriors } from '../src/world/interiors';
import { createPerson } from '../src/world/person';
import { dress } from '../src/world/home';
import { buildCityColliders, CollisionWorld } from '../src/data/colliders';
import { clearPhotos, pinPhoto, pinnedPhoto } from '../src/data/photo';

describe('Casa tua', () => {
  it('pays for progress once and never charges again for stored furniture', () => {
    const s = createInitialState();
    expect(credits(s)).toBe(4);
    expect(furnish(s, 'chair')).toBe(false);
    s.quests.bread = 'done';
    expect(credits(s)).toBe(7);
    expect(furnish(s, 'chair')).toBe(true);
    expect(credits(s)).toBe(2);
    furnish(s, 'chair');
    expect(s.life.home.displayed).toEqual([]);
    furnish(s, 'chair');
    const restored = sanitizeState(s)!;
    expect(credits(restored)).toBe(2);
    expect(restored.life.home.displayed).toEqual(['chair']);
  });
  it('accepts old saves and filters duplicates and unowned pieces', () => {
    expect(readHome().outfit).toBe('linen');
    expect(readHome({ owned: ['lamp', 'lamp'], displayed: ['lamp', 'clock'] }).displayed).toEqual([
      'lamp'
    ]);
    expect(readHome({ vehicle: 'ghost', prints: ['broken'] }).prints).toEqual([]);
  });
  it('always advances to the next requested time', () => {
    expect(untilHour(8 * 60, 8)).toBe(1440);
    expect(untilHour(1439, 8)).toBe(481);
    expect(untilHour(450, 8)).toBe(30);
  });
  it('finds a clear parking space and handles a full square', () => {
    const point = { x: -300, z: 8 };
    expect(parking(new CollisionWorld(buildCityColliders()), 'car', point)).not.toBeNull();
    expect(parking({ isFree: () => false }, 'bike', point)).toBeNull();
  });
  it('changes and restores original garment colours', () => {
    const g = createPerson('player').group;
    function sample() {
      let sum = 0;
      g.traverse((o) => {
        if (o instanceof THREE.Mesh) for (const v of o.geometry.getAttribute('color').array) sum += v;
      });
      return sum;
    }
    const old = sample();
    dress(g, 'indigo');
    expect(sample()).not.toBe(old);
    dress(g, 'rose');
    dress(g, 'linen');
    expect(sample()).toBeCloseTo(old);
  });
  it('keeps the featured print separate and clears it on a fresh game', () => {
    const m = new Map<string, string>();
    const storage = {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => m.set(k, v),
      removeItem: (k: string) => m.delete(k)
    };
    expect(pinPhoto('invalid', storage)).toBe(false);
    const img = 'data:image/jpeg;base64,abc';
    expect(pinPhoto(img, storage)).toBe(true);
    expect(pinnedPhoto(storage)).toBe(img);
    clearPhotos(storage);
    expect(pinnedPhoto(storage)).toBeNull();
  });
  it('keeps every interaction and garage accessible with all furniture', () => {
    const s = createInitialState();
    s.life.home.displayed = [...pieces];
    const rooms = createInteriors(new THREE.Scene());
    rooms.syncHome(s, []);
    const { colliders, spec } = rooms.rooms.casa;
    const targets = INTERIOR_ACTIVITIES.filter((a) => a.interiorId === 'casa');
    expect(targets.length).toBe(10);
    const queue = [{ x: spec.spawn.x, z: spec.spawn.z }];
    const seen = new Set<string>();
    for (let i = 0; i < queue.length; i++) {
      const { x, z } = queue[i];
      for (const [dx, dz] of [
        [0.25, 0],
        [-0.25, 0],
        [0, 0.25],
        [0, -0.25]
      ]) {
        const key = [x + dx, z + dz].join(',');
        if (seen.has(key) || !colliders.isFree(x + dx, z + dz, 0.34)) continue;
        seen.add(key);
        queue.push({ x: x + dx, z: z + dz });
      }
    }
    for (const a of [...targets, spec.exit])
      expect(
        queue.some((p) => Math.hypot(p.x - a.x, p.z - a.z) < 0.4),
        JSON.stringify(a)
      ).toBe(true);
  });
});
