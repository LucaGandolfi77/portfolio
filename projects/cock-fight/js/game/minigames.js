/* Training minigames: five 20-second games, one per stat. Logic is separated from drawing so the
   score rules are testable; `auto` plays with a bot for the automated playthroughs. */
import { makeRng } from '../sim/rng.js';
import { t, L } from '../content/strings.js';
import * as audio from '../ui/audio.js';

const L2 = (it, en) => ({ it, en });

/* ---------------- game rules (pure) ---------------- */
export const GAMES = {
  power: {
    stat: 'power', title: L2('Becca il Ritmo', 'Peck the Beat'), icon: '🌽',
    help: L2('Becca i chicchi quando passano sul cerchio. Più sei preciso, più forte diventi.', 'Peck the grains as they cross the circle. The sharper your timing, the stronger you get.'),
    buttons: [{ id: 'tap', label: L2('Becca!', 'Peck!') }],
    duration: 18,
    init(rng) { const notes = []; let tt = 1.2; for (let i = 0; i < 18; i++) { notes.push({ t: tt, hit: null }); tt += 0.55 + rng() * 0.4; } return { notes, got: 0 }; },
    press(s, id, time) {
      const n = s.notes.find((x) => x.hit == null && Math.abs(x.t - time) < 0.22);
      if (!n) return 'miss';
      const d = Math.abs(n.t - time); n.hit = d < 0.07 ? 1 : d < 0.14 ? 0.6 : 0.25; s.got += n.hit;
      return n.hit === 1 ? 'perfect' : 'good';
    },
    score(s) { return s.got / s.notes.length; },
    bot(s, time) { const n = s.notes.find((x) => x.hit == null && x.t - time < 0.03 && x.t - time > -0.05); return n ? 'tap' : null; },
  },
  speed: {
    stat: 'speed', title: L2('Sacchi Oscillanti', 'Swinging Sacks'), icon: '💨',
    help: L2('I sacchi caricano e poi oscillano: schiva quando stanno per colpirti, non prima!', 'Sacks wind up, then swing: dodge just before they hit you, not earlier!'),
    buttons: [{ id: 'dodge', label: L2('Schiva!', 'Dodge!') }],
    duration: 18,
    init(rng) { const sacks = []; let tt = 1.5; for (let i = 0; i < 11; i++) { const wind = 0.7 + rng() * 0.5; sacks.push({ start: tt, hitAt: tt + wind, side: rng() < 0.5 ? -1 : 1, res: null }); tt += wind + 0.6 + rng() * 0.5; } return { sacks, got: 0, dodgeAt: -9 }; },
    press(s, id, time) {
      if (time - s.dodgeAt < 0.35) return null;
      s.dodgeAt = time;
      const k = s.sacks.find((x) => x.res == null && time >= x.start && time <= x.hitAt + 0.05);
      if (!k) return 'early';
      const lead = k.hitAt - time;
      if (lead > 0.42) { k.res = 0; return 'early'; }
      k.res = lead < 0.18 ? 1 : 0.6; s.got += k.res; return k.res === 1 ? 'perfect' : 'good';
    },
    tick(s, time) { for (const k of s.sacks) if (k.res == null && time > k.hitAt + 0.05) { k.res = 0; return 'bonk'; } return null; },
    score(s) { return s.got / s.sacks.length; },
    bot(s, time) { const k = s.sacks.find((x) => x.res == null && x.hitAt - time < 0.12 && x.hitAt - time > 0); return k ? 'dodge' : null; },
  },
  guard: {
    stat: 'guard', title: L2('Balle di Fieno', 'Hay Bales'), icon: '🛡',
    help: L2('Tieni premuto Guardia per le balle di fieno. Lascia andare per prendere al volo le pannocchie!', 'Hold Guard for the hay bales. Let go to catch the corn cobs!'),
    buttons: [{ id: 'guard', label: L2('Guardia (tieni)', 'Guard (hold)'), hold: true }],
    duration: 18,
    init(rng) { const items = []; let tt = 1.2; for (let i = 0; i < 14; i++) { items.push({ t: tt, kind: rng() < 0.62 ? 'bale' : 'corn', res: null }); tt += 0.75 + rng() * 0.45; } return { items, got: 0, guard: false }; },
    tick(s, time) {
      for (const it of s.items) if (it.res == null && time >= it.t) {
        const ok = it.kind === 'bale' ? s.guard : !s.guard; it.res = ok ? 1 : 0; s.got += it.res;
        return ok ? (it.kind === 'bale' ? 'block' : 'catch') : 'bonk';
      }
      return null;
    },
    score(s) { return s.got / s.items.length; },
    bot(s, time) { const it = s.items.find((x) => x.res == null && x.t - time < 0.25); return it ? (it.kind === 'bale' ? 'guard+' : 'guard-') : null; },
  },
  stamina: {
    stat: 'stamina', title: L2('Corsa all’Alba', 'Dawn Run'), icon: '🏃',
    help: L2('Alterna sinistra e destra per correre. Resta nella zona verde: troppo piano perdi terreno, troppo forte ti affanni.', 'Alternate left and right to run. Stay in the green zone: too slow and you fall behind, too fast and you run out of breath.'),
    buttons: [{ id: 'L', label: L2('🦶 Sinistra', '🦶 Left') }, { id: 'R', label: L2('Destra 🦶', 'Right 🦶') }],
    duration: 18,
    init() { return { speed: 0, last: null, green: 0, total: 0, lastTap: -1 }; },
    press(s, id, time) { if (id === s.last) { s.speed = Math.max(0, s.speed - 0.12); return 'trip'; } s.last = id; s.speed = Math.min(1.2, s.speed + 0.11); s.lastTap = time; return null; },
    tick(s, time, dt) { s.speed = Math.max(0, s.speed - dt * 0.42); if (time > 1) { s.total += dt; if (s.speed >= 0.45 && s.speed <= 0.8) s.green += dt; } return null; },
    score(s) { return s.total ? Math.min(1, s.green / s.total / 0.9) : 0; },
    bot(s, time) { return s.speed < 0.6 && time - s.lastTap > 0.12 ? (s.last === 'L' ? 'R' : 'L') : null; },
  },
  spirit: {
    stat: 'spirit', title: L2('Posa da Campione', 'Champion Pose'), icon: '✨',
    help: L2('Guarda la sequenza di pose, poi ripetila. Il pubblico impazzisce per chi si ricorda tutto!', 'Watch the sequence of poses, then repeat it. The crowd goes wild for those who remember it all!'),
    buttons: [{ id: 'U', label: L2('⬆️', '⬆️') }, { id: 'Le', label: L2('⬅️', '⬅️') }, { id: 'Ri', label: L2('➡️', '➡️') }, { id: 'D', label: L2('⬇️', '⬇️') }],
    duration: 24,
    init(rng) { const P = ['U', 'Le', 'Ri', 'D']; const rounds = [3, 4, 5, 5].map((n) => Array.from({ length: n }, () => P[Math.floor(rng() * 4)])); return { rounds, r: 0, i: 0, phase: 'show', phaseT: 0, got: 0, total: rounds.flat().length, flash: null }; },
    press(s, id) {
      if (s.phase !== 'input') return null;
      const want = s.rounds[s.r][s.i]; s.flash = id;
      const ok = id === want; if (ok) s.got++;
      s.i++;
      if (!ok || s.i >= s.rounds[s.r].length) { if (!ok) s.i = s.rounds[s.r].length; s.r++; s.i = 0; s.phase = s.r >= s.rounds.length ? 'done' : 'show'; s.phaseT = 0; }
      return ok ? 'good' : 'bonk';
    },
    tick(s, time, dt) { s.phaseT += dt; if (s.phase === 'show' && s.phaseT > 0.6 + s.rounds[s.r].length * 0.6) { s.phase = 'input'; s.phaseT = 0; } return null; },
    score(s) { return s.got / s.total; },
    over(s) { return s.phase === 'done'; },
    bot(s) { return s.phase === 'input' && s.phaseT > 0.25 && (s.phaseT * 10 | 0) % 3 === 0 ? s.rounds[s.r][s.i] : null; },
  },
};

/* ---------------- runner with canvas drawing ---------------- */
export function runMinigame({ host, id, rooster, portrait, auto = false, seed = 1, speed = 1 }) {
  const G = GAMES[id];
  return new Promise((resolve) => {
    const rng = makeRng(seed);
    const s = G.init(rng);
    const root = document.createElement('div'); root.className = 'mg';
    root.innerHTML = `<header><span>${G.icon} ${L(G.title)}</span><span class="mgt">0</span></header><canvas></canvas>
      <div class="mgpad">${G.buttons.map((b) => `<button class="btnx" data-b="${b.id}">${L(b.label)}</button>`).join('')}</div>
      <div class="mghelp"><p>${L(G.help)}</p><button class="btnx primary" data-go>${t('play')}</button></div>`;
    host.append(root); document.body.classList.add('fighting');
    const canvas = root.querySelector('canvas'), g = canvas.getContext('2d'), timerEl = root.querySelector('.mgt');
    const img = new Image(); img.src = portrait;
    let time = 0, started = false, done = false, raf = 0, last = 0, fx = [], says = null, saysT = 0;
    const flash = (txt, good) => { says = txt; saysT = 0.6; fx.push({ x: 0.3, y: 0.45, t: 0, good }); };
    const react = (r) => {
      if (!r) return;
      if (r === 'perfect' || r === 'good' || r === 'block' || r === 'catch') { audio.play(r === 'perfect' ? 'counter' : 'jab'); flash(r === 'perfect' ? t('perfect') : r === 'block' ? t('blocked') : '👍', true); }
      else if (r === 'bonk' || r === 'early' || r === 'miss' || r === 'trip') { audio.play('bad'); flash(r === 'early' ? '⏱' : '💫', false); }
    };
    const press = (bid) => {
      if (!started || done) return;
      if (G.buttons.find((b) => b.id === bid)?.hold) return;
      react(G.press?.(s, bid, time));
    };
    root.querySelectorAll('[data-b]').forEach((b) => {
      const def = G.buttons.find((x) => x.id === b.dataset.b);
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); audio.unlock(); if (def.hold) s.guard = true; else press(def.id); b.classList.add('held'); });
      const up = () => { if (def.hold) s.guard = false; b.classList.remove('held'); };
      b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up);
    });
    const keys = (e) => {
      const map = { Space: G.buttons[0].id, KeyJ: G.buttons[0].id, ArrowLeft: G.buttons.find((b) => ['L', 'Le'].includes(b.id))?.id, ArrowRight: G.buttons.find((b) => ['R', 'Ri'].includes(b.id))?.id, ArrowUp: 'U', ArrowDown: 'D' };
      const bid = map[e.code]; if (!bid) return; e.preventDefault();
      const def = G.buttons.find((x) => x.id === bid); if (!def) return;
      if (def.hold) s.guard = e.type === 'keydown'; else if (e.type === 'keydown' && !e.repeat) press(bid);
    };
    window.addEventListener('keydown', keys); window.addEventListener('keyup', keys);
    const go = () => { root.querySelector('.mghelp').remove(); started = true; audio.unlock(); audio.play('bell'); };
    root.querySelector('[data-go]').addEventListener('click', go);
    if (auto) setTimeout(go, 50);

    function finish() {
      if (done) return; done = true;
      cancelAnimationFrame(raf); window.removeEventListener('keydown', keys); window.removeEventListener('keyup', keys);
      const score = Math.max(0, Math.min(1, G.score(s)));
      setTimeout(() => { root.remove(); document.body.classList.remove('fighting'); resolve({ score }); }, auto ? 30 : 600);
    }

    function frame(now) {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - (last || now)) / 1000) * speed; last = now;
      const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
      if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (started && !done) {
        // fixed sub-steps so the bot and the rules behave the same at any frame rate
        let rem = dt; while (rem > 0) { const d = Math.min(1 / 120, rem); rem -= d; time += d;
          react(G.tick?.(s, time, d));
          if (auto) { const b = G.bot(s, time); if (b === 'guard+') s.guard = true; else if (b === 'guard-') s.guard = false; else if (b) react(G.press(s, b, time)); }
        }
        if (time >= G.duration || G.over?.(s)) finish();
      }
      timerEl.textContent = Math.max(0, Math.ceil(G.duration - time));
      draw(g, w, h);
      if (saysT > 0) saysT -= dt;
    }

    function draw(g, w, h) {
      g.clearRect(0, 0, w, h);
      g.fillStyle = '#ffe2b8'; g.fillRect(0, h * 0.72, w, h * 0.28);
      const cx = w * 0.26, cy = h * 0.55, r = Math.min(w, h) * 0.15;
      const bob = Math.sin(time * 8) * 4;
      g.save(); g.beginPath(); g.arc(cx, cy + bob, r, 0, 7); g.closePath(); g.fillStyle = '#fff6e6'; g.fill(); g.clip();
      if (img.complete && img.naturalWidth) g.drawImage(img, cx - r * 1.2, cy - r * 1.25 + bob, r * 2.4, r * 2.4);
      g.restore(); g.lineWidth = 4; g.strokeStyle = '#2a1a3a'; g.beginPath(); g.arc(cx, cy + bob, r, 0, 7); g.stroke();
      g.font = `800 ${Math.round(r * 0.5)}px system-ui`; g.textAlign = 'center'; g.fillStyle = '#2a1a3a';
      const P = (x) => w * x;
      if (id === 'power') {
        const zx = cx + r + 30; g.strokeStyle = '#ff7a59'; g.lineWidth = 6; g.beginPath(); g.arc(zx, cy, 26, 0, 7); g.stroke();
        for (const n of s.notes) { if (n.hit != null) continue; const x = zx + (n.t - time) * w * 0.5; if (x < -20 || x > w + 20) continue; g.font = '30px system-ui'; g.fillText('🌽', x, cy + 10); }
      } else if (id === 'speed') {
        for (const k of s.sacks) {
          if (k.res != null || time < k.start - 0.2) continue;
          const p = Math.min(1, (time - k.start) / (k.hitAt - k.start));
          const ang = k.side * (1 - p) * 1.4, px = cx + Math.sin(ang) * h * 0.4, py = h * 0.08 + Math.cos(ang) * h * 0.4;
          g.strokeStyle = '#6a4a2a'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx, h * 0.08); g.lineTo(px, py); g.stroke();
          g.font = '44px system-ui'; g.fillText('🎒', px, py + 14);
          if (k.hitAt - time < 0.42 && k.hitAt - time > 0) { g.strokeStyle = k.hitAt - time < 0.18 ? '#fff' : '#ff3b3b'; g.lineWidth = 5; g.beginPath(); g.arc(cx, cy, r + 10 + (k.hitAt - time) * 60, 0, 7); g.stroke(); }
          break;
        }
        if (time - s.dodgeAt < 0.3) { g.font = '40px system-ui'; g.fillText('💨', cx - r - 20, cy); }
      } else if (id === 'guard') {
        if (s.guard) { g.font = `${Math.round(r * 1.1)}px system-ui`; g.fillText('🛡', cx + r * 0.7, cy + r * 0.3); }
        for (const it of s.items) { if (it.res != null) continue; const x = cx + r + (it.t - time) * w * 0.55; if (x > w + 30) continue; g.font = '38px system-ui'; g.fillText(it.kind === 'bale' ? '🌾' : '🌽', x, cy + 12 - Math.sin(Math.max(0, it.t - time) * 5) * 20); }
      } else if (id === 'stamina') {
        const bx = P(0.55), bw = P(0.38), by = h * 0.25, bh = 22;
        g.fillStyle = '#2a1a3a33'; g.fillRect(bx, by, bw, bh);
        g.fillStyle = '#57e0a8'; g.fillRect(bx + bw * 0.45 / 1.2, by, bw * 0.35 / 1.2, bh);
        g.fillStyle = '#2a1a3a'; g.fillRect(bx + bw * Math.min(1, s.speed / 1.2) - 3, by - 6, 6, bh + 12);
        const road = (time * s.speed * 400) % 80;
        g.fillStyle = '#c9a35a'; for (let x = -road; x < w; x += 80) g.fillRect(x, h * 0.74, 40, 6);
      } else if (id === 'spirit') {
        const ICON = { U: '⬆️', Le: '⬅️', Ri: '➡️', D: '⬇️' };
        const seq = s.rounds[Math.min(s.r, s.rounds.length - 1)];
        g.font = '40px system-ui';
        if (s.phase === 'show') { const k = Math.floor((s.phaseT - 0.3) / 0.6); if (k >= 0 && k < seq.length) g.fillText(ICON[seq[k]], P(0.66), h * 0.4); g.font = '18px system-ui'; g.fillText('👀', P(0.66), h * 0.25); }
        else if (s.phase === 'input') { g.font = '18px system-ui'; g.fillText(`${s.i}/${seq.length}`, P(0.66), h * 0.25); if (s.flash) { g.font = '40px system-ui'; g.fillText(ICON[s.flash], P(0.66), h * 0.4); } }
      }
      if (saysT > 0 && says) { g.font = '900 30px system-ui'; g.lineWidth = 6; g.strokeStyle = '#2a1a3a'; g.strokeText(says, w / 2, h * 0.16); g.fillStyle = '#fff6e6'; g.fillText(says, w / 2, h * 0.16); }
    }
    raf = requestAnimationFrame(frame);
  });
}
