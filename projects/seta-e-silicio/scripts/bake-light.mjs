/**
 * Luce precalcolata di un capitolo: `npm run light` (o `-- alba --draft`).
 * Scrive la scena da src/world/lightscene.ts, la calcola in Cycles con
 * blender/bake_light.py e comprime il risultato in public/light/<id>-*.webp.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const dir = fileURLToPath(new URL('../', import.meta.url));
const args = process.argv.slice(2);
const flags = args.filter((a) => a.startsWith('--'));
const work = `${dir}blender/light`;
mkdirSync(work, { recursive: true });
mkdirSync(`${dir}public/light`, { recursive: true });

const bundle = `${work}/scene.mjs`;
await build({
  stdin: {
    contents: `export { CHAPTERS } from "./src/data/story"; export * from "./src/world/lightscene";`,
    resolveDir: dir
  },
  bundle: true, format: 'esm', platform: 'node', outfile: bundle, logLevel: 'warning'
});
const { CHAPTERS, BAKED, lightScene, lightKey } = await import(bundle);
rmSync(bundle);

const ids = args.filter((a) => !a.startsWith('--'));
for (const id of ids.length ? ids : BAKED) {
  const scene = lightScene(CHAPTERS.find((c) => c.id === id));
  writeFileSync(`${work}/${id}.json`, JSON.stringify(scene));
  if (!flags.includes('--mix')) {
    execFileSync(process.env.BLENDER || 'blender',
      ['-b', '--factory-startup', '--python-exit-code', '1', '--python', 'blender/bake_light.py', '--', id, ...flags],
      { cwd: dir, stdio: 'inherit' });
    writeFileSync(`${work}/${id}.key`, lightKey(scene));
  } else if (!existsSync(`${work}/${id}.key`) || readFileSync(`${work}/${id}.key`, 'utf8') !== lightKey(scene)) {
    throw new Error(`${id}: la scena è cambiata dopo l'ultimo calcolo, serve \`npm run light -- ${id}\` senza --mix`);
  }
  // il bilanciamento fra lampade e cielo si rifà senza ricalcolare: `-- <id> --mix`
  execFileSync(process.env.BLENDER || 'blender',
    ['-b', '--factory-startup', '--python-exit-code', '1', '--python', 'blender/mix_light.py', '--', id], { cwd: dir, stdio: 'inherit' });
  const meta = JSON.parse(readFileSync(`${work}/${id}-meta.json`, 'utf8'));
  for (const [name, quality] of [['ground', ['-q', '88', '-m', '6']], ['volume', ['-lossless', '-z', '9']]]) {
    const out = `public/light/${id}-${name}.webp`;
    execFileSync('cwebp', ['-quiet', ...quality, `${work}/${id}-${name}.png`, '-o', `${dir}${out}`]);
    console.log(`${out}: ${(statSync(`${dir}${out}`).size / 1024).toFixed(0)} kB`);
  }
  writeFileSync(`${dir}public/light/${id}.json`, `${JSON.stringify({ key: lightKey(scene), ...meta })}\n`);
}
