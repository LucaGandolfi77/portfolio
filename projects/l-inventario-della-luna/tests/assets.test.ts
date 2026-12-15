import { existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { MODEL_NAMES } from '../src/scene/ModelLoader';

const root = path.resolve(__dirname, '..');

describe('asset Blender', () => {
  it('tutti i modelli GLB referenziati esistono e non sono vuoti', () => {
    for (const name of MODEL_NAMES) {
      const file = path.join(root, 'public/assets/models', `${name}.glb`);
      expect(existsSync(file), `manca ${name}.glb`).toBe(true);
      expect(statSync(file).size).toBeGreaterThan(1000);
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
