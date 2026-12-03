/* 04 — MIGLIOR OUTFIT */

import { Assets } from '../assets.js';
import { Renderer } from '../render.js';
import { FX } from '../effects.js';
import { Audio } from '../audio.js';
import { Save, OUTFITS } from '../state.js';

const SCENARIOS = [
  { it: 'Cena con il capo', en: 'Dinner with the boss', best: 'elegant', ok: 'classic' },
  { it: 'DJ set dopo cena', en: 'DJ set after dinner', best: 'sweater', ok: 'classic' },
  { it: 'Foto di gruppo', en: 'Group photo', best: 'classic', ok: 'elegant' },
  { it: 'Bar dopo cena', en: 'After-dinner bar', best: 'elegant', ok: 'classic' },
  { it: 'Ritiro del premio', en: 'Prize ceremony', best: 'elegant', ok: 'classic' },
  { it: 'Estrazione della riffa', en: 'Raffle draw', best: 'sweater', ok: 'classic' },
  { it: 'Ballo con la zia', en: 'Dance with auntie', best: 'sweater', ok: 'classic' },
  { it: 'Uscita sotto la neve', en: 'Out in the snow', best: 'classic', ok: 'sweater' }
];

const OUTFIT_IDS = ['classic', 'elegant', 'sweater'];

export function createOutfit(api) {
  const state = {
    round: 0, score: 0, phase: 'choose', chosen: null, points: 0,
    comment: '', timer: 0, over: false, history: []
  };

  function reset() {
    Object.assign(state, {
      round: 0, score: 0, phase: 'choose', chosen: null, points: 0,
      comment: '', timer: 0, over: false, history: []
    });
  }

  function scenario() { return SCENARIOS[Math.min(state.round, SCENARIOS.length - 1)]; }

  function hud() {
    api.hud({
      label: api.t('hud.score'),
      score: Math.floor(state.score),
      title: api.t('game.outfit.title'),
      sub: api.lang === 'en' ? scenario().en : scenario().it,
      extra: `${api.t('game.round')} ${Math.min(state.round + 1, SCENARIOS.length)}/${SCENARIOS.length}`
    });
  }

  function scoreFor(id) {
    const s = scenario();
    if (id === s.best) return 100;
    if (id === s.ok) return 55;
    return 20;
  }

  function commentFor(points) {
    if (api.lang === 'en') {
      if (points >= 100) return 'Perfect. The jury approves.';
      if (points >= 50) return 'Not bad. The jury shrugs.';
      return 'The jury looks away.';
    }
    if (points >= 100) return 'Perfetto. La giuria approva.';
    if (points >= 50) return 'Non male. La giuria annuisce.';
    return 'La giuria guarda altrove.';
  }

  function choose(id) {
    if (state.phase !== 'choose' || state.over) return;
    state.chosen = id;
    state.points = scoreFor(id);
    state.score += state.points;
    state.comment = commentFor(state.points);
    state.phase = 'result';
    state.timer = 1.35;
    state.history.push({ id, points: state.points });
    Audio.sfx(state.points >= 100 ? 'win' : state.points >= 50 ? 'pop' : 'fail');
    FX.floatText(Renderer.w / 2, Renderer.h * 0.37, '+' + state.points, '#f7ecd8', 26);
    hud();
  }

  function nextRound() {
    state.round++;
    if (state.round >= SCENARIOS.length) {
      state.over = true;
      setTimeout(() => api.end({
        score: Math.floor(state.score),
        bestLook: mostUsed(),
        message: api.lang === 'en' ? 'THE JURY HAS SPOKEN' : 'LA GIURIA HA DECISO'
      }), 500);
      return;
    }
    state.phase = 'choose';
    state.chosen = null;
    state.comment = '';
    state.points = 0;
    hud();
  }

  function mostUsed() {
    const counts = {};
    for (const h of state.history) counts[h.id] = (counts[h.id] || 0) + 1;
    return Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0] || Save.data.outfit;
  }

  function update(dt) {
    if (state.over) return;
    if (state.phase === 'result') {
      state.timer -= dt;
      if (state.timer <= 0) nextRound();
    }
  }

  function cardRects() {
    const w = Renderer.w;
    const h = Renderer.h;
    const cw = Math.min(w * 0.27, 155);
    const ch = Math.min(h * 0.23, 200);
    const y = h - ch - Math.max(16, h * 0.035);
    return OUTFIT_IDS.map((id, i) => ({
      id, x: w * (0.18 + i * 0.32) - cw / 2, y, w: cw, h: ch
    }));
  }

  function draw(ctx) {
    const w = Renderer.w;
    const h = Renderer.h;
    Renderer.cover(Assets.bg('runway'), 1.04);
    Renderer.vignette(0.32, 0.55);

    // The contestant on the runway
    const outfitId = state.chosen || Save.data.outfit;
    const charH = Math.min(h * 0.35, 330);
    const charW = charH * (512 / 768);
    const bob = Math.sin(performance.now() * 0.002) * 4;
    Renderer.shadow(w / 2, h * 0.72 - 6, charW * 0.6, charW * 0.14, 0.35);
    Renderer.sprite(Assets.char(outfitId + '_front'), w / 2, h * 0.72 - charH + bob, charW, charH);

    // Scenario banner
    const bw = Math.min(w * 0.84, 520);
    const bh = Math.min(h * 0.14, 105);
    const bx = w / 2 - bw / 2;
    const by = Math.max(96, h * 0.12);
    Renderer.panel(bx, by, bw, bh, 'rgba(247,236,216,0.97)', 'rgba(168,29,42,0.85)');
    Renderer.text(api.t('game.outfit.title'), w / 2, by + 20, Math.min(14, w * 0.035), '#a81d2a', 'center', 700);
    Renderer.wrapText(api.lang === 'en' ? scenario().en : scenario().it, w / 2, by + 38, bw - 26, 20, Math.min(17, w * 0.043), '#2b1a12');

    // Judges
    const judgeH = Math.min(h * 0.13, 120);
    const judgeW = judgeH * (512 / 768);
    Renderer.sprite(Assets.char('boss'), w * 0.08, h * 0.68 - judgeH, judgeW, judgeH);
    Renderer.sprite(Assets.char('dj'), w * 0.92, h * 0.68 - judgeH, judgeW, judgeH);

    // Cards
    for (const rect of cardRects()) {
      const active = state.chosen === rect.id;
      Renderer.panel(rect.x, rect.y, rect.w, rect.h, active ? 'rgba(217,164,65,0.95)' : 'rgba(247,236,216,0.96)', 'rgba(168,29,42,0.8)');
      const imgH = rect.h * 0.62;
      const imgW = imgH * (512 / 768);
      Renderer.sprite(Assets.char(rect.id + '_front'), rect.x + rect.w / 2, rect.y + rect.h * 0.08, imgW, imgH);
      Renderer.text(OUTFITS[rect.id].label[api.lang], rect.x + rect.w / 2, rect.y + rect.h * 0.76, Math.min(13, rect.w * 0.11), '#2b1a12', 'center', 700);
      Renderer.wrapText(OUTFITS[rect.id].desc[api.lang], rect.x + rect.w / 2, rect.y + rect.h * 0.81, rect.w - 12, 9, Math.min(8, rect.w * 0.075), '#6b4b34');
    }

    // Result bubble
    if (state.comment) {
      const cw = Math.min(w * 0.76, 480);
      const ch = Math.min(h * 0.12, 92);
      const cx = w / 2 - cw / 2;
      const cy = h * 0.45;
      Renderer.panel(cx, cy, cw, ch, 'rgba(247,236,216,0.97)', 'rgba(168,29,42,0.8)');
      Renderer.wrapText(state.comment, w / 2, cy + 18, cw - 28, 20, Math.min(16, w * 0.042), '#2b1a12');
      Renderer.text('+' + state.points, w / 2, cy + ch - 18, 20, '#a81d2a', 'center', 700);
    }

    FX.draw(ctx);
    FX.drawFlash(ctx, w, h);
  }

  function pointerUp(x, y) {
    if (state.phase !== 'choose') return;
    for (const rect of cardRects()) {
      if (x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h) {
        choose(rect.id);
        return;
      }
    }
  }

  function key(code) {
    if (code === 'Digit1' || code === 'Numpad1') choose('classic');
    else if (code === 'Digit2' || code === 'Numpad2') choose('elegant');
    else if (code === 'Digit3' || code === 'Numpad3') choose('sweater');
  }

  function action(name) {
    if (name === '1') choose('classic');
    else if (name === '2') choose('elegant');
    else if (name === '3') choose('sweater');
  }

  function start() {
    reset();
    hud();
    Audio.startMusic('hub');
  }

  function destroy() {}

  return { start, update, draw, pointerUp, key, action, destroy };
}
