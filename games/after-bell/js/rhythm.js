/* The rhythm screen: four lanes, notes falling to a hit line, keys D F J K (or the arrows) or the four pads on a touch screen.
   The backing track and the chart share the audio clock, so what you hear is what you hit. */
import * as UI from './ui.js';
import { t } from './strings.js';
import * as AUDIO from './music.js';
import * as R from './rhythm-core.js';

const { h } = UI;
const LANE_COLOR = ['#f7b500', '#e0553a', '#2ea89b', '#f4ead2'];
const LANE_SYM = ['▲', '■', '●', '◆'];      // a shape per lane as well as a colour, for colour-blind players
const KEYS = { KeyD: 0, KeyF: 1, KeyJ: 2, KeyK: 3, ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3, KeyA: 0, KeyS: 1, KeyL: 3 };
const TRAVEL = 1.45;      // seconds a note takes to fall to the line

/** Plays one song. Resolves with the tally { grade, acc, perfect, good, ok, miss, combo, total }. */
export function playSong({ song, seed = 1, title = '' }) {
  return new Promise((resolve) => {
    const chart = R.makeChart(song, seed), S = R.SONGS[song];
    AUDIO.init(); AUDIO.music(null); AUDIO.music(S.track);
    const info = AUDIO.musicInfo(), fallbackT0 = performance.now() / 1000 + 0.4;
    const clock = () => (info ? info.now() - info.t0 - info.latency * 0.5 : performance.now() / 1000 - fallbackT0);
    const canvas = h('canvas', { class: 'rh-canvas', width: 520, height: 640 }), g = canvas.getContext('2d');
    const hud = { score: h('b', null, '0'), combo: h('b', null, '0'), acc: h('b', null, '100%'), judge: h('div', { class: 'rh-judge' }), bar: h('i') };
    const pads = [0, 1, 2, 3].map((l) => h('button', { class: 'rh-pad', style: { '--c': LANE_COLOR[l] }, 'aria-label': 'D F J K'[l * 2], onpointerdown: (e) => { e.preventDefault(); hit(l); } }, 'DFJK'[l], h('small', { class: 'rh-sym', 'aria-hidden': 'true' }, LANE_SYM[l])));
    const sc = h('section', { class: 'screen rhythm' }, h('div', { class: 'stripe' }),
      h('div', { class: 'rh-top' }, h('span', { class: 'chip gold' }, title || t('rh.title')), h('span', { class: 'rh-stat' }, t('rh.score'), ' ', hud.score), h('span', { class: 'rh-stat' }, t('rh.combo'), ' ', hud.combo), h('span', { class: 'rh-stat' }, hud.acc), h('button', { class: 'btn pale rh-quit', onclick: () => quit() }, '✕')),
      h('div', { class: 'rh-prog' }, hud.bar), h('div', { class: 'rh-wrap' }, canvas, hud.judge), h('div', { class: 'rh-pads' }, ...pads),
      h('div', { class: 'muted rh-hint' }, t('rh.hint')));
    UI.screen(sc, { instant: true });
    // on a touch screen the whole lane is a pad, not only the button under it
    canvas.addEventListener('pointerdown', (e) => { const r = canvas.getBoundingClientRect(); e.preventDefault(); hit(Math.max(0, Math.min(3, Math.floor((e.clientX - r.left) / r.width * 4)))); });
    let score = 0, combo = 0, done = false, raf = 0, flashes = [], lastJ = '';
    const total = chart.notes.length;
    const judge = (txt, color) => { hud.judge.textContent = txt; hud.judge.style.color = color; hud.judge.classList.remove('pop'); void hud.judge.offsetWidth; hud.judge.classList.add('pop'); lastJ = txt; };
    function hit(lane) {
      if (done) return; flashes.push({ lane, t: clock() });
      const n = R.press(chart, lane, clock());
      if (!n) { AUDIO.pad(lane, 'ok'); return; }
      AUDIO.pad(lane, n.hit); combo++; score += Math.round(100 * R.POINTS[n.hit] * (1 + Math.min(combo, 40) / 40));
      judge(t('rh.' + n.hit), n.hit === 'perfect' ? '#f7b500' : n.hit === 'good' ? '#2ea89b' : '#f4ead2');
    }
    const onKey = (e) => {
      if (e.repeat) return;
      if (e.code === 'Escape') { quit(); return; }
      if (e.code in KEYS) { e.preventDefault(); hit(KEYS[e.code]); }
    };
    document.addEventListener('keydown', onKey);
    function finish(early = false) {
      if (done) return; done = true; cancelAnimationFrame(raf); document.removeEventListener('keydown', onKey);
      if (early) for (const n of chart.notes) if (!n.hit) n.hit = 'miss';
      AUDIO.music(null); resolve({ ...R.tally(chart), score, song });
    }
    let asking = false;
    async function quit() { if (done || asking) return; asking = true; AUDIO.pauseAll(); const yes = await UI.ask(t('rh.quit')); asking = false; AUDIO.resumeAll(); if (yes) finish(true); }   // the song (and its clock) waits while you decide
    // the canvas fills its box (tall on a phone held upright, wide on one held sideways) at up to 2x pixels
    let W = 520, HH = 640, HIT = HH * 0.82, LW = W / 4; const X0 = 0;
    const fit = () => {
      const r = canvas.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2), w = Math.round(r.width), hh = Math.round(r.height);
      if (!w || !hh || (w === W && hh === HH && canvas.width === Math.round(w * d))) return;
      W = w; HH = hh; HIT = HH * 0.82; LW = W / 4; canvas.width = Math.round(w * d); canvas.height = Math.round(hh * d); g.setTransform(d, 0, 0, d, 0, 0);
    };
    // ▲ ■ ● ◆ drawn as paths (font glyphs come out tiny or missing on some phones)
    const shape = (lane, x, y, r) => {
      g.fillStyle = '#0e1424'; g.beginPath();
      if (lane === 0) { g.moveTo(x, y - r); g.lineTo(x + r, y + r * 0.8); g.lineTo(x - r, y + r * 0.8); }
      else if (lane === 1) g.rect(x - r * 0.8, y - r * 0.8, r * 1.6, r * 1.6);
      else if (lane === 2) g.arc(x, y, r * 0.9, 0, Math.PI * 2);
      else { g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y); }
      g.closePath(); g.fill();
    };
    function draw() {
      if (done) return;
      fit();
      const now = clock();
      if (window.__rhAuto) for (const n of chart.notes) if (!n.hit && Math.abs(n.t - now) < 0.02) hit(n.lane);
      if (R.sweep(chart, now)) { combo = 0; judge(t('rh.miss'), '#c4412b'); AUDIO.pad(0, 'miss'); }
      g.clearRect(0, 0, W, HH);
      const bg = g.createLinearGradient(0, 0, 0, HH); bg.addColorStop(0, '#0e1424'); bg.addColorStop(1, '#223a63'); g.fillStyle = bg; g.fillRect(0, 0, W, HH);
      const beat = (now / (S.bpm ? 60 / S.bpm : 0.5)) % 1;
      for (let l = 0; l < 4; l++) {
        g.fillStyle = `rgba(255,255,255,${0.05 + (l % 2) * 0.02})`; g.fillRect(X0 + l * LW, 0, LW, HH);
        g.fillStyle = 'rgba(244,234,210,.18)'; g.fillRect(X0 + l * LW, 0, 2, HH);
      }
      g.fillRect(X0 + 4 * LW, 0, 2, HH);
      g.fillStyle = `rgba(247,181,0,${0.25 + (1 - beat) * 0.35})`; g.fillRect(X0, HIT - 3, LW * 4, 6);
      for (const f of flashes) { const a = 1 - (now - f.t) / 0.25; if (a > 0) { g.fillStyle = `rgba(255,255,255,${a * 0.35})`; g.fillRect(X0 + f.lane * LW, HIT - 60, LW, 70); } }
      flashes = flashes.filter((f) => now - f.t < 0.25);
      for (const n of chart.notes) {
        const dt = n.t - now; if (dt > TRAVEL || dt < -0.3) continue;
        const y = HIT - (dt / TRAVEL) * HIT, x = X0 + n.lane * LW + LW / 2;
        if (n.hit && n.hit !== 'miss') continue;
        g.globalAlpha = n.hit === 'miss' ? 0.3 : 1; g.fillStyle = LANE_COLOR[n.lane]; g.strokeStyle = '#0e1424'; g.lineWidth = 4;
        g.beginPath(); g.roundRect(x - LW * 0.38, y - 16, LW * 0.76, 32, 10); g.fill(); g.stroke();
        shape(n.lane, x, y, 8); g.globalAlpha = 1;
      }
      const tl = R.tally(chart), seen = tl.total - tl.left;
      hud.score.textContent = String(score); hud.combo.textContent = String(combo); hud.acc.textContent = seen ? Math.round(tl.acc * total / seen * 100) + '%' : '100%';
      hud.bar.style.width = Math.max(0, Math.min(100, (now / chart.end) * 100)) + '%';
      if (now < 0.5 && now > -3) { g.fillStyle = '#f4ead2'; g.font = '700 28px Arial Black, sans-serif'; g.textAlign = 'center'; g.fillText(t('rh.ready'), W / 2, HH * 0.4); }
      if (now > chart.end) { finish(); return; }
      raf = requestAnimationFrame(draw);
    }
    window.__rh = { chart, hit, clock };
    raf = requestAnimationFrame(draw);
    void lastJ;
  });
}
export function resultScreen(res, { label = '' } = {}) {
  const tint = { S: '#f7b500', A: '#2ea89b', B: '#f4ead2', C: '#d9a02a', D: '#c4412b' }[res.grade];
  return UI.noticeScreen(h('span', { style: { color: tint } }, res.grade), `${label ? label + ' · ' : ''}${t('rh.result', { acc: Math.round(res.acc * 100), combo: res.combo, p: res.perfect, m: res.miss })}`);
}
