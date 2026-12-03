/* 05 — DJ SET */

import { Assets } from '../assets.js';
import { Renderer } from '../render.js';
import { FX } from '../effects.js';
import { Audio } from '../audio.js';

const TIME = 45;
const LANES = 4;
const LANE_COLORS = ['#d9a441', '#a81d2a', '#1e5a38', '#f7ecd8'];

export function createDj(api) {
  const state = {
    time: 0, left: TIME, score: 0, combo: 0, maxCombo: 0,
    notes: [], spawn: 1.2, over: false, hits: 0, misses: 0, feedback: 0
  };

  function reset() {
    Object.assign(state, {
      time: 0, left: TIME, score: 0, combo: 0, maxCombo: 0,
      notes: [], spawn: 1.2, over: false, hits: 0, misses: 0, feedback: 0
    });
  }

  function laneX(i) { return Renderer.w * (0.17 + i * 0.22); }
  function hitY() { return Renderer.h * 0.78; }
  function noteSize() { return Math.min(Renderer.w, Renderer.h) * 0.055; }

  function hud() {
    api.hud({
      label: api.t('hud.score'),
      score: Math.floor(state.score),
      title: api.t('game.dj.title'),
      sub: api.t('game.dj.sub'),
      extra: `×${Math.max(1, state.combo)} · ${Math.ceil(state.left)}s`
    });
  }

  function spawnNote() {
    const lane = Math.floor(Math.random() * LANES);
    state.notes.push({ lane, y: -noteSize() * 2, dead: false });
    if (state.time > 12 && Math.random() < 0.25) {
      const other = (lane + 2) % LANES;
      state.notes.push({ lane: other, y: -noteSize() * 2 - 80, dead: false });
    }
  }

  function endGame() {
    if (state.over) return;
    state.over = true;
    Audio.sfx(state.score > 0 ? 'win' : 'fail');
    FX.flash('#d9a441', 0.3);
    setTimeout(() => api.end({
      score: Math.floor(state.score),
      maxCombo: state.maxCombo,
      hits: state.hits,
      misses: state.misses,
      message: api.lang === 'en' ? 'THE FLOOR IS YOURS' : 'LA PISTA È TUA'
    }), 500);
  }

  function update(dt) {
    if (state.over) return;
    state.time += dt;
    state.left -= dt;
    if (state.left <= 0) { state.left = 0; endGame(); return; }

    state.spawn -= dt;
    if (state.spawn <= 0) {
      spawnNote();
      state.spawn = Math.max(0.36, 0.62 - state.time * 0.004);
    }

    const speed = Renderer.h * (0.62 + Math.min(0.25, state.time * 0.004));
    const line = hitY();
    const window = Renderer.h * 0.075;
    for (let i = state.notes.length - 1; i >= 0; i--) {
      const note = state.notes[i];
      note.y += speed * dt;
      if (!note.dead && note.y > line + window) {
        note.dead = true;
        state.misses++;
        state.combo = 0;
        state.feedback = 0.3;
        Audio.sfx('fail');
        FX.floatText(laneX(note.lane), line - 30, 'MISS', '#a81d2a', 14);
      }
      if (note.y > Renderer.h + 60) state.notes.splice(i, 1);
    }
    state.feedback = Math.max(0, state.feedback - dt);
    hud();
  }

  function hit(lane) {
    if (state.over) return;
    const line = hitY();
    const window = Renderer.h * 0.15;
    let best = null;
    let bestDist = Infinity;
    for (const note of state.notes) {
      if (note.dead || note.lane !== lane) continue;
      const dist = Math.abs(note.y - line);
      if (dist < window && dist < bestDist) { best = note; bestDist = dist; }
    }
    if (best) {
      best.dead = true;
      state.hits++;
      state.combo++;
      state.maxCombo = Math.max(state.maxCombo, state.combo);
      const mult = Math.min(5, 1 + Math.floor(state.combo / 6));
      state.score += 100 * mult;
      Audio.sfx('combo');
      FX.burst(laneX(lane), line, LANE_COLORS[lane], 14, 160);
      FX.floatText(laneX(lane), line - 34, '+' + (100 * mult), '#f7ecd8', 18);
    } else {
      state.combo = 0;
      state.feedback = 0.25;
      Audio.sfx('click');
      FX.floatText(laneX(lane), line - 30, 'MISS', '#a87a5a', 13);
    }
    hud();
  }

  function draw(ctx) {
    const w = Renderer.w;
    const h = Renderer.h;
    Renderer.cover(Assets.bg('dj'), 1.04 + Math.sin(state.time * 0.4) * 0.006);
    Renderer.vignette(0.40, 0.50);

    // DJ behind the lanes
    const djH = Math.min(h * 0.18, 170);
    const djW = djH * (512 / 768);
    Renderer.sprite(Assets.char('dj'), w / 2, h * 0.13, djW, djH);

    const size = noteSize();
    const line = hitY();

    // Lane columns
    for (let i = 0; i < LANES; i++) {
      const x = laneX(i);
      const laneW = w * 0.19;
      ctx.save();
      const grad = ctx.createLinearGradient(0, h * 0.25, 0, h);
      grad.addColorStop(0, 'rgba(20,9,5,0)');
      grad.addColorStop(0.55, 'rgba(20,9,5,0.28)');
      grad.addColorStop(1, 'rgba(20,9,5,0.62)');
      ctx.fillStyle = grad;
      ctx.fillRect(x - laneW / 2, h * 0.25, laneW, h * 0.75);
      ctx.strokeStyle = LANE_COLORS[i] + '55';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x - laneW / 2, h * 0.25);
      ctx.lineTo(x - laneW / 2, h);
      ctx.moveTo(x + laneW / 2, h * 0.25);
      ctx.lineTo(x + laneW / 2, h);
      ctx.stroke();
      ctx.restore();

      // Hit line
      ctx.save();
      ctx.strokeStyle = LANE_COLORS[i];
      ctx.globalAlpha = 0.55 + Math.sin(state.time * 8 + i) * 0.15;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - laneW / 2 + 6, line);
      ctx.lineTo(x + laneW / 2 - 6, line);
      ctx.stroke();
      ctx.restore();
    }

    // Notes
    for (const note of state.notes) {
      if (note.dead) continue;
      const x = laneX(note.lane);
      const color = LANE_COLORS[note.lane];
      ctx.save();
      ctx.shadowColor = color;
      ctx.shadowBlur = 18;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, note.y, size * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(247,236,216,0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, note.y, size * 0.42, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Lane labels for touch
    for (let i = 0; i < LANES; i++) {
      Renderer.text(String(i + 1), laneX(i), h * 0.92, Math.min(16, w * 0.04), 'rgba(247,236,216,0.55)', 'center', 700);
    }

    FX.draw(ctx);
    FX.drawFlash(ctx, w, h);
  }

  function pointerDown(x, y) {
    if (y < Renderer.h * 0.45) return;
    const lane = Math.max(0, Math.min(LANES - 1, Math.floor(x / (Renderer.w / LANES))));
    hit(lane);
  }

  function key(code) {
    if (code === 'Digit1' || code === 'KeyD') hit(0);
    else if (code === 'Digit2' || code === 'KeyF') hit(1);
    else if (code === 'Digit3' || code === 'KeyJ') hit(2);
    else if (code === 'Digit4' || code === 'KeyK') hit(3);
  }

  function action(name) {
    if (name === 'lane0') hit(0);
    else if (name === 'lane1') hit(1);
    else if (name === 'lane2') hit(2);
    else if (name === 'lane3') hit(3);
  }

  function start() {
    reset();
    hud();
    Audio.startMusic('dj');
    FX.floatText(Renderer.w / 2, Renderer.h * 0.45, 'DJ SET!', '#f7ecd8', 24);
  }

  function destroy() {}

  return { start, update, draw, pointerDown, key, action, destroy };
}
