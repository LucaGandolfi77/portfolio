/* 02 — USA & GETTA */

import { Assets } from '../assets.js';
import { Renderer } from '../render.js';
import { FX } from '../effects.js';
import { Audio } from '../audio.js';

const TIME = 45;
const PLATES = 10;
const GRAVITY = 980;

const TARGET_TYPES = [
  { type: 'panettone', value: 100, img: 'item' },
  { type: 'ticket', value: 150, img: 'item' },
  { type: 'bottle', value: 200, img: 'prop' },
  { type: 'gift', value: 250, img: 'item' }
];

function targetImage(t) {
  if (t.img === 'prop') return Assets.prop(t.type);
  return Assets.item(t.type);
}

export function createThrow(api) {
  const state = {
    time: 0, left: TIME, score: 0, plates: PLATES, combo: 0,
    targets: [], flying: [], aim: null, over: false, message: '', thrown: 0, hits: 0
  };

  function spawnTargets() {
    const rows = [0.23, 0.38, 0.53];
    const cols = [0.22, 0.5, 0.78];
    state.targets = [];
    for (let r = 0; r < rows.length; r++) {
      for (let c = 0; c < cols.length; c++) {
        if (Math.random() < 0.18) continue;
        const t = TARGET_TYPES[(r + c + Math.floor(Math.random() * 2)) % TARGET_TYPES.length];
        state.targets.push({
          x: cols[c] * Renderer.w + (Math.random() - 0.5) * 20,
          y: rows[r] * Renderer.h + (Math.random() - 0.5) * 12,
          r: Math.min(Renderer.w, Renderer.h) * (0.065 + Math.random() * 0.018),
          type: t.type, value: t.value, img: t.img,
          bob: Math.random() * 6.28, hit: 0
        });
      }
    }
  }

  function reset() {
    Object.assign(state, {
      time: 0, left: TIME, score: 0, plates: PLATES, combo: 0,
      targets: [], flying: [], aim: null, over: false, message: '', thrown: 0, hits: 0
    });
    spawnTargets();
  }

  function hud() {
    api.hud({
      label: api.t('hud.score'),
      score: Math.floor(state.score),
      title: api.t('game.throw.title'),
      sub: api.t('game.throw.sub'),
      extra: `🍽 ${state.plates} · ⏱ ${Math.ceil(state.left)}s`
    });
  }

  function endGame() {
    if (state.over) return;
    state.over = true;
    const accuracy = state.thrown ? Math.round(state.hits / state.thrown * 100) : 0;
    state.message = api.lang === 'en'
      ? `HITS ${state.hits}/${state.thrown} (${accuracy}%)`
      : `COLPI ${state.hits}/${state.thrown} (${accuracy}%)`;
    Audio.sfx(state.hits ? 'win' : 'fail');
    setTimeout(() => api.end({
      score: Math.floor(state.score),
      hits: state.hits,
      thrown: state.thrown,
      message: state.message
    }), 500);
  }

  function start() {
    reset();
    hud();
    Audio.startMusic('runner');
  }

  function throwPlate(targetX, targetY) {
    if (state.plates <= 0 || state.over) return;
    const sx = Renderer.w / 2;
    const sy = Renderer.h * 0.82;
    let dx = targetX - sx;
    let dy = targetY - sy;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const power = Math.min(1.35, Math.max(0.55, dist / (Renderer.h * 0.75)));
    const speed = 1180 * power;
    const vx = (dx / dist) * speed * 0.82;
    const vy = (dy / dist) * speed - 120;
    state.flying.push({ x: sx, y: sy, vx, vy, rot: 0, life: 2.5 });
    state.plates--;
    state.thrown++;
    state.aim = null;
    Audio.sfx('throw');
    FX.burst(sx, sy, '#f7ecd8', 6, 50);
    hud();
  }

  function autoThrow() {
    const live = state.targets.filter((t) => !t.hit);
    if (!live.length) return;
    const t = live[Math.floor(Math.random() * live.length)];
    throwPlate(t.x, t.y);
  }

  function update(dt) {
    if (state.over) return;
    state.time += dt;
    state.left -= dt;
    if (state.left <= 0) { state.left = 0; endGame(); return; }

    for (const t of state.targets) {
      if (t.hit > 0) t.hit -= dt;
    }

    for (let i = state.flying.length - 1; i >= 0; i--) {
      const p = state.flying[i];
      p.life -= dt;
      p.vy += GRAVITY * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += dt * 12;
      let consumed = false;
      for (const t of state.targets) {
        if (t.hit > 0) continue;
        if (Math.hypot(p.x - t.x, p.y - t.y) < t.r * 0.8) {
          t.hit = 0.45;
          state.hits++;
          state.combo++;
          const mult = Math.min(4, 1 + Math.floor(state.combo / 3));
          state.score += t.value * mult;
          FX.burst(t.x, t.y, '#d9a441', 22, 200);
          FX.floatText(t.x, t.y - t.r * 0.5, '+' + (t.value * mult), '#f7ecd8', 20);
          Audio.sfx('coin');
          consumed = true;
          break;
        }
      }
      if (consumed || p.life <= 0 || p.y > Renderer.h + 60 || p.x < -80 || p.x > Renderer.w + 80) {
        state.flying.splice(i, 1);
      }
    }

    const anyTargets = state.targets.some((t) => t.hit <= 0);
    if (!anyTargets) {
      spawnTargets();
    }
    if (state.plates <= 0 && state.flying.length === 0) endGame();
    hud();
  }

  function draw(ctx) {
    const w = Renderer.w;
    const h = Renderer.h;
    Renderer.cover(Assets.bg('throw'), 1.04 + Math.sin(state.time * 0.3) * 0.005);
    Renderer.vignette(0.28, 0.38);

    for (const t of state.targets) {
      if (t.hit > 0) continue;
      const bob = Math.sin(state.time * 2.2 + t.bob) * 5;
      const img = targetImage(t);
      const size = t.r * 2;
      ctx.save();
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = 'rgba(217,164,65,0.75)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(t.x, t.y + bob, t.r * 1.08, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(247,236,216,0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(t.x, t.y + bob, t.r * 1.22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      Renderer.sprite(img, t.x, t.y + bob - size, size, size);
      Renderer.text(String(t.value), t.x, t.y + bob + t.r * 1.36, Math.max(10, t.r * 0.32), '#f7ecd8', 'center', 700);
    }

    // Aiming line
    if (state.aim) {
      const sx = w / 2;
      const sy = h * 0.82;
      ctx.save();
      ctx.strokeStyle = 'rgba(247,236,216,0.7)';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 10]);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(state.aim.x, state.aim.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(247,236,216,0.8)';
      ctx.beginPath();
      ctx.arc(state.aim.x, state.aim.y, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Plate stack / hand at the bottom
    const stack = Assets.power('plate');
    const stackSize = Math.min(w, h) * 0.13;
    Renderer.shadow(w / 2, h * 0.87, stackSize * 0.8, stackSize * 0.14, 0.35);
    Renderer.sprite(stack, w / 2, h * 0.82 - stackSize / 2, stackSize, stackSize);

    // Flying plates
    for (const p of state.flying) {
      const size = Math.min(w, h) * 0.08;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.drawImage(Assets.power('plate'), -size / 2, -size / 2, size, size);
      ctx.restore();
    }

    FX.draw(ctx);
    FX.drawFlash(ctx, w, h);
  }

  function pointerDown(x, y) {
    if (state.over || state.plates <= 0) return;
    state.aim = { x, y, sx: x, sy: y };
  }

  function pointerMove(x, y) {
    if (!state.aim) return;
    state.aim.x = x;
    state.aim.y = y;
  }

  function pointerUp(x, y) {
    if (!state.aim) return;
    const dx = x - state.aim.sx;
    const dy = y - state.aim.sy;
    state.aim = null;
    if (dy < -18 || Math.hypot(dx, dy) > 30) {
      throwPlate(x, y);
    }
  }

  function key(code) {
    if (code === 'Space' || code === 'ArrowUp') autoThrow();
  }

  function action(name) {
    if (name === 'throw') autoThrow();
  }

  function destroy() {}

  return { start, update, draw, pointerDown, pointerMove, pointerUp, key, action, destroy };
}
