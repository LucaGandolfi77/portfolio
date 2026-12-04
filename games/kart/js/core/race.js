/* Pure race rules — laps, standings, power-ups, knockout and ghosts */
import { MODES, POWERUPS } from '../config.js';
import { createRacer, aiInput, stepRacer, resolveCollisions, standings } from './physics.js';

const rnd = (seed) => { let a = seed >>> 0; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; };

export function createRace(modeId, track, kart, options = {}) {
  const mode = MODES.find(m => m.id === modeId) || MODES[0];
  const rand = rnd(options.seed || 42);
  const racers = [createRacer(kart, track, 0, false)];
  const rivalKarts = options.rivalKarts || [];
  for (let i = 1; i <= mode.rivals; i++) {
    const rk = rivalKarts[(i - 1) % Math.max(1, rivalKarts.length)] || kart;
    racers.push(createRacer(rk, track, i, true));
  }
  return {
    mode, track, racers, rand, time:0, countdown:3.2, phase:'countdown',
    boostPads:Array.from({ length:4 }, (_, i) => track.pointAt((i + 0.18) / 4 * track.total, (i % 2 ? 0.16 : -0.16) * track.width)),
    powerups:mode.powerups ? Array.from({ length:6 }, (_, i) => ({
      type:POWERUPS[i % POWERUPS.length].id, cooldown:0,
      ...track.pointAt((i + 0.5) / 6 * track.total, (i % 2 ? 1 : -1) * track.width * 0.2)
    })) : [],
    oils:[], projectiles:[], events:[], lapTimes:[], lastLapAt:0, ghost:[], ghostRef:options.ghost || null,
    eliminated:new Set(), result:null
  };
}

export function applyPowerup(race, racer, type) {
  const events = race.events;
  if (type === 'turbo') racer.boost = Math.max(racer.boost, 1.5);
  if (type === 'shield') racer.shield = 5;
  if (type === 'freeze') race.racers.forEach(r => { if (r !== racer && r.shield <= 0) r.freeze = 1.5; });
  if (type === 'rocket') {
    racer.boost = Math.max(racer.boost, 1.2);
    const others = race.racers.filter(r => r !== racer && !r.eliminated && !r.finished);
    let target = null, bestD = Infinity;
    for (const o of others) {
      const d = Math.hypot(o.x - racer.x, o.y - racer.y);
      if (d < bestD) { bestD = d; target = o; }
    }
    race.projectiles.push({
      x:racer.x + Math.cos(racer.angle) * 26, y:racer.y + Math.sin(racer.angle) * 26,
      angle:racer.angle, speed:125, life:3.2, owner:racer.id, targetId:target?.id || null
    });
  }
  if (type === 'oil') race.oils.push({ x:racer.x - Math.cos(racer.angle) * 32, y:racer.y - Math.sin(racer.angle) * 32, life:14, owner:racer.id, arm:0.45 });
  events.push({ type:'powerup', id:type, racer:racer.id });
}

export function updateRace(race, dt, playerInput) {
  race.events = [];
  if (race.phase === 'countdown') {
    race.countdown -= dt;
    if (race.countdown <= 0) race.phase = 'racing';
    return race;
  }
  if (race.phase !== 'racing') return race;
  race.time += dt;

  race.racers.forEach((r, i) => {
    if (r.eliminated || r.finished) return;
    const input = r.ai ? aiInput(r, race.track, race.time) : (playerInput || {});
    if (!r.ai && input.useItem && r.item && r.itemRoulette <= 0) {
      const held = r.item; r.item = null;
      applyPowerup(race, r, held);
    }
    if (r.ai && r.item) {
      r.itemTimer -= dt;
      if (r.itemTimer <= 0) {
        const held = r.item; r.item = null;
        applyPowerup(race, r, held);
      }
    }
    stepRacer(r, input, dt, race.track);
    if (r.justLapped) {
      const lapTime = race.time - race.lastLapAt;
      race.lastLapAt = race.time;
      if (!r.ai) race.lapTimes.push(lapTime);
      race.events.push({ type:'lap', racer:r.id, lap:r.lap, time:lapTime });
      if (r.lap >= race.mode.laps) {
        r.finished = true; r.finishTime = race.time;
        race.events.push({ type:'finish', racer:r.id, time:race.time });
      }
    }
    if (!r.ai && Math.floor(race.time * 10) !== Math.floor((race.time - dt) * 10)) {
      race.ghost.push({ x:r.x, y:r.y, angle:r.angle, t:race.time });
    }
  });

  resolveCollisions(race.racers.filter(r => !r.eliminated));

  race.boostPads.forEach(pad => {
    race.racers.forEach(r => {
      if (r.eliminated || r.finished || r.boost >= 0.75) return;
      if (Math.hypot(r.x - pad.x, r.y - pad.y) < 26) {
        r.boost = 0.95;
        race.events.push({ type:'boostpad', racer:r.id });
      }
    });
  });

  if (race.mode.powerups) {
    race.oils.forEach(o => {
      o.life -= dt;
      o.arm = Math.max(0, (o.arm || 0) - dt);
      race.racers.forEach(r => {
        if (r.eliminated || r.shield > 0 || r.oil > 0) return;
        if (o.arm > 0 && r.id === o.owner) return;
        if (Math.hypot(r.x - o.x, r.y - o.y) < 20) {
          r.oil = 1.5; r.vx *= 0.55; r.vy *= 0.55; o.life = 0;
          race.events.push({ type:'hit', racer:r.id });
        }
      });
    });
    race.oils = race.oils.filter(o => o.life > 0);

    race.projectiles.forEach(pr => {
      pr.life -= dt;
      const target = pr.targetId ? race.racers.find(r => r.id === pr.targetId && !r.eliminated && !r.finished) : null;
      if (target) {
        const want = Math.atan2(target.y - pr.y, target.x - pr.x);
        let diff = want - pr.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        pr.angle += Math.max(-3.6 * dt, Math.min(3.6 * dt, diff));
      }
      pr.x += Math.cos(pr.angle) * pr.speed * dt;
      pr.y += Math.sin(pr.angle) * pr.speed * dt;
      for (const r of race.racers) {
        if (r.id === pr.owner || r.eliminated || r.finished) continue;
        if (Math.hypot(r.x - pr.x, r.y - pr.y) < 24) {
          if (r.shield <= 0) { r.oil = 1.4; r.vx *= 0.45; r.vy *= 0.45; }
          pr.life = 0;
          race.events.push({ type:'hit', racer:r.id });
          break;
        }
      }
    });
    race.projectiles = race.projectiles.filter(pr => pr.life > 0);

    race.powerups.forEach(p => {
      if (p.cooldown > 0) { p.cooldown = Math.max(0, p.cooldown - dt); return; }
      for (const r of race.racers) {
        if (r.eliminated || r.finished || Math.hypot(r.x - p.x, r.y - p.y) > 25) continue;
        if (!r.item) {
          r.item = p.type;
          r.itemRoulette = r.ai ? 0 : 0.42;
          r.itemTimer = 0.7 + race.rand() * 1.4;
          race.events.push({ type:'pickup', id:r.item, racer:r.id });
        }
        p.cooldown = 3.2;
        p.type = POWERUPS[Math.floor(race.rand() * POWERUPS.length)].id;
        break;
      }
    });
  }

  if (race.mode.id === 'knockout') {
    race.racers.forEach(r => { if (!r.eliminated && !r.finished && r.lap > (race.lastKnockoutLap || 0)) race.lastKnockoutLap = r.lap; });
    if (race.lastKnockoutLap > (race.knockedAt || 0) && race.lastKnockoutLap < race.mode.laps) {
      race.knockedAt = race.lastKnockoutLap;
      const active = standings(race.racers.filter(r => !r.eliminated && !r.finished), race.track);
      const last = active[active.length - 1];
      if (last) {
        last.eliminated = true;
        race.events.push({ type:'eliminated', racer:last.id });
        if (last.id === 'player') {
          race.phase = 'over'; race.result = { won:false, reason:'knockout' };
          race.events.push({ type:'over', won:false });
        }
      }
    }
  }

  const player = race.racers[0];
  if (player.finished) {
    const order = standings(race.racers, race.track);
    race.phase = 'over';
    race.result = { won:order[0].id === 'player', place:order.indexOf(player) + 1, time:player.finishTime };
    race.events.push({ type:'over', won:race.result.won, place:race.result.place });
  }
  return race;
}

export function ghostAt(race, t) {
  const g = race.ghostRef;
  if (!g || !g.length) return null;
  let lo = 0, hi = g.length - 1;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (g[mid].t < t) lo = mid + 1; else hi = mid; }
  return g[lo] || null;
}
