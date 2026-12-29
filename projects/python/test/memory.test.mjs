import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Core = require('../js/core.js');
const Memory = require('../js/memory.js');

test('validateFile accepts text and base64 within limits', () => {
  const text = Memory.validateFile({ path: './notes/a.txt', encoding: 'utf8', data: 'ciao' });
  assert.equal(text.ok, true);
  assert.equal(text.file.path, 'notes/a.txt');
  assert.equal(text.file.size, 4);
  const bin = Memory.validateFile({ path: 'pic.bin', encoding: 'base64', data: 'AAEC' });
  assert.equal(bin.ok, true);
  assert.equal(bin.file.size, 3);
});

test('validateFile rejects traversal, invalid base64 and oversized files', () => {
  assert.equal(Memory.validateFile({ path: '../x.txt', encoding: 'utf8', data: 'x' }).ok, false);
  assert.equal(Memory.validateFile({ path: 'a.txt', encoding: 'base64', data: '***' }).ok, false);
  assert.equal(Memory.validateFile({ path: 'a.txt', encoding: 'utf8', data: 'x'.repeat(Memory.MAX_FILE_BYTES + 1) }).ok, false);
  assert.equal(Memory.validateFile(null).ok, false);
});

test('validateFiles deduplicates paths and enforces total budget', () => {
  const a = Memory.validateFiles([
    { path: 'a.txt', encoding: 'utf8', data: 'one' },
    { path: './a.txt', encoding: 'utf8', data: 'two' }
  ]);
  assert.equal(a.ok, true);
  assert.equal(a.files.length, 1);
  assert.equal(a.files[0].data, 'one');

  const big = 'x'.repeat(Memory.MAX_FILE_BYTES);
  const tooMany = [];
  for (let i = 0; i < 11; i += 1) tooMany.push({ path: `f${i}.txt`, encoding: 'utf8', data: big });
  const over = Memory.validateFiles(tooMany);
  assert.equal(over.ok, false);
  assert.ok(over.errors.some((e) => e.error === 'memory-full'));
});

test('fileFromText and fileText round-trip; binary files have no text', () => {
  const file = Memory.fileFromText('main.py', 'print("ok")');
  assert.equal(Memory.fileText(file), 'print("ok")');
  assert.equal(Memory.fileText({ encoding: 'base64', data: 'AA==' }), '');
  assert.throws(() => Memory.fileFromText('../bad.py', 'x'));
});

test('validateSnippet fills defaults and rejects huge code', () => {
  const sn = Memory.validateSnippet({ title: '  ', code: 'print(1)' }, 'fallback');
  assert.equal(sn.id, 'fallback');
  assert.equal(sn.title, 'Snippet');
  assert.equal(sn.code, 'print(1)');
  assert.equal(Memory.validateSnippet({ title: 'x', code: 'x'.repeat(Memory.MAX_SNIPPET_BYTES + 1) }), null);
});

test('cleanHistory deduplicates consecutive items and limits length', () => {
  assert.deepEqual(Memory.cleanHistory(['a', 'a', 'b', '', 5, 'a']), ['a', 'b', 'a']);
  const many = Array.from({ length: 260 }, (_, i) => `cmd-${i}`);
  const clean = Memory.cleanHistory(many);
  assert.equal(clean.length, Memory.MAX_HISTORY);
  assert.equal(clean[clean.length - 1], 'cmd-259');
});

test('cleanPackages dedupes normalized names and drops invalid specs', () => {
  const out = Memory.cleanPackages(['numpy', 'typing_extensions>=4.0', 'typing-extensions==4.1', 'bad;rm -rf', 'pandas==2.0']);
  assert.deepEqual(out, ['numpy', 'typing_extensions>=4.0', 'pandas==2.0']);
});

test('export payload round-trips through validation', () => {
  const payload = Memory.createExportPayload({
    files: [Memory.fileFromText('main.py', 'print("hi")')],
    snippets: [{ id: 's1', title: 'Hello', note: 'demo', code: 'print(1)' }],
    history: ['print(1)', 'print(1)', 'pip list'],
    packages: ['numpy', 'numpy', 'rich==13.0'],
    settings: { selectedFile: 'main.py', mobileView: 'console', examplesSeeded: true, workspaceSeeded: true }
  });
  assert.equal(payload.schema, Memory.EXPORT_SCHEMA);
  assert.equal(payload.packages.length, 2);
  const checked = Memory.validateImportPayload(payload);
  assert.equal(checked.ok, true);
  assert.equal(checked.data.files[0].path, 'main.py');
  assert.equal(checked.data.snippets[0].title, 'Hello');
  assert.equal(checked.data.history.length, 2);
  assert.equal(checked.data.settings.mobileView, 'console');
});

test('validateImportPayload rejects wrong schema and unsafe content', () => {
  assert.equal(Memory.validateImportPayload(null).ok, false);
  assert.equal(Memory.validateImportPayload({ schema: 'other', files: [] }).ok, false);
  const bad = Memory.validateImportPayload({
    schema: Memory.EXPORT_SCHEMA,
    files: [{ path: '../../etc/passwd', encoding: 'utf8', data: 'x' }],
    snippets: []
  });
  assert.equal(bad.ok, false);
  assert.ok(bad.errors.some((e) => e.startsWith('invalid-path')));
});

test('validateImportPayload repairs duplicate snippet ids', () => {
  const out = Memory.validateImportPayload({
    schema: Memory.EXPORT_SCHEMA,
    files: [],
    snippets: [
      { id: 'same', title: 'A', code: 'a' },
      { id: 'same', title: 'B', code: 'b' }
    ]
  });
  assert.equal(out.ok, true);
  assert.equal(out.data.snippets.length, 2);
  assert.notEqual(out.data.snippets[0].id, out.data.snippets[1].id);
});

test('settings are sanitized and defaults preserved', () => {
  const settings = Memory.cleanSettings({ selectedFile: '../bad.py', mobileView: 'console', extra: true });
  assert.equal(settings.selectedFile, 'main.py');
  assert.equal(settings.mobileView, 'console');
  assert.equal(settings.examplesSeeded, false);
  assert.equal('extra' in settings, false);
});
