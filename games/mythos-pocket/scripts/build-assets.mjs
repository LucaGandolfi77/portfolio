#!/usr/bin/env node
/* Builds every Mythos Pocket Blender asset and validates the GLB headers.
 *
 *   node scripts/build-assets.mjs          # build + check
 *   node scripts/build-assets.mjs --check  # check only
 *
 * Blender 5.3 is expected on PATH (override with BLENDER=/path/to/blender).
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MODELS = path.join(ROOT, 'public', 'models');
const BLENDER = process.env.BLENDER || 'blender';

function cardsByPantheon() {
  const source = fs.readFileSync(path.join(ROOT, 'src', 'data', 'cards.ts'), 'utf8');
  const byPantheon = { olympus: [], asgard: [], duat: [], jade: [] };
  for (const match of source.matchAll(
    /^\s{4}id: '([a-z0-9_]+)',\n\s{4}pantheon: '([a-z]+)'/gm
  )) {
    if (match[2] in byPantheon) byPantheon[match[2]].push(match[1]);
  }
  return byPantheon;
}
const CARDS_BY_PANTHEON = cardsByPantheon();
const CARD_MODELS = Object.fromEntries(
  Object.entries(CARDS_BY_PANTHEON).map(([pantheon, ids]) => [
    `cards_${pantheon}.glb`,
    { maxKB: 1200, roots: ids.map((id) => `card_${id}`) },
  ])
);

export function inspectGlb(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf.toString('utf8', 0, 4) !== 'glTF') throw new Error(`Not a valid GLB: ${filePath}`);
  const chunkLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.toString('utf8', 20, 20 + chunkLen));
  const sceneIdx = json.scene ?? 0;
  const roots = (json.scenes?.[sceneIdx]?.nodes || [])
    .map((i) => json.nodes?.[i]?.name)
    .filter(Boolean);
  const animations = (json.animations || []).map((a) => a.name);
  const meshes = (json.meshes || []).map((m) => m.name);
  const skins = (json.skins || []).length;
  const materials = (json.materials || []).map((m) => m.name);
  return { size: buf.length, roots, animations, meshes, skins, materials };
}

export const EXPECTED = {
  'study.glb': {
    maxKB: 1600,
    roots: ['study'],
  },
  'keeper_owl.glb': {
    maxKB: 320,
    roots: ['KeeperOwl'],
    clips: ['idle', 'blink', 'headTilt', 'hoot', 'hop', 'sleep'],
    minSkins: 1,
  },
  'packs.glb': {
    maxKB: 640,
    roots: ['pack_all', 'pack_olympus', 'pack_asgard', 'pack_duat', 'pack_jade'],
    strips: ['pack_all_strip', 'pack_olympus_strip', 'pack_asgard_strip', 'pack_duat_strip', 'pack_jade_strip'],
  },
  'relics.glb': {
    maxKB: 480,
    roots: [
      'relic_bolt', 'relic_shield', 'relic_trident', 'relic_owl', 'relic_hammer', 'relic_wolf',
      'relic_sun', 'relic_ankh', 'relic_scarab', 'relic_staff', 'relic_lotus', 'relic_dragon',
    ],
  },
  'shrines.glb': {
    maxKB: 1000,
    roots: ['shrine_olympus', 'shrine_asgard', 'shrine_duat', 'shrine_jade'],
  },
  'table.glb': {
    maxKB: 600,
    roots: ['battle_table'],
  },
  'locations.glb': {
    maxKB: 1900,
    roots: [
      'loc_peak_of_olympus', 'loc_bifrost_rainbow', 'loc_scales_of_maat', 'loc_peach_orchard',
      'loc_labyrinth_crete', 'loc_well_of_mimir', 'loc_river_styx', 'loc_forge_hephaestus',
      'loc_hall_of_valhalla', 'loc_mirage_sahara', 'loc_jade_palace', 'loc_whirlpool_charybdis',
      'loc_library_alexandria', 'loc_ragnarok_twilight', 'loc_lotus_pond', 'loc_sunken_atlantis',
      'loc_oracle_delphi', 'loc_pillars_creation',
    ],
  },
  'props.glb': {
    maxKB: 480,
    roots: ['pack_tray', 'card_stand', 'candle_prop', 'teacup_prop', 'book_stack'],
  },
  ...CARD_MODELS,
};

export function checkFile(name, spec) {
  const fp = path.join(MODELS, name);
  if (!fs.existsSync(fp)) return { problem: `Missing model: ${path.relative(ROOT, fp)}`, report: null };
  const info = inspectGlb(fp);
  const kb = Math.round(info.size / 1024);
  const problems = [];
  if (kb > spec.maxKB) problems.push(`${name}: ${kb} KB exceeds ${spec.maxKB} KB budget`);
  for (const clip of spec.clips || []) if (!info.animations.includes(clip)) problems.push(`${name}: missing clip "${clip}"`);
  for (const root of spec.roots || []) if (!info.roots.includes(root)) problems.push(`${name}: missing root "${root}"`);
  for (const mesh of spec.strips || []) if (!info.meshes.includes(mesh)) problems.push(`${name}: missing mesh "${mesh}"`);
  if (spec.minSkins && info.skins < spec.minSkins) problems.push(`${name}: expected ${spec.minSkins} skin, got ${info.skins}`);
  return {
    problem: problems[0] || null,
    problems,
    report: `${name.padEnd(18)} ${String(kb).padStart(5)} KB  roots=${String(info.roots.length).padStart(2)}  clips=${info.animations.length}  skins=${info.skins}`,
  };
}

export function checkBudgets() {
  const problems = [];
  const report = [];
  let totalBytes = 0;
  for (const [name, spec] of Object.entries(EXPECTED)) {
    const result = checkFile(name, spec);
    if (result.report) report.push(result.report);
    if (result.problems) problems.push(...result.problems);
    if (fs.existsSync(path.join(MODELS, name))) totalBytes += fs.statSync(path.join(MODELS, name)).size;
  }
  if (totalBytes > 8 * 1024 * 1024) {
    problems.push(`model total ${Math.round(totalBytes / 1024)} KB exceeds 8192 KB`);
  }
  return { problems, report, totalKB: Math.round(totalBytes / 1024) };
}

function run(script) {
  console.log(`[blender] ${script} → public/models`);
  execFileSync(
    BLENDER,
    ['-b', '--factory-startup', '--python-exit-code', '1', '-P', path.join(ROOT, 'blender', script), '--', MODELS],
    { stdio: ['ignore', 'ignore', 'inherit'] },
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const checkOnly = process.argv.includes('--check');
  if (!checkOnly) {
    fs.mkdirSync(MODELS, { recursive: true });
    for (const script of [
      'build_study.py',
      'build_keeper.py',
      'build_packs.py',
      'build_relics.py',
      'build_shrines.py',
      'build_table.py',
      'build_locations.py',
      'build_props.py',
      'build_cards.py',
    ]) {
      run(script);
    }
  }
  const { problems, report, totalKB } = checkBudgets();
  console.log(report.join('\n'));
  console.log(`Total: ${totalKB} KB`);
  if (problems.length) {
    console.error('Model check failed:\n' + problems.map((p) => '  - ' + p).join('\n'));
    process.exit(1);
  }
  console.log(`All Mythos Pocket Blender models verified (${checkOnly ? 'check only' : 'built'}).`);
}
