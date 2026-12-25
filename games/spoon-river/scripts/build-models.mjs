#!/usr/bin/env node
/* Builds all Blender 3D models & animations for Spoon River: Voices on the Hill,
 * then inspects the exported GLB headers to verify animations, root meshes, and budgets.
 *   node games/spoon-river/scripts/build-models.mjs
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const dir = fileURLToPath(root);
const modelsDir = path.join(dir, 'models');
const blender = process.env.BLENDER || 'blender';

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
  'walker.glb': { maxKB: 820, clips: ['idle', 'walk', 'read', 'bow', 'sit'], minSkins: 1 },
  'sexton.glb': { maxKB: 200, clips: ['idle', 'talk'], minSkins: 1 },
  'widow.glb': { maxKB: 200, clips: ['idle', 'talk'], minSkins: 1 },
  'boy.glb': { maxKB: 200, clips: ['idle', 'talk'], minSkins: 1 },
  'spirit.glb': { maxKB: 120, clips: ['hover', 'rise'], minSkins: 1 },
  'raven.glb': { maxKB: 120, clips: ['idle', 'caw'], minSkins: 1 },
  'tombs.glb': {
    maxKB: 650,
    roots: [
      'hill_arch', 'headstone_arch', 'headstone_gothic', 'obelisk',
      'urn_weed', 'unmarked_stone', 'boat_monument', 'angel_pedestal',
      'fiddle_stone', 'poet_pedestal', 'celtic_cross_stone', 'open_book_stone',
    ],
  },
  'props.glb': {
    maxKB: 750,
    roots: [
      'autumn_oak', 'pine_tree', 'weeping_willow', 'cypress',
      'lantern_post', 'iron_fence', 'stone_bench', 'chisel_bench',
      'wild_weeds', 'candle_offering',
      'stone_fountain', 'hillside_chapel', 'sundial', 'weeping_angel_statue',
      'mausoleum', 'celtic_cross_landmark', 'gazebo', 'stone_bridge',
    ],
  },
};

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
  for (const script of ['build_walker.py', 'build_characters.py', 'build_villagers.py', 'build_cemetery.py']) {
    console.log(`Running Blender: ${script}...`);
    execFileSync(
      blender,
      ['-b', '--factory-startup', '--python-exit-code', '1', '-P', path.join(dir, 'blender', script), '--', modelsDir],
      { stdio: ['ignore', 'ignore', 'inherit'] },
    );
  }
  const { problems, report } = checkBudgets(modelsDir);
  console.log(report.join('\n'));
  if (problems.length) {
    console.error('Model check failed:\n' + problems.join('\n'));
    process.exit(1);
  }
  console.log('All Blender models & animations built and verified.');
}
