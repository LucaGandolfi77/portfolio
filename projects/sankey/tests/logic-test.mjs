import { test, eq, ok, near, summary } from '../../../games/_kit/test-harness.js';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const store = new Map();
globalThis.localStorage = {
  getItem: (key) => store.has(key) ? store.get(key) : null,
  setItem: (key, value) => store.set(key, String(value)),
  removeItem: (key) => store.delete(key)
};
globalThis.window = { addEventListener() {}, dispatchEvent() {} };
globalThis.document = { documentElement: { lang: '' }, querySelectorAll: () => [] };

const { PALETTES, ALIGNMENTS, DEFAULT_SETTINGS, PRESETS, STR } = await import(join(ROOT, 'js/config.js'));
const { fmt, parseInput, totalValue, formatProblems } = await import(join(ROOT, 'js/parse.js'));
const storage = await import(join(ROOT, 'js/storage.js'));

let passed = 0, total = 0;
const cases = [];
const run = (name, fn) => cases.push([name, fn]);

/* ---- formatting ---- */
run('fmt formats numbers per locale', () => {
  eq(fmt(1500, 'it'), '1500');
  eq(fmt(1500, 'en'), '1,500');
  eq(fmt(2_500_000, 'it'), '2,5 Mln');
  eq(fmt(2_500_000, 'en'), '2.5 M');
  eq(fmt(3_000_000_000, 'it'), '3 Mld');
  eq(fmt(3_000_000_000, 'en'), '3 B');
  eq(fmt(12_345, 'it'), '12,3k');
  eq(fmt(12_345, 'en'), '12.3k');
  eq(fmt(999, 'it'), '999');
  eq(fmt(1.5, 'en'), '1.5');
  eq(fmt(Infinity), '∞');
});

/* ---- parsing ---- */
run('parseInput builds nodes and links from the basic preset', () => {
  const result = parseInput(PRESETS.basic);
  eq(result.nodes.length, 11);
  eq(result.links.length, 11);
  eq(result.problems.length, 0);
  eq(totalValue(result.links), 5700);
  eq(result.links[0].source, 'Stipendio');
  eq(result.links[0].target, 'Spese fisse');
  eq(result.links[0].value, 1200);
});

run('parseInput ignores comments, blank lines and extra spaces', () => {
  const result = parseInput('\n# comment\n/ another comment\n A , B , 7 \n A,,C, 2.5 \n');
  eq(result.problems.length, 0);
  eq(result.nodes.length, 3);
  eq(result.links.length, 2);
  eq(result.links[0].value, 7);
  eq(result.links[1].value, 2.5);
});

run('parseInput merges duplicate relations', () => {
  const result = parseInput('A,B,2\nA,B,3\nB,A,1');
  eq(result.links.length, 2);
  eq(result.links[0].value, 5);
  eq(result.links[1].value, 1);
  eq(result.nodes.length, 2);
});

run('parseInput reports missing parts, non-positive values and self-loops', () => {
  const result = parseInput('A,B\nA,B,0\nA,B,-2\nA,A,5\nC,D,4');
  eq(result.problems.length, 4);
  eq(result.problems[0].code, 'parts');
  eq(result.problems[0].line, 1);
  eq(result.problems[1].code, 'value');
  eq(result.problems[1].line, 2);
  eq(result.problems[2].code, 'value');
  eq(result.problems[2].line, 3);
  eq(result.problems[3].code, 'self');
  eq(result.problems[3].name, 'A');
  eq(result.links.length, 1);
  eq(result.nodes.length, 2);
});

run('parseInput handles empty and malformed input', () => {
  for (const input of ['', null, undefined, '   \n  ']) {
    const result = parseInput(input);
    eq(result.nodes.length, 0);
    eq(result.links.length, 0);
    eq(result.problems.length, 0);
  }
  eq(parseInput('A,B,abc').problems[0].code, 'value');
  eq(parseInput('A,B,1e3').links[0].value, 1000);
});

run('formatProblems maps structured problems through i18n', () => {
  const t = (key, vars = {}) => key + ':' + JSON.stringify(vars);
  const text = formatProblems([
    { line: 2, code: 'parts' },
    { line: 3, code: 'value', value: '0' },
    { line: 4, code: 'self', name: 'A' }
  ], t);
  ok(text.includes('errParts:{"line":2}'));
  ok(text.includes('errValue:{"line":3,"value":"0"}'));
  ok(text.includes('errSelf:{"line":4,"name":"A"}'));
  eq(formatProblems([], t), '');
});

run('totalValue sums links', () => {
  near(totalValue([{ value: 1.5 }, { value: 2.5 }]), 4);
  eq(totalValue([]), 0);
  eq(totalValue(null), 0);
});

/* ---- config ---- */
run('palettes and alignments are valid', () => {
  eq(ALIGNMENTS.length, 4);
  eq(PALETTES.custom, null);
  for (const [name, colors] of Object.entries(PALETTES)) {
    if (name === 'custom') continue;
    ok(Array.isArray(colors) && colors.length >= 5, name);
    ok(colors.every((hex) => /^#[0-9a-f]{6}$/i.test(hex)), name + ' hex colors');
  }
  eq(Object.keys(PRESETS).length, 4);
  for (const [name, text] of Object.entries(PRESETS)) {
    const parsed = parseInput(text);
    ok(parsed.links.length > 0, name + ' links');
    eq(parsed.problems.length, 0, name + ' problems');
  }
});

run('default settings are frozen and valid', () => {
  ok(Object.isFrozen(DEFAULT_SETTINGS));
  eq(DEFAULT_SETTINGS.nodeWidth, 24);
  eq(DEFAULT_SETTINGS.nodePadding, 18);
  eq(DEFAULT_SETTINGS.height, 460);
  eq(DEFAULT_SETTINGS.align, 0);
  eq(DEFAULT_SETTINGS.scheme, 'category');
  eq(DEFAULT_SETTINGS.showValues, true);
  eq(DEFAULT_SETTINGS.showLinks, true);
  eq(DEFAULT_SETTINGS.focus, true);
});

run('EN/IT dictionaries are aligned, complete and usable', () => {
  const en = Object.keys(STR.en).sort();
  const it = Object.keys(STR.it).sort();
  eq(JSON.stringify(en), JSON.stringify(it));
  ok(en.length >= 60, 'dictionary too small: ' + en.length);
  for (const key of en) {
    ok(typeof STR.en[key] === 'string' && STR.en[key].trim().length > 0, 'empty EN ' + key);
    ok(typeof STR.it[key] === 'string' && STR.it[key].trim().length > 0, 'empty IT ' + key);
  }
  ok(STR.it.title && STR.en.title);
});

/* ---- storage ---- */
run('storage sanitizes settings', () => {
  const clean = storage.sanitizeSettings({});
  eq(JSON.stringify(clean), JSON.stringify({ ...DEFAULT_SETTINGS }));
  const clamped = storage.sanitizeSettings({
    nodeWidth: 999, nodePadding: -4, height: 10, align: 99,
    scheme: 'nope', nodeColor: 'red', linkColor: '#123456',
    showValues: false, showLinks: 'yes', focus: false
  });
  eq(clamped.nodeWidth, 48);
  eq(clamped.nodePadding, 4);
  eq(clamped.height, 260);
  eq(clamped.align, 3);
  eq(clamped.scheme, DEFAULT_SETTINGS.scheme);
  eq(clamped.nodeColor, DEFAULT_SETTINGS.nodeColor);
  eq(clamped.linkColor, '#123456');
  eq(clamped.showValues, false);
  eq(clamped.showLinks, true);
  eq(clamped.focus, false);
});

run('storage persists settings, data and reset', () => {
  eq(storage.KEY, 'pf.sankey.save.v1');
  storage.reset();
  eq(storage.profile.data, null);
  eq(storage.profile.preset, 'basic');
  eq(storage.profile.settings.nodeWidth, 24);
  ok(store.has(storage.KEY));

  storage.setSettings({ nodeWidth: 32, scheme: 'aurora', focus: false });
  eq(storage.profile.settings.nodeWidth, 32);
  eq(storage.profile.settings.scheme, 'aurora');
  eq(storage.profile.settings.focus, false);
  storage.setData('A,B,10\nB,C,5', 'custom');
  eq(storage.profile.preset, 'custom');
  const saved = JSON.parse(store.get(storage.KEY));
  eq(saved.data, 'A,B,10\nB,C,5');
  eq(saved.settings.nodeWidth, 32);
  eq(saved.settings.scheme, 'aurora');

  storage.setPreset('energia');
  eq(storage.profile.preset, 'energia');
  storage.setFull({ data: 'X,Y,1', settings: { scheme: 'candy' }, preset: 'custom' });
  eq(storage.profile.data, 'X,Y,1');
  eq(storage.profile.settings.scheme, 'candy');
  eq(storage.profile.settings.nodeWidth, 24);

  storage.reset();
  eq(storage.profile.data, null);
  eq(storage.profile.settings.scheme, 'category');
  eq(storage.profile.preset, 'basic');
});

run('storage tolerates corrupt and unavailable localStorage', () => {
  store.set(storage.KEY, '{broken json');
  const fresh = storage.reset();
  eq(fresh.preset, 'basic');
  store.set(storage.KEY, JSON.stringify({ data: 42, settings: 'bad', preset: 7 }));
  eq(storage.sanitizeSettings('bad').nodeWidth, 24);
});

/* ---- files, HTML, SW and manifest ---- */
run('all modules, vendor libraries and SW assets exist', () => {
  ['config', 'i18n', 'storage', 'parse', 'render', 'export', 'ui', 'main'].forEach((name) =>
    ok(existsSync(join(ROOT, 'js', name + '.js')), 'js/' + name + '.js'));
  ok(existsSync(join(ROOT, 'js/vendor/d3.min.js')));
  ok(existsSync(join(ROOT, 'js/vendor/d3-sankey.min.js')));
  ok(existsSync(join(ROOT, 'css/app.css')));
  const sw = readFileSync(join(ROOT, 'sw.js'), 'utf8');
  const listed = [...sw.matchAll(/'(\.[^']+)'/g)].map((match) => match[1]);
  ['index.html', 'manifest.webmanifest', 'css/app.css', 'icon.svg',
    'js/vendor/d3.min.js', 'js/vendor/d3-sankey.min.js'].forEach((file) =>
    ok(listed.includes('./' + file), 'SW missing ' + file));
  ['config', 'i18n', 'storage', 'parse', 'render', 'export', 'ui', 'main'].forEach((name) =>
    ok(listed.includes('./js/' + name + '.js'), 'SW missing js/' + name + '.js'));
});

run('HTML has canonical, shell, required ids and no CDN', () => {
  const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
  ok(html.includes('rel="canonical"'));
  ok(html.includes('data-project-shell'));
  ok(html.includes('data-id="sankey-generator"'));
  ['dataInput', 'preset', 'renderBtn', 'dlPng', 'dlJpg', 'dlSvg', 'nodeWidth', 'nodePadding',
    'heightV', 'alignR', 'scheme', 'nodeColor', 'linkColor', 'autoColor', 'showValues',
    'showLinkValues', 'focusToggle', 'sankeySVG', 'scroll', 'emptyMsg', 'tip', 'toast',
    'errBox', 'dataStats', 'stNodes', 'stLinks', 'stTotal', 'vw', 'vp', 'hh', 'al',
    'colorRow', 'resetBtn', 'modal', 'modalTitle', 'modalBody', 'modalActions', 'announce'
  ].forEach((id) => ok(html.includes('id="' + id + '"'), id));
  ok(!/cdn\.jsdelivr|unpkg\.com|fonts\.googleapis|top_buttons\.js/i.test(html));
  ok(/<script src="js\/vendor\/d3\.min\.js"><\/script>/.test(html));
  ok(/<script src="js\/vendor\/d3-sankey\.min\.js"><\/script>/.test(html));
});

run('manifest icons and PWA metadata are present', () => {
  const manifest = JSON.parse(readFileSync(join(ROOT, 'manifest.webmanifest'), 'utf8'));
  eq(manifest.display, 'standalone');
  eq(manifest.start_url, './index.html');
  eq(manifest.scope, './');
  eq(manifest.theme_color, '#070a1f');
  ok(/Sankey/i.test(manifest.name));
  ok(manifest.icons.length >= 2);
  for (const icon of manifest.icons) {
    const path = join(ROOT, icon.src.replace(/^\.\//, ''));
    ok(existsSync(path), 'missing icon ' + icon.src);
  }
  ok(existsSync(join(ROOT, 'icons/icon-192.png')));
  ok(existsSync(join(ROOT, 'icons/icon-512.png')));
});

run('no external dependencies remain', () => {
  const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
  ok(!html.includes('fonts.googleapis'));
  ok(!html.includes('cdn.jsdelivr'));
  ok(html.includes("serviceWorker.register('./sw.js'"));
});

for (const [name, fn] of cases) {
  total++;
  if (test(name, fn)) passed++;
}
summary(passed, total);
