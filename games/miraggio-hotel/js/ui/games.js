/* Miraggio Hotel — minigiochi: Memoria (Leo), Gabbiani (Tino), Ritmo (Max). Ognuno ritorna { score, stars } o null. */
import { $, h } from './ui.js';

const INFO = {
  memoria: { title: 'Memoria con Leo', rules: 'Trova le 8 coppie. Meno mosse fai, più stelle prendi: 3 stelle con 12 mosse o meno.' },
  gabbiani: { title: 'Gabbiani con Tino', rules: 'I gabbiani puntano le patatine! Toccali prima che arrivino al piatto. 30 secondi.' },
  ritmo: { title: 'Ritmo con Max', rules: 'Tocca la corsia quando la nota arriva sulla linea. Ascolta il battito.' }
};

export class Games {
  constructor(audio) { this.audio = audio; this.active = null; this.root = $('#game'); }
  play(game) {
    return new Promise((resolve) => {
      this.active = game;
      const info = INFO[game];
      const stage = h('div', { class: 'gstage' });
      const hud = h('div', { class: 'ghud' }, h('b', { text: info.title }), h('span', { class: 'gscore', text: '' }), h('button', { class: 'gquit', 'aria-label': 'Esci', onclick: () => finish(null) }, '✕'));
      this.root.replaceChildren(hud, stage);
      this.root.classList.add('on');
      const scoreEl = $('.gscore', hud);
      let ended = false;
      const finish = (res) => {
        if (ended) return;
        ended = true;
        if (this.stop) this.stop();
        this.stop = null;
        if (!res) { close(null); return; }
        stage.replaceChildren(h('div', { class: 'gcard' },
          h('h3', { text: game === 'memoria' ? '★'.repeat(res.stars) + '☆'.repeat(3 - res.stars) : res.score + ' punti' }),
          h('p', { text: game === 'memoria' ? res.moves + ' mosse' : res.note || '' }),
          h('button', { class: 'wide primary', onclick: () => close(res) }, 'Raccogli')));
        this.audio.sfx('win');
      };
      const close = (res) => { this.root.classList.remove('on'); this.root.replaceChildren(); this.active = null; resolve(res); };
      stage.append(h('div', { class: 'gcard' }, h('p', { text: info.rules }), h('button', { class: 'wide primary', onclick: () => { this.audio.unlock(); this[game](stage, scoreEl, finish); } }, 'Inizia')));
    });
  }

  memoria(stage, scoreEl, finish) {
    const icons = ['🎲', '🎈', '🍹', '🌴', '🎷', '🔑', '🐚', '⭐'];
    const deck = [...icons, ...icons].map((v, i) => ({ v, i, open: false, done: false })).sort(() => Math.random() - 0.5);
    let first = null, lock = false, moves = 0, pairs = 0;
    const grid = h('div', { class: 'memgrid' });
    const upd = () => { scoreEl.textContent = moves + ' mosse'; };
    deck.forEach((card) => {
      const b = h('button', { class: 'mcard', 'aria-label': 'Carta coperta' });
      card.el = b;
      b.addEventListener('click', () => {
        if (lock || card.open || card.done) return;
        card.open = true; b.classList.add('open'); b.textContent = card.v; b.setAttribute('aria-label', card.v);
        this.audio.sfx('flip');
        if (!first) { first = card; return; }
        moves++; upd();
        if (first.v === card.v) {
          first.done = card.done = true; first.el.classList.add('done'); b.classList.add('done');
          first = null; pairs++;
          this.audio.sfx('pair');
          if (pairs === 8) setTimeout(() => finish({ score: 8, moves, stars: moves <= 12 ? 3 : moves <= 16 ? 2 : 1 }), 450);
        } else {
          lock = true;
          const a = first; first = null;
          setTimeout(() => { for (const c of [a, card]) { c.open = false; c.el.classList.remove('open'); c.el.textContent = ''; c.el.setAttribute('aria-label', 'Carta coperta'); } lock = false; }, 700);
        }
      });
      grid.append(b);
    });
    stage.replaceChildren(grid);
    upd();
  }

  gabbiani(stage, scoreEl, finish) {
    const cv = h('canvas', { class: 'gcanvas' });
    stage.replaceChildren(cv);
    const g = cv.getContext('2d');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = stage.clientWidth, H = stage.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px';
    g.scale(dpr, dpr);
    const plate = { x: W / 2, y: H * 0.72 };
    let gulls = [], score = 0, stolen = 0, t = 0, spawn = 0, last = performance.now(), raf = 0, poofs = [];
    const dur = 30;
    const add = () => {
      const side = Math.random() < 0.5 ? -1 : 1;
      const sp = 70 + t * 4.5 + Math.random() * 40;
      gulls.push({ x: side < 0 ? -30 : W + 30, y: 40 + Math.random() * H * 0.45, vx: 0, vy: 0, sp, flap: Math.random() * 6, side });
    };
    const tap = (e) => {
      const r = cv.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      for (let i = gulls.length - 1; i >= 0; i--) {
        const q = gulls[i];
        if (Math.hypot(q.x - x, q.y - y) < 34) { gulls.splice(i, 1); score++; poofs.push({ x: q.x, y: q.y, t: 0 }); this.audio.sfx('shoo'); return; }
      }
    };
    cv.addEventListener('pointerdown', tap);
    const loop = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
      spawn -= dt;
      if (spawn <= 0 && t < dur) { add(); spawn = Math.max(0.35, 1.1 - t * 0.025); }
      for (let i = gulls.length - 1; i >= 0; i--) {
        const q = gulls[i];
        const dx = plate.x - q.x, dy = plate.y - q.y, d = Math.hypot(dx, dy);
        q.x += dx / d * q.sp * dt; q.y += dy / d * q.sp * dt; q.flap += dt * 12;
        if (d < 26) { gulls.splice(i, 1); stolen++; this.audio.sfx('nope'); }
      }
      // disegno
      const sky = g.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#7fd0ff'); sky.addColorStop(0.7, '#ffe3b0'); sky.addColorStop(1, '#f0b37a');
      g.fillStyle = sky; g.fillRect(0, 0, W, H);
      g.fillStyle = '#e9d6b8'; g.fillRect(0, H * 0.78, W, H * 0.22);
      g.fillStyle = '#fff'; g.beginPath(); g.ellipse(plate.x, plate.y + 8, 46, 16, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffc94d';
      for (let k = 0; k < Math.max(0, 9 - stolen); k++) g.fillRect(plate.x - 26 + (k % 5) * 11, plate.y - 4 - Math.floor(k / 5) * 7, 5, 18);
      for (const q of gulls) drawGull(g, q);
      for (const p of poofs) { p.t += dt; g.fillStyle = 'rgba(255,255,255,' + (1 - p.t * 2) + ')'; g.beginPath(); g.arc(p.x, p.y, 12 + p.t * 50, 0, Math.PI * 2); g.fill(); }
      poofs = poofs.filter((p) => p.t < 0.5);
      scoreEl.textContent = score + ' · ' + Math.max(0, Math.ceil(dur - t)) + 's';
      if (t >= dur && !gulls.length) { finish({ score, note: stolen ? 'Patatine rubate: ' + stolen : 'Nemmeno una patatina persa!' }); return; }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    this.stop = () => { cancelAnimationFrame(raf); cv.removeEventListener('pointerdown', tap); };
  }

  ritmo(stage, scoreEl, finish) {
    const lanes = 3;
    const bpm = 104, beat = 60 / bpm;
    const notes = [];
    // 34 note su 3 corsie, in un giro che cresce
    const pattern = [0, 1, 2, 1, 0, 2, 1, 1, 0, 0, 2, 2, 1, 0, 2, 1];
    let tt = 2;
    for (let i = 0; i < 34; i++) {
      const lane = i > 16 && i % 3 === 0 ? (pattern[i % 16] + 1) % lanes : pattern[i % 16];
      notes.push({ time: tt, lane, hit: false, miss: false });
      tt += i >= 16 ? beat * 0.5 : beat;
    }
    const cv = h('canvas', { class: 'gcanvas' });
    const pads = h('div', { class: 'pads' }, [0, 1, 2].map((l) => h('button', { class: 'pad' + l, 'aria-label': 'Corsia ' + (l + 1) })));
    stage.replaceChildren(cv, pads);
    const g = cv.getContext('2d');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = stage.clientWidth, H = stage.clientHeight - 96;
    cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px';
    g.scale(dpr, dpr);
    const lineY = H - 40, speed = H * 0.55;
    let score = 0, combo = 0, raf = 0, flash = [0, 0, 0], label = '', labelT = 0;
    const start = this.audio.now() + 0.1;
    this.audio.beat(start, beat, 44);
    const nowT = () => this.audio.now() - start;
    const press = (l) => {
      const t = nowT();
      flash[l] = 0.2;
      let best = null;
      for (const n of notes) if (!n.hit && !n.miss && n.lane === l && Math.abs(n.time - t) < 0.22 && (!best || Math.abs(n.time - t) < Math.abs(best.time - t))) best = n;
      if (!best) { combo = 0; return; }
      best.hit = true;
      const err = Math.abs(best.time - t);
      const pts = err < 0.07 ? 3 : 2;
      combo++;
      score += pts + (combo >= 8 ? 1 : 0);
      label = err < 0.07 ? 'Perfetto!' : 'Bene'; labelT = 0.5;
      this.audio.sfx(err < 0.07 ? 'perfect' : 'hit');
    };
    [...pads.children].forEach((b, l) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); press(l); }));
    const key = (e) => { const l = { a: 0, s: 1, d: 2, ArrowLeft: 0, ArrowDown: 1, ArrowRight: 2 }[e.key]; if (l != null) press(l); };
    window.addEventListener('keydown', key);
    const end = notes[notes.length - 1].time + 1.2;
    let last = performance.now();
    const loop = (now) => {
      const dt = (now - last) / 1000; last = now;
      const t = nowT();
      g.fillStyle = '#1d1440'; g.fillRect(0, 0, W, H);
      const lw = W / lanes;
      const cols = ['#ff5dc8', '#7b6cff', '#3ddc97'];
      for (let l = 0; l < lanes; l++) {
        g.fillStyle = 'rgba(255,255,255,' + (0.04 + flash[l]) + ')';
        g.fillRect(l * lw + 4, 0, lw - 8, H);
        flash[l] = Math.max(0, flash[l] - dt);
      }
      g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(0, lineY - 2, W, 4);
      for (const n of notes) {
        if (n.hit) continue;
        if (!n.miss && t - n.time > 0.22) { n.miss = true; combo = 0; }
        const y = lineY - (n.time - t) * speed;
        if (y < -20 || y > H + 20) continue;
        g.fillStyle = n.miss ? 'rgba(255,255,255,0.2)' : cols[n.lane];
        g.beginPath(); g.arc(n.lane * lw + lw / 2, y, 18, 0, Math.PI * 2); g.fill();
      }
      if (labelT > 0) { labelT -= dt; g.fillStyle = '#fff'; g.font = '800 22px system-ui'; g.textAlign = 'center'; g.fillText(label, W / 2, H * 0.35); }
      scoreEl.textContent = score + (combo > 3 ? ' · x' + combo : '');
      if (t > end) { finish({ score, note: 'Note prese: ' + notes.filter((n) => n.hit).length + ' su ' + notes.length }); return; }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    this.stop = () => { cancelAnimationFrame(raf); window.removeEventListener('keydown', key); this.audio.stopBeat(); };
  }
}

function drawGull(g, q) {
  const w = Math.sin(q.flap) * 10;
  g.save();
  g.translate(q.x, q.y);
  if (q.side > 0) g.scale(-1, 1);
  g.fillStyle = '#ffffff'; g.strokeStyle = '#5b6470'; g.lineWidth = 2;
  g.beginPath(); g.ellipse(0, 0, 18, 10, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(-4, -2); g.quadraticCurveTo(-14, -18 - w, -26, -8 - w); g.quadraticCurveTo(-12, -6, -4, -2); g.fillStyle = '#c9d1db'; g.fill(); g.stroke();
  g.beginPath(); g.arc(14, -6, 7, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill(); g.stroke();
  g.fillStyle = '#ffb03b'; g.beginPath(); g.moveTo(20, -6); g.lineTo(30, -3); g.lineTo(20, -2); g.fill();
  g.fillStyle = '#1c1c22'; g.beginPath(); g.arc(16, -8, 1.8, 0, Math.PI * 2); g.fill();
  g.restore();
}
