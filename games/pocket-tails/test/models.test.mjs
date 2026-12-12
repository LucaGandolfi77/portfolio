import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { checkPet, ROOT } from '../scripts/check-models.mjs';
for (const s of ['dog', 'cat']) {
  test(`model ${s}.glb meets the contract and budget (skipped if not built)`, { skip: !existsSync(join(ROOT, 'models', s + '.glb')) }, () => {
    const r = checkPet(s); assert.deepEqual(r.errs, []);
  });
}
