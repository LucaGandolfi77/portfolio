/* 01 — NON SALTARE SUI TAVOLI */

import { Assets } from '../assets.js';
import { Renderer } from '../render.js';
import { FX } from '../effects.js';
import { Audio } from '../audio.js';
import { Save } from '../state.js';

const LANES = 3;
const TIME = 45;
const GRAVITY = 2.6;
const JUMP_V = 1.35;

const LOW_TYPES = ['chair', 'bottle', 'gift'];
const TALL_TYPES = ['waiter', 'boss', 'tree'];
const POWER_TYPES = ['plate', 'spumante', 'espresso', 'mistletoe'];

function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

export function createRunner(api) {
  const state = {
    time: 0, left: TIME, score: 0, panettone: 0, tickets: 0, combo: 0, comboTimer: 0,
    lane: 1, target: 1, jumpH: 0, jumpV: 0, jumping: false,
    obstacles: [], items: [], powerups: [], plates: [], plateCount: 0,
    shield: 0, turbo: 0, magnet: 0, speed: 340, spawn: 0.8,
    violations: 0, over: false, message: '', tempt: 0
  };

  const outfit = Save.outfit();
  if (outfit.id === 'classic') state.shield = 6;
  const scoreMul = outfit.id === 'elegant' ? 1.2 : 1;
  const magnetBonus = outfit.id === 'sweater' ? 1.45 : 1;

  function reset() {
    Object.assign(state, {
      time: 0, left: TIME, score: 0, panettone: 0, tickets: 0, combo: 0, comboTimer: 0,
      lane: 1, target: 1, jumpH: 0, jumpV: 0, jumping: false,
      obstacles: [], items: [], powerups: [], plates: [], plateCount: 0,
      shield: outfit.id === 'classic' ? 6 : 0, turbo: 0, magnet: 0, speed: 340, spawn: 0.8,
      violations: 0, over: false, message: '', tempt: 0
    });
  }

  function horizon() { return Renderer.h * 0.35; }
  function ground() { return Renderer.h * 0.87; }
  function laneW() { return Math.min(Renderer.w * 0.23, 150); }

  function project(lane, depth) {
    const w = Renderer.w;
    const persp = 1 / (1 + Math.max(0, depth) * 0.0042);
    const spread = 0.30 + 0.70 * persp;
    return {
      x: w / 2 + (lane - 1) * laneW() * spread,
      y: horizon() + (ground() - horizon()) * persp,
      scale: 0.32 + persp * 0.86,
      persp
    };
  }

  function hud() {
    api.hud({
      label: api.t('hud.score'),
      score: Math.floor(state.score),
      title: api.t('game.runner.title'),
      sub: api.t('game.runner.rule'),
      extra: `${Math.ceil(state.left)}s · 🍞${state.panettone} · 🎟${state.tickets}${state.plateCount ? ' · 🍽' + state.plateCount : ''}`
    });
  }

  function spawnObstacle() {
    const lane = Math.floor(Math.random() * LANES);
    const roll = Math.random();
    let type;
    if (roll < 0.34) type = 'table';
    else if (roll < 0.56) type = pick(LOW_TYPES);
    else if (roll < 0.70) type = pick(TALL_TYPES);
    else type = 'table';
    const z = state.time + 620 + Math.random() * 380;
    state.obstacles.push({ lane, z, type, crossed: false });
    if (state.time > 18 && Math.random() < 0.28) {
      const other = (lane + 1 + Math.floor(Math.random() * 2)) % LANES;
      state.obstacles.push({ lane: other, z: z + 120, type: pick(['chair', 'bottle', 'table']), crossed: false });
    }
    if (Math.random() < 0.72) {
      const l = Math.floor(Math.random() * LANES);
      state.items.push({ lane: l, z: z - 120 + Math.random() * 220, type: Math.random() < 0.78 ? 'panettone' : 'ticket', bob: Math.random() * 6.28 });
    }
    if (Math.random() < 0.16) {
      state.powerups.push({ lane: Math.floor(Math.random() * LANES), z: z + 170, type: pick(POWER_TYPES), bob: Math.random() * 6.28 });
    }
  }

  function endRun(reason) {
    if (state.over) return;
    state.over = true;
    const violation = reason === 'table' || reason === 'tableHit';
    const survived = reason === 'time';
    const score = violation ? 0 : Math.floor(state.score);
    if (violation) {
      state.violations = 1;
      Audio.sfx('table');
      FX.flash('#a81d2a', 0.4);
      FX.shake(1.2);
      FX.floatText(Renderer.w / 2, Renderer.h * 0.42, api.t('game.runner.rule'), '#ffd8a0', 22);
      state.message = reason === 'table'
        ? (api.lang === 'en' ? 'YOU JUMPED ON THE TABLE. RULE BROKEN.' : 'HAI SALTATO SUL TAVOLO. REGOLA VIOLATA.')
        : (api.lang === 'en' ? 'YOU CRASHED INTO THE TABLE.' : 'HAI PRESO IL TAVOLO IN PIENO.');
    } else if (survived) {
      Audio.sfx('win');
      FX.flash('#d9a441', 0.25);
      state.message = api.lang === 'en' ? 'YOU SURVIVED DINNER.' : 'CENA SOPRAVVISSUTA.';
    } else {
      Audio.sfx('fail');
      FX.flash('#a81d2a', 0.3);
      state.message = api.lang === 'en' ? 'AN OBSTACLE GOT YOU.' : 'UN OSTACOLO TI HA PRESO.';
    }
    setTimeout(() => {
      api.end({
        score,
        medalScore: score,
        panettone: state.panettone,
        tickets: state.tickets,
        tableViolations: state.violations,
        survived,
        message: state.message
      });
    }, violation ? 900 : 650);
  }

  function throwPlate() {
    if (!state.plateCount || state.over) return;
    state.plateCount--;
    state.plates.push({ lane: state.target, z: state.time + 70, live: true });
    Audio.sfx('throw');
  }

  function activate(type) {
    if (type === 'plate') state.plateCount = Math.min(5, state.plateCount + 3);
    else if (type === 'spumante') state.shield = 6;
    else if (type === 'espresso') state.turbo = 6;
    else if (type === 'mistletoe') state.magnet = 6;
    Audio.sfx('power');
    FX.burst(Renderer.w / 2, Renderer.h * 0.62, '#d9a441', 20, 160);
    const label = { plate: 'USA & GETTA', spumante: 'BRINDISI', espresso: 'ESPRESSO', mistletoe: 'VISCHIO' }[type];
    FX.floatText(Renderer.w / 2, Renderer.h * 0.5, label, '#f7ecd8', 18);
  }

  function jump() {
    if (state.over || state.jumping) return;
    state.jumping = true;
    state.jumpV = JUMP_V;
    state.jumpH = 0.001;
    Audio.sfx('whoosh');
  }

  function lane(dir) {
    if (state.over) return;
    state.target = Math.max(0, Math.min(LANES - 1, state.target + dir));
    Audio.sfx('click');
  }

  function update(dt) {
    if (state.over) return;
    state.time += dt;
    state.left -= dt;
    if (state.left <= 0) { state.left = 0; endRun('time'); return; }

    const level = 1 + state.time / 16;
    state.speed = 340 + level * 45 + (state.turbo > 0 ? 120 : 0);
    state.spawn -= dt;
    if (state.spawn <= 0) {
      spawnObstacle();
      state.spawn = Math.max(0.42, 0.86 - level * 0.035);
    }

    const diff = state.target - state.lane;
    state.lane += diff * Math.min(1, 10 * dt);

    if (state.jumping) {
      state.jumpH += state.jumpV * dt;
      state.jumpV -= GRAVITY * dt * 2.1;
      if (state.jumpH <= 0) { state.jumpH = 0; state.jumping = false; state.jumpV = 0; }
    }

    if (state.shield > 0) state.shield -= dt;
    if (state.turbo > 0) state.turbo -= dt;
    if (state.magnet > 0) state.magnet -= dt;
    if (state.combo > 0) { state.comboTimer -= dt; if (state.comboTimer <= 0) state.combo = 0; }

    state.score += dt * (12 + level * 2.5) * scoreMul;

    const playerLane = Math.round(state.lane);
    const jumpH = state.jumpH;
    state.tempt = Math.max(0, state.tempt - dt);

    for (let i = state.obstacles.length - 1; i >= 0; i--) {
      const ob = state.obstacles[i];
      ob.z -= state.speed * dt;
      const depth = ob.z - state.time;
      const delta = Math.abs(ob.lane - playerLane);
      if (!ob.crossed && depth <= 0) {
        ob.crossed = true;
        const isTable = ob.type === 'table';
        const isLow = LOW_TYPES.includes(ob.type);
        if (delta < 0.55) {
          if (isTable) {
            if (jumpH > 0.08) { endRun('table'); return; }
            if (state.shield > 0) { state.shield = 0; state.obstacles.splice(i, 1); FX.burst(Renderer.w / 2, Renderer.h * 0.7, '#d9a441', 18, 160); continue; }
            endRun('tableHit'); return;
          }
          if (isLow && jumpH > 0.32) {
            state.score += 20 * scoreMul;
            FX.floatText(Renderer.w / 2, Renderer.h * 0.55, '+20', '#d9a441', 16);
            state.obstacles.splice(i, 1);
            continue;
          }
          if (state.shield > 0) {
            state.shield = 0;
            state.obstacles.splice(i, 1);
            FX.burst(Renderer.w / 2, Renderer.h * 0.7, '#d9a441', 18, 160);
            continue;
          }
          endRun('hit'); return;
        }
        if (delta > 0.55 && delta < 1.25) {
          state.score += 30 * scoreMul;
          FX.floatText(Renderer.w / 2, Renderer.h * 0.58, '+30', '#d9a441', 14);
        }
      }
      if (depth < -500) state.obstacles.splice(i, 1);
      if (isTableNear(ob, delta, depth)) state.tempt = 0.45;
    }

    for (let i = state.items.length - 1; i >= 0; i--) {
      const item = state.items[i];
      item.z -= state.speed * dt;
      const depth = item.z - state.time;
      if (state.magnet > 0 && depth < 500 && depth > -120) {
        item.lane += (playerLane - item.lane) * Math.min(1, 4 * dt);
      }
      if (Math.abs(depth) < 150 && Math.abs(item.lane - playerLane) < (state.magnet > 0 ? 0.95 : 0.58)) {
        if (item.type === 'panettone') {
          state.panettone++;
          state.combo++;
          state.comboTimer = 3;
          const mult = Math.min(5, 1 + Math.floor(state.combo / 4));
          state.score += 100 * mult * scoreMul;
          FX.burst(Renderer.w / 2, Renderer.h * 0.62, '#d9a441', 10, 120);
          FX.floatText(Renderer.w / 2, Renderer.h * 0.48, '+' + Math.round(100 * mult * scoreMul), '#f7ecd8', 18);
          Audio.sfx('coin');
        } else {
          state.tickets++;
          state.score += 150 * scoreMul;
          FX.burst(Renderer.w / 2, Renderer.h * 0.62, '#a81d2a', 10, 120);
          FX.floatText(Renderer.w / 2, Renderer.h * 0.48, '+150 🎟', '#f7ecd8', 16);
          Audio.sfx('ticket');
        }
        state.items.splice(i, 1);
      } else if (depth < -400) state.items.splice(i, 1);
    }

    for (let i = state.powerups.length - 1; i >= 0; i--) {
      const p = state.powerups[i];
      p.z -= state.speed * dt;
      const depth = p.z - state.time;
      if (Math.abs(depth) < 150 && Math.abs(p.lane - playerLane) < 0.58) {
        activate(p.type);
        state.powerups.splice(i, 1);
      } else if (depth < -400) state.powerups.splice(i, 1);
    }

    for (let i = state.plates.length - 1; i >= 0; i--) {
      const plate = state.plates[i];
      plate.z += 900 * dt;
      const depth = plate.z - state.time;
      if (depth > 1100) { state.plates.splice(i, 1); continue; }
      for (let j = state.obstacles.length - 1; j >= 0; j--) {
        const ob = state.obstacles[j];
        const od = ob.z - state.time;
        if (ob.lane === plate.lane && Math.abs(od - depth) < 160) {
          state.obstacles.splice(j, 1);
          FX.burst(Renderer.w / 2, Renderer.h * 0.55, '#f7ecd8', 22, 180);
          FX.floatText(Renderer.w / 2, Renderer.h * 0.42, 'USA & GETTA!', '#f7ecd8', 20);
          Audio.sfx('hit');
          state.plates.splice(i, 1);
          break;
        }
      }
    }

    hud();
  }

  function isTableNear(ob, delta, depth) {
    return ob.type === 'table' && delta < 0.55 && depth > -100 && depth < 420;
  }

  function drawSpriteFor(type) {
    if (type === 'table') return Assets.prop('table');
    if (type === 'chair') return Assets.prop('chair');
    if (type === 'bottle') return Assets.prop('bottle');
    if (type === 'gift') return Assets.item('gift');
    if (type === 'tree') return Assets.prop('tree');
    if (type === 'speaker') return Assets.prop('speaker');
    if (type === 'waiter') return Assets.char('waiter');
    if (type === 'boss') return Assets.char('boss');
    return Assets.prop('table');
  }

  function draw(ctx) {
    const w = Renderer.w;
    const h = Renderer.h;
    Renderer.cover(Assets.bg('table'), 1.04 + Math.sin(state.time * 0.2) * 0.004);
    Renderer.vignette(0.38, 0.62);

    // Lane guides
    const far = project(1, 4000);
    ctx.save();
    ctx.strokeStyle = 'rgba(217,164,65,0.16)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 10]);
    for (let l = 0; l <= 3; l++) {
      const lane = l - 1.5;
      const xFar = w / 2 + lane * laneW() * (0.30 + 0.70 * far.persp);
      const xNear = w / 2 + lane * laneW();
      ctx.beginPath();
      ctx.moveTo(xFar, far.y);
      ctx.lineTo(xNear, h);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();

    const items = [];
    for (const ob of state.obstacles) items.push({ z: ob.z, kind: 'ob', data: ob });
    for (const item of state.items) items.push({ z: item.z, kind: 'item', data: item });
    for (const p of state.powerups) items.push({ z: p.z, kind: 'power', data: p });
    items.sort((a, b) => b.z - a.z);

    for (const entry of items) {
      const data = entry.data;
      const depth = data.z - state.time;
      if (depth < -450) continue;
      const p = project(data.lane, depth);
      const s = p.scale;
      if (entry.kind === 'ob') {
        const low = LOW_TYPES.includes(data.type);
        const size = (low ? 0.12 : 0.24) * Math.min(w, h) * s;
        const img = drawSpriteFor(data.type);
        Renderer.shadow(p.x, p.y, size * 0.62, size * 0.16, 0.32);
        if (low) {
          Renderer.sprite(img, p.x, p.y - size * 0.55, size, size * 0.62);
        } else {
          const hh = size * 1.35;
          Renderer.sprite(img, p.x, p.y - hh, size, hh);
        }
      } else if (entry.kind === 'item') {
        const size = 0.085 * Math.min(w, h) * s;
        const bob = Math.sin(state.time * 4 + data.bob) * 6;
        const img = data.type === 'panettone' ? Assets.item('panettone') : Assets.item('ticket');
        const glow = ctx.createRadialGradient(p.x, p.y - size * 0.8 + bob, 0, p.x, p.y - size * 0.8 + bob, size * 1.4);
        glow.addColorStop(0, data.type === 'panettone' ? 'rgba(217,164,65,0.35)' : 'rgba(168,29,42,0.3)');
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(p.x - size * 1.5, p.y - size * 2.2 + bob, size * 3, size * 3);
        Renderer.sprite(img, p.x, p.y - size * 1.5 + bob, size, size);
      } else {
        const size = 0.095 * Math.min(w, h) * s;
        const bob = Math.sin(state.time * 5 + data.bob) * 5;
        const img = Assets.power(data.type);
        const glow = ctx.createRadialGradient(p.x, p.y - size * 0.8 + bob, 0, p.x, p.y - size * 0.8 + bob, size * 1.5);
        glow.addColorStop(0, 'rgba(247,236,216,0.3)');
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(p.x - size * 1.6, p.y - size * 2.4 + bob, size * 3.2, size * 3.2);
        Renderer.sprite(img, p.x, p.y - size * 1.6 + bob, size, size);
      }
    }

    // Plates in flight
    for (const plate of state.plates) {
      const depth = plate.z - state.time;
      const p = project(plate.lane, depth);
      const size = 0.08 * Math.min(w, h) * p.scale;
      ctx.save();
      ctx.translate(p.x, p.y - size * 1.6);
      ctx.rotate(state.time * 12);
      ctx.drawImage(Assets.power('plate'), -size / 2, -size / 2, size, size);
      ctx.restore();
    }

    // Player
    const p = project(state.lane, 0);
    const outfitId = Save.data.outfit;
    const backImg = Assets.char(outfitId + '_back');
    const ph = Math.min(h * 0.26, 225);
    const pw = ph * (512 / 768);
    const bob = state.jumping ? 0 : Math.sin(state.time * 10) * 2;
    const jump = state.jumpH * 95;
    Renderer.shadow(p.x, ground() + 4, pw * 0.55, pw * 0.13, 0.4);
    if (state.shield > 0 || state.magnet > 0 || state.turbo > 0) {
      ctx.save();
      ctx.strokeStyle = state.shield > 0 ? 'rgba(217,164,65,0.85)' : state.magnet > 0 ? 'rgba(168,29,42,0.75)' : 'rgba(247,236,216,0.8)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash(state.magnet > 0 ? [4, 7] : [7, 5]);
      ctx.beginPath();
      ctx.ellipse(p.x, ground() - ph * 0.5 - jump, pw * 0.72, ph * 0.46, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
    Renderer.sprite(backImg, p.x, ground() + bob - ph - jump, pw, ph);

    // Temptation warning when a table is close
    if (state.tempt > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, state.tempt * 2);
      Renderer.panel(w * 0.12, h * 0.16, w * 0.76, h * 0.085, 'rgba(168,29,42,0.94)', 'rgba(247,236,216,0.9)');
      Renderer.text(api.t('game.runner.rule'), w / 2, h * 0.202, Math.min(18, w * 0.045), '#f7ecd8');
      ctx.restore();
    }

    FX.draw(ctx);
    FX.drawFlash(ctx, w, h);
  }

  function pointerUp(dx, dy) {
    if (Math.abs(dx) > 34) lane(dx > 0 ? 1 : -1);
    else if (dy < -34) jump();
  }

  function action(name) {
    if (name === 'left') lane(-1);
    else if (name === 'right') lane(1);
    else if (name === 'jump') jump();
    else if (name === 'throw') throwPlate();
  }

  function key(code) {
    if (code === 'ArrowLeft' || code === 'KeyA') lane(-1);
    else if (code === 'ArrowRight' || code === 'KeyD') lane(1);
    else if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') jump();
    else if (code === 'KeyX' || code === 'KeyF') throwPlate();
  }

  function start() {
    reset();
    hud();
    Audio.startMusic('runner');
  }

  function destroy() {}

  return {
    start, update, draw, key, action, pointerUp, destroy,
    get message() { return state.message; }
  };
}
