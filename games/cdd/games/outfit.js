/* 04 — MIGLIOR OUTFIT */

import { Assets } from '../assets.js';
import { Renderer } from '../render.js';
import { FX } from '../effects.js';
import { Audio } from '../audio.js';
import { Save, OUTFITS } from '../state.js';

const SCENARIOS = [
  {
    it: 'Cena con il capo', en: 'Dinner with the boss',
    best: 'elegant', ok: 'classic', guest: 'boss',
    quip: {
      best: { it: 'Il capo annuisce: promozione in vista!', en: 'The boss nods: promotion incoming!' },
      ok: { it: 'Sobrio, dignitoso. Il capo non commenta.', en: 'Decent enough. The boss says nothing.' },
      bad: { it: 'Il capo fissa gli alberelli sul maglione.', en: 'The boss stares at your glowing sweater.' }
    }
  },
  {
    it: 'DJ set dopo cena', en: 'DJ set after dinner',
    best: 'sweater', ok: 'classic', guest: 'dj',
    quip: {
      best: { it: 'In pista brilli più delle luci stroboscopiche!', en: 'You shine brighter than the club strobes!' },
      ok: { it: 'Comodo per ballare fino a tardi.', en: 'Comfortable enough for the dance floor.' },
      bad: { it: 'Troppo rigido per scatenarsi sotto cassa.', en: 'Way too stiff for the dance floor.' }
    }
  },
  {
    it: 'Foto di gruppo', en: 'Group photo',
    best: 'classic', ok: 'elegant', guest: 'photographer', flash: true,
    quip: {
      best: { it: 'Click! In prima fila sul calendario aziendale.', en: 'Snap! Front row on the company calendar.' },
      ok: { it: 'Elegante, ma un po\' da matrimonio.', en: 'Classy, maybe a bit wedding-vibes.' },
      bad: { it: 'Il fotografo ti mette dietro l\'albero.', en: 'The photographer puts you behind the tree.' }
    }
  },
  {
    it: 'Bar dopo cena', en: 'After-dinner bar',
    best: 'elegant', ok: 'classic', guest: 'waiter',
    quip: {
      best: { it: 'Il barista ti offre l\'amaro della casa.', en: 'The bartender pours you one on the house.' },
      ok: { it: 'Perfetto per due chiacchiere al bancone.', en: 'Solid look for chatting at the bar.' },
      bad: { it: 'Troppo caldo vicino alla macchina del caffè.', en: 'Way too warm by the espresso machine.' }
    }
  },
  {
    it: 'Ritiro del premio', en: 'Prize ceremony',
    best: 'elegant', ok: 'classic', guest: 'host',
    quip: {
      best: { it: 'Standing ovation in sala! Che portamento.', en: 'Standing ovation! Pure class on stage.' },
      ok: { it: 'Applauso convinto da tutta la tavolata.', en: 'Warm applause from the whole table.' },
      bad: { it: 'L\'host trattiene a stento una risata.', en: 'The host can barely hold back a laugh.' }
    }
  },
  {
    it: 'Estrazione della riffa', en: 'Raffle draw',
    best: 'sweater', ok: 'classic', guest: 'host',
    quip: {
      best: { it: 'Il brutto maglione attira la fortuna!', en: 'The ugly sweater is a pure luck magnet!' },
      ok: { it: 'Look affidabile da veterano della tombola.', en: 'Reliable bingo-veteran energy.' },
      bad: { it: 'Troppo serio per urlare "AMBO!" in sala.', en: 'Too serious to yell "BINGO!" in the hall.' }
    }
  },
  {
    it: 'Ballo con la zia', en: 'Dance with auntie',
    best: 'sweater', ok: 'classic', guest: 'zia',
    quip: {
      best: { it: 'La zia impazzisce di gioia: "Che bel maglione!"', en: 'Auntie loves it: "What a lovely sweater!"' },
      ok: { it: 'La zia approva e ti stringe le guance.', en: 'Auntie approves and pinches your cheeks.' },
      bad: { it: 'La zia dice: "Copriti, prendi freddo!"', en: 'Auntie says: "Put a sweater on, you\'ll freeze!"' }
    }
  },
  {
    it: 'Uscita sotto la neve', en: 'Out in the snow',
    best: 'classic', ok: 'sweater', guest: 'colleague', snow: true,
    quip: {
      best: { it: 'Berretto e sciarpa: invincibile a Fidenza!', en: 'Beanie and scarf: invincible in Fidenza!' },
      ok: { it: 'Caldo quanto basta fino al parcheggio.', en: 'Warm enough to reach the parking lot.' },
      bad: { it: 'Brrr! In giacca sotto la neve si batte i denti.', en: 'Brrr! Freezing in a suit jacket!' }
    }
  }
];

const OUTFIT_IDS = ['classic', 'elegant', 'sweater'];

export function createOutfit(api) {
  const state = {
    time: 0,
    round: 0,
    score: 0,
    streak: 0,
    perfects: 0,
    phase: 'choose',
    chosen: null,
    hovered: null,
    points: 0,
    bonus: 0,
    paddleScores: [0, 0, 0],
    paddleAnim: 0,
    comment: '',
    timer: 0,
    over: false,
    history: [],
    snow: []
  };

  function reset() {
    Object.assign(state, {
      time: 0,
      round: 0,
      score: 0,
      streak: 0,
      perfects: 0,
      phase: 'choose',
      chosen: null,
      hovered: null,
      points: 0,
      bonus: 0,
      paddleScores: [0, 0, 0],
      paddleAnim: 0,
      comment: '',
      timer: 0,
      over: false,
      history: [],
      snow: Array.from({ length: 28 }, () => ({
        x: Math.random(), y: Math.random(), r: 1.5 + Math.random() * 2.5, v: 0.08 + Math.random() * 0.14
      }))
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

  function evaluatePick(id) {
    const s = scenario();
    if (id === s.best) return { tier: 'best', points: 100, paddles: [10, 10, 10] };
    if (id === s.ok) return { tier: 'ok', points: 60, paddles: [7, 8, 7] };
    return { tier: 'bad', points: 25, paddles: [3, 4, 3] };
  }

  function choose(id) {
    if (state.phase !== 'choose' || state.over) return;
    const s = scenario();
    const res = evaluatePick(id);
    state.chosen = id;
    state.points = res.points;
    state.paddleScores = res.paddles;
    state.paddleAnim = 0;

    if (res.tier === 'best') {
      state.perfects++;
      state.streak++;
      state.bonus = state.streak >= 2 ? 25 : 0;
    } else {
      state.streak = 0;
      state.bonus = 0;
    }

    const gained = state.points + state.bonus;
    state.score += gained;
    state.comment = s.quip[res.tier][api.lang];
    state.phase = 'result';
    state.timer = 1.55;
    state.history.push({ id, points: gained });

    if (s.flash) {
      Audio.sfx('camera');
      FX.flash('#ffffff', 0.35);
    }

    if (res.tier === 'best') {
      Audio.sfx('win');
      FX.confetti(Renderer.w / 2, Renderer.h * 0.44, 24);
    } else if (res.tier === 'ok') {
      Audio.sfx('pop');
      FX.burst(Renderer.w / 2, Renderer.h * 0.44, '#f4cf7a', 12, 120);
    } else {
      Audio.sfx('fail');
    }

    const label = state.bonus ? `+${state.points} (+${state.bonus} 🔥)` : `+${state.points}`;
    FX.floatText(Renderer.w / 2, Renderer.h * 0.35, label, res.tier === 'best' ? '#ffdc3d' : '#fff3dc', 24);
    hud();
  }

  function nextRound() {
    state.round++;
    if (state.round >= SCENARIOS.length) {
      state.over = true;
      Audio.sfx(state.perfects >= 4 ? 'jackpot' : 'win');
      setTimeout(() => api.end({
        score: Math.floor(state.score),
        bestLook: mostUsed(),
        perfects: state.perfects,
        message: api.lang === 'en'
          ? `PERFECT LOOKS: ${state.perfects}/${SCENARIOS.length}`
          : `LOOK PERFETTI: ${state.perfects}/${SCENARIOS.length}`
      }), 500);
      return;
    }
    state.phase = 'choose';
    state.chosen = null;
    state.comment = '';
    state.points = 0;
    state.bonus = 0;
    hud();
  }

  function mostUsed() {
    const counts = {};
    for (const h of state.history) counts[h.id] = (counts[h.id] || 0) + 1;
    return Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0] || Save.data.outfit;
  }

  function update(dt) {
    if (state.over) return;
    state.time += dt;
    if (state.phase === 'result') {
      state.paddleAnim = Math.min(1, state.paddleAnim + dt * 5.5);
      state.timer -= dt;
      if (state.timer <= 0) nextRound();
    }
    if (scenario().snow) {
      for (const f of state.snow) {
        f.y = (f.y + f.v * dt) % 1;
        f.x = (f.x + Math.sin(state.time * 2 + f.r) * 0.02 * dt + 1) % 1;
      }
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

  function drawJudgePaddle(ctx, x, y, scoreVal) {
    if (state.phase !== 'result') return;
    const pop = Math.min(1, state.paddleAnim);
    const rise = (1 - pop) * 28;
    const py = y - 24 + rise;
    ctx.save();
    ctx.globalAlpha = pop;
    ctx.strokeStyle = 'rgba(244, 207, 122, 0.75)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x, py + 14);
    ctx.lineTo(x, py + 34);
    ctx.stroke();
    const fill = scoreVal >= 10 ? '#ffdc3d' : scoreVal >= 7 ? '#f4cf7a' : '#8e1020';
    const ink = scoreVal <= 4 ? '#fff3dc' : '#140608';
    Renderer.panel(x - 20, py - 18, 40, 34, fill, 'rgba(20, 6, 11, 0.9)');
    Renderer.text(String(scoreVal), x, py - 1, 17, ink, 'center', 800);
    ctx.restore();
  }

  function draw(ctx) {
    const w = Renderer.w;
    const h = Renderer.h;
    const s = scenario();
    Renderer.cover(Assets.bg('runway'), 1.04);
    Renderer.vignette(0.32, 0.56);

    // Optional snow for the snow exit scenario
    if (s.snow) {
      ctx.save();
      ctx.fillStyle = '#fff3dc';
      for (const f of state.snow) {
        ctx.globalAlpha = 0.65;
        ctx.beginPath();
        ctx.arc(f.x * w, f.y * h, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Warm runway spotlight behind contestant
    ctx.save();
    const spot = ctx.createRadialGradient(w / 2, h * 0.50, 10, w / 2, h * 0.52, Math.min(w, h) * 0.36);
    spot.addColorStop(0, 'rgba(255, 220, 61, 0.25)');
    spot.addColorStop(1, 'rgba(255, 220, 61, 0)');
    ctx.fillStyle = spot;
    ctx.fillRect(0, h * 0.14, w, h * 0.65);
    ctx.restore();

    // Judges & thematic scene guest flanking the runway
    const judgeH = Math.min(h * 0.19, 165);
    const judgeW = judgeH * (512 / 768);
    const leftJudge = s.guest || 'boss';
    const rightJudge = leftJudge === 'zia' ? 'dj' : leftJudge === 'dj' ? 'zia' : 'zia';
    const judgeY = h * 0.68 - judgeH;

    Renderer.shadow(w * 0.14, h * 0.68 - 4, judgeW * 0.55, judgeW * 0.14, 0.3);
    Renderer.sprite(Assets.char(leftJudge), w * 0.14, judgeY, judgeW, judgeH);
    drawJudgePaddle(ctx, w * 0.14, judgeY, state.paddleScores[0]);

    Renderer.shadow(w * 0.86, h * 0.68 - 4, judgeW * 0.55, judgeW * 0.14, 0.3);
    Renderer.sprite(Assets.char(rightJudge), w * 0.86, judgeY, judgeW, judgeH, 1, true);
    drawJudgePaddle(ctx, w * 0.86, judgeY, state.paddleScores[2]);

    // The contestant on the runway
    const outfitId = state.chosen || state.hovered || Save.data.outfit;
    const charH = Math.min(h * 0.34, 310);
    const charW = charH * (512 / 768);
    const bob = Math.sin(state.time * 2.4) * 3.5;
    Renderer.shadow(w / 2, h * 0.70 - 4, charW * 0.6, charW * 0.14, 0.38);
    Renderer.sprite(Assets.char(outfitId + '_front'), w / 2, h * 0.70 - charH + bob, charW, charH);

    // Scenario banner
    const bw = Math.min(w * 0.86, 520);
    const bh = Math.min(h * 0.125, 92);
    const bx = w / 2 - bw / 2;
    const by = Math.max(88, h * 0.115);
    Renderer.panel(bx, by, bw, bh, 'rgba(22, 7, 12, 0.95)', 'rgba(244, 207, 122, 0.5)');
    const stepTag = `${api.t('game.round')} ${Math.min(state.round + 1, SCENARIOS.length)}/${SCENARIOS.length}${state.streak >= 2 ? ' · 🔥×' + state.streak : ''}`;
    Renderer.text(stepTag, w / 2, by + 18, Math.min(12, w * 0.032), '#ffdc3d', 'center', 800);
    Renderer.wrapText(api.lang === 'en' ? s.en : s.it, w / 2, by + 35, bw - 26, 22, Math.min(18, w * 0.046), '#fff3dc');

    // Outfit selection cards (preserved geometry!)
    const rects = cardRects();
    for (let i = 0; i < rects.length; i++) {
      const rect = rects[i];
      const active = state.chosen === rect.id;
      const hover = state.phase === 'choose' && state.hovered === rect.id;
      const fill = active
        ? 'rgba(96, 20, 32, 0.97)'
        : hover ? 'rgba(58, 14, 24, 0.97)' : 'rgba(24, 8, 13, 0.94)';
      const stroke = active ? '#ffdc3d' : hover ? '#f4cf7a' : 'rgba(244, 207, 122, 0.38)';
      Renderer.panel(rect.x, rect.y, rect.w, rect.h, fill, stroke);

      // Key badge
      Renderer.text(String(i + 1), rect.x + 14, rect.y + 15, 11, 'rgba(255, 220, 61, 0.85)', 'center', 800);

      const imgH = rect.h * 0.56;
      const imgW = imgH * (512 / 768);
      Renderer.sprite(Assets.char(rect.id + '_front'), rect.x + rect.w / 2, rect.y + rect.h * 0.07, imgW, imgH);
      Renderer.text(
        OUTFITS[rect.id].label[api.lang],
        rect.x + rect.w / 2,
        rect.y + rect.h * 0.72,
        Math.min(13, rect.w * 0.115),
        active || hover ? '#ffdc3d' : '#fff3dc',
        'center',
        700
      );
      Renderer.text(
        OUTFITS[rect.id].tag[api.lang],
        rect.x + rect.w / 2,
        rect.y + rect.h * 0.86,
        Math.min(10.5, rect.w * 0.095),
        'rgba(255, 243, 220, 0.68)',
        'center',
        600,
        'system-ui, sans-serif'
      );
    }

    // Result bubble
    if (state.comment) {
      const cw = Math.min(w * 0.80, 460);
      const ch = 84;
      const cx = w / 2 - cw / 2;
      const cy = Math.max(by + bh + 12, h * 0.42);
      Renderer.panel(cx, cy, cw, ch, 'rgba(22, 7, 12, 0.96)', state.points >= 100 ? '#ffdc3d' : 'rgba(244, 207, 122, 0.5)');
      Renderer.wrapText(state.comment, w / 2, cy + 12, cw - 28, 19, Math.min(14.5, w * 0.038), '#fff3dc');
      const scoreText = state.bonus ? `+${state.points}  (+${state.bonus} STREAK)` : `+${state.points}`;
      Renderer.text(scoreText, w / 2, cy + ch - 16, 17, state.points >= 100 ? '#ffdc3d' : '#f4cf7a', 'center', 800);
    }

    FX.draw(ctx);
    FX.drawFlash(ctx, w, h);
  }

  function pointerHover(x, y) {
    if (state.phase !== 'choose') { state.hovered = null; return; }
    let found = null;
    for (const rect of cardRects()) {
      if (x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h) {
        found = rect.id;
        break;
      }
    }
    state.hovered = found;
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

  return { start, update, draw, pointerHover, pointerUp, key, action, destroy };
}
