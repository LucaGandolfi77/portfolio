/* Size and sanity budgets for models/characters.json (phones are the target). */
import fs from 'node:fs';

export const BUDGET = {
  jsonBytes: 380 * 1024,
  trianglesPerCharacter: 1100,   // torso + 2 arms + 2 legs + gun
  maxHeight: 2.9,
  minHeight: 2.0,
};

export function decode(mesh, quant) {
  const pos = new Int16Array(Uint8Array.from(Buffer.from(mesh.pos, 'base64')).buffer);
  const col = Uint8Array.from(Buffer.from(mesh.col, 'base64'));
  const out = new Float32Array(pos.length);
  for (let i = 0; i < pos.length; i++) out[i] = pos[i] / quant;
  return { pos: out, col, vertexCount: mesh.count };
}

export function check(modelsUrl) {
  const file = new URL('characters.json', modelsUrl);
  const problems = [];
  const report = [];
  const bytes = fs.statSync(file).size;
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  report.push(`characters.json ${(bytes / 1024).toFixed(1)} KB`);
  if (bytes > BUDGET.jsonBytes) problems.push(`characters.json is ${bytes} bytes (budget ${BUDGET.jsonBytes})`);
  for (const variant of ['player', 'rusher', 'gunner', 'sniper', 'bare']) {
    let tris = 0;
    for (const m of ['torso_' + variant, 'armL', 'armR', 'leg', 'leg', 'gun']) tris += data.meshes[m].count / 3;
    report.push(`  ${variant}: ${tris} triangles`);
    if (tris > BUDGET.trianglesPerCharacter) problems.push(`${variant} has ${tris} triangles (budget ${BUDGET.trianglesPerCharacter})`);
  }
  return { problems, report, data };
}
