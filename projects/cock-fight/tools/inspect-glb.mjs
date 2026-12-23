/* Prints meshes, triangles, skins and animation clips of GLB files. node tools/inspect-glb.mjs models/*.glb */
import { createRequire } from 'node:module';
const require = createRequire('/Users/lgandolfi/Desktop/AI/Github/portfolio/games/aetherstorm-dominion/package.json');
const { NodeIO } = require('@gltf-transform/core');
const { ALL_EXTENSIONS } = require('@gltf-transform/extensions');
const { MeshoptDecoder } = require('meshoptimizer');
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
for (const file of process.argv.slice(2)) {
  const doc = await io.read(file); const root = doc.getRoot();
  let tris = 0; for (const m of root.listMeshes()) for (const p of m.listPrimitives()) { const i = p.getIndices(); tris += (i ? i.getCount() : p.getAttribute('POSITION').getCount()) / 3; }
  const anims = root.listAnimations().map((a) => { let d = 0; for (const s of a.listSamplers()) d = Math.max(d, s.getInput().getMax([])[0]); return `${a.getName()}(${d.toFixed(2)}s,${a.listChannels().length}ch)`; });
  console.log(file, { meshes: root.listMeshes().length, tris, skins: root.listSkins().length, joints: root.listSkins()[0]?.listJoints().map((j) => j.getName()).join(','), materials: root.listMaterials().length, anims: anims.join(' ') });
}
