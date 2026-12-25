/* 08 — FOTO DI GRUPPO: snap when the whole group is ready to smile. */

import { Assets } from '../assets.js';
import { Renderer, THEME } from '../render.js';
import { FX } from '../effects.js';
import { Audio } from '../audio.js';
import { photoPoints } from './scoring.js';

const SHOTS = 6;
const SHOT_TIME = 8;          // seconds before the photographer snaps anyway
const REVIEW_TIME = 1.35;     // polaroid on screen after each snap
const CAST = ['colleague', 'zia', 'boss', 'host', 'waiter'];

/* State lengths in seconds [min, max]; later shots shorten "ready". */
const MOODS = {
  ready: [1.1, 2.3],
  blink: [0.22, 0.4],
  away: [0.7, 1.6],
  eat: [0.7, 1.4]
};

function rand(a, b) { return a + Math.random() * (b - a); }

export function createPhoto(api) {
  const state = {};

  function makePeople() {
    return CAST.map((id, i) => ({
      id, i, mood: 'away', t: rand(0.2, 1.0), bob: Math.random() * 6, flip: i % 2 === 1
    }));
  }

  function reset() {
    Object.assign(state, {
      time: 0, shot: 0, shotLeft: SHOT_TIME, score: 0, perfects: 0, smiles: 0,
      phase: 'live', phaseT: 0, people: makePeople(), frozen: null, lastPoints: 0,
      flash: 0, over: false
    });
  }

  function hud() {
    api.hud({
      label: api.t('hud.score'),
      score: Math.floor(state.score),
      title: api.t('game.photo.title'),
      sub: api.t('game.photo.sub'),
      extra: `📷 ${Math.min(SHOTS, state.shot + 1)}/${SHOTS} · ⏱ ${Math.ceil(state.shotLeft)}s`
    });
  }

  function nextMood(p) {
    const speed = 1 - state.shot * 0.08; // later shots: shorter ready windows
    if (p.mood !== 'ready') {
      p.mood = 'ready';
      p.t = rand(...MOODS.ready) * speed;
      return;
    }
    const roll = Math.random();
    p.mood = roll < 0.45 ? 'blink' : roll < 0.78 ? 'away' : 'eat';
    p.t = rand(...MOODS[p.mood]);
    p.flip = p.mood === 'away' ? !p.flip : p.flip;
  }

  function readyCount() {
    return state.people.filter((p) => p.mood === 'ready').length;
  }

  function snap(forced = false) {
    if (state.over || state.phase !== 'live') return;
    const ready = readyCount();
    const pts = photoPoints(ready, state.people.length);
    state.score += pts;
    state.smiles += ready;
    state.lastPoints = pts;
    state.frozen = state.people.map((p) => ({ ...p }));
    state.phase = 'review';
    state.phaseT = 0;
    state.flash = 1;
    Audio.sfx('camera');
    FX.flash('#ffffff', forced ? 0.35 : 0.6);
    if (ready === state.people.length) {
      state.perfects++;
      Audio.sfx('jackpot');
      FX.confetti(Renderer.w / 2, Renderer.h * 0.3, 30);
    } else if (ready >= 3) {
      Audio.sfx('coin');
    } else {
      Audio.sfx('miss');
    }
    hud();
  }

  function update(dt) {
    if (state.over) return;
    state.time += dt;
    state.phaseT += dt;
    if (state.flash > 0) state.flash = Math.max(0, state.flash - dt * 3);
    if (state.phase === 'live') {
      state.shotLeft -= dt;
      for (const p of state.people) {
        p.t -= dt;
        if (p.t <= 0) nextMood(p);
      }
      if (state.shotLeft <= 0) { state.shotLeft = 0; snap(true); }
      if (Math.floor(state.shotLeft) !== Math.floor(state.shotLeft + dt)) hud();
    } else if (state.phase === 'review' && state.phaseT >= REVIEW_TIME) {
      state.shot++;
      if (state.shot >= SHOTS) {
        state.over = true;
        Audio.sfx(state.perfects ? 'win' : 'fail');
        api.finish({
          score: Math.floor(state.score),
          stats: [['results.photos', `${state.perfects}/${SHOTS}`], ['results.smiles', `${state.smiles}/${SHOTS * CAST.length}`]],
          message: api.lang === 'en'
            ? `PERFECT PHOTOS ${state.perfects}/${SHOTS}`
            : `FOTO PERFETTE ${state.perfects}/${SHOTS}`
        }, 0.5);
        return;
      }
      state.phase = 'live';
      state.phaseT = 0;
      state.shotLeft = SHOT_TIME;
      state.people = makePeople();
      hud();
    }
  }

  function personLayout(i, n) {
    const w = Renderer.w;
    const h = Renderer.h;
    // Two rows on risers: back row of 3, front row of 2 (portrait friendly).
    const back = i < 3;
    const k = back ? i : i - 3;
    const count = back ? 3 : 2;
    const spread = Math.min(w * 0.78, h * 0.95);
    const x = w / 2 + (k - (count - 1) / 2) * (spread / (back ? 3 : 2.1));
    const baseY = back ? h * 0.6 : h * 0.79;
    const size = Math.min(h * (back ? 0.27 : 0.31), w * (back ? 0.3 : 0.36));
    return { x, y: baseY, size };
  }

  function drawStar(ctx, x, y, r, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const a = -Math.PI / 2 + k * Math.PI / 5;
      const rr = k % 2 ? r * 0.45 : r;
      ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawBubble(ctx, x, y, r, mood) {
    ctx.save();
    ctx.fillStyle = 'rgba(255, 243, 220, 0.95)';
    ctx.strokeStyle = 'rgba(20, 6, 8, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.25, r, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = THEME.ink;
    ctx.strokeStyle = THEME.ink;
    ctx.lineWidth = Math.max(2, r * 0.16);
    if (mood === 'blink') {
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(x + s * r * 0.42, y - r * 0.05, r * 0.26, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
      }
    } else if (mood === 'away') {
      for (const s of [-1, 0, 1]) {
        ctx.beginPath();
        ctx.arc(x + s * r * 0.45, y, r * 0.12, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (mood === 'eat') {
      Renderer.spriteFit(Assets.item('tortelli'), x, y, r * 2, r * 1.6, 1, 0.5);
    }
    ctx.restore();
  }

  function drawPeople(ctx, people, live) {
    people.forEach((p, i) => {
      const L = personLayout(i, people.length);
      const img = Assets.char(p.id);
      const ready = p.mood === 'ready';
      const bob = live ? Math.sin(state.time * 2 + p.bob) * 2 : 0;
      Renderer.shadow(L.x, L.y, L.size * 0.5, L.size * 0.08, 0.4);
      ctx.save();
      if (!ready && live) ctx.filter = 'saturate(0.6) brightness(0.85)';
      Renderer.spriteFit(img, L.x, L.y + bob, L.size * 0.8, L.size, 1, 1, p.mood === 'away' ? !p.flip : p.flip);
      ctx.restore();
      const headY = L.y - L.size * 1.02 + bob;
      if (ready) drawStar(ctx, L.x, headY, Math.max(8, L.size * 0.08), THEME.yellow);
      else drawBubble(ctx, L.x + L.size * 0.18, headY, Math.max(9, L.size * 0.09), p.mood);
    });
  }

  function drawViewfinder(ctx, w, h) {
    const m = Math.max(16, Math.min(w, h) * 0.05);
    const len = Math.min(w, h) * 0.08;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 243, 220, 0.85)';
    ctx.lineWidth = 3;
    const top = Math.max(84, h * 0.12);
    const corners = [[m, top, 1, 1], [w - m, top, -1, 1], [m, h - m, 1, -1], [w - m, h - m, -1, -1]];
    for (const [x, y, sx, sy] of corners) {
      ctx.beginPath();
      ctx.moveTo(x, y + sy * len);
      ctx.lineTo(x, y);
      ctx.lineTo(x + sx * len, y);
      ctx.stroke();
    }
    // readiness meter
    const ready = readyCount();
    const n = state.people.length;
    const bw = Math.min(260, w * 0.6);
    const by = h - Math.max(120, h * 0.15);
    Renderer.progress(w / 2 - bw / 2, by, bw, ready / n, ready === n ? THEME.yellow : THEME.gold, 'rgba(255,243,220,0.2)', 10);
    Renderer.outlinedText(`★ ${ready}/${n}`, w / 2, by - 16, 18, ready === n ? THEME.yellow : THEME.cream);
    // REC dot + shot timer bar
    ctx.fillStyle = Math.sin(state.time * 6) > 0 ? THEME.red : 'rgba(224, 38, 58, 0.3)';
    ctx.beginPath();
    ctx.arc(m + 14, top + 16, 6, 0, Math.PI * 2);
    ctx.fill();
    Renderer.progress(m + 26, top + 12, Math.min(120, w * 0.22), state.shotLeft / SHOT_TIME, THEME.cream, 'rgba(255,243,220,0.2)', 7);
    ctx.restore();
  }

  function drawPolaroid(ctx, w, h) {
    const p = Math.min(1, state.phaseT * 5);
    const ready = state.frozen.filter((x) => x.mood === 'ready').length;
    const all = ready === state.frozen.length;
    const label = all
      ? (api.lang === 'en' ? 'PERFECT PHOTO!' : 'FOTO PERFETTA!')
      : ready >= 3
        ? (api.lang === 'en' ? 'NOT BAD' : 'NON MALE')
        : (api.lang === 'en' ? 'BLURRY…' : 'MOSSA…');
    const pw = Math.min(w * 0.8, 460);
    const ph = pw * 0.98;
    const m = pw * 0.06;
    const iw = pw - m * 2;
    const ih = ph * 0.74;
    ctx.save();
    ctx.translate(w / 2, h * 0.5);
    ctx.rotate((1 - p) * 0.2 - 0.03);
    const sc = 0.8 + p * 0.2;
    ctx.scale(sc, sc);
    Renderer.panel(-pw / 2, -ph / 2, pw, ph, '#fff6e2', 'rgba(20,6,8,0.4)');
    // the snapped frame: the whole scene scaled into the photo window
    ctx.save();
    ctx.beginPath();
    ctx.rect(-pw / 2 + m, -ph / 2 + m, iw, ih);
    ctx.clip();
    const k = Math.max(iw / w, ih / (h * 0.62));
    ctx.translate(0, -ph / 2 + m + ih / 2);
    ctx.scale(k, k);
    ctx.translate(-w / 2, -h * 0.56);
    Renderer.cover(Assets.bg('photo'), 1.06);
    drawPeople(ctx, state.frozen, false);
    if (!all) {
      ctx.fillStyle = 'rgba(255, 246, 226, 0.12)';
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
    ctx.fillStyle = `rgba(255,255,255,${Math.max(0, 0.9 - state.phaseT * 2)})`;
    ctx.fillRect(-pw / 2 + m, -ph / 2 + m, iw, ih);
    const ty = -ph / 2 + m + ih + (ph - ih - m) / 2;
    Renderer.outlinedText(`${label}  +${state.lastPoints}`, 0, ty, Math.min(26, pw * 0.06), all ? THEME.yellow : THEME.cream);
    ctx.restore();
  }

  function draw(ctx) {
    const w = Renderer.w;
    const h = Renderer.h;
    Renderer.cover(Assets.bg('photo'), 1.06);
    Renderer.vignette(0.3, 0.45);
    if (state.phase === 'review' && state.frozen) {
      ctx.save();
      ctx.fillStyle = 'rgba(8, 2, 4, 0.55)';
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
      drawPolaroid(ctx, w, h);
    } else {
      drawPeople(ctx, state.people, true);
      drawViewfinder(ctx, w, h);
      if (state.shot === 0 && state.phaseT < 4) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - state.phaseT / 4);
        const hint = api.lang === 'en' ? 'SNAP WHEN EVERYONE HAS A ★' : 'SCATTA QUANDO TUTTI HANNO LA ★';
        Renderer.outlinedText(hint, w / 2, h - Math.max(190, h * 0.25), Math.min(16, w * 0.038), THEME.cream);
        ctx.restore();
      }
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
    start, update, draw,
    pointerDown() { snap(); },
    key(code) { if (code === 'Space' || code === 'Enter') snap(); },
    action(name) { if (name === 'primary') snap(); },
    destroy() {},
    _state: state
  };
}
