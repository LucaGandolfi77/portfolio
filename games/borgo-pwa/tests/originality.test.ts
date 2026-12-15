import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = new URL('..', import.meta.url).pathname;
const forbidden = ['locorotondo', 'roundvalley', 'donnygiac'];

function collect(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      collect(full, out);
    } else if (/\.(ts|css|html|js|webmanifest|svg)$/.test(name)) {
      out.push(full);
    }
  }
  return out;
}

const files = [
  ...collect(join(root, 'src')),
  ...collect(join(root, 'public')),
  join(root, 'index.html')
];

describe('originality guard', () => {
  it('never mentions the reference project', () => {
    for (const file of files) {
      const text = readFileSync(file, 'utf8').toLowerCase();
      for (const word of forbidden) {
        expect(text.includes(word), `${file} mentions ${word}`).toBe(false);
      }
    }
  });

  it('credits the OpenStreetMap-derived Fidenza database', () => {
    const database = JSON.parse(readFileSync(join(root, 'src/data/fidenza.json'), 'utf8')) as {
      meta?: { attribution?: string; license?: string; source?: string };
      buildings?: unknown[];
    };
    expect(database.meta?.attribution).toContain('OpenStreetMap');
    expect(database.meta?.license).toBe('ODbL-1.0');
    expect(database.meta?.source).toContain('Overpass');
    expect(database.buildings?.length ?? 0).toBeGreaterThan(700);
    const credits = readFileSync(join(root, 'README.md'), 'utf8');
    expect(credits).toContain('OpenStreetMap');
    expect(credits).toContain('ODbL');
  });

  it('loads nothing from the network', () => {
    for (const file of files) {
      const text = readFileSync(file, 'utf8');
      expect(
        /(?:src|href)\s*=\s*["']https?:\/\//i.test(text),
        `${file} loads a remote asset`
      ).toBe(false);
      expect(/url\(\s*["']?https?:\/\//i.test(text), `${file} has a remote CSS url`).toBe(false);
    }
  });

  it('ships only locally generated Blender glb models inside public/models', () => {
    const modelsDir = join(root, 'public/models');
    const modelFiles = readdirSync(modelsDir).filter(file => file.endsWith('.glb'));
    expect(modelFiles.sort()).toEqual([
      'bar_dehors.glb', 'campanile_duomo.glb', 'character-hair.glb', 'donnino-journey.glb', 'donnino-miracle.glb', 'duomo.glb', 'fidenza-cattedrale-low.glb', 'fidenza-cattedrale.glb', 'fuori-onda.glb', 'gran_madre.glb',
      'hero_props.glb', 'interiors.glb', 'obelisco_garibaldi.glb', 'palazzo_comunale.glb',
      'porta_sandonnino.glb', 'san-donnino-rides.glb', 'san_pietro.glb',
      'stazione_fidenza.glb', 'teatro_magnani.glb', 'transport-collection.glb', 'village.glb'
    ].sort());
    const periods = readdirSync(join(modelsDir, 'history')).sort();
    expect(periods).toEqual(['bronze','donnino','eighties','fifties','future','iron','medieval','nineties','ottocento','roman','seventies'].map(e=>e+'.glb').sort());
    for (const file of modelFiles) {
      expect(file.endsWith('.glb'), `${file} is not a .glb model`).toBe(true);
    }
    const assets = collect(join(root, 'public'));
    expect(assets.some((file) => /\.(png|jpe?g|webp|mp3|ogg|wav)$/i.test(file))).toBe(false);
  });
});
