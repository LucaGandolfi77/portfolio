import { describe, expect, it } from 'vitest';
import { readFileSync, statSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { CARDS } from '../src/data/cards.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MODELS = path.join(ROOT, 'public', 'models');

interface GlbMaterialInfo {
  name: string;
  roughness: number;
  metallic: number;
}

interface GlbMeshInfo {
  name: string;
  material: number;
  vertexCount: number;
  triangles: number;
  min: number[];
  max: number[];
}

interface GlbInfo {
  size: number;
  roots: string[];
  animations: string[];
  meshes: string[];
  skins: number;
  materials: GlbMaterialInfo[];
  meshByName: Map<string, GlbMeshInfo>;
}

function inspect(file: string): GlbInfo {
  const buf = readFileSync(path.join(MODELS, file));
  expect(buf.toString('utf8', 0, 4), `${file} magic`).toBe('glTF');
  const chunkLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.toString('utf8', 20, 20 + chunkLen));
  const scene = json.scenes?.[json.scene ?? 0];
  const materials: GlbMaterialInfo[] = (json.materials ?? []).map((m: any) => ({
    name: m.name,
    roughness: m.pbrMetallicRoughness?.roughnessFactor ?? 1,
    metallic: m.pbrMetallicRoughness?.metallicFactor ?? 1,
  }));
  const meshByName = new Map<string, GlbMeshInfo>();
  for (const mesh of json.meshes ?? []) {
    const primitive = mesh.primitives?.[0];
    if (!primitive) continue;
    const position = json.accessors?.[primitive.attributes?.POSITION];
    const indices = primitive.indices !== undefined ? json.accessors?.[primitive.indices] : null;
    meshByName.set(mesh.name, {
      name: mesh.name,
      material: primitive.material ?? -1,
      vertexCount: position?.count ?? 0,
      triangles: indices ? indices.count / 3 : 0,
      min: position?.min ?? [0, 0, 0],
      max: position?.max ?? [0, 0, 0],
    });
  }
  return {
    size: buf.length,
    roots: (scene?.nodes ?? []).map((i: number) => json.nodes?.[i]?.name).filter(Boolean),
    animations: (json.animations ?? []).map((a: { name: string }) => a.name),
    meshes: (json.meshes ?? []).map((m: { name: string }) => m.name),
    skins: (json.skins ?? []).length,
    materials,
    meshByName,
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
  'cards_olympus.glb': {
    roots: ['card_oly_hermes', 'card_oly_zeus', 'card_oly_hebe', 'card_oly_hestia', 'card_oly_hera'],
    maxKB: 1200,
  },
  'cards_asgard.glb': {
    roots: ['card_asg_odin', 'card_asg_bragi', 'card_asg_frigg'],
    maxKB: 1200,
  },
  'cards_duat.glb': {
    roots: ['card_dua_ra', 'card_dua_amun', 'card_dua_hathor'],
    maxKB: 1200,
  },
  'cards_jade.glb': {
    roots: ['card_jad_sovereign', 'card_jad_nuwa', 'card_jad_susanoo'],
    maxKB: 1200,
  },
};

describe('Blender assets', () => {
  it('ships every cabinet model including the cards set', () => {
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
    expect(total / 1024, 'total model budget').toBeLessThan(8 * 1024);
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

  it('ships per-pantheon relief Blender models with matte commons and glossier rarities', () => {
    const pantheons = ['olympus', 'asgard', 'duat', 'jade'] as const;
    const materialNames = ['card_bronze', 'card_gold', 'card_mythic', 'card_silver'];
    let bronzeMaterial: GlbMaterialInfo | null = null;
    for (const pantheon of pantheons) {
      const cards = inspect(`cards_${pantheon}.glb`);
      const expected = CARDS.filter((c) => c.pantheon === pantheon);
      expect(cards.roots, `${pantheon} roots`).toHaveLength(expected.length);
      expect(cards.roots.sort()).toEqual(expected.map((c) => `card_${c.id}`).sort());
      expect(cards.materials.map((m) => m.name).sort(), `${pantheon} materials`).toEqual(materialNames);
      for (const card of expected) {
        const mesh = cards.meshByName.get(`card_${card.id}_relief`);
        expect(mesh, card.id).toBeTruthy();
        expect(mesh!.triangles, `${card.id} triangles`).toBeGreaterThanOrEqual(350);
        expect(mesh!.vertexCount, `${card.id} vertices`).toBeGreaterThanOrEqual(400);
        const thickness = mesh!.max[2] - mesh!.min[2];
        expect(thickness, `${card.id} relief depth`).toBeGreaterThanOrEqual(0.12);
        expect(mesh!.max[0] - mesh!.min[0], `${card.id} width`).toBeCloseTo(1.52, 2);
        expect(mesh!.max[1] - mesh!.min[1], `${card.id} height`).toBeCloseTo(2.12, 2);
        const material = cards.materials[mesh!.material];
        expect(material?.name, `${card.id} material`).toBe(`card_${card.rarity}`);
      }
      bronzeMaterial ??= cards.materials.find((m) => m.name === 'card_bronze') ?? null;
    }
    const olympus = inspect('cards_olympus.glb');
    const mat = Object.fromEntries(olympus.materials.map((m) => [m.name, m]));
    // Commons are matte; every other rarity is glossier and more metallic.
    expect(mat.card_bronze.roughness).toBeGreaterThanOrEqual(0.85);
    expect(mat.card_bronze.metallic).toBeLessThanOrEqual(0.05);
    for (const rarity of ['silver', 'gold', 'mythic']) {
      expect(mat[`card_${rarity}`].roughness, `${rarity} roughness`).toBeLessThan(mat.card_bronze.roughness - 0.2);
      expect(mat[`card_${rarity}`].metallic, `${rarity} metallic`).toBeGreaterThan(0.2);
    }
    expect(mat.card_silver.roughness).toBeGreaterThan(mat.card_gold.roughness);
    expect(mat.card_gold.roughness).toBeGreaterThan(mat.card_mythic.roughness);
    expect(mat.card_silver.metallic).toBeLessThan(mat.card_gold.metallic);
    expect(mat.card_gold.metallic).toBeLessThan(mat.card_mythic.metallic);
    expect(bronzeMaterial?.roughness).toBeGreaterThanOrEqual(0.85);
  });

  it('wires per-pantheon lazy card loading into the renderer and inspector', () => {
    const card3d = readFileSync(path.join(ROOT, 'src/render/card-3d.ts'), 'utf8');
    expect(card3d).toContain('cardsModelName(card.pantheon)');
    expect(card3d).toContain('cachedModel(modelName)');
    expect(card3d).toContain('card_${card.id}');
    expect(card3d).toContain('TIER_HOLO');
    expect(card3d).toContain('bronze: 0');
    expect(card3d).toContain('relief: true');
    expect(card3d).toContain('uHoloStrength');
    expect(card3d).toContain('onReady');
    const assetsSource = readFileSync(path.join(ROOT, 'src/render/assets.ts'), 'utf8');
    expect(assetsSource).toContain('CardsModelName');
    expect(assetsSource).toContain("'cards_olympus'");
    expect(assetsSource).toContain('export function cardsModelName');
    const mainSource = readFileSync(path.join(ROOT, 'src/main.ts'), 'utf8');
    expect(mainSource).toContain("dataset.cardsModel = 'on-demand'");
    expect(mainSource).not.toContain("preloadModels(['cards'");
    expect(readFileSync(path.join(ROOT, 'src/ui/card-inspector.ts'), 'utf8')).toContain('spawnCard3D');
    expect(readFileSync(path.join(ROOT, 'src/render/pack-ceremony.ts'), 'utf8')).toContain('upgraded.group.position.copy(pos)');
  });
});
