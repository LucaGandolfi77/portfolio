import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { readAppearance, seededPortrait, withOutfit, randomPortrait } from '../src/game/appearance';
import { applyPortrait } from '../src/rendering/Portrait';
import { createGeneratedPerson } from '../src/rendering/CharacterFactory';
import { createPerson } from '../src/world/person';
import { INTERIOR_BY_ID, INTERIOR_ACTIVITIES } from '../src/data/interiors';
import { styleShops, styleShopColliders } from '../src/data/styleShops';
import { buildCityColliders, CollisionWorld } from '../src/data/colliders';

describe('modular style', () => {
  it('migrates legacy choices and sanitizes invalid values', () => {
    expect(readAppearance({ beard: false, cut: 'bun' })).toMatchObject({ beardStyle: 'none', cut: 'bun' });
    expect(readAppearance({ beard: true }).beardStyle).toBe('full');
    expect(readAppearance({ height: 99, build: -1, eyes: NaN, face: 'bad' as never }))
      .toEqual(readAppearance());
  });
  it('generates stable, varied and coordinated residents', () => {
    expect(seededPortrait('giovanni')).toEqual(seededPortrait('giovanni'));
    const variants = new Set(Array.from({ length: 300 }, (_, i) => JSON.stringify(seededPortrait('resident-' + i))));
    expect(variants.size).toBeGreaterThan(290);
    const p = withOutfit(seededPortrait('giovanni'), 'moss');
    expect(p.outfit).toBe('moss');
    expect(readAppearance(p.appearance)).toEqual(p.appearance);
    expect(randomPortrait(p, () => 0.77).appearance.hair).not.toBe(p.appearance.hair);
  });
  it('updates independent rigs and replaces accessories without accumulating meshes', () => {
    const player = createPerson('player');
    const other = createGeneratedPerson('citizen1', 'giovanni');
    const portrait = seededPortrait('test');
    const appearance = { ...portrait.appearance, layer: 'coat' as const, watch: true,
      scarf: true, shoes: 'boots' as const, cut: 'curly' as const, bottom: 'skirt' as const };
    const before = other.group.toJSON();
    for (let i=0;i<4;i++) applyPortrait(player.group, { ...portrait, appearance: { ...appearance, height: i } });
    expect(other.group.toJSON()).toEqual(before);
    expect(player.group.getObjectsByProperty('name','personal')).toHaveLength(1);
    expect(player.group.getObjectsByProperty('name','style-clothes')).toHaveLength(1);
    expect(player.group.getObjectsByProperty('name','style-sleeve')).toHaveLength(5);
    expect(player.group.getObjectsByProperty('name','style-shoe')).toHaveLength(2);
    expect(player.group.scale.y).toBeCloseTo(0.91 + 3*0.045);
    expect(player.body.scale.x).toBeCloseTo(0.88 + appearance.build*0.06);
    const bounds = new THREE.Box3().setFromObject(player.group);
    expect(bounds.min.y).toBeLessThan(0.05);
    applyPortrait(player.group, { appearance: readAppearance(), outfit: 'linen' });
    expect(player.group.getObjectsByProperty('name','style-sleeve')).toHaveLength(0);
  });
  it('places accessible storefronts and connects their services to distinct interiors', () => {
    const city = new CollisionWorld(buildCityColliders());
    const world = new CollisionWorld(buildCityColliders(styleShopColliders()));
    for (const shop of styleShops) {
      expect(city.isFree(shop.x, shop.z-3.8, 3.7)).toBe(true);
      expect(world.isFree(shop.x, shop.z, 0.34)).toBe(true);
      expect(world.isFree(shop.x, shop.z-3.8, 0.34)).toBe(false);
      const room = INTERIOR_BY_ID.get(shop.id)!;
      expect(room.exterior).toEqual({ x: shop.x, z: shop.z });
      expect(INTERIOR_ACTIVITIES.some(a => a.interiorId === shop.id &&
        a.kind === (shop.id === 'salone' ? 'salon-service' : 'clothing-service'))).toBe(true);
    }
  });
});
