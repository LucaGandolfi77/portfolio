import { describe, expect, it } from 'vitest';
import { readFileSync, statSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MODELS = path.join(ROOT, 'public', 'models');

interface GlbInfo {
  size: number;
  roots: string[];
  animations: string[];
  meshes: string[];
  skins: number;
}

function inspect(file: string): GlbInfo {
  const buf = readFileSync(path.join(MODELS, file));
  expect(buf.toString('utf8', 0, 4), `${file} magic`).toBe('glTF');
  const chunkLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.toString('utf8', 20, 20 + chunkLen));
  const scene = json.scenes?.[json.scene ?? 0];
  return {
    size: buf.length,
    roots: (scene?.nodes ?? []).map((i: number) => json.nodes?.[i]?.name).filter(Boolean),
    animations: (json.animations ?? []).map((a: { name: string }) => a.name),
    meshes: (json.meshes ?? []).map((m: { name: string }) => m.name),
    skins: (json.skins ?? []).length,
  };
}

const EXPECTED: Record<string, { roots: string[]; clips?: string[]; maxKB: number; meshes?: string[] }> = {
  'study.glb': { roots: ['study'], maxKB: 1600 },
  'keeper_owl.glb': {
    roots: ['KeeperOwl'],
    clips: ['idle', 'blink', 'headTilt', 'hoot', 'hop', 'sleep'],
    maxKB: 320,
  },
  'packs.glb': {
    roots: ['pack_all', 'pack_olympus', 'pack_asgard', 'pack_duat', 'pack_jade'],
    meshes: ['pack_all_strip', 'pack_olympus_strip', 'pack_asgard_strip', 'pack_duat_strip', 'pack_jade_strip'],
    maxKB: 640,
  },
  'relics.glb': {
    roots: ['relic_bolt', 'relic_shield', 'relic_trident', 'relic_owl', 'relic_hammer', 'relic_wolf',
      'relic_sun', 'relic_ankh', 'relic_scarab', 'relic_staff', 'relic_lotus', 'relic_dragon'],
    maxKB: 480,
  },
  'shrines.glb': {
    roots: ['shrine_olympus', 'shrine_asgard', 'shrine_duat', 'shrine_jade'],
    maxKB: 1000,
  },
  'table.glb': { roots: ['battle_table'], maxKB: 600 },
  'locations.glb': {
    roots: ['loc_peak_of_olympus', 'loc_bifrost_rainbow', 'loc_scales_of_maat', 'loc_peach_orchard',
      'loc_labyrinth_crete', 'loc_well_of_mimir', 'loc_river_styx', 'loc_forge_hephaestus',
      'loc_hall_of_valhalla', 'loc_mirage_sahara', 'loc_jade_palace', 'loc_whirlpool_charybdis',
      'loc_library_alexandria', 'loc_ragnarok_twilight', 'loc_lotus_pond', 'loc_sunken_atlantis',
      'loc_oracle_delphi', 'loc_pillars_creation'],
    maxKB: 1900,
  },
  'props.glb': {
    roots: ['pack_tray', 'card_stand', 'candle_prop', 'teacup_prop', 'book_stack'],
    maxKB: 480,
  },
};

describe('Blender assets', () => {
  it('ships all eight cabinet models', () => {
    for (const name of Object.keys(EXPECTED)) {
      expect(existsSync(path.join(MODELS, name)), name).toBe(true);
    }
  });

  it('keeps roots, clips, skins and sizes within budget', () => {
    let total = 0;
    for (const [name, spec] of Object.entries(EXPECTED)) {
      const info = inspect(name);
      total += info.size;
      expect(Math.round(info.size / 1024), `${name} size`).toBeLessThanOrEqual(spec.maxKB);
      for (const root of spec.roots) expect(info.roots, `${name} root ${root}`).toContain(root);
      for (const clip of spec.clips ?? []) expect(info.animations, `${name} clip ${clip}`).toContain(clip);
      for (const mesh of spec.meshes ?? []) expect(info.meshes, `${name} mesh ${mesh}`).toContain(mesh);
    }
    expect(total / 1024, 'total model budget').toBeLessThan(6.4 * 1024);
  });

  it('gives the owl a real skinned rig', () => {
    const owl = inspect('keeper_owl.glb');
    expect(owl.skins).toBeGreaterThanOrEqual(1);
    expect(owl.animations.length).toBeGreaterThanOrEqual(6);
  });

  it('keeps the five Blender pack bodies and strips paired', () => {
    const packs = inspect('packs.glb');
    for (const edition of ['all', 'olympus', 'asgard', 'duat', 'jade']) {
      expect(packs.meshes).toContain(`pack_${edition}_body`);
      expect(packs.meshes).toContain(`pack_${edition}_strip`);
    }
    expect(packs.size / 1024).toBeLessThan(statSync(path.join(MODELS, 'study.glb')).size / 1024 + 100);
  });
});
