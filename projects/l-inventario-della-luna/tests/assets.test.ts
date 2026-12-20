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
    // Prima della compressione: 14,55 MB. Budget massimo 8 MB.
    expect(total).toBeLessThan(8 * 1024 * 1024);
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
