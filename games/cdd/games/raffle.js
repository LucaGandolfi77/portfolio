/* 03 — RIFFA */

import { Assets } from '../assets.js';
import { Renderer } from '../render.js';
import { FX } from '../effects.js';
import { Audio } from '../audio.js';

const DRAWS = 5;
const SYMBOLS = [
  { id: 'panettone', img: 'item' },
  { id: 'ticket', img: 'item' },
  { id: 'tortelli', img: 'item' },
  { id: 'gift', img: 'item' },
  { id: 'spumante', img: 'power' },
  { id: 'mistletoe', img: 'power' }
];

function symbolImage(s) {
  return s.img === 'power' ? Assets.power(s.id) : Assets.item(s.id);
}

export function createRaffle(api) {
  const state = {
    score: 0, draws: DRAWS, reels: [0, 0, 0], spin: [true, true, true],
    tick: 0, phase: 'spin', comment: '', resultTimer: 0, over: false,
    tris: 0, lastWin: 0
  };

  function reset() {
    Object.assign(state, {
      score: 0, draws: DRAWS, reels: [0, 0, 0], spin: [true, true, true],
      tick: 0, phase: 'spin', comment: '', resultTimer: 0, over: false, tris: 0, lastWin: 0
    });
  }

  function hud() {
    api.hud({
      label: api.t('hud.score'),
      score: Math.floor(state.score),
      title: api.t('game.raffle.title'),
      sub: api.t('game.raffle.sub'),
      extra: `🎟 ${state.draws}`
    });
  }

  function stopNext() {
    if (state.phase !== 'spin' || state.over) return;
    const idx = state.spin.findIndex((v) => v);
    if (idx === -1) return;
    state.spin[idx] = false;
    Audio.sfx('stop');
    FX.burst(Renderer.w * (0.22 + idx * 0.28), Renderer.h * 0.38, '#d9a441', 8, 70);
    if (state.spin.every((v) => !v)) {
      evaluate();
    }
    hud();
  }

  function evaluate() {
    const counts = {};
    for (const s of state.reels) counts[s] = (counts[s] || 0) + 1;
    const max = Math.max(...Object.values(counts));
    let win = 20;
    if (max === 3) { win = 300; state.tris++; }
    else if (max === 2) win = 100;
    state.lastWin = win;
    state.score += win;
    state.comment = max === 3
      ? (api.lang === 'en' ? 'THREE OF A KIND! The raffle is yours.' : 'TRIS! La riffa è tua.')
      : max === 2
        ? (api.lang === 'en' ? 'Two out of three. Not bad.' : 'Due su tre. Non male.')
        : (api.lang === 'en' ? 'Nothing. As usual.' : 'Niente. Come al solito.');
    state.phase = 'result';
    state.resultTimer = 1.3;
    Audio.sfx(max >= 2 ? 'win' : 'fail');
    if (max === 3) FX.flash('#d9a441', 0.3);
    FX.floatText(Renderer.w / 2, Renderer.h * 0.18, '+' + win, '#f7ecd8', 24);
    hud();
  }

  function nextDraw() {
    state.draws--;
    if (state.draws <= 0) {
      state.over = true;
      Audio.sfx(state.tris ? 'win' : 'fail');
      setTimeout(() => api.end({
        score: Math.floor(state.score),
        tris: state.tris,
        message: api.lang === 'en' ? `RAFFLE TICKETS: ${state.tris} THREE OF A KIND` : `TRIS: ${state.tris}`
      }), 500);
      return;
    }
    state.reels = state.reels.map(() => Math.floor(Math.random() * SYMBOLS.length));
    state.spin = [true, true, true];
    state.phase = 'spin';
    state.comment = '';
    hud();
  }

  function update(dt) {
    if (state.over) return;
    state.tick += dt;
    if (state.phase === 'spin') {
      if (state.tick > 0.08) {
        state.tick = 0;
        for (let i = 0; i < 3; i++) {
          if (state.spin[i]) state.reels[i] = Math.floor(Math.random() * SYMBOLS.length);
        }
      }
    } else {
      state.resultTimer -= dt;
      if (state.resultTimer <= 0) nextDraw();
    }
  }

  function drawReel(ctx, index) {
    const w = Renderer.w;
    const h = Renderer.h;
    const cardW = Math.min(w * 0.24, 170);
    const cardH = Math.min(h * 0.36, 320);
    const x = w * (0.22 + index * 0.28) - cardW / 2;
    const y = h * 0.24;
    Renderer.panel(x, y, cardW, cardH, 'rgba(247,236,216,0.97)', 'rgba(168,29,42,0.85)');
    ctx.save();
    ctx.strokeStyle = 'rgba(217,164,65,0.85)';
    ctx.lineWidth = 2;
    Renderer.roundRect(x + 8, y + 8, cardW - 16, cardH - 16, 12);
    ctx.stroke();
    ctx.restore();
    const symbol = SYMBOLS[state.reels[index]];
    const img = symbolImage(symbol);
    const size = Math.min(cardW * 0.72, cardH * 0.52);
    Renderer.sprite(img, w * (0.22 + index * 0.28), y + cardH * 0.42 - size / 2, size, size);
    Renderer.text((state.phase === 'spin' && state.spin[index]) ? '???' : '★★★★★', w * (0.22 + index * 0.28), y + cardH * 0.78, Math.min(22, cardH * 0.08), '#a81d2a', 'center', 700);
  }

  function draw(ctx) {
    const w = Renderer.w;
    const h = Renderer.h;
    Renderer.cover(Assets.bg('raffle'), 1.05);
    Renderer.vignette(0.42, 0.55);

    for (let i = 0; i < 3; i++) drawReel(ctx, i);

    // Host
    const hostH = Math.min(h * 0.30, 270);
    const hostW = hostH * (512 / 768);
    Renderer.sprite(Assets.char('host'), w * 0.86, h - hostH * 0.92, hostW, hostH);
    Renderer.shadow(w * 0.86, h - 4, hostW * 0.6, hostW * 0.14, 0.4);

    // Speech bubble
    if (state.comment) {
      const bw = Math.min(w * 0.62, 360);
      const bh = Math.min(h * 0.13, 100);
      const bx = w * 0.5 - bw / 2;
      const by = h * 0.68;
      Renderer.panel(bx, by, bw, bh, 'rgba(247,236,216,0.97)', 'rgba(168,29,42,0.8)');
      Renderer.wrapText(state.comment, w / 2, by + 16, bw - 24, 22, Math.min(16, w * 0.04), '#2b1a12');
    }

    // STOP hint
    if (state.phase === 'spin') {
      const pulse = 0.65 + Math.sin(state.tick * 8) * 0.2;
      ctx.save();
      ctx.globalAlpha = pulse;
      Renderer.panel(w * 0.3, h * 0.66, w * 0.4, 48, 'rgba(168,29,42,0.95)', 'rgba(247,236,216,0.9)');
      Renderer.text(api.lang === 'en' ? 'TAP TO STOP' : 'TOCCA PER FERMARE', w / 2, h * 0.66 + 24, Math.min(15, w * 0.038), '#f7ecd8');
      ctx.restore();
    } else if (state.lastWin) {
      Renderer.text('+' + state.lastWin, w / 2, h * 0.20, Math.min(36, w * 0.09), '#f7ecd8', 'center', 700);
    }

    FX.draw(ctx);
    FX.drawFlash(ctx, w, h);
  }

  function start() {
    reset();
    hud();
    Audio.startMusic('hub');
  }

  function pointerUp() { stopNext(); }
  function action(name) { if (name === 'stop' || name === 'primary') stopNext(); }
  function key(code) { if (code === 'Space' || code === 'Enter') stopNext(); }
  function destroy() {}

  return { start, update, draw, pointerUp, action, key, destroy };
}
