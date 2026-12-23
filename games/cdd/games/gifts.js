/* 07 — SCAMBIO DI REGALI: Secret Santa memory in two rounds. */

import { Assets } from '../assets.js';
import { Renderer, THEME } from '../render.js';
import { FX } from '../effects.js';
import { Audio } from '../audio.js';
import { shuffle, pairPoints, memoryTimeBonus, bestGrid } from './scoring.js';

const TIME = 80;
const ROUNDS = [6, 8];        // pairs per round
const ROUND_BONUS = 200;
const MISMATCH_SHOW = 0.75;   // seconds both wrong cards stay open

const FACES = [
  ['item', 'gift'], ['item', 'gift_green'], ['item', 'gift_gold'], ['item', 'gift_blue'],
  ['item', 'gift_cream'], ['item', 'panettone'], ['item', 'tortelli'], ['power', 'spumante'],
  ['power', 'espresso'], ['power', 'mistletoe'], ['item', 'flute'], ['prop', 'camera']
];

function faceImage(face) {
  const [group, id] = face;
  if (group === 'item') return Assets.item(id);
  if (group === 'power') return Assets.power(id);
  return Assets.prop(id);
}

export function createGifts(api) {
  const state = {};

  function deal() {
    const pairs = ROUNDS[state.round];
    const faces = shuffle(FACES).slice(0, pairs);
    const deck = shuffle(faces.flatMap((f, i) => [{ face: f, key: i }, { face: f, key: i }]));
    state.cards = deck.map((c) => ({ ...c, open: 0, target: 0, matched: false, pop: 0, shake: 0 }));
    state.picked = [];
    state.cursor = 0;
    state.dealT = 0;
  }

  function reset() {
    Object.assign(state, {
      time: 0, left: TIME, score: 0, round: 0, streak: 0, maxStreak: 0,
      pairs: 0, moves: 0, cards: [], picked: [], cursor: 0, wait: 0,
      dealT: 0, over: false, cleared: false, usedKeyboard: false
    });
    deal();
  }

  function hud() {
    api.hud({
      label: api.t('hud.score'),
      score: Math.floor(state.score),
      title: api.t('game.gifts.title'),
      sub: api.t('game.gifts.sub'),
      extra: `🎁 ${state.round + 1}/${ROUNDS.length} · ⏱ ${Math.ceil(state.left)}s`
    });
  }

  function layout() {
    const w = Renderer.w;
    const h = Renderer.h;
    const top = Math.max(86, h * 0.13);
    const bottom = h - Math.max(20, h * 0.04);
    const side = Math.max(12, w * 0.04);
    const grid = bestGrid(state.cards.length, w - side * 2, bottom - top, 0.78, 10);
    const cardW = Math.min(grid.cardW, 150);
    const cardH = cardW / 0.78;
    const totalW = grid.cols * cardW + (grid.cols - 1) * 10;
    const totalH = grid.rows * cardH + (grid.rows - 1) * 10;
    const x0 = (w - totalW) / 2;
    const y0 = top + (bottom - top - totalH) / 2;
    return { ...grid, cardW, cardH, x0, y0 };
  }

  function cardRect(i, L) {
    const col = i % L.cols;
    const row = Math.floor(i / L.cols);
    return { x: L.x0 + col * (L.cardW + 10), y: L.y0 + row * (L.cardH + 10), w: L.cardW, h: L.cardH };
  }

  function flip(i) {
    if (state.over || state.wait > 0 || state.dealT < 0.6) return;
    const card = state.cards[i];
    if (!card || card.matched || card.target === 1 || state.picked.length >= 2) return;
    card.target = 1;
    state.picked.push(i);
    Audio.sfx('flip');
    if (state.picked.length === 2) {
      state.moves++;
      const [a, b] = state.picked.map((k) => state.cards[k]);
      if (a.key === b.key) {
        state.streak++;
        state.maxStreak = Math.max(state.maxStreak, state.streak);
        const pts = pairPoints(state.streak);
        state.score += pts;
        state.pairs++;
        a.matched = b.matched = true;
        a.pop = b.pop = 1;
        state.picked = [];
        const L = layout();
        const r = cardRect(i, L);
        FX.burst(r.x + r.w / 2, r.y + r.h / 2, THEME.yellow, 18, 170);
        FX.floatText(r.x + r.w / 2, r.y, (state.streak > 1 ? `×${state.streak} ` : '') + '+' + pts, THEME.cream, 20);
        Audio.sfx(state.streak > 2 ? 'combo' : 'coin');
        if (state.cards.every((c) => c.matched)) roundCleared();
      } else {
        state.streak = 0;
        state.wait = MISMATCH_SHOW;
        a.shake = b.shake = 0.4;
        Audio.sfx('miss');
      }
    }
    hud();
  }

  function roundCleared() {
    state.score += ROUND_BONUS;
    Audio.sfx('win');
    FX.confetti(Renderer.w / 2, Renderer.h * 0.4, 30);
    FX.floatText(Renderer.w / 2, Renderer.h * 0.45, api.lang === 'en' ? `ROUND CLEAR +${ROUND_BONUS}` : `GIRO COMPLETATO +${ROUND_BONUS}`, THEME.yellow, 24);
    state.round++;
    if (state.round >= ROUNDS.length) {
      state.cleared = true;
      finishGame();
    } else {
      state.wait = 0.9;
      state.nextDeal = true;
    }
  }

  function finishGame() {
    if (state.over) return;
    state.over = true;
    const bonus = state.cleared ? memoryTimeBonus(state.left) : 0;
    state.score += bonus;
    if (bonus) FX.floatText(Renderer.w / 2, Renderer.h * 0.55, `⏱ +${bonus}`, THEME.yellow, 22);
    if (!state.cleared) Audio.sfx(state.pairs ? 'win' : 'fail');
    hud();
    const total = ROUNDS.reduce((a, b) => a + b, 0);
    api.finish({
      score: Math.floor(state.score),
      maxCombo: state.maxStreak > 1 ? state.maxStreak : 0,
      stats: [['results.pairs', `${state.pairs}/${total}`], ['results.moves', state.moves]],
      message: api.lang === 'en'
        ? (state.cleared ? `ALL GIFTS SWAPPED · ${Math.ceil(state.left)}s LEFT` : `PAIRS ${state.pairs}/${total}`)
        : (state.cleared ? `REGALI TUTTI SCAMBIATI · ${Math.ceil(state.left)}s RESTANTI` : `COPPIE ${state.pairs}/${total}`)
    }, 0.8);
  }

  function update(dt) {
    if (state.over) {
      for (const c of state.cards) c.open += (c.target - c.open) * Math.min(1, dt * 14);
      return;
    }
    state.time += dt;
    state.dealT += dt;
    state.left -= dt;
    if (state.left <= 0) { state.left = 0; finishGame(); return; }
    if (state.wait > 0) {
      state.wait -= dt;
      if (state.wait <= 0) {
        state.wait = 0;
        if (state.nextDeal) {
          state.nextDeal = false;
          deal();
        } else {
          for (const k of state.picked) state.cards[k].target = 0;
          state.picked = [];
        }
      }
    }
    for (const c of state.cards) {
      c.open += (c.target - c.open) * Math.min(1, dt * 14);
      if (c.pop > 0) c.pop = Math.max(0, c.pop - dt * 2.2);
      if (c.shake > 0) c.shake = Math.max(0, c.shake - dt);
    }
    if (Math.floor(state.left) !== Math.floor(state.left + dt)) hud();
  }

  function drawBack(ctx, r) {
    Renderer.panel(r.x, r.y, r.w, r.h, 'rgba(70, 10, 20, 0.96)', 'rgba(244, 207, 122, 0.75)');
    ctx.save();
    ctx.strokeStyle = 'rgba(244, 207, 122, 0.55)';
    ctx.lineWidth = 1.5;
    Renderer.roundRect(r.x + 6, r.y + 6, r.w - 12, r.h - 12, 10);
    ctx.stroke();
    // ribbon cross
    ctx.fillStyle = 'rgba(255, 220, 61, 0.85)';
    ctx.fillRect(r.x + r.w / 2 - r.w * 0.06, r.y + 6, r.w * 0.12, r.h - 12);
    ctx.fillRect(r.x + 6, r.y + r.h / 2 - r.w * 0.06, r.w - 12, r.w * 0.12);
    ctx.restore();
    Renderer.outlinedText('CDD', r.x + r.w / 2, r.y + r.h / 2, Math.max(11, r.w * 0.2), THEME.cream);
  }

  function drawFace(ctx, r, card) {
    const fill = card.matched ? 'rgba(46, 30, 8, 0.96)' : 'rgba(255, 243, 220, 0.96)';
    Renderer.panel(r.x, r.y, r.w, r.h, fill, card.matched ? THEME.yellow : 'rgba(142, 16, 32, 0.9)');
    const img = faceImage(card.face);
    Renderer.spriteFit(img, r.x + r.w / 2, r.y + r.h / 2, r.w * 0.82, r.h * 0.74, 1, 0.5);
  }

  function draw(ctx) {
    const w = Renderer.w;
    const h = Renderer.h;
    Renderer.cover(Assets.bg('gifts'), 1.04);
    Renderer.vignette(0.35, 0.55);
    ctx.save();
    ctx.fillStyle = 'rgba(8, 2, 4, 0.35)';
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
    const L = layout();
    state.cards.forEach((card, i) => {
      const r = cardRect(i, L);
      // deal-in animation
      const d = Math.max(0, Math.min(1, (state.dealT - i * 0.03) * 4));
      if (d <= 0) return;
      const sx = Math.abs(Math.cos(card.open * Math.PI));
      const showFace = card.open > 0.5;
      const shake = card.shake > 0 ? Math.sin(card.shake * 60) * 4 : 0;
      const pop = 1 + card.pop * 0.12;
      ctx.save();
      ctx.globalAlpha = d;
      ctx.translate(r.x + r.w / 2 + shake, r.y + r.h / 2 + (1 - d) * 30);
      ctx.scale(Math.max(0.04, sx) * pop, pop);
      const local = { x: -r.w / 2, y: -r.h / 2, w: r.w, h: r.h };
      if (showFace) drawFace(ctx, local, card);
      else drawBack(ctx, local);
      ctx.restore();
      if (state.usedKeyboard && i === state.cursor && !state.over) {
        ctx.save();
        ctx.strokeStyle = THEME.yellow;
        ctx.lineWidth = 3;
        Renderer.roundRect(r.x - 4, r.y - 4, r.w + 8, r.h + 8, 14);
        ctx.stroke();
        ctx.restore();
      }
    });
    if (state.streak > 1) Renderer.outlinedText(`${api.lang === 'en' ? 'STREAK' : 'SERIE'} ×${state.streak}`, w / 2, Math.max(78, h * 0.105), 16, THEME.yellow);
    FX.draw(ctx);
    FX.drawFlash(ctx, w, h);
  }

  function pickAt(x, y) {
    const L = layout();
    for (let i = 0; i < state.cards.length; i++) {
      const r = cardRect(i, L);
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
        state.cursor = i;
        flip(i);
        return;
      }
    }
  }

  function key(code) {
    const L = layout();
    const n = state.cards.length;
    const move = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1, ArrowUp: -L.cols, KeyW: -L.cols, ArrowDown: L.cols, KeyS: L.cols }[code];
    if (move !== undefined) {
      state.usedKeyboard = true;
      state.cursor = (state.cursor + move + n) % n;
      Audio.sfx('tick');
    } else if (code === 'Space' || code === 'Enter') {
      state.usedKeyboard = true;
      flip(state.cursor);
    }
  }

  function start() {
    reset();
    hud();
    Audio.startMusic('hub');
  }

  return {
    start, update, draw, key,
    pointerDown(x, y) { state.usedKeyboard = false; pickAt(x, y); },
    action() {},
    destroy() {},
    _state: state
  };
}
