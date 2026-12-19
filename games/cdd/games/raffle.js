/* 03 — RIFFA */

import { Assets } from '../assets.js';
import { Renderer } from '../render.js';
import { FX } from '../effects.js';
import { Audio } from '../audio.js';

const DRAWS = 5;
const SYMBOLS = [
  { id: 'panettone', img: 'item', tris: 340, name: { it: 'PANETTONE ARTIGIANALE', en: 'ARTISAN PANETTONE' } },
  { id: 'ticket', img: 'item', tris: 320, name: { it: 'BIGLIETTO D\'ORO', en: 'GOLDEN TICKET' } },
  { id: 'tortelli', img: 'item', tris: 400, name: { it: 'TORTELLI D\'ERBETTA', en: 'TRATTORIA TORTELLI' } },
  { id: 'gift', img: 'item', tris: 360, name: { it: 'PACCO A SORPRESA', en: 'MYSTERY GIFT' } },
  { id: 'spumante', img: 'power', tris: 380, name: { it: 'SPUMANTE RISERVA', en: 'RESERVE SPUMANTE' } },
  { id: 'mistletoe', img: 'power', tris: 330, name: { it: 'VISCHIO PORTAFORTUNA', en: 'LUCKY MISTLETOE' } }
];

const REEL_SPEEDS = [4.0, 5.1, 6.2];

function symbolImage(s) {
  return s.img === 'power' ? Assets.power(s.id) : Assets.item(s.id);
}

function mod(n, m) {
  return ((n % m) + m) % m;
}

export function createRaffle(api) {
  const state = {
    time: 0,
    score: 0,
    draws: DRAWS,
    drawHistory: [],
    pos: [0, 2, 4],
    reels: [0, 2, 4],
    bounce: [0, 0, 0],
    spin: [true, true, true],
    lastTickIdx: [0, 0, 0],
    phase: 'spin',
    comment: '',
    prizeLine: '',
    resultTimer: 0,
    over: false,
    tris: 0,
    lastWin: 0,
    celebrating: false
  };

  function startDraw() {
    state.pos = [
      Math.random() * SYMBOLS.length,
      Math.random() * SYMBOLS.length,
      Math.random() * SYMBOLS.length
    ];
    state.reels = state.pos.map((p) => Math.floor(p) % SYMBOLS.length);
    state.bounce = [0, 0, 0];
    state.spin = [true, true, true];
    state.lastTickIdx = [...state.reels];
    state.phase = 'spin';
    state.comment = '';
    state.prizeLine = '';
    state.lastWin = 0;
    state.celebrating = false;
  }

  function reset() {
    state.time = 0;
    state.score = 0;
    state.draws = DRAWS;
    state.drawHistory = [];
    state.over = false;
    state.tris = 0;
    state.resultTimer = 0;
    startDraw();
  }

  function hud() {
    api.hud({
      label: api.t('hud.score'),
      score: Math.floor(state.score),
      title: api.t('game.raffle.title'),
      sub: api.t('game.raffle.sub'),
      extra: `🎟 ${state.draws}/${DRAWS}`
    });
  }

  function isSuspense() {
    return state.phase === 'spin' && !state.spin[0] && !state.spin[1] && state.spin[2] && state.reels[0] === state.reels[1];
  }

  function reelCenterX(index) {
    return Renderer.w * (0.21 + index * 0.29);
  }

  function stopNext() {
    if (state.phase !== 'spin' || state.over) return;
    const idx = state.spin.findIndex((v) => v);
    if (idx === -1) return;
    const snapped = mod(Math.round(state.pos[idx]), SYMBOLS.length);
    state.pos[idx] = snapped;
    state.reels[idx] = snapped;
    state.spin[idx] = false;
    state.bounce[idx] = 1;
    Audio.sfx('stop');
    FX.burst(reelCenterX(idx), Renderer.h * 0.40, '#f4cf7a', 10, 85);
    FX.ring(reelCenterX(idx), Renderer.h * 0.40, '#ffdc3d', 48);
    if (state.spin.every((v) => !v)) {
      evaluate();
    }
    hud();
  }

  function evaluate() {
    const counts = {};
    for (const s of state.reels) counts[s] = (counts[s] || 0) + 1;
    const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    const topSymbolIdx = Number(entries[0][0]);
    const max = entries[0][1];
    const topSym = SYMBOLS[topSymbolIdx];

    let win = 25;
    if (max === 3) {
      win = topSym.tris;
      state.tris++;
      state.celebrating = true;
      state.prizeLine = topSym.name[api.lang];
      state.comment = api.lang === 'en'
        ? `TRIPLE ${topSym.name.en}! The raffle is yours!`
        : `TRIS DI ${topSym.name.it}! La riffa è tua!`;
      Audio.sfx('jackpot');
      FX.flash('#f4cf7a', 0.32);
      FX.confetti(Renderer.w / 2, Renderer.h * 0.34, 42);
      FX.shake(0.5);
    } else if (max === 2) {
      win = 115;
      state.celebrating = true;
      state.prizeLine = topSym.name[api.lang];
      state.comment = api.lang === 'en'
        ? `Two of a kind: ${topSym.name.en}! Almost a jackpot.`
        : `Coppia di ${topSym.name.it}! Ci sei quasi.`;
      Audio.sfx('win');
      FX.burst(Renderer.w / 2, Renderer.h * 0.36, '#ffdc3d', 16, 150);
    } else {
      state.celebrating = false;
      state.prizeLine = '';
      state.comment = api.lang === 'en'
        ? 'Nothing this time. Classic company raffle.'
        : 'Niente stavolta. Classica riffa aziendale.';
      Audio.sfx('fail');
    }

    state.lastWin = win;
    state.score += win;
    state.drawHistory.push(max);
    state.phase = 'result';
    state.resultTimer = max === 3 ? 1.85 : 1.35;
    FX.floatText(Renderer.w / 2, Renderer.h * 0.21, '+' + win, max === 3 ? '#ffdc3d' : '#fff3dc', max === 3 ? 30 : 24);
    hud();
  }

  function nextDraw() {
    state.draws--;
    if (state.draws <= 0) {
      state.over = true;
      Audio.sfx(state.tris ? 'jackpot' : 'win');
      api.finish({
        score: Math.floor(state.score),
        tris: state.tris,
        message: api.lang === 'en'
          ? `THREE OF A KIND: ${state.tris}/${DRAWS}`
          : `TRIS OTTENUTI: ${state.tris}/${DRAWS}`
      }, 0.48);
      return;
    }
    startDraw();
    hud();
  }

  function update(dt) {
    if (state.over) return;
    state.time += dt;

    for (let i = 0; i < 3; i++) {
      if (state.bounce[i] > 0) state.bounce[i] = Math.max(0, state.bounce[i] - dt * 5.2);
    }

    if (state.phase === 'spin') {
      const suspense = isSuspense();
      for (let i = 0; i < 3; i++) {
        if (!state.spin[i]) continue;
        const speed = suspense && i === 2 ? 3.5 : REEL_SPEEDS[i];
        state.pos[i] = mod(state.pos[i] + speed * dt, SYMBOLS.length);
        const currIdx = Math.floor(state.pos[i]);
        state.reels[i] = currIdx;
        if (suspense && i === 2 && currIdx !== state.lastTickIdx[i]) {
          state.lastTickIdx[i] = currIdx;
          Audio.sfx('tick');
        }
      }
    } else {
      state.resultTimer -= dt;
      if (state.resultTimer <= 0) nextDraw();
    }
  }

  /* Reel box. Short landscape phones pull the reels up under the HUD so the
   * hint and speech bubble fit below them instead of covering them. */
  function reelBox() {
    const h = Renderer.h;
    const short = h < 500;
    return {
      top: short ? 96 : Math.max(122, h * 0.22),
      height: Math.min(h * 0.34, 290),
      pipY: short ? 84 : Math.max(96, h * 0.165),
      short
    };
  }

  function drawReel(ctx, index, suspense) {
    const w = Renderer.w;
    const h = Renderer.h;
    const cardW = Math.min(w * 0.25, 168);
    const box = reelBox();
    const cardH = box.height;
    const cx = reelCenterX(index);
    const x = cx - cardW / 2;
    const y = box.top;
    const locked = !state.spin[index];
    const glowGold = (suspense && index === 2) || (state.phase === 'result' && state.celebrating);

    const stroke = glowGold ? '#ffdc3d' : locked ? 'rgba(57, 169, 107, 0.75)' : 'rgba(244, 207, 122, 0.42)';
    Renderer.panel(x, y, cardW, cardH, 'rgba(24, 8, 13, 0.95)', stroke);

    // Inner clipped drum window
    const pad = 10;
    const wx = x + pad;
    const wy = y + pad;
    const ww = cardW - pad * 2;
    const wh = cardH - pad * 2 - 28;

    ctx.save();
    Renderer.roundRect(wx, wy, ww, wh, 10);
    ctx.clip();

    const windowBg = ctx.createRadialGradient(cx, wy + wh / 2, 4, cx, wy + wh / 2, Math.max(ww, wh) * 0.62);
    windowBg.addColorStop(0, 'rgba(128, 22, 38, 0.96)');
    windowBg.addColorStop(0.55, 'rgba(58, 10, 20, 0.97)');
    windowBg.addColorStop(1, 'rgba(16, 4, 9, 0.99)');
    ctx.fillStyle = windowBg;
    ctx.fillRect(wx, wy, ww, wh);

    const basePos = state.pos[index];
    const centerIdx = Math.floor(basePos);
    const frac = basePos - centerIdx;
    const slotH = wh * 0.66;
    const bounceOffset = Math.sin(state.bounce[index] * Math.PI) * 10;
    const iconSize = Math.min(ww * 0.78, slotH * 0.86);

    for (let offset = -1; offset <= 1; offset++) {
      const symIdx = mod(centerIdx + offset, SYMBOLS.length);
      const sym = SYMBOLS[symIdx];
      const img = symbolImage(sym);
      const sy = wy + wh / 2 + (offset - frac) * slotH + bounceOffset;
      const distNorm = Math.min(1, Math.abs(sy - (wy + wh / 2)) / (wh * 0.55));
      const alpha = Math.max(0.2, 1 - distNorm * 0.75);
      const scale = 1 - distNorm * 0.18;
      Renderer.spriteFit(img, cx, sy, iconSize * scale, iconSize * scale, alpha, 0.5);
    }

    // Center payline highlight
    ctx.strokeStyle = glowGold ? 'rgba(255, 220, 61, 0.72)' : 'rgba(244, 207, 122, 0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(wx + 6, wy + wh / 2);
    ctx.lineTo(wx + ww - 6, wy + wh / 2);
    ctx.stroke();

    // Top and bottom drum curvature shade
    const shade = ctx.createLinearGradient(0, wy, 0, wy + wh);
    shade.addColorStop(0, 'rgba(8, 2, 5, 0.62)');
    shade.addColorStop(0.24, 'rgba(8, 2, 5, 0)');
    shade.addColorStop(0.76, 'rgba(8, 2, 5, 0)');
    shade.addColorStop(1, 'rgba(8, 2, 5, 0.66)');
    ctx.fillStyle = shade;
    ctx.fillRect(wx, wy, ww, wh);
    ctx.restore();

    // Inner gold frame
    ctx.save();
    ctx.strokeStyle = glowGold ? '#ffdc3d' : 'rgba(244, 207, 122, 0.5)';
    ctx.lineWidth = glowGold ? 2.5 : 1.5;
    Renderer.roundRect(wx, wy, ww, wh, 10);
    ctx.stroke();
    ctx.restore();

    // Status footer under drum
    const footerY = y + cardH - 17;
    if (locked) {
      Renderer.text('✓ ' + (index + 1), cx, footerY, Math.min(13, cardW * 0.11), '#39a96b', 'center', 800);
    } else if (suspense && index === 2) {
      const blink = Math.sin(state.time * 14) > 0 ? '#ff5a68' : '#ffdc3d';
      Renderer.text(api.lang === 'en' ? 'MATCH 3?!' : 'TRIS?!', cx, footerY, Math.min(13, cardW * 0.11), blink, 'center', 800);
    } else {
      Renderer.text('• • •', cx, footerY, Math.min(14, cardW * 0.12), '#f4cf7a', 'center', 700);
    }
  }

  function draw(ctx) {
    const w = Renderer.w;
    const h = Renderer.h;
    Renderer.cover(Assets.bg('raffle'), 1.05);
    Renderer.vignette(0.4, 0.56);

    const suspense = isSuspense();

    // Draw progress pips above reels
    const box = reelBox();
    const pipY = box.pipY;
    const pipGap = 24;
    const pipStart = w / 2 - ((DRAWS - 1) * pipGap) / 2;
    for (let i = 0; i < DRAWS; i++) {
      const done = i < state.drawHistory.length;
      const current = i === state.drawHistory.length;
      const val = state.drawHistory[i] || 0;
      ctx.save();
      ctx.beginPath();
      ctx.arc(pipStart + i * pipGap, pipY, current ? 7 : 5.5, 0, Math.PI * 2);
      ctx.fillStyle = done
        ? (val === 3 ? '#ffdc3d' : val === 2 ? '#39a96b' : 'rgba(255,243,220,0.45)')
        : current ? '#e0263a' : 'rgba(255,243,220,0.22)';
      ctx.fill();
      if (current) {
        ctx.strokeStyle = '#ffdc3d';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.restore();
    }

    for (let i = 0; i < 3; i++) drawReel(ctx, i, suspense);

    // Host on right, cheering colleague on left when winning
    const hostH = Math.min(h * 0.27, 235);
    const hostW = hostH * (512 / 768);
    const hostBounce = state.celebrating ? Math.abs(Math.sin(state.time * 10)) * 10 : Math.sin(state.time * 2.5) * 2;
    Renderer.shadow(w * 0.87, h - 18, hostW * 0.55, hostW * 0.14, 0.36);
    Renderer.sprite(Assets.char('host'), w * 0.87, h - hostH * 0.94 - hostBounce, hostW, hostH);

    if (state.celebrating) {
      const cheerH = hostH * 0.86;
      const cheerW = cheerH * (512 / 768);
      const cheerBounce = Math.abs(Math.sin(state.time * 11 + 1)) * 12;
      Renderer.shadow(w * 0.13, h - 18, cheerW * 0.55, cheerW * 0.14, 0.34);
      Renderer.sprite(Assets.char('colleague'), w * 0.13, h - cheerH * 0.94 - cheerBounce, cheerW, cheerH);
    }

    // Center info / speech bubble cleanly positioned between reels and #actionBar
    const cardBottom = box.top + box.height;
    const bubbleY = box.short ? cardBottom + 10 : Math.min(h - 168, cardBottom + 18);
    const bw = Math.min(w * 0.64, 380);

    if (state.comment) {
      const bh = 74;
      Renderer.panel(w / 2 - bw / 2, bubbleY, bw, bh, 'rgba(22, 7, 12, 0.96)', state.celebrating ? '#ffdc3d' : 'rgba(244, 207, 122, 0.5)');
      Renderer.wrapText(state.comment, w / 2, bubbleY + 14, bw - 26, 20, Math.min(15, w * 0.038), '#fff3dc');
    } else if (suspense) {
      const pulse = 0.78 + Math.sin(state.time * 10) * 0.22;
      ctx.save();
      ctx.globalAlpha = pulse;
      Renderer.panel(w / 2 - bw / 2, bubbleY, bw, 46, '#ffdc3d', '#140608');
      Renderer.text(
        api.lang === 'en' ? '✨ MATCH THE 3RD REEL FOR TRIS! ✨' : '✨ FERMA IL 3° RULLO PER IL TRIS! ✨',
        w / 2, bubbleY + 23, Math.min(13, w * 0.033), '#140608', 'center', 800
      );
      ctx.restore();
    } else {
      const nextReel = state.spin.findIndex((v) => v) + 1;
      const label = api.lang === 'en'
        ? `REEL ${nextReel}/3 · 3× = 320–400 · 2× = 115`
        : `RULLO ${nextReel}/3 · TRIS = 320–400 · COPPIA = 115`;
      Renderer.outlinedText(label, w / 2, bubbleY + 22, Math.min(13, w * 0.032), '#fff3dc');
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
