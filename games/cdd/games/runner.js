/* 01 — NON SALTARE SUI TAVOLI */

import { Assets } from '../assets.js';
import { Renderer } from '../render.js';
import { FX } from '../effects.js';
import { Audio } from '../audio.js';
import { Save } from '../state.js';

const LANES = 3;
const TIME = 45;
const GRAVITY = 2.6;
const JUMP_V = 1.38;

const LOW_TYPES = ['chair', 'bottle', 'gift'];
const TALL_TYPES = ['waiter', 'boss', 'tree'];
const POWER_TYPES = ['plate', 'spumante', 'espresso', 'mistletoe'];

function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

export function createRunner(api) {
  const state = {
    time: 0, left: TIME, score: 0, panettone: 0, tickets: 0, combo: 0, comboTimer: 0,
    lane: 1, target: 1, jumpH: 0, jumpV: 0, jumping: false,
    obstacles: [], items: [], powerups: [], plates: [], plateCount: 0,
    shield: 0, turbo: 0, magnet: 0, speed: 340, spawn: 0.75,
    violations: 0, over: false, message: '', tempt: 0, hintAlpha: 1, acted: false
  };

  const outfit = Save.outfit();
  const scoreMul = outfit.id === 'elegant' ? 1.2 : 1;
  const magnetBonus = outfit.id === 'sweater' ? 1.45 : 1;

  function reset() {
    Object.assign(state, {
      time: 0, left: TIME, score: 0, panettone: 0, tickets: 0, combo: 0, comboTimer: 0,
      lane: 1, target: 1, jumpH: 0, jumpV: 0, jumping: false,
      obstacles: [], items: [], powerups: [], plates: [], plateCount: 0,
      shield: outfit.id === 'classic' ? 6 : 0, turbo: 0, magnet: 0, speed: 340, spawn: 0.75,
      violations: 0, over: false, message: '', tempt: 0, hintAlpha: 1, acted: false
    });
    if (api.setRunnerPlates) api.setRunnerPlates(0);
  }

  function horizon() { return Renderer.h * 0.34; }
  function ground() { return Renderer.h * 0.85; }
  function laneW() { return Math.min(Renderer.w * 0.24, 155); }

  function project(lane, depth) {
    const w = Renderer.w;
    const persp = 1 / (1 + Math.max(-120, depth) * 0.0042);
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

  function isLaneBlockedNear(laneIdx, z) {
    return state.obstacles.some((o) => o.lane === laneIdx && Math.abs(o.z - z) < 210);
  }

  function spawnObstacle() {
    const laneIdx = Math.floor(Math.random() * LANES);
    const roll = Math.random();
    let type;
    if (roll < 0.36) type = 'table';
    else if (roll < 0.64) type = pick(LOW_TYPES);
    else if (roll < 0.80) type = pick(TALL_TYPES);
    else type = 'table';

    const z = 720 + Math.random() * 240;
    state.obstacles.push({ lane: laneIdx, z, type, crossed: false });

    // Optional second obstacle in another lane, always keeping >= 1 lane open or jumpable.
    if (state.time > 10 && Math.random() < 0.38) {
      const otherLanes = [0, 1, 2].filter((l) => l !== laneIdx && !isLaneBlockedNear(l, z));
      if (otherLanes.length >= 2) {
        const secondLane = pick(otherLanes);
        const secondType = type === 'table' ? pick([...LOW_TYPES, 'table', 'waiter']) : pick(['table', ...LOW_TYPES]);
        state.obstacles.push({ lane: secondLane, z: z + 70 + Math.random() * 70, type: secondType, crossed: false });
      }
    }

    // Collectibles: place in a safe or jumpable lane to reward movement.
    if (Math.random() < 0.78) {
      const openLanes = [0, 1, 2].filter((l) => l !== laneIdx);
      const itemLane = Math.random() < 0.75 ? pick(openLanes) : laneIdx;
      const itemRoll = Math.random();
      const itemType = itemRoll < 0.68 ? 'panettone' : itemRoll < 0.84 ? 'ticket' : 'panettone_box';
      state.items.push({ lane: itemLane, z: z - 80 + Math.random() * 220, type: itemType, bob: Math.random() * 6.28 });
    }

    // Powerups
    if (Math.random() < 0.19) {
      const pLane = Math.floor(Math.random() * LANES);
      state.powerups.push({ lane: pLane, z: z + 190, type: pick(POWER_TYPES), bob: Math.random() * 6.28 });
    }
  }

  function endRun(reason) {
    if (state.over) return;
    state.over = true;
    if (api.setRunnerPlates) api.setRunnerPlates(0);
    const violation = reason === 'table' || reason === 'tableHit';
    const survived = reason === 'time';
    const score = violation ? 0 : Math.floor(state.score);
    if (violation) {
      state.violations = 1;
      Audio.sfx('table');
      FX.flash('#e0263a', 0.42);
      FX.shake(1.25);
      FX.floatText(Renderer.w / 2, Renderer.h * 0.42, api.t('game.runner.rule'), '#ffd8a0', 22);
      state.message = reason === 'table'
        ? (api.lang === 'en' ? 'YOU JUMPED ON THE TABLE. RULE BROKEN.' : 'HAI SALTATO SUL TAVOLO. REGOLA VIOLATA.')
        : (api.lang === 'en' ? 'YOU CRASHED INTO THE TABLE.' : 'HAI PRESO IL TAVOLO IN PIENO.');
    } else if (survived) {
      Audio.sfx('win');
      FX.flash('#f4cf7a', 0.25);
      FX.confetti(Renderer.w / 2, Renderer.h * 0.45, 36);
      state.message = api.lang === 'en' ? 'YOU SURVIVED DINNER!' : 'CENA SOPRAVVISSUTA!';
    } else {
      Audio.sfx('fail');
      FX.flash('#e0263a', 0.3);
      FX.shake(0.7);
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
    }, violation ? 900 : 680);
  }

  function throwPlate() {
    if (!state.plateCount || state.over) return;
    state.acted = true;
    state.plateCount--;
    if (api.setRunnerPlates) api.setRunnerPlates(state.plateCount);
    state.plates.push({ lane: state.target, z: 65, live: true });
    Audio.sfx('throw');
    hud();
  }

  function activate(type) {
    if (type === 'plate') {
      state.plateCount = Math.min(5, state.plateCount + 3);
      if (api.setRunnerPlates) api.setRunnerPlates(state.plateCount);
    } else if (type === 'spumante') state.shield = 6.5;
    else if (type === 'espresso') state.turbo = 6;
    else if (type === 'mistletoe') state.magnet = 6.5;
    Audio.sfx('power');
    const p = project(state.lane, 0);
    FX.burst(p.x, ground() - 90, '#f4cf7a', 22, 175);
    FX.ring(p.x, ground() - 90, '#ffdc3d', 78);
    const labels = api.lang === 'en'
      ? { plate: 'PAPER PLATES +3!', spumante: 'SPUMANTE SHIELD!', espresso: 'ESPRESSO TURBO!', mistletoe: 'MISTLETOE MAGNET!' }
      : { plate: 'USA & GETTA +3!', spumante: 'SCUDO BRINDISI!', espresso: 'ESPRESSO TURBO!', mistletoe: 'MAGNETE VISCHIO!' };
    FX.floatText(Renderer.w / 2, Renderer.h * 0.46, labels[type], '#fff3dc', 19);
  }

  function jump() {
    if (state.over || state.jumping) return;
    state.acted = true;
    state.jumping = true;
    state.jumpV = JUMP_V;
    state.jumpH = 0.001;
    Audio.sfx('whoosh');
  }

  function lane(dir) {
    if (state.over) return;
    state.acted = true;
    const next = Math.max(0, Math.min(LANES - 1, state.target + dir));
    if (next !== state.target) {
      state.target = next;
      Audio.sfx('click');
    }
  }

  function breakShield(px) {
    state.shield = 0;
    Audio.sfx('shield');
    FX.burst(px, ground() - 90, '#ffdc3d', 22, 190);
    FX.ring(px, ground() - 90, '#f4cf7a', 90);
    FX.shake(0.45);
    FX.floatText(px, ground() - 140, api.lang === 'en' ? 'SHIELD SAVED YOU!' : 'SCUDO SALVATO!', '#ffdc3d', 17);
  }

  function update(dt) {
    if (state.over) return;
    state.time += dt;
    state.left -= dt;
    if (state.left <= 0) { state.left = 0; endRun('time'); return; }

    if (state.acted || state.time > 3.2) {
      state.hintAlpha = Math.max(0, state.hintAlpha - dt * 1.4);
    }

    const level = 1 + state.time / 15;
    state.speed = 350 + level * 46 + (state.turbo > 0 ? 130 : 0);
    state.spawn -= dt;
    if (state.spawn <= 0) {
      spawnObstacle();
      state.spawn = Math.max(0.42, 0.85 - level * 0.036);
    }

    const diff = state.target - state.lane;
    state.lane += diff * Math.min(1, 13 * dt);

    if (state.jumping) {
      state.jumpH += state.jumpV * dt;
      state.jumpV -= GRAVITY * dt * 2.1;
      if (state.jumpH <= 0) { state.jumpH = 0; state.jumping = false; state.jumpV = 0; }
    }

    if (state.shield > 0) state.shield = Math.max(0, state.shield - dt);
    if (state.turbo > 0) state.turbo = Math.max(0, state.turbo - dt);
    if (state.magnet > 0) state.magnet = Math.max(0, state.magnet - dt);
    if (state.combo > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 0;
    }

    const turboBonus = state.turbo > 0 ? 1.35 : 1;
    state.score += dt * (13 + level * 2.6) * scoreMul * turboBonus;

    const playerLane = Math.round(state.lane);
    const playerX = project(state.lane, 0).x;
    const jumpH = state.jumpH;
    state.tempt = Math.max(0, state.tempt - dt);

    for (let i = state.obstacles.length - 1; i >= 0; i--) {
      const ob = state.obstacles[i];
      ob.z -= state.speed * dt;
      const depth = ob.z;
      const delta = Math.abs(ob.lane - state.lane);

      if (!ob.crossed && depth <= 18) {
        ob.crossed = true;
        const isTable = ob.type === 'table';
        const isLow = LOW_TYPES.includes(ob.type);
        if (delta < 0.52) {
          if (isTable) {
            if (jumpH > 0.08) { endRun('table'); return; }
            if (state.shield > 0) {
              breakShield(playerX);
              state.obstacles.splice(i, 1);
              continue;
            }
            endRun('tableHit');
            return;
          }
          if (isLow && jumpH > 0.22) {
            const pts = Math.round(35 * scoreMul);
            state.score += pts;
            Audio.sfx('pop');
            FX.ring(playerX, ground() - 60, '#ffdc3d', 50);
            FX.floatText(playerX, Renderer.h * 0.54, `+${pts}`, '#ffdc3d', 18);
            state.obstacles.splice(i, 1);
            continue;
          }
          if (state.shield > 0) {
            breakShield(playerX);
            state.obstacles.splice(i, 1);
            continue;
          }
          endRun('hit');
          return;
        }
        // Close-call dodge bonus
        if (delta >= 0.52 && delta < 1.2) {
          const pts = Math.round(30 * scoreMul);
          state.score += pts;
          FX.floatText(playerX, Renderer.h * 0.58, (api.lang === 'en' ? 'CLOSE! +' : 'SCAMPATA! +') + pts, '#ffdc3d', 14);
        }
      }
      if (depth < -260) {
        state.obstacles.splice(i, 1);
        continue;
      }
      if (ob.type === 'table' && delta < 0.58 && depth > 20 && depth < 460) {
        state.tempt = 0.45;
      }
    }

    const activeMagnet = state.magnet > 0;
    const pickupRadius = (activeMagnet ? 1.0 : 0.62) * magnetBonus;
    const pullDepth = (activeMagnet ? 540 : 280) * magnetBonus;

    for (let i = state.items.length - 1; i >= 0; i--) {
      const item = state.items[i];
      item.z -= state.speed * dt;
      const depth = item.z;
      if ((activeMagnet || outfit.id === 'sweater') && depth < pullDepth && depth > -90) {
        const pullRate = activeMagnet ? 5.2 * magnetBonus : 2.2;
        if (activeMagnet || Math.abs(item.lane - state.lane) < 1.05) {
          item.lane += (state.lane - item.lane) * Math.min(1, pullRate * dt);
        }
      }
      if (Math.abs(depth) < 125 && Math.abs(item.lane - state.lane) < pickupRadius) {
        if (item.type === 'panettone' || item.type === 'panettone_box') {
          const isBox = item.type === 'panettone_box';
          state.panettone += isBox ? 2 : 1;
          state.combo++;
          state.comboTimer = 3.2;
          const mult = Math.min(5, 1 + Math.floor(state.combo / 4));
          const base = isBox ? 160 : 100;
          const pts = Math.round(base * mult * scoreMul);
          state.score += pts;
          FX.burst(playerX, ground() - 95, '#f4cf7a', isBox ? 16 : 10, 140);
          FX.floatText(playerX, Renderer.h * 0.48, (mult > 1 ? `×${mult} ` : '') + '+' + pts, '#fff3dc', isBox ? 20 : 18);
          Audio.sfx('coin');
        } else {
          state.tickets++;
          const pts = Math.round(150 * scoreMul);
          state.score += pts;
          FX.burst(playerX, ground() - 95, '#e0263a', 12, 130);
          FX.floatText(playerX, Renderer.h * 0.48, `+${pts} 🎟`, '#fff3dc', 17);
          Audio.sfx('ticket');
        }
        state.items.splice(i, 1);
      } else if (depth < -240) {
        state.items.splice(i, 1);
      }
    }

    for (let i = state.powerups.length - 1; i >= 0; i--) {
      const p = state.powerups[i];
      p.z -= state.speed * dt;
      const depth = p.z;
      if (Math.abs(depth) < 130 && Math.abs(p.lane - playerLane) < 0.62) {
        activate(p.type);
        state.powerups.splice(i, 1);
      } else if (depth < -240) {
        state.powerups.splice(i, 1);
      }
    }

    for (let i = state.plates.length - 1; i >= 0; i--) {
      const plate = state.plates[i];
      plate.z += 960 * dt;
      if (plate.z > 1050) { state.plates.splice(i, 1); continue; }
      for (let j = state.obstacles.length - 1; j >= 0; j--) {
        const ob = state.obstacles[j];
        if (ob.lane === plate.lane && Math.abs(ob.z - plate.z) < 150) {
          const hitP = project(ob.lane, Math.max(0, ob.z));
          const pts = Math.round(60 * scoreMul);
          state.score += pts;
          state.obstacles.splice(j, 1);
          FX.burst(hitP.x, hitP.y - 40, '#fff3dc', 22, 190);
          FX.ring(hitP.x, hitP.y - 40, '#f4cf7a', 70);
          FX.floatText(hitP.x, hitP.y - 75, `USA & GETTA! +${pts}`, '#fff3dc', 19);
          Audio.sfx('hit');
          state.plates.splice(i, 1);
          break;
        }
      }
    }

    hud();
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

  function drawBuffBar(ctx, w) {
    const buffs = [];
    if (state.shield > 0) buffs.push({ icon: '🥂', pct: state.shield / 6.5, color: '#ffdc3d' });
    if (state.turbo > 0) buffs.push({ icon: '☕', pct: state.turbo / 6, color: '#fff3dc' });
    if (state.magnet > 0) buffs.push({ icon: '🌿', pct: state.magnet / 6.5, color: '#39a96b' });
    if (state.combo >= 4) {
      const mult = Math.min(5, 1 + Math.floor(state.combo / 4));
      buffs.push({ icon: `×${mult}`, pct: state.comboTimer / 3.2, color: '#f4cf7a' });
    }
    if (!buffs.length) return;
    const pillW = 78;
    const gap = 8;
    const totalW = buffs.length * pillW + (buffs.length - 1) * gap;
    let x = (w - totalW) / 2;
    const y = Math.max(82, Renderer.h * 0.115);
    for (const b of buffs) {
      Renderer.panel(x, y, pillW, 28, 'rgba(16, 5, 10,0.78)', b.color);
      Renderer.text(b.icon, x + 16, y + 14, 13, '#fff3dc', 'center', 700);
      Renderer.progress(x + 30, y + 10, pillW - 38, b.pct, b.color, 'rgba(255,243,220,0.2)', 7);
      x += pillW + gap;
    }
  }

  function draw(ctx) {
    const w = Renderer.w;
    const h = Renderer.h;
    Renderer.cover(Assets.bg('table'), 1.04 + Math.sin(state.time * 0.25) * 0.005);
    Renderer.vignette(0.36, 0.58);

    // Subtle espresso speed lines
    if (state.turbo > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 243, 220, 0.22)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 10; i++) {
        const side = i % 2 === 0 ? 1 : -1;
        const offset = ((state.time * 900 + i * 130) % h);
        const x = w / 2 + side * (w * 0.28 + (i % 4) * w * 0.055);
        ctx.beginPath();
        ctx.moveTo(x, offset);
        ctx.lineTo(x + side * 12, offset + 48);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Perspective lane guides + warm floor tint
    const far = project(1, 3200);
    ctx.save();
    ctx.strokeStyle = 'rgba(244,207,122,0.22)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([7, 11]);
    for (let l = 0; l <= 3; l++) {
      const lanePos = l - 1.5;
      const xFar = w / 2 + lanePos * laneW() * (0.30 + 0.70 * far.persp);
      const xNear = w / 2 + lanePos * laneW();
      ctx.beginPath();
      ctx.moveTo(xFar, far.y);
      ctx.lineTo(xNear, h);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();

    const drawList = [];
    for (const ob of state.obstacles) drawList.push({ z: ob.z, kind: 'ob', data: ob });
    for (const item of state.items) drawList.push({ z: item.z, kind: 'item', data: item });
    for (const p of state.powerups) drawList.push({ z: p.z, kind: 'power', data: p });
    drawList.sort((a, b) => b.z - a.z);

    const minDim = Math.min(w, h);

    for (const entry of drawList) {
      const data = entry.data;
      const depth = data.z;
      if (depth < -160) continue;
      const p = project(data.lane, depth);
      const s = p.scale;
      if (entry.kind === 'ob') {
        const isTable = data.type === 'table';
        const isLow = LOW_TYPES.includes(data.type);
        const maxW = (isTable ? 0.28 : isLow ? 0.14 : 0.22) * minDim * s;
        const maxH = (isTable ? 0.24 : isLow ? 0.14 : 0.30) * minDim * s;
        const img = drawSpriteFor(data.type);
        Renderer.shadow(p.x, p.y, maxW * 0.78, maxW * 0.16, 0.36);

        if (isTable && depth > 0 && depth < 560) {
          ctx.save();
          const pulse = 0.55 + Math.sin(state.time * 12) * 0.3;
          ctx.strokeStyle = `rgba(224, 38, 58, ${pulse})`;
          ctx.lineWidth = Math.max(2, 3.5 * s);
          ctx.beginPath();
          ctx.ellipse(p.x, p.y, maxW * 0.52, maxW * 0.15, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        const fitted = Renderer.spriteFit(img, p.x, p.y, maxW, maxH, 1, 1);

        if (isLow && depth > 40 && depth < 420) {
          const bounce = Math.sin(state.time * 8) * 3;
          Renderer.outlinedText('↑', p.x, p.y - fitted.h - 10 * s + bounce, Math.max(11, 16 * s), '#ffdc3d');
        }
      } else if (entry.kind === 'item') {
        const size = (data.type === 'panettone_box' ? 0.11 : 0.095) * minDim * s;
        const bob = Math.sin(state.time * 4.5 + data.bob) * 6 * s;
        const img = data.type === 'panettone_box'
          ? Assets.prop('panettone_box')
          : data.type === 'panettone' ? Assets.item('panettone') : Assets.item('ticket');
        const glow = ctx.createRadialGradient(p.x, p.y - size * 0.7 + bob, 0, p.x, p.y - size * 0.7 + bob, size * 1.15);
        glow.addColorStop(0, data.type === 'ticket' ? 'rgba(224,38,58,0.42)' : 'rgba(244,207,122,0.44)');
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(p.x - size * 1.3, p.y - size * 1.9 + bob, size * 2.6, size * 2.6);
        Renderer.spriteFit(img, p.x, p.y - size * 0.7 + bob, size, size, 1, 0.5);
      } else {
        const size = 0.105 * minDim * s;
        const bob = Math.sin(state.time * 5 + data.bob) * 6 * s;
        const img = Assets.power(data.type);
        const glow = ctx.createRadialGradient(p.x, p.y - size * 0.75 + bob, 0, p.x, p.y - size * 0.75 + bob, size * 1.3);
        glow.addColorStop(0, 'rgba(255,243,220,0.42)');
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(p.x - size * 1.4, p.y - size * 2.1 + bob, size * 2.8, size * 2.8);
        Renderer.spriteFit(img, p.x, p.y - size * 0.75 + bob, size, size, 1, 0.5);
      }
    }

    // Plates in flight
    for (const plate of state.plates) {
      const p = project(plate.lane, Math.max(0, plate.z));
      const size = 0.085 * minDim * p.scale;
      const img = Assets.power('plate');
      if (img) {
        ctx.save();
        ctx.translate(p.x, p.y - size * 1.5);
        ctx.rotate(state.time * 14);
        ctx.drawImage(img, -size / 2, -size / 2, size, size);
        ctx.restore();
      }
    }

    // Player
    const p = project(state.lane, 0);
    const outfitId = Save.data.outfit;
    const backImg = Assets.char(outfitId + '_back');
    const ph = Math.min(h * 0.25, 215);
    const pw = ph * (512 / 768);
    const bob = state.jumping ? 0 : Math.sin(state.time * 11) * 2.5;
    const jump = state.jumpH * 102;
    const shadowScale = Math.max(0.45, 1 - state.jumpH * 0.45);
    Renderer.shadow(p.x, ground() + 4, pw * 0.58 * shadowScale, pw * 0.14 * shadowScale, 0.42 * shadowScale);

    if (state.shield > 0 || state.magnet > 0 || state.turbo > 0) {
      ctx.save();
      ctx.strokeStyle = state.shield > 0 ? 'rgba(255,220,61,0.9)' : state.magnet > 0 ? 'rgba(57,169,107,0.9)' : 'rgba(255,243,220,0.85)';
      ctx.lineWidth = 2.8;
      ctx.setLineDash(state.magnet > 0 ? [5, 7] : [8, 5]);
      ctx.lineDashOffset = -state.time * 40;
      ctx.beginPath();
      ctx.ellipse(p.x, ground() - ph * 0.5 - jump, pw * 0.74, ph * 0.46, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
    Renderer.sprite(backImg, p.x, ground() + bob - ph - jump, pw, ph);

    drawBuffBar(ctx, w);

    // Temptation warning when a table is right ahead in your lane
    if (state.tempt > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, state.tempt * 2.4);
      const bw = Math.min(w * 0.84, 420);
      const bh = 40;
      const by = Math.max(118, h * 0.165);
      Renderer.panel(w / 2 - bw / 2, by, bw, bh, 'rgba(224,38,58,0.95)', 'rgba(255,220,61,0.95)');
      Renderer.text('⚠ ' + api.t('game.runner.rule'), w / 2, by + bh / 2, Math.min(14, w * 0.036), '#fff3dc');
      ctx.restore();
    }

    // Fading start control hint
    if (state.hintAlpha > 0.02) {
      ctx.save();
      ctx.globalAlpha = state.hintAlpha * 0.9;
      const hint = api.lang === 'en'
        ? 'SWIPE OR ← → TO DODGE · ↑ JUMP LOW OBSTACLES'
        : 'SCORRI O ← → PER SCHIVARE · ↑ SALTA OSTACOLI BASSI';
      Renderer.outlinedText(hint, w / 2, h * 0.30, Math.min(13, w * 0.032), '#fff3dc');
      ctx.restore();
    }

    FX.draw(ctx);
    FX.drawFlash(ctx, w, h);
  }

  function pointerUp(x, y, dx, dy) {
    if (Math.abs(dx) > 30 && Math.abs(dx) >= Math.abs(dy)) {
      lane(dx > 0 ? 1 : -1);
    } else if (dy < -30) {
      jump();
    } else if (Math.abs(dx) < 18 && Math.abs(dy) < 18 && state.plateCount > 0 && y < Renderer.h * 0.78) {
      throwPlate();
    }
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

  function destroy() {
    if (api.setRunnerPlates) api.setRunnerPlates(0);
  }

  return {
    start, update, draw, key, action, pointerUp, destroy,
    get message() { return state.message; }
  };
}
