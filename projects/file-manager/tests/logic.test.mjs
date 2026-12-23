// Unit tests for the pure modules. Run: node --test projects/file-manager/tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import fsNode from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { uniqueName, validateName, sanitizeName, extOf, kindOf, sortNodes, fmtBytes, escapeHtml } from '../js/names.js';
import { makeZip, readZip, crc32Update } from '../js/zip.js';
import { renderMarkdown } from '../js/markdown.js';
import { parseCsv } from '../js/csv.js';
import { planLegacy } from '../js/migrate.js';
import { STRINGS } from '../js/i18n.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));

test('uniqueName keeps both on collisions, case-insensitively', () => {
  const taken = new Set(['report.pdf', 'report 2.pdf', 'notes']);
  assert.equal(uniqueName('Report.pdf', taken), 'Report 3.pdf');
  assert.equal(uniqueName('notes', taken), 'notes 2');
  assert.equal(uniqueName('fresh.txt', taken), 'fresh.txt');
  assert.equal(uniqueName('report 2.pdf', taken), 'report 3.pdf');
  assert.equal(uniqueName('.env', new Set(['.env'])), '.env 2');
});

test('validateName and sanitizeName', () => {
  assert.equal(validateName(''), 'err.nameEmpty');
  assert.equal(validateName('a/b'), 'err.nameChars');
  assert.equal(validateName('..'), 'err.nameChars');
  assert.equal(validateName('x'.repeat(201)), 'err.nameLong');
  assert.equal(validateName('ok name.txt'), '');
  assert.equal(sanitizeName('a/b\\c'), 'a_b_c');
  assert.equal(sanitizeName('  '), 'untitled');
});

test('extOf and kindOf', () => {
  assert.equal(extOf('a.TAR.GZ'), 'gz');
  assert.equal(extOf('.gitignore'), '');
  assert.equal(extOf('README'), '');
  assert.equal(kindOf('x.md'), 'markdown');
  assert.equal(kindOf('x.CSV'), 'csv');
  assert.equal(kindOf('Makefile'), 'code');
  assert.equal(kindOf('song.m4a'), 'audio');
  assert.equal(kindOf('a.zip'), 'archive');
  assert.equal(kindOf('a.bin'), 'file');
  assert.equal(kindOf('any', true), 'folder');
});

test('sortNodes: folders first, natural order, direction', () => {
  const ns = [
    { name: 'file 10.txt', kind: 'file', size: 5, mtime: 3 },
    { name: 'file 2.txt', kind: 'file', size: 50, mtime: 1 },
    { name: 'zeta', kind: 'dir', mtime: 2 },
  ];
  assert.deepEqual(sortNodes(ns).map((n) => n.name), ['zeta', 'file 2.txt', 'file 10.txt']);
  assert.deepEqual(sortNodes(ns, 'size', -1).map((n) => n.name), ['zeta', 'file 2.txt', 'file 10.txt']);
  assert.deepEqual(sortNodes(ns, 'date', 1).map((n) => n.name), ['zeta', 'file 2.txt', 'file 10.txt']);
  assert.equal(fmtBytes(1536, 'en'), '1.5 KB');
});

test('crc32 matches the reference value', () => {
  assert.equal(crc32Update(0, new TextEncoder().encode('123456789')), 0xcbf43926);
});

test('zip round trip with folders, UTF-8 names and binary data', async () => {
  const bin = new Uint8Array(70000).map((_, i) => (i * 31) & 255);
  const z = await makeZip([
    { path: 'docs/ciao è.txt', blob: new Blob(['ciao mondo']), mtime: Date.UTC(2024, 4, 6, 10, 20, 30) },
    { path: 'docs/empty', dir: true },
    { path: 'img/data.bin', blob: new Blob([bin]) },
  ]);
  const entries = await readZip(z);
  assert.deepEqual(entries.map((e) => e.path), ['docs/ciao è.txt', 'docs/empty/', 'img/data.bin']);
  assert.equal(await (await entries[0].read()).text(), 'ciao mondo');
  const back = new Uint8Array(await (await entries[2].read()).arrayBuffer());
  assert.equal(back.length, bin.length);
  assert.ok(back.every((v, i) => v === bin[i]));
  assert.ok(entries[1].dir);
});

test('zip reader handles DEFLATE entries', async () => {
  // Build a one-entry archive with a deflated body by hand.
  const text = 'hello hello hello hello deflate';
  const raw = new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
  const name = new TextEncoder().encode('d.txt');
  const crc = crc32Update(0, new TextEncoder().encode(text));
  const lh = new DataView(new ArrayBuffer(30));
  lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(8, 8, true);
  lh.setUint32(14, crc, true); lh.setUint32(18, raw.length, true); lh.setUint32(22, text.length, true); lh.setUint16(26, name.length, true);
  const cd = new DataView(new ArrayBuffer(46));
  cd.setUint32(0, 0x02014b50, true); cd.setUint16(10, 8, true); cd.setUint32(16, crc, true);
  cd.setUint32(20, raw.length, true); cd.setUint32(24, text.length, true); cd.setUint16(28, name.length, true); cd.setUint32(42, 0, true);
  const off = 30 + name.length + raw.length;
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, 1, true); end.setUint16(10, 1, true);
  end.setUint32(12, 46 + name.length, true); end.setUint32(16, off, true);
  const blob = new Blob([lh.buffer, name, raw, cd.buffer, name, end.buffer]);
  const [e] = await readZip(blob);
  assert.equal(await (await e.read()).text(), text);
});

test('readZip rejects non-zip data', async () => {
  await assert.rejects(readZip(new Blob(['not a zip at all'])), (e) => e.code === 'zip-invalid');
});

test('markdown escapes raw HTML and unsafe links', () => {
  const html = renderMarkdown('# Hi <script>alert(1)</script>\n\n<img src=x onerror=alert(1)>\n\n[x](javascript:alert(1)) [ok](https://a.example/?q=1&b=2)');
  assert.ok(!/<script/i.test(html));
  assert.ok(!/<img/i.test(html));
  assert.ok(!/javascript:/i.test(html.replace(/&lt;[^]*?&gt;/g, '')) || !/href="javascript/i.test(html));
  assert.ok(!/href="javascript/i.test(html));
  assert.ok(html.includes('href="https://a.example/?q=1&amp;b=2"'));
  assert.ok(html.includes('&lt;script&gt;'));
});

test('markdown renders common syntax', () => {
  const html = renderMarkdown('## Title\n\n- [x] done\n- [ ] todo\n\n1. one\n2. two\n\n```js\nlet a = 1 < 2;\n```\n\n| a | b |\n|---|--:|\n| 1 | 2 |\n\n> quote **bold** and `code`');
  assert.match(html, /<h2 id="title">Title<\/h2>/);
  assert.match(html, /<li class="task"><input type="checkbox" disabled checked/);
  assert.match(html, /<ol><li>one<\/li><li>two<\/li><\/ol>/);
  assert.match(html, /<pre class="md-code" data-lang="js"><code>let a = 1 &lt; 2;<\/code><\/pre>/);
  assert.match(html, /<td style="text-align:right">2<\/td>/);
  assert.match(html, /<blockquote><p>quote <strong>bold<\/strong> and <code>code<\/code><\/p><\/blockquote>/);
});

test('markdown images: local resolver or link, never a remote <img>', () => {
  const html = renderMarkdown('![cat](cat.png) ![remote](https://x.example/a.png)', { resolveImage: (s) => (s === 'cat.png' ? 'blob:local/1' : '') });
  assert.ok(html.includes('<img src="blob:local/1" alt="cat"'));
  assert.ok(!html.includes('<img src="https'));
});

test('csv parser: quotes, newlines in fields, delimiter sniffing', () => {
  const { rows, delimiter } = parseCsv('a;b;c\n1;"x;y";"he said ""hi"""\n2;"multi\nline";3\n');
  assert.equal(delimiter, ';');
  assert.deepEqual(rows[1], ['1', 'x;y', 'he said "hi"']);
  assert.deepEqual(rows[2], ['2', 'multi\nline', '3']);
  const t = parseCsv('a\tb\n1\t2', {});
  assert.equal(t.delimiter, '\t');
  assert.equal(parseCsv('a,b\n1,2\n3,4\n', { maxRows: 2 }).truncated, true);
});

test('planLegacy maps a 0.1.0 tree, parents before children', () => {
  const tree = { children: {
    'docs': { type: 'dir', mtime: 5, children: { 'a.txt': { type: 'file', size: 3, mtime: 6 }, 'sub': { type: 'dir', children: {} } } },
    'x/y.py': { type: 'file', size: 1, mtime: 7 },
  } };
  const steps = planLegacy(tree);
  assert.deepEqual(steps.map((s) => s.path), ['docs', 'docs/a.txt', 'docs/sub', 'x/y.py']);
  assert.equal(steps[1].parentPath, 'docs');
  assert.equal(steps[3].name, 'x_y.py');
  assert.equal(steps[0].kind, 'dir');
  assert.equal(steps[1].size, 3);
});

test('escapeHtml', () => {
  assert.equal(escapeHtml('<a href="x">&\'</a>'), '&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;');
});

test('Italian and English strings have the same keys', () => {
  const it = Object.keys(STRINGS.it).sort();
  const en = Object.keys(STRINGS.en).sort();
  assert.deepEqual(it.filter((k) => !en.includes(k)), []);
  assert.deepEqual(en.filter((k) => !it.includes(k)), []);
});

test('every data-i18n key used in index.html exists', () => {
  const html = fsNode.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8');
  const keys = [...html.matchAll(/data-i18n(?:-[a-z]+)?="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(keys.length > 10);
  for (const k of keys) assert.ok(k in STRINGS.en, `missing key ${k}`);
});

// WCAG contrast, worst case: glass tint composited over pure black and pure white.
function lum([r, g, b]) {
  const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
function contrast(a, b) { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); }
function over([r, g, b, a], bg) { return [r * a + bg[0] * (1 - a), g * a + bg[1] * (1 - a), b * a + bg[2] * (1 - a)]; }
function rgba(s) { const m = s.match(/rgba?\(([^)]+)\)/); const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return [p[0], p[1], p[2], p[3] ?? 1]; }
function hex(s) { const h = s.replace('#', ''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); }

test('glass text meets WCAG AA over any background (light and dark)', () => {
  const css = fsNode.readFileSync(path.join(HERE, '..', 'css', 'app.css'), 'utf8');
  for (const theme of ['light', 'dark']) {
    const block = css.match(new RegExp(`/\\* theme:${theme} \\*/([^]*?)/\\* end:${theme} \\*/`))[1];
    const v = (name) => block.match(new RegExp(`--${name}:\\s*([^;]+);`))[1].trim();
    const glass = rgba(v('glass-bg'));
    for (const textVar of ['text', 'text-2']) {
      const text = hex(v(textVar));
      for (const bg of [[0, 0, 0], [255, 255, 255], [255, 0, 128], [0, 200, 255]]) {
        const c = contrast(text, over(glass, bg));
        assert.ok(c >= 4.5, `${theme} ${textVar} over ${bg}: ${c.toFixed(2)}`);
      }
    }
  }
});
