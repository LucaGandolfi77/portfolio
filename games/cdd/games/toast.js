/* 06 — BRINDISI: hold to pour the bubbly up to the gold line. */

import { Assets } from '../assets.js';
import { Renderer, THEME } from '../render.js';
import { FX } from '../effects.js';
import { Audio } from '../audio.js';
import { judgePour, toastMultiplier, foamOvershoot } from './scoring.js';

const GLASSES = 8;
const IDLE_LIMIT = 7;      // seconds before an untouched glass counts as empty
const SETTLE_TIME = 0.55;  // foam rise after release
const JUDGE_TIME = 0.95;   // grade on screen before the next flute slides in

/* Mirrors FLUTE_FRAME in tools/blender/cdd_extras.py (256×512 ortho render):
 * image v of the bowl bottom/top and half-widths in image-width units. */
const BOWL = { vBottom: 0.60625, vTop: 0.10625, halfBottom: 0.10625, halfTop: 0.19375 };

const GRADE_TEXT = {
  perfect: { it: 'PERFETTO!', en: 'PERFECT!', color: THEME.yellow },
  good: { it: 'BUONO', en: 'GOOD', color: THEME.gold },
  ok: { it: 'QUASI', en: 'CLOSE', color: THEME.cream },
  miss: { it: 'POCO PIENO', en: 'TOO LOW', color: '#ff8b98' },
  spill: { it: 'TRABOCCATO!', en: 'SPILLED!', color: THEME.red }
};

export function createToast(api) {
  const state = {};

  function reset() {
    Object.assign(state, {
      time: 0, index: 0, score: 0, streak: 0, maxStreak: 0,
      perfects: 0, spills: 0, results: [],
      phase: 'ready', phaseT: 0, holding: false,
      level: 0, settleFrom: 0, settleTo: 0, rate: 0,
      target: 0.7, slide: 1, grade: null, bubbles: [], over: false
    });
    nextGlass(true);
  }

  function rateFor(index) {
    // Gentle on the first flute, then faster and a little uneven.
    return 0.26 + index * 0.045;
  }

  function nextGlass(first = false) {
    state.level = 0;
    state.phase = 'ready';
    state.phaseT = 0;
    state.grade = null;
    state.slide = first ? 0 : 1;
    state.rate = rateFor(state.index);
    // Targets alternate between high and mid, never the same twice.
    const targets = [0.72, 0.58, 0.82, 0.64, 0.86, 0.55, 0.78, 0.68];
    state.target = targets[state.index % targets.length];
    state.bubbles.length = 0;
  }

  function hud() {
    const n = Math.min(GLASSES, state.index + 1);
    api.hud({
      label: api.t('hud.score'),
      score: Math.floor(state.score),
      title: api.t('game.toast.title'),
      sub: api.t('game.toast.sub'),
      extra: `🥂 ${n}/${GLASSES}${state.streak > 1 ? ` · ×${toastMultiplier(state.streak).toFixed(2).replace(/0$/, '')}` : ''}`
    });
  }

  function press() {
    if (state.over || state.phase !== 'ready' || state.slide > 0.05) return;
    state.phase = 'pour';
    state.phaseT = 0;
    state.holding = true;
  }

  function release() {
    if (state.phase !== 'pour') { state.holding = false; return; }
    state.holding = false;
    state.phase = 'settle';
    state.phaseT = 0;
    state.settleFrom = state.level;
    state.settleTo = state.level + foamOvershoot(state.currentRate || state.rate);
  }

  function judge() {
    const result = judgePour(state.level, state.target);
    state.grade = result.grade;
    state.phase = 'judge';
    state.phaseT = 0;
    const g = glassRect();
    const lineY = levelY(g, Math.min(1, state.level));
    if (result.grade === 'perfect') {
      state.streak++;
      state.perfects++;
      state.maxStreak = Math.max(state.maxStreak, state.streak);
    } else {
      state.streak = 0;
    }
    const mult = result.grade === 'perfect' ? toastMultiplier(state.streak) : 1;
    const pts = Math.round(result.points * mult);
    state.score += pts;
    state.results.push(result.grade);
    if (result.grade === 'spill') {
      state.spills++;
      Audio.sfx('fail');
      FX.shake(0.45);
      FX.flash(THEME.red, 0.18);
      FX.burst(g.cx, g.top, '#ffe8a3', 26, 220);
    } else if (result.grade === 'perfect') {
      Audio.sfx('clink');
      Audio.sfx('perfect');
      FX.ring(g.cx, lineY, THEME.yellow, g.w * 0.9);
      FX.burst(g.cx, lineY, THEME.yellow, 20, 160);
    } else if (result.grade === 'good') {
      Audio.sfx('clink');
    } else {
      Audio.sfx('miss');
    }
    if (pts > 0) FX.floatText(g.cx, lineY - 26, (mult > 1 ? `×${mult} ` : '') + '+' + pts, THEME.cream, 22);
    hud();
  }

  function finishGame() {
    state.over = true;
    Audio.sfx(state.perfects >= 4 ? 'jackpot' : 'win');
    if (state.perfects >= 3) FX.confetti(Renderer.w / 2, Renderer.h * 0.4, 36);
    api.finish({
      score: Math.floor(state.score),
      maxCombo: state.maxStreak > 1 ? state.maxStreak : 0,
      stats: [['results.glasses', `${state.perfects}/${GLASSES}`], ['results.spills', state.spills]],
      message: api.lang === 'en'
        ? `PERFECT FLUTES ${state.perfects}/${GLASSES}`
        : `FLÛTE PERFETTE ${state.perfects}/${GLASSES}`
    }, 0.7);
  }

  function update(dt) {
    if (state.over) return;
    state.time += dt;
    state.phaseT += dt;
    if (state.slide > 0) state.slide = Math.max(0, state.slide - dt * 3.2);

    if (state.phase === 'ready' && state.phaseT > IDLE_LIMIT && state.slide <= 0) {
      state.level = 0;
      judge();
    } else if (state.phase === 'pour') {
      // Uneven "glug" so the pour can't be timed with a metronome.
      const glug = 1 + Math.sin(state.phaseT * 9.5 + state.index) * 0.18;
      state.currentRate = state.rate * glug;
      state.level += state.currentRate * dt;
      if (Math.random() < dt * 12) Audio.sfx('pour');
      spawnBubbles(dt, 18);
      if (state.level > 1) { state.level = 1.04; judge(); }
    } else if (state.phase === 'settle') {
      const p = Math.min(1, state.phaseT / SETTLE_TIME);
      const eased = 1 - (1 - p) * (1 - p);
      state.level = state.settleFrom + (state.settleTo - state.settleFrom) * eased;
      spawnBubbles(dt, 10);
      if (state.level > 1) { state.level = 1.04; judge(); }
      else if (p >= 1) judge();
    } else if (state.phase === 'judge' && state.phaseT > JUDGE_TIME) {
      state.index++;
      if (state.index >= GLASSES) { finishGame(); return; }
      nextGlass();
      hud();
    }

    for (let i = state.bubbles.length - 1; i >= 0; i--) {
      const b = state.bubbles[i];
      b.f += b.v * dt;
      b.wob += dt * 6;
      if (b.f > Math.min(1, state.level)) state.bubbles.splice(i, 1);
    }
  }

  function spawnBubbles(dt, perSec) {
    if (Math.random() < dt * perSec && state.bubbles.length < 40) {
      state.bubbles.push({ f: 0.02, x: (Math.random() - 0.5) * 0.8, v: 0.25 + Math.random() * 0.35, r: 1 + Math.random() * 2, wob: Math.random() * 6 });
    }
  }

  /* Flute geometry on screen (sprite is 1:2). */
  function glassRect() {
    const w = Renderer.w;
    const h = Renderer.h;
    const gh = Math.min(h * 0.6, w * 1.05, 560);
    const gw = gh / 2;
    const cx = w / 2 + state.slide * w * 0.7;
    const bottom = h * 0.9;
    const top = bottom - gh;
    return { cx, top, w: gw, h: gh };
  }

  function levelY(g, f) {
    const v = BOWL.vBottom + (BOWL.vTop - BOWL.vBottom) * f;
    return g.top + v * g.h;
  }

  function halfAt(g, f) {
    return (BOWL.halfBottom + (BOWL.halfTop - BOWL.halfBottom) * f) * g.w;
  }

  function drawLiquid(ctx, g) {
    const f = Math.max(0, Math.min(1, state.level));
    if (f <= 0.001) return;
    const yb = levelY(g, 0);
    const yt = levelY(g, f);
    const hb = halfAt(g, 0) * 0.92;
    const ht = halfAt(g, f) * 0.92;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(g.cx - hb, yb);
    ctx.quadraticCurveTo(g.cx, yb + hb * 0.9, g.cx + hb, yb);
    ctx.lineTo(g.cx + ht, yt);
    ctx.lineTo(g.cx - ht, yt);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, yt, 0, yb);
    grad.addColorStop(0, 'rgba(255, 236, 150, 0.95)');
    grad.addColorStop(1, 'rgba(226, 170, 40, 0.95)');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.clip();
    ctx.fillStyle = 'rgba(255, 255, 240, 0.8)';
    for (const b of state.bubbles) {
      const by = levelY(g, b.f);
      const bx = g.cx + b.x * halfAt(g, b.f) + Math.sin(b.wob) * 1.5;
      ctx.beginPath();
      ctx.arc(bx, by, b.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    // Foam head (thicker while pouring).
    const foam = state.phase === 'pour' ? 0.05 : state.phase === 'settle' ? 0.04 : 0.02;
    const yf = levelY(g, Math.min(1.02, f + foam));
    ctx.save();
    ctx.fillStyle = 'rgba(255, 250, 232, 0.92)';
    ctx.beginPath();
    ctx.ellipse(g.cx, (yt + yf) / 2, ht, Math.max(3, (yt - yf) / 2 + 2), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawTargetLine(ctx, g) {
    const y = levelY(g, state.target);
    const half = halfAt(g, state.target);
    ctx.save();
    // tolerance band for the first two flutes (tutorial aid)
    if (state.index < 2) {
      const y0 = levelY(g, state.target - 0.03);
      const y1 = levelY(g, state.target + 0.03);
      ctx.fillStyle = 'rgba(255, 220, 61, 0.16)';
      ctx.fillRect(g.cx - half - 4, y1, half * 2 + 8, y0 - y1);
    }
    ctx.strokeStyle = THEME.yellow;
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(g.cx - half - 14, y);
    ctx.lineTo(g.cx + half + 14, y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = THEME.yellow;
    for (const s of [-1, 1]) {
      const x = g.cx + s * (half + 18);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + s * 14, y - 9);
      ctx.lineTo(x + s * 14, y + 9);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawBottle(ctx, g) {
    const pouring = state.phase === 'pour';
    const img = Assets.prop('bottle');
    const size = g.h * 0.42;
    const tilt = pouring ? -2.15 : -0.35;
    const bx = g.cx + g.w * (pouring ? 0.55 : 0.95);
    const by = g.top - size * (pouring ? 0.08 : 0.0);
    if (pouring) {
      // golden stream from the neck into the bowl
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 220, 110, 0.85)';
      ctx.lineWidth = Math.max(3, g.w * 0.035);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(bx - size * 0.32, by + size * 0.12);
      ctx.quadraticCurveTo(g.cx + 6, by + size * 0.2, g.cx + 2, levelY(g, Math.min(1, state.level)));
      ctx.stroke();
      ctx.restore();
    }
    if (!img) return;
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(tilt);
    ctx.drawImage(img, -size / 2, -size / 2, size, size);
    ctx.restore();
  }

  function draw(ctx) {
    const w = Renderer.w;
    const h = Renderer.h;
    Renderer.cover(Assets.bg('bar'), 1.04);
    Renderer.vignette(0.3, 0.55);
    const g = glassRect();

    Renderer.shadow(g.cx, g.top + g.h * 0.985, g.w * 0.9, g.w * 0.12, 0.45);
    drawLiquid(ctx, g);
    const flute = Assets.item('flute');
    if (flute) ctx.drawImage(flute, g.cx - g.w / 2, g.top, g.w, g.h);
    drawTargetLine(ctx, g);
    drawBottle(ctx, g);

    // results strip
    const n = GLASSES;
    const size = Math.min(26, w / (n * 2.2));
    const sx = w / 2 - ((n - 1) * size * 1.5) / 2;
    const sy = Math.max(g.top - 18, 96);
    for (let i = 0; i < n; i++) {
      const r = state.results[i];
      const color = !r ? 'rgba(255,243,220,0.25)' : r === 'perfect' ? THEME.yellow : r === 'good' ? THEME.gold : r === 'ok' ? THEME.cream : THEME.red;
      ctx.save();
      ctx.fillStyle = color;
      ctx.globalAlpha = i === state.index && !r ? 0.6 + Math.sin(state.time * 6) * 0.3 : 1;
      ctx.beginPath();
      ctx.arc(sx + i * size * 1.5, sy, size * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (state.phase === 'judge' && state.grade) {
      const info = GRADE_TEXT[state.grade];
      const pop = Math.min(1, state.phaseT * 6);
      ctx.save();
      ctx.translate(w / 2, sy - 34);
      ctx.scale(0.6 + pop * 0.4, 0.6 + pop * 0.4);
      Renderer.outlinedText(info[api.lang] || info.it, 0, 0, Math.min(40, w * 0.09), info.color);
      ctx.restore();
    } else if (state.phase === 'ready' && state.index === 0 && state.slide <= 0) {
      const hint = api.lang === 'en' ? 'HOLD TO POUR · RELEASE ON THE GOLD LINE' : 'TIENI PREMUTO PER VERSARE · RILASCIA SULLA RIGA D\'ORO';
      ctx.save();
      ctx.globalAlpha = 0.65 + Math.sin(state.time * 3) * 0.25;
      Renderer.outlinedText(hint, w / 2, g.top + g.h * 0.7, Math.min(15, w * 0.034), THEME.cream);
      ctx.restore();
    }
    FX.draw(ctx);
    FX.drawFlash(ctx, w, h);
  }

  function start() {
    reset();
    hud();
    Audio.startMusic('hub');
  }

  return {
    start,
    update,
    draw,
    pointerDown() { press(); },
    pointerUp() { release(); },
    key(code) { if (code === 'Space' || code === 'Enter' || code === 'ArrowDown' || code === 'KeyS') press(); },
    keyUp(code) { if (code === 'Space' || code === 'Enter' || code === 'ArrowDown' || code === 'KeyS') release(); },
    action(name) { if (name === 'primary') press(); else if (name === 'release') release(); },
    blur() { release(); },
    destroy() {},
    /* test hook */
    _state: state
  };
}
