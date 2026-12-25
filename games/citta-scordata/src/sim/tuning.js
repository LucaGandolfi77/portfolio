/** Tuning a machine: its voices go round, Colombe strikes the fork when the right one comes by. */
import { GAUGE } from '../data/rules.js';

export function tuningStart(sim, m) {
  const p = sim.player, seq = m.def.chord.slice(); m.held = true; m.stun = Math.max(m.stun, 30);
  sim.tune = { m, seq, i: 0, t: 0, voice: 0, beat: 0.62 * sim.stat.tuneSlack, miss: 0, wait: 0.35 };
  p.busy = { kind: 'tune', face: m }; p.state = 'busy'; p.t = 0; sim.emit('tuneStart', { m: m.uid, kind: m.kind });
}

export function tuningStep(sim, inp, dt) {
  const T = sim.tune, p = sim.player, m = T.m;
  if (p.state !== 'busy' || m.gone) { release(sim, m); return; }
  T.wait -= dt; T.t += dt; const slow = sim.difficulty === 'storia' ? 1.5 : 1;
  T.voice = Math.floor(T.t / (T.beat * slow)) % 3; T.phase = (T.t / (T.beat * slow)) % 1;
  if (T.voice !== T.last) { T.last = T.voice; sim.emit('tuneVoice', { v: T.voice }); }
  if (!(inp.act || inp.fireTap) || T.wait > 0) return;
  const want = T.seq[T.i], ok = T.voice === want || T.phase < 0.16 && (T.voice + 2) % 3 === want;
  T.wait = 0.18;
  if (ok) { T.i++; sim.emit('tuneHit', { v: want, i: T.i, n: T.seq.length }); if (T.i >= T.seq.length) done(sim, m); } else { T.miss++; sim.emit('tuneMiss', { n: T.miss }); if (T.miss >= 3) { release(sim, m, true); } }
}

function release(sim, m, angry) { m.held = !!m.asleep; m.stun = 0.3; sim.tune = null; const p = sim.player; if (p.state === 'busy') { p.busy = null; p.state = 'ground'; } if (angry) { if (m.state === 'stall') m.t = Math.max(m.t, GAUGE.stallT - 1.2); m.aware = 1; sim.emit('tuneFail'); } }

function done(sim, m) {
  m.held = m.asleep = false; m.stun = 0.9; m.tuned = true; m.tunedT = 0; m.aware = 0; m.gauge = GAUGE.rest; m.atk = null; m.state = 'work'; m.path = null; m.clip = 'rise'; m.clipT = 0; m.clipDur = 0.9; m.herd = null;
  for (const l of sim.lines) if (l.a.m === m || l.b.m === m) l.gone = true;
  sim.tune = null; const p = sim.player; p.busy = null; p.state = 'ground'; (sim.friends ??= {})[m.kind] = (sim.friends[m.kind] || 0) + 1;
  sim.emit('tuned', { m: m.uid, kind: m.kind, x: m.x, y: m.y, z: m.z }); sim.finish(m, 'tuned');
}
