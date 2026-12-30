import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Core = require('../js/core.js');

test('splitArgs handles quotes and whitespace', () => {
  assert.deepEqual(Core.splitArgs('install "my package" numpy==2.0'), ['install', 'my package', 'numpy==2.0']);
  assert.deepEqual(Core.splitArgs("  a  'b c'  "), ['a', 'b c']);
});

test('parsePkgSpec normalizes version specifiers', () => {
  assert.deepEqual(Core.parsePkgSpec('requests >= 2.31'), { name: 'requests', spec: 'requests>=2.31' });
  assert.deepEqual(Core.parsePkgSpec('numpy'), { name: 'numpy', spec: 'numpy' });
});

test('planInstall ignores flags and keeps specs', () => {
  const plan = Core.planInstall(['-q', 'numpy==2.0', '--upgrade', 'pandas']);
  assert.equal(plan.quiet, true);
  assert.deepEqual(plan.specs.map((p) => p.spec), ['numpy==2.0', 'pandas']);
});

test('planUninstall strips -y and flags', () => {
  assert.deepEqual(Core.planUninstall(['-y', 'numpy', '--quiet', 'pandas==1.0']), ['numpy', 'pandas']);
});

test('classifyLine recognizes pip, aliases and answers', () => {
  assert.deepEqual(Core.classifyLine('pip install rich'), { kind: 'pip', args: ['install', 'rich'] });
  assert.deepEqual(Core.classifyLine('%pip list'), { kind: 'pip', args: ['list'] });
  assert.deepEqual(Core.classifyLine('pip'), { kind: 'pip', args: [] });
  assert.deepEqual(Core.classifyLine('python -V'), { kind: 'pythoninfo' });
  assert.deepEqual(Core.classifyLine('help'), { kind: 'help' });
  assert.deepEqual(Core.classifyLine('clear'), { kind: 'clear' });
  assert.deepEqual(Core.classifyLine('restore', true), { kind: 'answer', word: 'restore' });
  assert.deepEqual(Core.classifyLine('restore', false), { kind: 'python' });
  assert.deepEqual(Core.classifyLine('print(1)'), { kind: 'python' });
});

test('OpenCode commands are classified with platform awareness', () => {
  assert.deepEqual(Core.classifyOpenCode('curl -fsSL https://opencode.ai/install | bash'), { method: 'curl', exact: true });
  assert.deepEqual(Core.classifyOpenCode('npm install -g opencode-ai'), { method: 'npm', exact: true });
  assert.deepEqual(Core.classifyOpenCode('brew install anomalyco/tap/opencode'), { method: 'brew', exact: true });
  assert.deepEqual(Core.classifyOpenCode('opencode'), { method: 'info', exact: false });
  assert.equal(Core.classifyLine('npm install -g opencode-ai').kind, 'opencode');
  assert.equal(Core.detectPlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)'), 'macos');
  assert.equal(Core.detectPlatform('Mozilla/5.0 (X11; Linux x86_64)'), 'linux');
  assert.equal(Core.detectPlatform('Mozilla/5.0 (Windows NT 10.0; Win64; x64)'), 'windows');
});

test('normalizeName unifies dashes and underscores', () => {
  assert.equal(Core.normalizeName(' typing_extensions '), 'typing-extensions');
});

test('normalizeWorkspacePath accepts safe nested paths only', () => {
  assert.equal(Core.normalizeWorkspacePath('main.py'), 'main.py');
  assert.equal(Core.normalizeWorkspacePath('./notes/todo.txt'), 'notes/todo.txt');
  assert.equal(Core.normalizeWorkspacePath('/workspace/data/a.csv'), 'data/a.csv');
  assert.equal(Core.normalizeWorkspacePath('notes\\a.txt'), 'notes/a.txt');
  assert.equal(Core.normalizeWorkspacePath('../escape.py'), null);
  assert.equal(Core.normalizeWorkspacePath('a/../../b.py'), null);
  assert.equal(Core.normalizeWorkspacePath('/etc/passwd'), 'etc/passwd');
  assert.equal(Core.normalizeWorkspacePath('a//b.txt'), 'a/b.txt');
  assert.equal(Core.normalizeWorkspacePath('bad\u0000name'), null);
  assert.equal(Core.normalizeWorkspacePath('bad:name.txt'), null);
  assert.equal(Core.normalizeWorkspacePath(''), null);
  assert.equal(Core.normalizeWorkspacePath('/workspace'), null);
});

test('formatBytes is localized-friendly', () => {
  assert.equal(Core.formatBytes(512), '512 B');
  assert.equal(Core.formatBytes(2048), '2.0 KB');
  assert.equal(Core.formatBytes(2 * 1024 * 1024), '2.0 MB');
});
