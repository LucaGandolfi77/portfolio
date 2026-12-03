import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { cleanup, makeFixture, read, runScript } from './fixture.mjs';

function versionOf(root) {
  return read(root, 'projects/fixture-project/version.json').version;
}

test('set-version rejects invalid SemVer and unknown ids', () => {
  const root = makeFixture();
  try {
    const invalid = runScript(root, 'set-version.js', ['--id', 'fixture-project', '--version', '1.2']);
    assert.equal(invalid.status, 2);
    assert.match(invalid.stderr, /Invalid SemVer/);

    const missing = runScript(root, 'set-version.js', ['--id', 'missing-item', '--version', '0.2.0']);
    assert.equal(missing.status, 1);
    assert.match(missing.stderr, /Unknown item id/);
  } finally {
    cleanup(root);
  }
});

test('set-version refuses equal versions and downgrades without flags', () => {
  const root = makeFixture();
  try {
    const equal = runScript(root, 'set-version.js', ['--id', 'fixture-project', '--version', '0.1.0']);
    assert.equal(equal.status, 1);
    assert.match(equal.stderr, /already 0\.1\.0/);

    const downgrade = runScript(root, 'set-version.js', ['--id', 'fixture-project', '--version', '0.0.9']);
    assert.equal(downgrade.status, 1);
    assert.match(downgrade.stderr, /Refusing downgrade/);
  } finally {
    cleanup(root);
  }
});

test('set-version --dry-run does not write anything', () => {
  const root = makeFixture();
  try {
    const before = fs.readFileSync(path.join(root, 'projects/fixture-project/version.json'), 'utf8');
    const result = runScript(root, 'set-version.js', ['--id', 'fixture-project', '--version', '0.2.0', '--dry-run']);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /would set fixture-project: 0\.1\.0 -> 0\.2\.0/);
    assert.equal(fs.readFileSync(path.join(root, 'projects/fixture-project/version.json'), 'utf8'), before);
    assert.equal(fs.existsSync(path.join(root, 'data/catalog.json')), false);
  } finally {
    cleanup(root);
  }
});

test('set-version updates source, README, CHANGELOG, service worker and catalog', () => {
  const root = makeFixture();
  try {
    const configDir = path.join(root, 'projects/fixture-project/src');
    fs.mkdirSync(configDir, { recursive: true });
    fs.writeFileSync(path.join(configDir, 'config.js'), "export const VERSION = '0.1.0';\n");
    const result = runScript(root, 'set-version.js', ['--id', 'fixture-project', '--version', '0.2.0']);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(versionOf(root), '0.2.0');
    assert.match(fs.readFileSync(path.join(configDir, 'config.js'), 'utf8'), /export const VERSION = '0\.2\.0';/);
    assert.match(fs.readFileSync(path.join(root, 'projects/fixture-project/README.md'), 'utf8'), /`0\.2\.0`/);
    const changelog = fs.readFileSync(path.join(root, 'projects/fixture-project/CHANGELOG.md'), 'utf8');
    assert.match(changelog, /## \[0\.2\.0\] - /);
    const sw = fs.readFileSync(path.join(root, 'projects/fixture-project/sw.js'), 'utf8');
    assert.match(sw, /__VERSIONED_APP_VERSION = "0\.2\.0"/);
    assert.match(sw, /__BUILD_ID__/);
    assert.equal(read(root, 'data/catalog.json').items[0].version, '0.2.0');
    assert.match(result.stdout, /git tag -a "fixture-project\/v0\.2\.0"/);
  } finally {
    cleanup(root);
  }
});

test('set-version allows an explicit downgrade', () => {
  const root = makeFixture();
  try {
    const result = runScript(root, 'set-version.js', ['--id', 'fixture-project', '--version', '0.0.9', '--allow-downgrade']);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(versionOf(root), '0.0.9');
  } finally {
    cleanup(root);
  }
});
