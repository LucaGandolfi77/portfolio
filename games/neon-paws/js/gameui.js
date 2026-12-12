/* The little-games screen: one canvas, one loop, taps/keys in, drawings out. The rules live in minigames.js (pure). */
import { W, H, NOTES, FISHING, FIREFLIES, YARN, create, stepFireflies, tapFireflies, stepFishing, stepPiano, pressPiano, stepYarn, tapYarn } from './minigames.js';
import { furnitureOwned } from './extras.js';
import { t } from './strings.js';

const PINK = '#ff8fb4', INK = '#5a3a52', KEYS = ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK'];

export function createGames({ $, settings, persist, show, sound, snapshot, reduce, onDone }) {
  const cv = $('mg-canvas'), cx = cv.getContext('2d'); let g = null, id = null, raf = 0, last = 0, hold = false, seed = 1, ended = false, press = null;
  const pos = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
  const keyRects = () => NOTES.map((_, i) => ({ x: 24 + i * 74, y: 230, w: 68, h: 140 }));

  function say(msg) { $('mg-score').textContent = msg; }
  function begin(game) {
    id = game; seed = (Date.now() & 0xffff) + 1; g = create(game, seed); ended = false; hold = false; press = null;
    $('mg-title').textContent = t('game.' + game); $('mg-help').textContent = t('game.' + game + '.help'); $('mg-again').classList.add('hidden'); say('');
    cancelAnimationFrame(raf); last = 0; raf = requestAnimationFrame(loop);
  }
  function finish() {
    if (ended) return; ended = true; const had = furnitureOwned(snapshot() || {}, { games: settings.games || {} });
    if (g.won) { settings.games = { ...(settings.games || {}), [id]: ((settings.games || {})[id] || 0) + 1 }; persist(); sound.success(); } else sound.ui();
    const got = furnitureOwned(snapshot() || {}, { games: settings.games || {} }).filter((f) => !had.includes(f));
    say(`${t(g.won ? 'game.won' : 'game.lost')}${got.length ? ' ' + t('game.found').replace('{item}', got.map((f) => t('furn.' + f)).join(', ')) : ''}`);
    $('mg-again').classList.remove('hidden'); onDone?.();
  }
  function loop(now) {
    raf = requestAnimationFrame(loop); const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    if (!g) return; const wasOver = g.over;
    if (id === 'fireflies') stepFireflies(g, dt); else if (id === 'fishing') stepFishing(g, dt, hold); else if (id === 'piano') { const was = g.lit; stepPiano(g, dt); if (g.lit !== null && g.lit !== was) sound.note(NOTES[g.lit]); } else stepYarn(g, dt);
    draw(); if (g.over && !wasOver) finish(); else if (!g.over) say(status());
  }
  function status() {
    if (id === 'fireflies') return `${t('game.fireflies.score').replace('{n}', g.caught).replace('{need}', FIREFLIES.need)}  ·  ${Math.ceil(g.t)}s`;
    if (id === 'fishing') return `${Math.round(g.progress * 100)}%  ·  ${Math.ceil(g.t)}s`;
    if (id === 'piano') return `${t(g.phase === 'show' ? 'game.piano.listen' : 'game.piano.play')}  ·  ${g.round}/5`;
    return `${t('game.yarn.score')}  ·  ${Math.ceil(g.t)}s`;
  }
  /* ---------------- drawing ---------------- */
  const R = (x, y, w, h, r, fill) => { cx.fillStyle = fill; cx.beginPath(); cx.roundRect(x, y, w, h, r); cx.fill(); };
  const C = (x, y, r, fill) => { cx.fillStyle = fill; cx.beginPath(); cx.arc(x, y, r, 0, 6.2832); cx.fill(); };
  function draw() {
    const gr = cx.createLinearGradient(0, 0, 0, H); const night = id === 'fireflies';
    gr.addColorStop(0, night ? '#2b2a63' : '#ffe3d2'); gr.addColorStop(1, night ? '#5a3d82' : '#ffc6b6'); cx.fillStyle = gr; cx.fillRect(0, 0, W, H);
    if (id === 'fireflies') drawFireflies(); else if (id === 'fishing') drawFishing(); else if (id === 'piano') drawPiano(); else drawYarn();
  }
  function drawFireflies() {
    cx.fillStyle = '#1f6b4a'; cx.beginPath(); cx.moveTo(0, H); cx.quadraticCurveTo(160, H - 100, 340, H - 50); cx.quadraticCurveTo(500, H - 10, W, H - 70); cx.lineTo(W, H); cx.fill();
    for (const f of g.flies) { const a = 0.55 + 0.45 * Math.sin(f.ph * 1.7); C(f.x, f.y, 18, `rgba(255,240,150,${0.18 * a})`); C(f.x, f.y, 7, `rgba(255,248,190,${0.6 + 0.4 * a})`); }
    R(W - 70, H - 108, 52, 70, 12, 'rgba(207,234,255,.35)'); R(W - 64, H - 120, 40, 14, 6, '#9a6b4a'); for (let i = 0; i < g.caught; i++) C(W - 54 + (i % 3) * 14, H - 54 - Math.floor(i / 3) * 14, 4.5, '#fff39a');
  }
  function drawFishing() {
    R(0, 0, W, 110, 0, '#cfeaff'); R(0, 110, W, H - 110, 0, '#4c9bd0'); for (let i = 0; i < 6; i++) { cx.strokeStyle = 'rgba(255,255,255,.35)'; cx.lineWidth = 3; cx.beginPath(); cx.moveTo(30 + i * 110, 150 + (i % 2) * 40); cx.quadraticCurveTo(60 + i * 110, 138 + (i % 2) * 40, 90 + i * 110, 150 + (i % 2) * 40); cx.stroke(); }
    const x = 520, top = 40, hgt = 320; R(x, top, 44, hgt, 22, 'rgba(255,255,255,.35)');
    const zy = top + (1 - g.pos - FISHING.zone / 2) * hgt; R(x + 2, zy, 40, FISHING.zone * hgt, 18, g.inside ? 'rgba(120,230,150,.85)' : 'rgba(255,255,255,.7)');
    const fy = top + (1 - g.fish) * hgt; cx.fillStyle = '#ff9a6b'; cx.beginPath(); cx.ellipse(x + 22, fy, 17, 9, 0, 0, 6.2832); cx.fill(); cx.beginPath(); cx.moveTo(x + 36, fy); cx.lineTo(x + 46, fy - 8); cx.lineTo(x + 46, fy + 8); cx.fill(); C(x + 14, fy - 2, 2.2, '#2a1f3a');
    R(60, 330, 380, 26, 13, 'rgba(255,255,255,.4)'); R(60, 330, 380 * g.progress, 26, 13, PINK);
  }
  function drawPiano() {
    cx.fillStyle = 'rgba(90,58,82,.9)'; cx.font = '700 20px system-ui,sans-serif'; cx.textAlign = 'center';
    for (let i = 0; i < g.seq.length; i++) C(W / 2 - (g.seq.length - 1) * 15 + i * 30, 90, 9, g.phase === 'input' ? (i < g.i ? PINK : 'rgba(90,58,82,.18)') : 'rgba(90,58,82,.18)');
    keyRects().forEach((k, i) => { const lit = g.lit === i || press === i; R(k.x, k.y, k.w, k.h, 12, lit ? '#ffd0de' : '#fffaf5'); R(k.x + 4, k.y + k.h - 18, k.w - 8, 10, 5, lit ? PINK : '#f1d9c6'); cx.fillStyle = INK; cx.fillText(String('ASDFGHJK'[i]), k.x + k.w / 2, k.y + 32); });
  }
  function drawYarn() {
    R(0, 340, W, 60, 0, '#d99a78'); const k = YARN.basket; cx.fillStyle = '#b9785d'; cx.beginPath(); cx.ellipse(k.x, k.y + 6, k.r, k.r * 0.55, 0, 0, 6.2832); cx.fill(); cx.fillStyle = '#7a4a3a'; cx.beginPath(); cx.ellipse(k.x, k.y, k.r - 6, (k.r - 6) * 0.5, 0, 0, 6.2832); cx.fill();
    const b = g.ball; cx.fillStyle = 'rgba(0,0,0,.12)'; cx.beginPath(); cx.ellipse(b.x, b.y + 14, 16, 5, 0, 0, 6.2832); cx.fill(); C(b.x, b.y, YARN.r, '#ff7a9a'); cx.strokeStyle = '#ffb0c4'; cx.lineWidth = 2; for (let i = -1; i <= 1; i++) { cx.beginPath(); cx.arc(b.x, b.y, YARN.r - 2 + i * 0, 0.4 + i, 2.3 + i); cx.stroke(); }
  }
  /* ---------------- input ---------------- */
  cv.addEventListener('pointerdown', (e) => {
    if (!g) return; const [x, y] = pos(e); e.preventDefault();
    if (id === 'fireflies') { if (tapFireflies(g, x, y)) sound.note(72 + Math.floor(Math.random() * 5) * 2, 'bell'); }
    else if (id === 'fishing') hold = true;
    else if (id === 'yarn') { if (tapYarn(g, x, y)) sound.ui(); }
    else if (id === 'piano') { const i = keyRects().findIndex((k) => x >= k.x && x <= k.x + k.w && y >= k.y && y <= k.y + k.h); if (i >= 0) key(i); }
  });
  const rel = () => { hold = false; press = null; }; cv.addEventListener('pointerup', rel); cv.addEventListener('pointercancel', rel); cv.addEventListener('pointerleave', rel);
  function key(i) { press = i; sound.note(NOTES[i]); const r = pressPiano(g, i); if (r === 'wrong') { say(t('game.piano.again')); } else if (r === 'round') sound.success(); setTimeout(() => { if (press === i) press = null; }, 160); }
  addEventListener('keydown', (e) => {
    if ($('minigame').classList.contains('hidden') || !g) return;
    if (id === 'piano') { const i = KEYS.indexOf(e.code); const d = /^Digit([1-8])$/.exec(e.code); const n = i >= 0 ? i : d ? Number(d[1]) - 1 : -1; if (n >= 0 && !e.repeat) { e.preventDefault(); key(n); } }
    if (id === 'fishing' && (e.code === 'Space' || e.code === 'ArrowUp')) { e.preventDefault(); hold = true; }
    if (e.code === 'Escape') { e.preventDefault(); close(); }
  });
  addEventListener('keyup', (e) => { if (e.code === 'Space' || e.code === 'ArrowUp') hold = false; });
  $('mg-again').addEventListener('click', () => { sound.ui(); begin(id); });
  $('mg-back').addEventListener('click', () => { sound.ui(); close(); });
  function close() { cancelAnimationFrame(raf); raf = 0; g = null; show('nook'); onDone?.(); }
  return { open(game) { show('minigame'); begin(game); }, close, get game() { return g; }, get id() { return id; } };
}
