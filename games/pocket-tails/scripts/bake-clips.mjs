// Bakes the animation clips (defined once in js/procpet.js) into blender/clips.json so the Blender rig plays exactly the same poses.
// Usage: node scripts/bake-clips.mjs
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
globalThis.document = { createElement: () => ({ getContext: () => ({}) }) };
const { evalClip, J, SPEC, PARENT, CLIP_META, PERIOD } = await import('../js/procpet.js');
const FPS = 30, out = { joints: J, parent: PARENT, fps: FPS, species: {} };
for (const species of ['dog', 'cat']) {
  out.species[species] = { pivot: SPEC[species].pivot, spec: SPEC[species], clips: {} };
  for (const [name, meta] of Object.entries(CLIP_META)) {
    const loop = !!meta.loop, dur = loop ? PERIOD[name] : (meta.dur || 1);
    const n = Math.max(2, Math.round(dur * FPS)), frames = [];
    for (let i = 0; i <= (loop ? n - 1 : n); i++) {
      const u = loop ? (i / n) * dur : i / n, tt = loop ? u : (i / n) * dur;
      const P = new Float32Array(J.length * 3 + 3);
      evalClip(name, u, tt, P, species, 0);
      frames.push(Array.from(P, (v) => Math.round(v * 10000) / 10000));
    }
    out.species[species].clips[name] = { loop, hold: !!meta.hold, frames };
  }
}
const file = join(dirname(fileURLToPath(import.meta.url)), '..', 'blender', 'clips.json');
writeFileSync(file, JSON.stringify(out));
console.log('baked', Object.keys(out.species.dog.clips).length, 'clips x 2 species ->', file);
