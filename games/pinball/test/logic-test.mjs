import { test, eq, ok, summary } from '../../_kit/test-harness.js';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const store = new Map();
globalThis.localStorage = {
  getItem: k => store.has(k) ? store.get(k) : null,
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: k => store.delete(k)
};
globalThis.window = { addEventListener() {}, dispatchEvent() {}, devicePixelRatio:2 };

const { STR, TABLES, GAME_MODES, PHYSICS, VERSION, OBJECTIVES } = await import(join(ROOT, 'js/config.js'));
const scoring = await import(join(ROOT, 'js/engine/scoring.js'));
const physics = await import(join(ROOT, 'js/engine/physics.js'));
const tables = await import(join(ROOT, 'js/engine/tables.js'));
const storage = await import(join(ROOT, 'js/storage.js'));
const { bootPinball } = await import(join(ROOT, 'js/engine/core.js'));

let passed = 0, total = 0;
const cases = [];
const run = (n, fn) => cases.push([n, fn]);

run('i18n dictionaries aligned and complete', () => {
  eq(Object.keys(STR.en).sort().join(','), Object.keys(STR.it).sort().join(','));
  ok(Object.values(STR.en).every(v => typeof v === 'string' && v.length));
});
run('twenty-four distinctive Blender 3D tables and six game modes are configured', () => {
  eq(TABLES.length, 24);
  eq(tables.count(), 24);
  eq(GAME_MODES.length, 6);
  const ids = new Set(TABLES.map(t => t.id));
  eq(ids.size, 24);
  const cats = new Set(TABLES.map(t => t.category));
  ['History', 'Books', 'Movies', 'TV Series', 'Giant'].forEach(c => ok(cats.has(c), 'category ' + c));
  TABLES.forEach(t => {
    ok(t.name && t.tag && t.icon && t.board && t.features.length >= 4);
    ok(t.palette.bg.length === 3 && t.palette.accent);
    ok(t.bumpers.length >= 3 && t.targets.letters.length >= 3);
    ok(t.star && t.star.points > 0);
    ok(t.bankName && t.rageCount >= 0);
    ok(t.ability && t.ability.type && t.ability.name);
  });
  const giant1 = scoring.tableById('colossus');
  const giant2 = scoring.tableById('olympus');
  ok(giant1.giant && giant1.giant.hScale > 2 && giant1.bumpers.length >= 6);
  ok(giant2.giant && giant2.giant.hScale >= 2.5 && giant2.bumpers.length >= 7 && giant2.cannon && giant2.boss);
  ok(TABLES.some(t => t.cannon), 'has cannon tables');
  ok(TABLES.some(t => t.wells && t.wells.length), 'has gravity well tables');
  ok(TABLES.some(t => t.upperFlippers && t.upperFlippers.length), 'has upper flipper tables');
  ok(TABLES.some(t => t.boss), 'has boss tables');
  ok(tables.featuresOf(TABLES[0]).includes('SKILL SHOT'));
  ok(tables.paletteOf(TABLES[1]).accent);
  eq(scoring.tableById('dragon').id, 'dragon');
  eq(scoring.tableById('nope').id, TABLES[0].id);
});
run('all 24 tables have valid clearances and distinct layouts', () => {
  const layoutSigs = new Set();
  for (const t of TABLES) {
    const aspect = t.giant ? (t.giant.hScale / t.giant.wScale) * (5 / 3) : (5 / 3);
    // Check bumpers inside playfield & non-pinching
    for (let i = 0; i < t.bumpers.length; i++) {
      const [bx, by, br] = t.bumpers[i];
      ok(bx - br >= 0.04 && bx + br <= 0.87, `${t.id} bumper ${i} x bounds`);
      ok(by - br >= 0.04 && by + br <= 0.72, `${t.id} bumper ${i} y bounds`);
      for (let j = i + 1; j < t.bumpers.length; j++) {
        const [bx2, by2, br2] = t.bumpers[j];
        const d = Math.hypot(bx - bx2, (by - by2) * aspect);
        ok(d >= br + br2 + 0.042, `${t.id} bumper ${i}-${j} clearance (${d.toFixed(3)})`);
      }
    }
    if (t.cannon) {
      ok(t.cannon.x + t.cannon.r <= 0.87 && t.cannon.x - t.cannon.r >= 0.04, `${t.id} cannon x bounds`);
    }
    const sig = JSON.stringify([t.bumpers.map(b => [b[0], b[1]]), t.targets.y, t.targets.layout]);
    layoutSigs.add(sig);
  }
  eq(layoutSigs.size, 24);
});
run('all 24 tables launch, score and never get stuck in 900-frame AUTO soak', () => {
  const noop = () => {};
  const grad = { addColorStop: noop };
  const fakeCtx = new Proxy({}, {
    get: (_, k) => k === 'canvas' ? {} : (k === 'createLinearGradient' || k === 'createRadialGradient' ? () => grad : noop)
  });
  const mkEl = () => ({
    style: {}, classList: { add: noop, remove: noop, toggle: noop },
    addEventListener: noop, appendChild: noop, setAttribute: noop,
    getContext: () => fakeCtx, getBoundingClientRect: () => ({ left: 0, top: 0, width: 420, height: 720 }),
    clientWidth: 440, clientHeight: 740, textContent: '', innerHTML: '', children: []
  });
  const els = new Map();
  globalThis.document = {
    readyState: 'complete',
    getElementById: id => { if (!els.has(id)) els.set(id, mkEl()); return els.get(id); },
    createElement: () => mkEl(),
    addEventListener: noop
  };
  globalThis.requestAnimationFrame = noop;
  bootPinball();
  const D = globalThis.window.__pinDebug;
  ok(D, '__pinDebug initialized');
  D.setAuto(true);
  for (let i = 0; i < TABLES.length; i++) {
    D.selectTable(i);
    D.startGame();
    let maxStuck = 0;
    for (let f = 0; f < 900; f++) {
      D.update();
      for (const b of D.balls) maxStuck = Math.max(maxStuck, b.stuckFrames || 0);
    }
    ok(D.scoreVal > 0, `${TABLES[i].id} scored (${D.scoreVal})`);
    ok(D.balls.length >= 1, `${TABLES[i].id} has active ball`);
    ok(maxStuck <= 92, `${TABLES[i].id} never stayed stuck (maxStuck=${maxStuck})`);
  }
});
run('physics constants are conservative and testable', () => {
  eq(PHYSICS.SUBSTEPS, 4);
  ok(PHYSICS.GRAVITY > 0 && PHYSICS.FRICTION < 1 && PHYSICS.WALL_REST < 1);
  eq(PHYSICS.MULT_STEPS[0], 1);
  eq(PHYSICS.MULT_STEPS.at(-1), 10);
});
run('scoring helpers clamp, format and rank', () => {
  eq(scoring.multiplier(-3), 1);
  eq(scoring.multiplier(99), 10);
  eq(scoring.formatScore(12345.9), '12,346');
  eq(scoring.formatScore(-4), '0');
  eq(scoring.highKey('space'), 'pb_high_space');
  const ranked = scoring.rankScores([{ score:12 }, { score:99 }, { score:5 }]);
  eq(ranked[0].score, 99);
  eq(ranked.length, 3);
});
run('records detect top-5 placement', () => {
  const empty = [];
  eq(scoring.isRecord({ space:empty }, 'space', 100), true);
  eq(scoring.isRecord({ space:empty }, 'space', 0), false);
  const full = Array.from({ length:5 }, (_, i) => ({ score:100 - i * 10 }));
  eq(scoring.isRecord({ space:full }, 'space', 105), true);
  eq(scoring.isRecord({ space:full }, 'space', 50), false);
});
run('daily challenge seed is deterministic', () => {
  const a = scoring.challengeSeed('2026-11-24'), b = scoring.challengeSeed('2026-11-24');
  eq(a, b);
  ok(scoring.challengeSeed('2026-11-25') !== a);
  const r1 = scoring.seededRandom(a), r2 = scoring.seededRandom(a);
  for (let i = 0; i < 12; i++) eq(r1(), r2());
});
run('pure physics helpers behave', () => {
  eq(physics.clamp(12, 0, 10), 10);
  eq(physics.dist({ x:0, y:0 }, { x:3, y:4 }), 5);
  const r = physics.reflect({ x:1, y:-1 }, 1, 0, 1);
  eq(r.x, -1);
  eq(physics.circleHit({ x:0, y:0 }, 5, { x:6, y:0 }, 2), true);
  eq(physics.lerp(0, 10, 0.25), 2.5);
});
run('profile starts empty and validates corrupt data', () => {
  const p = storage.initialProfile();
  eq(p.version, VERSION);
  eq(p.games, 0);
  eq(Object.keys(p.scores).length, 24);
  eq(storage.normalizeProfile(null).games, 0);
  eq(storage.normalizeProfile({ version:99 }).games, 0);
  const bad = storage.normalizeProfile({ ...p, scores:null, played:null });
  eq(Object.keys(bad.scores).length, 24);
});
run('scores, games and objectives update', () => {
  let p = storage.initialProfile();
  const r = storage.recordScore(p, 'space', 12345);
  p = r.profile;
  eq(r.record, true);
  eq(p.games, 1);
  eq(p.bestOverall, 12345);
  eq(p.scores.space[0].score, 12345);
  eq(storage.objectives(p)[0].current, 1);
  p = storage.recordChallenge(p, { seed:42, score:12345, target:10000, won:true });
  eq(p.challenges.length, 1);
  eq(OBJECTIVES.length, 4);
});
run('persistence helpers round-trip', () => {
  store.clear();
  let p = storage.initialProfile();
  p.games = 7;
  storage.saveProfile(p);
  eq(storage.loadProfile().games, 7);
  storage.savePrefs({ sound:false, theme:'light' });
  eq(storage.loadPrefs().sound, false);
});
run('all modules, PWA assets and README exist', () => {
  ['config','i18n','storage','glass','ui','main'].forEach(n =>
    ok(existsSync(join(ROOT, 'js', n + '.js')), 'js/' + n));
  ['core.js','physics.js','tables.js','scoring.js'].forEach(n =>
    ok(existsSync(join(ROOT, 'js/engine', n)), 'engine/' + n));
  ['css/app.css','manifest.webmanifest','icon.svg','icons/icon-192.png','icons/icon-512.png','README.md',
   'assets/ball_chrome.png','assets/ball_gold.png','assets/ball_plasma.png','assets/ball_emerald.png',
   'assets/bumper_neon.png','assets/bumper_gold.png','assets/bumper_magma.png','assets/bumper_sakura.png',
   'assets/bumper_cyber.png','assets/bumper_ice.png','assets/flipper_3d.png','assets/star_3d.png',
   'assets/portal_3d.png','assets/cannon_3d.png','assets/vortex_3d.png','assets/boss_3d.png',
   'assets/board_space.webp','assets/board_rome.webp','assets/board_egypt.webp','assets/board_vikings.webp',
   'assets/board_nautilus.webp','assets/board_gothic.webp','assets/board_cinema.webp',
   'assets/board_jungle.webp','assets/board_cyber.webp','assets/board_olympus.webp'].forEach(p =>
    ok(existsSync(join(ROOT, p)), p));
});
run('engine was extracted and keeps its debug hook', () => {
  const core = readFileSync(join(ROOT, 'js/engine/core.js'), 'utf8');
  ok(core.includes('export function bootPinball'));
  ok(core.includes('window.__pinDebug'));
  ok(core.includes("import { TABLES } from '../config.js'"));
  ok(!core.includes('<script'));
});
run('HTML is GitHub-Pages safe and keeps engine ids', () => {
  const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
  ok(html.includes('rel="canonical"'));
  ok(html.includes('data-project-shell'));
  ok(!html.includes('../../top_buttons.js'));
  ok(!html.includes('unpkg.com') && !html.includes('jsdelivr'));
  ok(html.indexOf('<script src="../../projects/_shared/shell.js"') < html.indexOf('</body>'));
  ['pin','score','multVal','balls','bestVal','tableChip','startScreen','gameOverScreen',
   'pauseScreen','plungerBtn','leftZone','rightZone','autoBtn','muteBtn'].forEach(id =>
    ok(html.includes('id="' + id + '"'), id));
});
run('SW precaches every module and asset', () => {
  const sw = readFileSync(join(ROOT, 'sw.js'), 'utf8');
  ok(sw.includes('pf-pinball-shell-v1'));
  ['js/engine/core.js','js/engine/scoring.js','js/main.js','css/app.css'].forEach(f =>
    ok(sw.includes(f), f));
});
run('catalog and root SW updated', () => {
  const root = join(ROOT, '..', '..');
  const catalog = readFileSync(join(root, 'assets/js/catalog-data.js'), 'utf8');
  ok(catalog.includes("'games/pinball/index.html'"));
  ok(catalog.includes('Daily challenge'));
  const sw = readFileSync(join(root, 'sw.js'), 'utf8');
  ok((sw.includes("name.startsWith('portfolio-')") && sw.includes('isNestedApp')));
});
run('i18n keys used in JS all exist', () => {
  for (const f of ['main.js','ui.js']) {
    const src = readFileSync(join(ROOT, 'js', f), 'utf8');
    [...src.matchAll(/\bt\('([a-zA-Z]+)'\)/g)].forEach(m => ok(STR.en[m[1]], f + ': ' + m[1]));
  }
});

for (const [n, fn] of cases) { total++; if (test(n, fn)) passed++; }
summary(passed, total);
