import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SECRETS, SECRET_BY_ID, createProfileDefaults, sanitizeSecrets, sanitizeSkins,
  discoverSecret, secretsFound, secretCount
} from '../js/secrets.js';

test('six secrets with icons and bilingual hint keys', () => {
  assert.equal(SECRETS.length, 6);
  assert.equal(new Set(SECRETS.map(s => s.id)).size, 6);
  assert.deepEqual(SECRETS.map(s => s.id), ['konami', 'gg', 'chaos', 'duck', 'monolith', 'captain']);
  for (const secret of SECRETS) {
    assert.equal(SECRET_BY_ID[secret.id], secret);
    assert.ok(secret.icon && secret.key && secret.hintKey);
  }
  assert.equal(SECRET_BY_ID.duck.skin, 'gold');
  assert.equal(SECRET_BY_ID.konami.skin, null);
  assert.equal(SECRET_BY_ID.captain.skin, null);
});

test('profile defaults and sanitizers', () => {
  assert.deepEqual(createProfileDefaults(), { secrets: [], skins: ['standard'] });
  assert.deepEqual(sanitizeSecrets(null), []);
  assert.deepEqual(sanitizeSecrets('nope'), []);
  assert.deepEqual(sanitizeSecrets(['duck', 'bogus', 'duck', 'gg']), ['duck', 'gg']);
  assert.deepEqual(sanitizeSkins(null), ['standard']);
  assert.deepEqual(sanitizeSkins(['gold', 'fake', 'gold']), ['standard', 'gold']);
  assert.deepEqual(sanitizeSkins(['crimson', 'standard']), ['crimson', 'standard']);
});

test('discoverSecret adds secrets and skins without duplicates', () => {
  const profile = createProfileDefaults();
  const duck = discoverSecret(profile, 'duck');
  assert.equal(duck.newly, true);
  assert.deepEqual(duck.secret.id, 'duck');
  assert.deepEqual(profile.secrets, ['duck']);
  assert.deepEqual(profile.skins, ['standard', 'gold']);
  const again = discoverSecret(profile, 'duck');
  assert.equal(again.newly, false);
  assert.equal(profile.secrets.length, 1);
  discoverSecret(profile, 'monolith');
  discoverSecret(profile, 'captain');
  discoverSecret(profile, 'nowhere');
  assert.equal(secretCount(profile), 3);
  assert.deepEqual(secretsFound(profile).map(s => s.id), ['duck', 'monolith', 'captain']);
  assert.equal(secretCount(null), 0);
});
