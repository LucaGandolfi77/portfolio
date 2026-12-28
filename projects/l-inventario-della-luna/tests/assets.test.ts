import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ENVIRONMENT_MODELS, MODEL_NAMES } from '../src/scene/ModelLoader';
import { ENVIRONMENTS } from '../src/data/types';

const root = path.resolve(__dirname, '..');
const modelFile = (name: string) => path.join(root, 'public/assets/models', `${name}.glb`);

describe('asset Blender', () => {
  it('tutti i modelli GLB referenziati esistono e non sono vuoti', () => {
    for (const name of MODEL_NAMES) {
      const file = modelFile(name);
      expect(existsSync(file), `manca ${name}.glb`).toBe(true);
      expect(statSync(file).size).toBeGreaterThan(1000);
    }
  });

  it('i modelli sono compressi con EXT_meshopt_compression e restano leggeri', () => {
    let total = 0;
    for (const name of MODEL_NAMES) {
      const buffer = readFileSync(modelFile(name));
      total += buffer.byteLength;
      expect(buffer.includes('EXT_meshopt_compression'), `${name} non è meshopt`).toBe(true);
    }
    // 1.6.0: modelli scolpiti della 1.5, 29,7 MB prima della compressione
    // (senza perdite) e 15,7 MB dopo; caricati per atto. Budget massimo 17 MB.
    expect(total).toBeLessThan(17 * 1024 * 1024);
  });

  it('ogni ambiente dichiara i modelli che gli servono (tutti esistenti)', () => {
    const known = new Set(MODEL_NAMES);
    for (const kind of ENVIRONMENTS) {
      const list = ENVIRONMENT_MODELS[kind];
      expect(list.length, kind).toBeGreaterThan(3);
      for (const name of list) {
        expect(known.has(name), `${kind}: ${name}`).toBe(true);
      }
    }
  });

  it('ogni ambiente carica tutti i modelli che usa il suo codice', () => {
    const files: Record<string, string> = {
      valley: 'Valley', ascent: 'Ascent', archive: 'Archive', shore: 'Shore',
      sea: 'Sea', carnival: 'Carnival', dawn: 'Dawn',
    };
    const read = (rel: string) => readFileSync(path.join(root, rel), 'utf8');
    for (const kind of ENVIRONMENTS) {
      let source = read(`src/environments/${files[kind]}.ts`);
      // effetti che clonano modelli per conto dell'ambiente
      for (const vfx of readdirSync(path.join(root, 'src/vfx'))) {
        const cls = vfx.replace(/\.ts$/, '');
        if (new RegExp(`new ${cls}\\(`).test(source)) source += read(`src/vfx/${vfx}`);
      }
      const used = MODEL_NAMES.filter((name) => source.includes(`'${name}'`));
      for (const name of used) {
        expect(ENVIRONMENT_MODELS[kind], `${kind} usa ${name}`).toContain(name);
      }
    }
  });

  it('gli script Blender sono presenti e versionati nel progetto', () => {
    for (const script of [
      'common.py',
      'build_characters.py',
      'build_props.py',
      'build_environments.py',
    ]) {
      expect(existsSync(path.join(root, 'blender', script)), `manca blender/${script}`).toBe(true);
    }
  });
});

describe('asset PWA e social', () => {
  it('manifest, icone, screenshot e poster Open Graph sono presenti', () => {
    const manifest = JSON.parse(
      readFileSync(path.join(root, 'public/manifest.webmanifest'), 'utf8'),
    ) as {
      name: string;
      display: string;
      icons: Array<{ src: string; sizes: string; purpose?: string }>;
      screenshots: Array<{ src: string; sizes: string }>;
      shortcuts: Array<{ url: string }>;
    };
    expect(manifest.display).toBe('standalone');
    expect(manifest.icons.some((icon) => icon.sizes === '512x512' && icon.purpose === 'maskable')).toBe(true);
    expect(manifest.screenshots).toHaveLength(2);
    expect(manifest.shortcuts.length).toBeGreaterThanOrEqual(1);
    for (const icon of manifest.icons) {
      expect(existsSync(path.join(root, 'public', icon.src)), icon.src).toBe(true);
    }
    for (const shot of manifest.screenshots) {
      expect(existsSync(path.join(root, 'public', shot.src)), shot.src).toBe(true);
    }
    expect(existsSync(path.join(root, 'public/og-poster.jpg'))).toBe(true);
    expect(statSync(path.join(root, 'public/og-poster.jpg')).size).toBeGreaterThan(20_000);
  });

  it('la galleria ha 8 still WebP e i sottotitoli SRT IT/EN esistono', () => {
    const stills = readdirSync(path.join(root, 'public/stills')).filter((f) => f.endsWith('.webp'));
    expect(stills).toHaveLength(8);
    for (const still of stills) {
      expect(statSync(path.join(root, 'public/stills', still)).size).toBeGreaterThan(10_000);
    }
    expect(existsSync(path.join(root, 'public/assets/captions.it.srt'))).toBe(true);
    expect(existsSync(path.join(root, 'public/assets/captions.en.srt'))).toBe(true);
  });
});
