import { it, expect } from 'vitest';
import { bundled, inWorld } from '../src/content/catalog';
import { shops } from '../src/data/shops';
import { events } from '../src/game/townEvents';
import { buildCityColliders, CollisionWorld } from '../src/data/colliders';
import { blockedRoute } from '../src/tools/SceneEditor';

it('validates the combined story pack and checks walkable paths', () => {
  const world = new CollisionWorld(buildCityColliders());
  expect(blockedRoute(bundled, p => world.isFree(p.x, p.z, 0.34))).toBeUndefined();
});

it('checks shop and event locations, translations and hours', () => {
  expect(events.length).toBeGreaterThan(0);
  for (const event of events) {
    expect(inWorld(event)).toBe(true);
    expect(event.start >= 0 && event.start < event.end && event.end <= 24).toBe(true);
    for (const label of [event.name, event.place, event.scene]) {
      expect(label.it.trim()).toBeTruthy();
      expect(label.en.trim()).toBeTruthy();
    }
  }
  for (const shop of shops) {
    expect(inWorld(shop)).toBe(true);
    expect(shop.order).toHaveLength(2);
    expect(shop.flavor).toHaveLength(2);
    expect(shop.name.trim()).toBeTruthy();
  }
});
