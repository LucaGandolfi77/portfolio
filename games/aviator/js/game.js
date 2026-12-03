/* Aviator Pro — rounds, crash timing, missions and survival (no drawing here) */

import { CRASH_RATE, GROWTH, TARGET, READY_TIME, CRASH_TIME, CLASSIC_BANK, MILESTONES } from './config.js';
import * as AUDIO from '../../_kit/audio.js';
import { draw } from './render.js';

/* An exponential tail: most flights are short, a few go very far. */
export function crashMultiplier(rate, rng = Math.random) {
  const tail = -Math.log(1 - Math.min(0.999999, rng()));
  return Math.min(40, 1.15 + tail * (0.2 / rate));
}

function newFlight(game) {
  const d = game.data;
  d.phase = 'ready';
  d.timer = READY_TIME;
  d.time = 0;
  d.multiplier = 1;
  d.crashAt = crashMultiplier(CRASH_RATE[game.difficulty] || CRASH_RATE.normal);
  d.flying = false;
  d.doomed = false;
  d.jumpedAt = 0;
  d.outcome = '';
}

export function setup(game) {
  game.data = {
    round: 1, banked: 0, history: [], events: [],
    target: TARGET[game.difficulty] || TARGET.normal,
    missions: [false, false, false], survived: 0
  };
  game.combo = 0;
  newFlight(game);
}

const emit = (d, type, value = 0) => { d.events.push({ type, value }); if (d.events.length > 20) d.events.shift(); };

export function tick(dt, game) {
  const d = game.data;
  if (game.status !== 'playing') return;
  if (d.phase === 'ready') {
    const before = Math.ceil(d.timer);
    d.timer -= dt;
    if (Math.ceil(d.timer) < before && d.timer > 0) AUDIO.tone(440, 0.09, 'square', 0.08);
    if (d.timer <= 0) {
      d.phase = 'flying';
      d.flying = true;
      emit(d, 'takeoff');
      AUDIO.tone(110, 0.7, 'sawtooth', 0.1, 220);
    }
    return;
  }
  if (d.phase === 'flying' || d.phase === 'jumped') {
    const before = d.multiplier;
    // once you have jumped the rest of the flight is fast-forwarded
    d.time += dt * (d.phase === 'jumped' ? 3.5 : 1);
    d.multiplier = Math.min(d.crashAt, Math.max(before, Math.exp(GROWTH * d.time)));
    if (d.phase === 'flying') {
      for (const m of MILESTONES) {
        if (before < m && d.multiplier >= m) {
          emit(d, 'milestone', m);
          [0, 90, 180].forEach((ms, i) => setTimeout(() => AUDIO.tone(660 + i * 220 + m * 10, 0.12, 'triangle', 0.12), ms));
        }
      }
      if (d.multiplier >= 5) d.missions[1] = true;
      if (Math.floor(d.time * 2) !== Math.floor((d.time - dt) * 2)) {
        AUDIO.tone(120 + d.multiplier * 18, 0.12, 'sawtooth', 0.035, 30);
      }
    }
    if (d.multiplier >= d.crashAt) crash(game);
    return;
  }
  if (d.phase === 'crashed') {
    d.timer -= dt;
    if (d.timer <= 0) {
      if (d.doomed && game.mode === 'survival') game.end('gameover');
      else nextRound(game);
    }
  }
}

export function cashout(game) {
  const d = game.data;
  if (game.status !== 'playing' || d.phase !== 'flying') return;
  d.phase = 'jumped';
  d.flying = false;
  d.jumpedAt = d.multiplier;
  const gain = Math.round(d.multiplier * 10);
  d.banked += gain;
  game.addScore(gain);
  game.combo++;
  d.outcome = `CASH ×${d.multiplier.toFixed(2)}`;
  if (d.multiplier >= 2) d.missions[0] = true;
  emit(d, 'cashout', gain);
  AUDIO.sfx.coin();
}

/* The plane blows up: with you aboard, or on its own after you jumped. */
export function crash(game) {
  const d = game.data;
  if (d.phase !== 'flying' && d.phase !== 'jumped') return;
  d.doomed = d.phase === 'flying';
  if (d.doomed) {
    game.combo = 0;
    d.outcome = 'CRASH ×' + d.multiplier.toFixed(2);
    game.fx.hit(16);
    AUDIO.sfx.bad();
  }
  d.phase = 'crashed';
  d.flying = false;
  d.timer = CRASH_TIME;
  d.history.unshift(d.multiplier);
  d.history.length = Math.min(d.history.length, 6);
  emit(d, 'boom', d.multiplier);
  AUDIO.noise(0.6, 0.3);
}

export function nextRound(game) {
  const d = game.data;
  d.round++;
  d.survived++;
  if (d.survived >= 5) d.missions[2] = true;
  if (game.mode === 'classic' && d.banked >= d.target * CLASSIC_BANK) { game.end('victory'); return; }
  if (game.mode === 'mission' && d.missions.every(Boolean)) { game.end('victory'); return; }
  if (game.mode === 'survival' && d.round > 8) { game.end('victory'); return; }
  newFlight(game);
}

export function update(dt, game) { tick(dt, game); }
export function onTap(game) { cashout(game); }
export function onKey(game, code) { if (code === 'Space' || code === 'Enter') cashout(game); }
export const api = { setup, update, draw, onTap, onKey, crashMultiplier, cashout, crash, nextRound, tick };
