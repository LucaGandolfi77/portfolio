import test from 'node:test';
import assert from 'node:assert/strict';
import { compare, increment, isPrerelease, isValid, parse } from '../lib/semver.mjs';

test('valid SemVer values', () => {
  for (const value of ['0.1.0', '0.5.2', '1.0.0', '0.4.0-alpha.1', '0.9.0-rc.1', '2.0.0+build.7']) {
    assert.equal(isValid(value), true, value);
  }
});

test('invalid SemVer values', () => {
  for (const value of ['1', '1.2', 'v1.2.3', '01.2.3', '1.2.3-', '1.2.3.4', '']) {
    assert.equal(isValid(value), false, value);
  }
});

test('prerelease detection and ordering', () => {
  assert.equal(isPrerelease('0.4.0-alpha.1'), true);
  assert.equal(isPrerelease('0.4.0'), false);
  assert.equal(compare('0.1.0', '0.1.1'), -1);
  assert.equal(compare('0.2.0', '0.1.9'), 1);
  assert.equal(compare('0.1.0-alpha.1', '0.1.0'), -1);
  assert.equal(compare('0.1.0-alpha.2', '0.1.0-alpha.1'), 1);
  assert.equal(compare('0.1.0-rc.1', '0.1.0-beta.2'), 1);
});

test('increments patch, minor and prerelease', () => {
  assert.equal(increment('0.1.0', 'patch'), '0.1.1');
  assert.equal(increment('0.1.9', 'minor'), '0.2.0');
  assert.equal(increment('0.9.0', 'major'), '1.0.0');
  assert.equal(increment('0.4.0-alpha.1', 'prerelease'), '0.4.0-alpha.2');
  assert.equal(increment('0.4.0', 'prerelease'), '0.4.0-rc.1');
});

test('parse exposes numeric components', () => {
  assert.deepEqual(parse('1.2.3-beta.4+sha.1'), {
    major: 1, minor: 2, patch: 3,
    prerelease: ['beta', '4'],
    build: ['sha', '1'],
    raw: '1.2.3-beta.4+sha.1',
  });
});
