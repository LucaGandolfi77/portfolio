/* 02 — USA & GETTA */

import { Assets } from '../assets.js';
import { Renderer } from '../render.js';
import { FX } from '../effects.js';
import { Audio } from '../audio.js';

const TIME = 45;
const PLATES = 10;
const GRAVITY = 980;

const TARGET_TYPES = [
  { type: 'panettone', value: 100, img: 'item', sway: 0 },
  { type: 'ticket', value: 150, img: 'item', sway: 0.015 },
  { type: 'tortelli', value: 200, img: 'item', sway: 0.028 },
  { type: 'bottle', value: 200, img: 'prop', sway: 0 },
  { type: 'gift', value: 250, img: 'item', sway: 0.02 },
  { type: 'panettone_box', value: 300, img: 'prop', sway: 0.036 }
];

function targetImage(t) {
  if (t.img === 'prop') return Assets.prop(t.type);
  if (t.img === 'char') return Assets.char(t.type);
  return Assets.item(t.type);
}

export function createThrow(api) {
  const state = {
    time: 0, left: TIME, score: 0, plates: PLATES, combo: 0, maxCombo: 0,
    wave: 1, targets: [], flying: [], aim: null, selectedIdx: 0,
    over: false, message: '', thrown: 0, hits: 0, hintAlpha: 1
  };

  function origin() {
    return { x: Renderer.w / 2, y: Renderer.h * 0.84 };
  }

  function targetPos(t) {
    const swayAmt = t.sway * (1 + (state.wave - 1) * 0.35);
    const nx = t.isBonus
      ? t.nx
      : Math.max(0.11, Math.min(0.89, t.nx + Math.sin(state.time * t.freq + t.bob) * swayAmt));
    const bob = Math.sin(state.time * 2.4 + t.bob) * 5;
    return {
      x: nx * Renderer.w,
      y: t.ny * Renderer.h + bob,
      r: Math.min(Renderer.w, Renderer.h) * t.nr
    };
  }

  function spawnTargets() {
    const rows = [0.24, 0.39, 0.54];
    const cols = [0.22, 0.50, 0.78];
    state.targets = [];
    for (let r = 0; r < rows.length; r++) {
      for (let c = 0; c < cols.length; c++) {
        if (Math.random() < 0.16 && !(r === 0 && c === 0)) continue;
        const poolIdx = (r * 2 + c + state.wave + Math.floor(Math.random() * 2)) % TARGET_TYPES.length;
        const t = TARGET_TYPES[poolIdx];
        state.targets.push({
          nx: cols[c] + (Math.random() - 0.5) * 0.03,
          ny: rows[r] + (Math.random() - 0.5) * 0.02,
          nr: 0.068 + Math.random() * 0.014,
          type: t.type, value: t.value, img: t.img,
          sway: state.wave > 1 ? Math.max(t.sway, 0.024) : t.sway,
          freq: 1.5 + Math.random() * 1.1,
          bob: Math.random() * 6.28,
          hit: 0,
          isBonus: false
        });
      }
    }
    // Add a gliding bonus waiter from wave 2 onward
    if (state.wave >= 2) {
      state.targets.push({
        nx: 0.12,
        ny: 0.31,
        nr: 0.072,
        vx: 0.18 + state.wave * 0.02,
        type: 'waiter',
        value: 350,
        img: 'char',
        sway: 0,
        freq: 2,
        bob: 0,
        hit: 0,
        isBonus: true
      });
    }
    state.selectedIdx = 0;
  }

  function reset() {
    Object.assign(state, {
      time: 0, left: TIME, score: 0, plates: PLATES, combo: 0, maxCombo: 0,
      wave: 1, targets: [], flying: [], aim: null, selectedIdx: 0,
      over: false, message: '', thrown: 0, hits: 0, hintAlpha: 1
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
    const accuracy = state.thrown ? Math.round((state.hits / state.thrown) * 100) : 0;
    state.message = api.lang === 'en'
      ? `HITS ${state.hits}/${state.thrown} (${accuracy}%)`
      : `COLPI ${state.hits}/${state.thrown} (${accuracy}%)`;
    Audio.sfx(state.hits ? 'win' : 'fail');
    if (state.hits >= 5) FX.confetti(Renderer.w / 2, Renderer.h * 0.4, 28);
    setTimeout(() => api.end({
      score: Math.floor(state.score),
      hits: state.hits,
      thrown: state.thrown,
      accuracy,
      maxCombo: state.maxCombo,
      message: state.message
    }), 520);
  }

  function start() {
    reset();
    hud();
    Audio.startMusic('runner');
  }

  function computeVelocity(targetX, targetY) {
    const { x: sx, y: sy } = origin();
    const dist = Math.max(40, Math.hypot(targetX - sx, targetY - sy));
    const flightTime = Math.max(0.32, Math.min(0.66, dist / (Renderer.h * 1.18)));
    const vx = (targetX - sx) / flightTime;
    const vy = (targetY - sy - 0.5 * GRAVITY * flightTime * flightTime) / flightTime;
    return { vx, vy, flightTime };
  }

  function throwPlate(targetX, targetY) {
    if (state.plates <= 0 || state.over) return;
    const { x: sx, y: sy } = origin();
    const { vx, vy } = computeVelocity(targetX, targetY);
    state.flying.push({ x: sx, y: sy, vx, vy, rot: 0, life: 2.0, hitAny: false });
    state.plates--;
    state.thrown++;
    state.aim = null;
    state.hintAlpha = 0;
    Audio.sfx('throw');
    FX.burst(sx, sy, '#fff3dc', 7, 60);
    hud();
  }

  function liveTargets() {
    return state.targets.filter((t) => t.hit <= 0);
  }

  function autoThrow() {
    const live = liveTargets();
    if (!live.length) return;
    const target = live[state.selectedIdx % live.length];
    const pos = targetPos(target);
    throwPlate(pos.x, pos.y);
  }

  function update(dt) {
    if (state.over) return;
    state.time += dt;
    state.left -= dt;
    if (state.left <= 0) { state.left = 0; endGame(); return; }
    if (state.time > 3.2) state.hintAlpha = Math.max(0, state.hintAlpha - dt * 1.4);

    for (const t of state.targets) {
      if (t.hit > 0) t.hit = Math.max(0, t.hit - dt);
      if (t.isBonus && t.hit <= 0) {
        t.nx += t.vx * dt;
        if (t.nx > 0.9 || t.nx < 0.1) t.vx *= -1;
      }
    }

    for (let i = state.flying.length - 1; i >= 0; i--) {
      const p = state.flying[i];
      p.life -= dt;
      p.vy += GRAVITY * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += dt * 14;
      let consumed = false;
      for (const t of state.targets) {
        if (t.hit > 0) continue;
        const pos = targetPos(t);
        if (Math.hypot(p.x - pos.x, p.y - pos.y) < pos.r * 1.05) {
          t.hit = 999; // Cleared for this wave
          p.hitAny = true;
          state.hits++;
          state.combo++;
          state.maxCombo = Math.max(state.maxCombo, state.combo);
          const mult = Math.min(4, 1 + Math.floor((state.combo - 1) / 2));
          const pts = t.value * mult;
          state.score += pts;
          FX.burst(pos.x, pos.y, t.isBonus ? '#ffdc3d' : '#f4cf7a', 22, 210);
          FX.ring(pos.x, pos.y, '#ffdc3d', pos.r * 1.6);
          FX.floatText(pos.x, pos.y - pos.r * 0.4, (mult > 1 ? `×${mult} ` : '') + '+' + pts, '#fff3dc', 21);
          Audio.sfx(t.isBonus ? 'power' : 'coin');
          consumed = true;
          break;
        }
      }
      if (consumed || p.life <= 0 || p.y > Renderer.h + 60 || p.x < -80 || p.x > Renderer.w + 80) {
        if (!p.hitAny) {
          state.combo = 0;
          Audio.sfx('miss');
        }
        state.flying.splice(i, 1);
      }
    }

    if (liveTargets().length === 0) {
      state.wave++;
      state.score += 200;
      state.plates = Math.min(10, state.plates + 2);
      Audio.sfx('win');
      FX.confetti(Renderer.w / 2, Renderer.h * 0.35, 24);
      FX.floatText(
        Renderer.w / 2,
        Renderer.h * 0.34,
        api.lang === 'en' ? `WAVE CLEAR! +200 · +2 🍽` : `ONDATA PULITA! +200 · +2 🍽`,
        '#ffdc3d',
        20
      );
      spawnTargets();
    }

    if (state.plates <= 0 && state.flying.length === 0) endGame();
    hud();
  }

  function draw(ctx) {
    const w = Renderer.w;
    const h = Renderer.h;
    Renderer.cover(Assets.bg('throw'), 1.04 + Math.sin(state.time * 0.3) * 0.005);
    Renderer.vignette(0.28, 0.42);

    const live = liveTargets();
    const selectedTarget = live.length ? live[state.selectedIdx % live.length] : null;

    for (const t of state.targets) {
      if (t.hit > 0) continue;
      const pos = targetPos(t);
      const img = targetImage(t);
      const size = pos.r * 2;
      const isSelected = selectedTarget === t;

      ctx.save();
      ctx.fillStyle = t.isBonus ? 'rgba(244,207,122,0.22)' : 'rgba(16, 5, 10,0.28)';
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, pos.r * 1.05, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = t.isBonus ? '#ffdc3d' : isSelected ? 'rgba(255,243,220,0.9)' : 'rgba(244,207,122,0.78)';
      ctx.lineWidth = t.isBonus ? 3.5 : 2.5;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, pos.r * 1.05, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255,243,220,0.3)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, pos.r * 1.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      Renderer.spriteFit(img, pos.x, pos.y, size * 0.84, size * 0.84, 1, 0.5);
      Renderer.outlinedText(String(t.value), pos.x, pos.y + pos.r * 1.32, Math.max(11, pos.r * 0.34), t.isBonus ? '#ffdc3d' : '#fff3dc');
    }

    // Parabolic trajectory preview while aiming
    if (state.aim) {
      const { x: sx, y: sy } = origin();
      const { vx, vy, flightTime } = computeVelocity(state.aim.x, state.aim.y);
      ctx.save();
      const steps = 14;
      for (let i = 1; i <= steps; i++) {
        const tt = (flightTime * i) / steps;
        const px = sx + vx * tt;
        const py = sy + vy * tt + 0.5 * GRAVITY * tt * tt;
        const a = 0.25 + (i / steps) * 0.65;
        ctx.fillStyle = `rgba(255, 243, 220, ${a})`;
        ctx.beginPath();
        ctx.arc(px, py, 3 + (i / steps) * 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(255, 220, 61, 0.95)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(state.aim.x, state.aim.y, 16, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(state.aim.x - 22, state.aim.y);
      ctx.lineTo(state.aim.x + 22, state.aim.y);
      ctx.moveTo(state.aim.x, state.aim.y - 22);
      ctx.lineTo(state.aim.x, state.aim.y + 22);
      ctx.stroke();
      ctx.restore();
    }

    // Combo badge
    if (state.combo >= 2) {
      const mult = Math.min(4, 1 + Math.floor((state.combo - 1) / 2));
      Renderer.outlinedText(`COMBO ×${mult} (${state.combo})`, w / 2, Math.max(100, h * 0.13), 16, '#ffdc3d');
    }

    // Visual stack of remaining plates at bottom
    const { x: ox, y: oy } = origin();
    const stack = Assets.power('plate');
    const stackSize = Math.min(w, h) * 0.135;
    Renderer.shadow(ox, oy + stackSize * 0.36, stackSize * 0.85, stackSize * 0.16, 0.38);
    const visiblePlates = Math.min(5, state.plates);
    for (let i = 0; i < visiblePlates; i++) {
      Renderer.sprite(stack, ox, oy - stackSize / 2 - i * 4, stackSize, stackSize, i === visiblePlates - 1 ? 1 : 0.72);
    }

    // Flying plates with perspective shrink near apex
    for (const p of state.flying) {
      const size = Math.min(w, h) * (0.068 + Math.max(0, (p.y / h) * 0.032));
      if (stack) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.drawImage(stack, -size / 2, -size / 2, size, size);
        ctx.restore();
      }
    }

    if (state.hintAlpha > 0.02) {
      ctx.save();
      ctx.globalAlpha = state.hintAlpha * 0.9;
      const hint = api.lang === 'en'
        ? 'DRAG OR TAP A TARGET TO THROW!'
        : 'TRASCINA O TOCCA UN BERSAGLIO PER LANCIARE!';
      Renderer.outlinedText(hint, w / 2, h * 0.72, Math.min(14, w * 0.034), '#fff3dc');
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
    if (dy < -18 || Math.hypot(dx, dy) > 26 || y < Renderer.h * 0.74) {
      throwPlate(x, y);
    }
  }

  function key(code) {
    if (code === 'ArrowLeft' || code === 'KeyA') {
      state.selectedIdx = (state.selectedIdx - 1 + Math.max(1, liveTargets().length)) % Math.max(1, liveTargets().length);
      Audio.sfx('click');
    } else if (code === 'ArrowRight' || code === 'KeyD') {
      state.selectedIdx = (state.selectedIdx + 1) % Math.max(1, liveTargets().length);
      Audio.sfx('click');
    } else if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') {
      autoThrow();
    }
  }

  function action(name) {
    if (name === 'throw') autoThrow();
  }

  function destroy() {}

  return { start, update, draw, pointerDown, pointerMove, pointerUp, key, action, destroy };
}
