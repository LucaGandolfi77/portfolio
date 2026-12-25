/* 09 — TORTELLI AL VOLO: catch the dishes on the tray, dodge the bottles. */

import { Assets } from '../assets.js';
import { Renderer, THEME } from '../render.js';
import { FX } from '../effects.js';
import { Audio } from '../audio.js';
import { catchPoints, catchMultiplier, SERVE_EVERY, SERVE_BONUS } from './scoring.js';

const TIME = 55;
const LIVES = 3;
const SLOWMO = 4;          // espresso: seconds of slow motion

const KINDS = [
  { kind: 'tortelli', weight: 54, img: () => Assets.item('tortelli'), food: true },
  { kind: 'panettone', weight: 14, img: () => Assets.item('panettone'), food: true },
  { kind: 'gift', weight: 5, img: () => Assets.item('gift_cream'), food: true },
  { kind: 'espresso', weight: 4, img: () => Assets.power('espresso'), food: false },
  { kind: 'bottle', weight: 23, img: () => Assets.prop('bottle'), food: false, hazard: true }
];

function pickKind(elapsed) {
  // Bottles get a little more frequent as the shift goes on.
  const extra = Math.min(12, elapsed * 0.25);
  const pool = KINDS.map((k) => ({ ...k, w: k.weight + (k.hazard ? extra : 0) }));
  const total = pool.reduce((s, k) => s + k.w, 0);
  let r = Math.random() * total;
  for (const k of pool) {
    r -= k.w;
    if (r <= 0) return k;
  }
  return pool[0];
}

export function createTortelli(api) {
  const state = {};

  function reset() {
    Object.assign(state, {
      time: 0, left: TIME, score: 0, lives: LIVES, combo: 0, maxCombo: 0,
      caught: 0, served: 0, stack: 0, items: [], spawnT: 0.6,
      trayX: 0.5, targetX: 0.5, keyDir: 0, slow: 0, hurt: 0, over: false, serveAnim: 0
    });
  }

  function hud() {
    api.hud({
      label: api.t('hud.score'),
      score: Math.floor(state.score),
      title: api.t('game.tortelli.title'),
      sub: api.t('game.tortelli.sub'),
      extra: `${'❤'.repeat(state.lives)}${'·'.repeat(LIVES - state.lives)} · ⏱ ${Math.ceil(state.left)}s`
    });
  }

  function geom() {
    const w = Renderer.w;
    const h = Renderer.h;
    // Height cap keeps the square tray sprite sane on short landscape phones.
    const trayW = Math.min(w * 0.3, 190, h * 0.36);
    const trayY = h * 0.84;
    const itemSize = Math.min(w * 0.13, h * 0.11, 84);
    return { w, h, trayW, trayY, itemSize };
  }

  function spawn() {
    const k = pickKind(state.time);
    state.items.push({
      ...k,
      x: 0.08 + Math.random() * 0.84,
      y: -0.08,
      vy: 0.22 + Math.min(0.35, state.time * 0.006) + Math.random() * 0.08,
      rot: Math.random() * 6.28,
      vr: (Math.random() - 0.5) * 3
    });
  }

  function endShift(reason) {
    if (state.over) return;
    state.over = true;
    Audio.sfx(reason === 'lives' ? 'fail' : 'win');
    if (reason !== 'lives') FX.confetti(Renderer.w / 2, Renderer.h * 0.4, 30);
    api.finish({
      score: Math.floor(state.score),
      maxCombo: state.maxCombo,
      stats: [['results.caught', state.caught], ['results.served', state.served]],
      message: reason === 'lives'
        ? (api.lang === 'en' ? 'TOO MANY BOTTLES ON THE TRAY!' : 'TROPPE BOTTIGLIE SUL VASSOIO!')
        : (api.lang === 'en' ? 'END OF SHIFT: KITCHEN CLOSED' : 'FINE TURNO: CUCINA CHIUSA')
    }, 0.8);
  }

  function update(dt) {
    if (state.over) return;
    state.time += dt;
    state.left -= dt;
    if (state.left <= 0) { state.left = 0; endShift('time'); return; }
    if (state.slow > 0) state.slow = Math.max(0, state.slow - dt);
    if (state.hurt > 0) state.hurt = Math.max(0, state.hurt - dt);
    if (state.serveAnim > 0) state.serveAnim = Math.max(0, state.serveAnim - dt);
    const g = geom();
    const world = state.slow > 0 ? 0.5 : 1;

    // tray movement: keys move the target, pointer sets it directly
    if (state.keyDir) state.targetX = Math.max(0.06, Math.min(0.94, state.targetX + state.keyDir * dt * 1.15));
    state.trayX += (state.targetX - state.trayX) * Math.min(1, dt * 16);

    state.spawnT -= dt * world;
    if (state.spawnT <= 0) {
      spawn();
      state.spawnT = Math.max(0.36, 0.78 - state.time * 0.007) * (0.8 + Math.random() * 0.4);
    }

    const trayPx = state.trayX * g.w;
    const stackTop = g.trayY - Math.min(state.stack, 6) * g.itemSize * 0.16;
    for (let i = state.items.length - 1; i >= 0; i--) {
      const it = state.items[i];
      it.y += it.vy * dt * world;
      it.rot += it.vr * dt * world;
      const px = it.x * g.w;
      const py = it.y * g.h;
      const caught = py >= stackTop - g.itemSize * 0.35 && py <= g.trayY + g.itemSize * 0.2 &&
        Math.abs(px - trayPx) < g.trayW * 0.5 + g.itemSize * 0.2;
      if (caught) {
        state.items.splice(i, 1);
        onCatch(it, px, py);
        continue;
      }
      if (py > g.h + g.itemSize) {
        state.items.splice(i, 1);
        if (it.food) {
          state.combo = 0;
          FX.burst(px, g.h - 10, '#f4cf7a', 10, 120);
          Audio.sfx('miss');
        }
      }
    }
    if (Math.floor(state.left) !== Math.floor(state.left + dt)) hud();
  }

  function onCatch(it, px, py) {
    if (it.hazard) {
      state.lives--;
      state.combo = 0;
      state.hurt = 0.5;
      Audio.sfx('hit');
      FX.shake(0.6);
      FX.flash(THEME.red, 0.25);
      FX.burst(px, py, '#3d8a5a', 16, 200);
      hud();
      if (state.lives <= 0) endShift('lives');
      return;
    }
    if (it.kind === 'espresso') {
      state.slow = SLOWMO;
      Audio.sfx('power');
      FX.ring(px, py, THEME.cream, 80);
      FX.floatText(px, py - 20, 'SLOW-MO', THEME.cream, 18);
      return;
    }
    state.combo++;
    state.maxCombo = Math.max(state.maxCombo, state.combo);
    state.caught++;
    state.stack++;
    const pts = catchPoints(it.kind, state.combo);
    state.score += pts;
    Audio.sfx(it.kind === 'tortelli' ? 'catch' : 'coin');
    FX.burst(px, py, THEME.yellow, 8, 110);
    const mult = catchMultiplier(state.combo);
    FX.floatText(px, py - 24, (mult > 1 ? `×${mult} ` : '') + '+' + pts, THEME.cream, 18);
    if (state.stack >= SERVE_EVERY) {
      state.stack = 0;
      state.served++;
      state.score += SERVE_BONUS;
      state.serveAnim = 0.9;
      Audio.sfx('win');
      FX.floatText(Renderer.w / 2, Renderer.h * 0.5, (api.lang === 'en' ? 'SERVED! +' : 'SERVITO! +') + SERVE_BONUS, THEME.yellow, 26);
    }
    hud();
  }

  function draw(ctx) {
    const g = geom();
    Renderer.cover(Assets.bg('kitchen'), 1.05);
    Renderer.vignette(0.3, 0.4);
    if (state.slow > 0) {
      ctx.save();
      ctx.fillStyle = `rgba(120, 70, 30, ${0.18 * Math.min(1, state.slow)})`;
      ctx.fillRect(0, 0, g.w, g.h);
      ctx.restore();
    }
    for (const it of state.items) {
      const px = it.x * g.w;
      const py = it.y * g.h;
      const img = it.img();
      const size = it.hazard ? g.itemSize * 1.1 : g.itemSize;
      if (it.hazard) {
        ctx.save();
        ctx.strokeStyle = 'rgba(224, 38, 58, 0.7)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(px, py, size * 0.55, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      if (img) {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(it.hazard ? it.rot * 0.6 : Math.sin(it.rot) * 0.25);
        const ratio = img.naturalWidth / img.naturalHeight || 1;
        const dw = ratio >= 1 ? size : size * ratio;
        const dh = ratio >= 1 ? size / ratio : size;
        ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
        ctx.restore();
      }
    }
    // tray + stack
    const tx = state.trayX * g.w;
    const tray = Assets.prop('tray');
    Renderer.shadow(tx, g.trayY + g.trayW * 0.16, g.trayW * 0.9, g.trayW * 0.12, 0.45);
    const lift = state.serveAnim > 0 ? Math.sin(state.serveAnim * Math.PI) * -18 : 0;
    ctx.save();
    if (state.hurt > 0) ctx.globalAlpha = 0.6 + Math.sin(state.hurt * 40) * 0.4;
    const ts = g.trayW * 1.2;
    if (tray) ctx.drawImage(tray, tx - ts / 2, g.trayY - ts / 2 + lift, ts, ts);
    const dish = Assets.item('tortelli');
    for (let s = 0; s < Math.min(state.stack, 6); s++) {
      const sx = tx + ((s % 3) - 1) * g.trayW * 0.2;
      const sy = g.trayY - 6 - Math.floor(s / 3) * g.itemSize * 0.32 + lift;
      if (dish) ctx.drawImage(dish, sx - g.itemSize * 0.35, sy - g.itemSize * 0.35, g.itemSize * 0.7, g.itemSize * 0.7);
    }
    ctx.restore();
    // stack meter
    const mw = Math.min(160, g.w * 0.36);
    Renderer.progress(g.w / 2 - mw / 2, g.h - 18, mw, state.stack / SERVE_EVERY, THEME.yellow, 'rgba(255,243,220,0.2)', 7);
    if (state.combo >= 6) Renderer.outlinedText(`COMBO ×${catchMultiplier(state.combo)}`, g.w / 2, Math.max(96, g.h * 0.14), 17, THEME.yellow);
    if (state.time < 3.5) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - state.time / 3.5);
      const hint = api.lang === 'en' ? 'DRAG THE TRAY · AVOID THE BOTTLES' : 'TRASCINA IL VASSOIO · EVITA LE BOTTIGLIE';
      Renderer.outlinedText(hint, g.w / 2, g.h * 0.62, Math.min(15, g.w * 0.035), THEME.cream);
      ctx.restore();
    }
    FX.draw(ctx);
    FX.drawFlash(ctx, g.w, g.h);
  }

  function aim(x) { state.targetX = Math.max(0.06, Math.min(0.94, x / Renderer.w)); }

  function start() {
    reset();
    hud();
    Audio.startMusic('runner');
  }

  return {
    start, update, draw,
    pointerDown(x) { aim(x); },
    pointerMove(x) { aim(x); },
    pointerHover(x) { aim(x); },
    key(code) {
      if (code === 'ArrowLeft' || code === 'KeyA') state.keyDir = -1;
      else if (code === 'ArrowRight' || code === 'KeyD') state.keyDir = 1;
    },
    keyUp(code) {
      if ((code === 'ArrowLeft' || code === 'KeyA') && state.keyDir < 0) state.keyDir = 0;
      if ((code === 'ArrowRight' || code === 'KeyD') && state.keyDir > 0) state.keyDir = 0;
    },
    action() {},
    blur() { state.keyDir = 0; },
    destroy() {},
    _state: state
  };
}
