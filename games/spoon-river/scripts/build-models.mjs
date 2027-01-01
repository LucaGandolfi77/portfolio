#!/usr/bin/env node
/* Builds all Blender 3D models, animations and baked textures for Spoon River: Voices on the Hill,
 * then inspects the exported files to verify animations, root meshes, maps and budgets.
 *   node games/spoon-river/scripts/build-models.mjs             everything (about 20 minutes: Cycles bakes)
 *   node games/spoon-river/scripts/build-models.mjs villagers   one script (walker, characters, spirits, villagers, textures, cemetery)
 * Blender is looked for in $BLENDER, then on the PATH, then in the usual Windows folder.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const dir = fileURLToPath(root);
const modelsDir = path.join(dir, 'models');
const texturesDir = path.join(dir, 'textures');

function findBlender() {
  if (process.env.BLENDER) return process.env.BLENDER;
  const base = path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Blender Foundation');
  if (process.platform === 'win32' && fs.existsSync(base)) {
    const newest = fs.readdirSync(base).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).reverse()
      .map(d => path.join(base, d, 'blender.exe')).find(f => fs.existsSync(f));
    if (newest) return newest;
  }
  return 'blender';
}

export function inspectGlb(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf.toString('utf8', 0, 4) !== 'glTF') {
    throw new Error(`Not a valid GLB: ${filePath}`);
  }
  const chunkLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.toString('utf8', 20, 20 + chunkLen));
  const sceneIdx = json.scene ?? 0;
  const rootIndices = json.scenes?.[sceneIdx]?.nodes || [];
  const roots = rootIndices.map(i => json.nodes?.[i]?.name).filter(Boolean);
  const animations = (json.animations || []).map(a => a.name);
  const meshes = (json.meshes || []).map(m => m.name);
  const skins = (json.skins || []).length;
  return { size: buf.length, roots, animations, meshes, skins };
}

export const EXPECTED = {
  'walker.glb': { maxKB: 1200, clips: ['idle', 'walk', 'read', 'bow', 'sit'], minSkins: 1 },
  'sexton.glb': { maxKB: 620, clips: ['idle', 'talk'], minSkins: 1 },
  'widow.glb': { maxKB: 740, clips: ['idle', 'talk'], minSkins: 1 },
  'boy.glb': { maxKB: 640, clips: ['idle', 'talk'], minSkins: 1 },
  'spirit.glb': { maxKB: 160, clips: ['hover', 'rise'], minSkins: 1 },
  'spirit_man.glb': { maxKB: 160, clips: ['hover', 'rise'], minSkins: 1 },
  'spirit_woman.glb': { maxKB: 160, clips: ['hover', 'rise'], minSkins: 1 },
  'raven.glb': { maxKB: 280, clips: ['idle', 'caw'], minSkins: 1 },
  'tombs.glb': {
    maxKB: 760,
    roots: [
      'hill_arch', 'headstone_arch', 'headstone_gothic', 'obelisk',
      'urn_weed', 'unmarked_stone', 'boat_monument', 'angel_pedestal',
      'fiddle_stone', 'poet_pedestal', 'celtic_cross_stone', 'open_book_stone',
    ],
  },
  'props.glb': {
    maxKB: 1100,
    roots: [
      'autumn_oak', 'pine_tree', 'weeping_willow', 'cypress',
      'lantern_post', 'iron_fence', 'stone_bench', 'chisel_bench',
      'wild_weeds', 'candle_offering',
      'stone_fountain', 'hillside_chapel', 'sundial', 'weeping_angel_statue',
      'mausoleum', 'celtic_cross_landmark', 'gazebo', 'stone_bridge',
    ],
  },
};

/** Maps by budget in KB. Names ending in _normal hold relief, _orm occlusion, roughness and metal. */
export const TEXTURES = {
  tombs_color: 650, tombs_normal: 1000, tombs_orm: 320,
  props_color: 650, props_normal: 1000, props_orm: 320,
  foliage_color: 480, foliage_alpha: 440,
  turf_color: 480, turf_normal: 620, gravel_color: 260, gravel_normal: 360,
  bark_color: 140, bark_normal: 360, stone_detail: 480,
  walker_normal: 260, walker_orm: 90, sexton_normal: 260, sexton_orm: 90,
  widow_normal: 260, widow_orm: 90, boy_normal: 260, boy_orm: 90,
  raven_normal: 90, raven_orm: 40,
};

export function checkTextures(dirPath = texturesDir) {
  const problems = [];
  let total = 0;
  for (const [name, maxKB] of Object.entries(TEXTURES)) {
    const fp = path.join(dirPath, `${name}.webp`);
    if (!fs.existsSync(fp)) { problems.push(`Missing texture: ${name}.webp`); continue; }
    const buf = fs.readFileSync(fp);
    if (buf.toString('latin1', 0, 4) !== 'RIFF' || buf.toString('latin1', 8, 12) !== 'WEBP') problems.push(`${name}.webp is not a WebP file`);
    const kb = Math.round(buf.length / 1024);
    total += kb;
    if (kb > maxKB) problems.push(`${name}.webp: ${kb} KB exceeds ${maxKB} KB budget`);
  }
  return { problems, report: [`textures       ${total} KB in ${Object.keys(TEXTURES).length} files`] };
}

export function checkBudgets(dirPath = modelsDir) {
  const problems = [];
  const report = [];
  for (const [file, spec] of Object.entries(EXPECTED)) {
    const fp = path.join(dirPath, file);
    if (!fs.existsSync(fp)) {
      problems.push(`Missing model: ${file}`);
      continue;
    }
    const info = inspectGlb(fp);
    const kb = Math.round(info.size / 1024);
    report.push(`${file.padEnd(14)} ${String(kb).padStart(4)} KB  roots=[${info.roots.length}]  clips=[${info.animations.join(', ')}]`);
    if (kb > spec.maxKB) problems.push(`${file}: ${kb} KB exceeds ${spec.maxKB} KB budget`);
    for (const clip of spec.clips || []) {
      if (!info.animations.includes(clip)) problems.push(`${file}: missing animation clip "${clip}"`);
    }
    for (const r of spec.roots || []) {
      if (!info.roots.includes(r)) problems.push(`${file}: missing root node "${r}"`);
    }
    if (spec.minSkins && info.skins < spec.minSkins) {
      problems.push(`${file}: expected at least ${spec.minSkins} skin, got ${info.skins}`);
    }
  }
  return { problems, report };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const wanted = process.argv.slice(2);
  const blender = findBlender();
  for (const part of ['walker', 'characters', 'spirits', 'villagers', 'textures', 'cemetery']) {
    if (wanted.length && !wanted.includes(part)) continue;
    const script = `build_${part}.py`;
    console.log(`Running Blender: ${script}...`);
    execFileSync(
      blender,
      ['-b', '--factory-startup', '--python-exit-code', '1', '-P', path.join(dir, 'blender', script), '--', modelsDir],
      { stdio: ['ignore', 'ignore', 'inherit'] },
    );
  }
  const models = checkBudgets(modelsDir);
  const maps = checkTextures(texturesDir);
  const problems = [...models.problems, ...maps.problems];
  console.log([...models.report, ...maps.report].join('\n'));
  if (problems.length) {
    console.error('Model check failed:\n' + problems.join('\n'));
    process.exit(1);
  }
  console.log('All Blender models, animations and textures built and verified.');
}
