/* Phone budgets for Blender models, checked against assets/manifest.json and the files on disk. */
import fs from 'node:fs';

export const BUDGET = {
  shoes: { tris: 6000, bytes: 350_000 },
  crates: { tris: 5000, bytes: 300_000 },
};

/** Returns a list of problems (empty = fine). `assetsDir` is a URL or path ending in assets/. */
export function check(assetsDir, catalog) {
  const dir = new URL(assetsDir, import.meta.url);
  const problems = [];
  const manifest = JSON.parse(fs.readFileSync(new URL('manifest.json', dir), 'utf8'));
  const skus = new Set(catalog?.sneakers?.map((s) => s.sku));
  for (const [kind, limit] of Object.entries(BUDGET)) {
    for (const [id, e] of Object.entries(manifest[kind] ?? {})) {
      const file = new URL(e.file, dir);
      if (!fs.existsSync(file)) { problems.push(`${kind}/${id}: ${e.file} is listed but missing`); continue; }
      const bytes = fs.statSync(file).size;
      if (e.tris > limit.tris) problems.push(`${kind}/${id}: ${e.tris} triangles (budget ${limit.tris})`);
      if (bytes > limit.bytes) problems.push(`${kind}/${id}: ${bytes} bytes (budget ${limit.bytes})`);
      if (kind === 'shoes' && skus.size && !skus.has(id)) problems.push(`shoes/${id}: not a catalogue SKU`);
      if (kind === 'shoes' && e.file !== `models/shoes/${id}.glb`) problems.push(`shoes/${id}: file must be models/shoes/{sku}.glb`);
      const head = fs.readFileSync(file).subarray(0, 4).toString('latin1');
      if (head !== 'glTF') problems.push(`${kind}/${id}: not a binary glTF`);
    }
  }
  return problems;
}
