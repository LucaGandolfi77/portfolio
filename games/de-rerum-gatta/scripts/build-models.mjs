#!/usr/bin/env node
/* Rebuilds every Blender asset of De Rerum Gatta and validates the GLB headers.
 *
 *   node games/de-rerum-gatta/scripts/build-models.mjs          # build + check
 *   node games/de-rerum-gatta/scripts/build-models.mjs --check  # check only
 *
 * Blender 5.3 is expected on PATH (override with BLENDER=/path/to/blender).
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MODELS = path.join(ROOT, 'models');
const CATS = path.join(MODELS, 'cats');
const BLENDER = process.env.BLENDER || 'blender';

const CJK = /[\u3400-\u9fff]/; // never used in this project, but a quick sanity guard

export function inspectGlb(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf.toString('utf8', 0, 4) !== 'glTF') throw new Error(`Not a valid GLB: ${filePath}`);
  const chunkLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.toString('utf8', 20, 20 + chunkLen));
  const sceneIdx = json.scene ?? 0;
  const roots = (json.scenes?.[sceneIdx]?.nodes || []).map(i => json.nodes?.[i]?.name).filter(Boolean);
  const animations = (json.animations || []).map(a => a.name);
  const meshes = (json.meshes || []).map(m => m.name);
  const skins = (json.skins || []).length;
  const materials = (json.materials || []).map(m => m.name);
  return { size: buf.length, roots, animations, meshes, skins, materials };
}

const FLOWER_IDS = [
  'fibonacci', 'pitagora', 'euclide', 'calcolo', 'statistica', 'galilea', 'newton',
  'keplero', 'maxwell', 'faraday', 'schrodinger', 'eratostene', 'pascal',
  'termodinamica', 'archimede', 'leopardi', 'einstein', 'lorenz',
];

const CAT_IDS = [
  'fibonacci', 'pitagora', 'euclide', 'calcolo', 'statistica', 'galilea', 'newton',
  'keplero', 'maxwell', 'faraday', 'schrodinger', 'eratostene', 'pascal',
  'termodinamica', 'archimede', 'einstein', 'lorenz',
];

const CORE_CLIPS = ['idle', 'purr', 'blink', 'happy', 'curious', 'sleep', 'sit'];
const GATTA_CLIPS = [...CORE_CLIPS, 'stretch', 'walk', 'wave', 'reading'];

export const EXPECTED = {
  'gatta.glb': { maxKB: 600, clips: GATTA_CLIPS, minSkins: 1 },
  'garden.glb': {
    maxKB: 2600,
    roots: ['garden_ground', 'garden_tree', 'garden_bench', 'garden_greenhouse', 'garden_lanterns', 'garden_gate', 'garden_sign'],
  },
  'flowers.glb': {
    maxKB: 1400,
    roots: FLOWER_IDS.flatMap(id => [`flower_${id}_bud`, `flower_${id}_bloom`]),
  },
  'props.glb': {
    maxKB: 800,
    roots: ['portrait_nook', 'teapot', 'teacup', 'book_stack', 'letter', 'cushion', 'yarn', 'watering_can', 'picnic_basket', 'lantern_prop', 'butterfly', 'bird', 'garden_tools'],
  },
};

function checkFile(name, spec, dir = MODELS) {
  const fp = path.join(dir, name);
  if (!fs.existsSync(fp)) return { problem: `Missing model: ${path.relative(ROOT, fp)}`, report: null };
  const info = inspectGlb(fp);
  const kb = Math.round(info.size / 1024);
  const problems = [];
  if (kb > spec.maxKB) problems.push(`${name}: ${kb} KB exceeds ${spec.maxKB} KB budget`);
  for (const clip of spec.clips || []) if (!info.animations.includes(clip)) problems.push(`${name}: missing clip "${clip}"`);
  for (const root of spec.roots || []) if (!info.roots.includes(root)) problems.push(`${name}: missing root "${root}"`);
  if (spec.minSkins && info.skins < spec.minSkins) problems.push(`${name}: expected ${spec.minSkins} skin, got ${info.skins}`);
  if (info.materials.some(m => CJK.test(m))) problems.push(`${name}: suspicious material name`);
  return {
    problem: problems[0] || null,
    problems,
    report: `${name.padEnd(16)} ${String(kb).padStart(5)} KB  roots=${String(info.roots.length).padStart(2)}  clips=${info.animations.length}`,
  };
}

export function checkBudgets() {
  const problems = [];
  const report = [];
  let catBytes = 0;
  for (const [name, spec] of Object.entries(EXPECTED)) {
    const result = checkFile(name, spec);
    if (result.report) report.push(result.report);
    if (result.problems) problems.push(...result.problems);
  }
  for (const id of CAT_IDS) {
    const result = checkFile(`${id}.glb`, { maxKB: 300, clips: CORE_CLIPS, minSkins: 1 }, CATS);
    if (result.report) {
      const detail = result.report.replace(/^\S+\s*/, '');
      report.push(('cats/' + id + '.glb').padEnd(20) + detail);
    }
    if (result.problems) problems.push(...result.problems);
    if (fs.existsSync(path.join(CATS, `${id}.glb`))) catBytes += fs.statSync(path.join(CATS, `${id}.glb`)).size;
  }
  if (catBytes > 4.8 * 1024 * 1024) problems.push(`cats total ${Math.round(catBytes / 1024)} KB exceeds 4800 KB`);
  return { problems, report };
}

function run(script, out) {
  console.log(`[blender] ${script} → ${path.relative(ROOT, out)}`);
  execFileSync(
    BLENDER,
    ['-b', '--factory-startup', '--python-exit-code', '1', '-P', path.join(ROOT, 'blender', script), '--', out],
    { stdio: ['ignore', 'ignore', 'inherit'] },
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const checkOnly = process.argv.includes('--check');
  if (!checkOnly) {
    fs.mkdirSync(CATS, { recursive: true });
    run('build_gatta.py', MODELS);
    run('build_cats.py', CATS);
    run('build_garden.py', MODELS);
    run('build_flowers.py', MODELS);
    run('build_props.py', MODELS);
  }
  const { problems, report } = checkBudgets();
  console.log(report.join('\n'));
  if (problems.length) {
    console.error('Model check failed:\n' + problems.map(p => '  - ' + p).join('\n'));
    process.exit(1);
  }
  console.log(`All Blender models verified (${checkOnly ? 'check only' : 'built'}).`);
}
