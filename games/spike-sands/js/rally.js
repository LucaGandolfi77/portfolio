/* The rally engine: four athletes, one ball, the touches in order (serve, dig, set, attack), who runs where, and how a point ends.
   Pure: the browser, the bots and the tests all drive the same code. The caller feeds input events and reads events and state back.
   Teams are 0 and 1; a team's `side` (+1 camera half, -1 far half) says where it stands. A human team gets its band from the player's
   taps; a computer team (or a human team with `bot`) gets it from ai.js. */
import { createBall, stepBall, predict, aim, inCourt, R } from './ball.js';
import { judge, touchScale, LATE, EARLY } from './timing.js';
import { spotFor, moveToward, speedOf, chooseDig, gapAt, contactPoint, DUR } from './positioning.js';
import { shotFor, openSide, SETTER_Z, ATTACK_Z } from './shots.js';
import { decide, levelOf } from './ai.js';
import { touchRule } from './rules.js';
import { rng } from './drill.js';

const FAULTS = new Set(['net', 'antenna', 'under', 'outside']);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export function createRally({ contacts, teams, seed = 1 }) {
  const rand = rng(seed), C = contacts;
  const r = { clock: 0, stage: 'idle', ball: null, plan: null, touches: 0, last: null, lastTeam: null, rcvTouched: false, pre: [null, null, null, null], serve: { team: 0, player: 0 }, serveAt: 0, pointAt: 0, teams, players: [], stats: null };
  teams.forEach((T, ti) => T.players.forEach((P, pi) => r.players.push({ team: ti, idx: pi, stats: P.stats, pos: [...P.pos], loco: 'idle_ready', face: [0, -T.side], busy: 0, key: ti * 2 + pi })));
  const P = (ti, pi) => r.players[ti * 2 + pi];
  const fx = (ti) => (teams[ti].human ? { speed: 1, react: 0.3 } : levelOf(teams[ti].level));
  const speedFor = (p) => speedOf(p.stats.speed) * fx(p.team).speed;
  const foesOf = (ti) => [P(1 - ti, 0).pos, P(1 - ti, 1).pos];
  const isHuman = (ti) => !!teams[ti].human && !teams[ti].bot;

  /* ---------------------------------------------------------------- where athletes stand */
  const serveSpot = (ti) => [0, teams[ti].side * 9.4];
  const baseSpot = (ti, pi) => {                              // before the serve
    const side = teams[ti].side;
    if (ti === r.serve.team) return pi === r.serve.player ? serveSpot(ti) : [-3.4, side * 7.2];
    return [pi ? 1.5 : -1.5, side * 5.6];
  };
  const defSpot = (ti, pi) => [pi ? 1.6 : -1.6, teams[ti].side * 4.2];
  const targetOf = (p) => {
    const pl = r.plan;
    if (pl && !pl.done && pl.team === p.team && pl.player === p.idx) return pl.spot;
    if (r.pre[p.key]) return r.pre[p.key];
    return r.stage === 'prep' ? baseSpot(p.team, p.idx) : defSpot(p.team, p.idx);
  };

  /* ---------------------------------------------------------------- plans: the next touch of a team */
  function mkPlan(o) {
    const pl = { done: false, started: false, gesture: null, downAt: null, tj: 0, human: isHuman(o.team), scale: touchScale(P(o.team, o.player).stats.touch), ...o };
    pl.clipAt = pl.tc - C[pl.clip].t;
    pl.decided = pl.human ? null : decide(teams[pl.team].level, pl.kind === 'attack' ? 'attack' : 'x', rand, teams[pl.team].bot, foesOf(o.team) && openSide(foesOf(o.team), teams[o.team].side));
    if (pl.kind === 'attack' && pl.decided?.short) pl.clip = 'shot';
    r.plan = pl; return pl;
  }
  function planNext(ti) {
    const T = teams[ti], side = T.side, facing = -side, n = r.touches, lastP = r.last && r.last.team === ti ? r.last.player : -1;
    if (n >= 3) return;
    if (n === 0) {                                            // receive: the athlete who can reach it first digs, the other gets ready to set
      const land = predict(r.ball, R); if (!land) return;
      if (!inCourt(land.p[0], land.p[2], side) && r.lastTeam !== ti) return;      // going out: let it go
      const pr = predict(r.ball, C.dig.y); if (!pr) return;
      let best = null;
      for (const pi of [0, 1]) {
        const p = P(ti, pi), ch = chooseDig(p.pos, pr.p, pr.t, speedFor(p), C, facing, fx(ti).react); if (!ch.clip) continue;
        const d = dist(p.pos, ch.spot); if (!best || d < best.d) best = { pi, ch, d };
      }
      if (!best) return;
      mkPlan({ team: ti, player: best.pi, kind: 'receive', clip: best.ch.clip, spot: best.ch.spot, p: pr.p, tc: r.clock + pr.t });
      r.pre[ti * 2 + 1 - best.pi] = [0, side * (SETTER_Z + 0.2)];
    } else if (n === 1) {                                     // set by the other athlete
      const pi = 1 - lastP, p = P(ti, pi), pr = predict(r.ball, C.set.y); if (!pr) return;
      const spot = spotFor(pr.p, C.set, facing);
      if (gapAt(p.pos, spot, pr.t - C.set.t, speedFor(p), fx(ti).react) > 0.35) return;
      mkPlan({ team: ti, player: pi, kind: 'set', clip: 'set', spot, p: pr.p, tc: r.clock + pr.t });
      const q = P(ti, lastP); r.pre[ti * 2 + lastP] = [(q.pos[0] >= 0 ? 1 : -1) * 1.3, side * 3.4];
    } else {                                                  // attack by the athlete who dug
      const pi = 1 - lastP, p = P(ti, pi), pr = predict(r.ball, C.spike.y); if (!pr) return;
      const spot = spotFor(pr.p, C.spike, facing);
      if (gapAt(p.pos, spot, pr.t - C.spike.t, speedFor(p), fx(ti).react) > 0.5) return;
      mkPlan({ team: ti, player: pi, kind: 'attack', clip: 'spike', spot, p: pr.p, tc: r.clock + pr.t });
    }
  }
  /** After a touch: look at where the ball is going and plan the next touch (of the other team if it crosses the net). */
  function afterTouch(team) {
    r.plan = null; const pr = predict(r.ball, R);
    if (!pr || pr.events.some((e) => FAULTS.has(e.type))) return;                 // the fault happens in flight
    const crossed = pr.events.some((e) => e.type === 'over' || e.type === 'cord');
    if (crossed) { r.touches = 0; for (let i = 0; i < 4; i++) r.pre[i] = null; }
    planNext(crossed ? 1 - team : team);
  }

  /* ---------------------------------------------------------------- one touch: judge, aim, launch */
  function resolve(pl, band, g) {
    pl.done = true; const p = P(pl.team, pl.player), T = teams[pl.team], side = T.side, ev = r.ev;
    if (pl.kind !== 'serve' && dist(p.pos, pl.spot) > 0.5) { ev.push({ type: 'whiff', team: pl.team, player: pl.player }); return; }      // too far: it swings at air
    const lastP = r.last && r.last.team === pl.team ? r.last.player : -1, rule = touchRule({ touches: r.touches, last: lastP }, pl.player);
    if (rule !== 'ok') { endPoint(pl.team, rule, pl.p); return; }
    const kind = { serve: 'serve', receive: 'dig', set: 'set', attack: g.short ? 'shot' : 'spike' }[pl.kind];
    const aimAt = kind === 'dig' ? [0, C.set.y, side * SETTER_Z] : kind === 'set' ? [(P(pl.team, 1 - pl.player).pos[0] >= 0 ? 1 : -1) * 1.3, C.spike.y, side * ATTACK_Z] : null;
    const shot = shotFor({ kind, band, dir: g.dir, from: pl.p, side, stats: p.stats, rand, aimAt, foes: foesOf(pl.team) });
    r.ball = createBall(pl.p, aim(pl.p, shot.to, shot.apex).v);
    if (r.clock > pl.tc) stepBall(r.ball, r.clock - pl.tc);                          // the gesture arrived a little after the contact moment
    r.touches++; r.last = { team: pl.team, player: pl.player }; r.lastTeam = pl.team; if (r.stage === 'prep') r.stage = 'play';
    if (pl.team !== r.serve.team && pl.kind === 'receive') r.rcvTouched = true;
    ev.push({ type: 'touch', team: pl.team, player: pl.player, kind, band, p: pl.p, power: kind === 'spike' ? 1 : kind === 'serve' ? 0.7 : 0.35 });
    afterTouch(pl.team);
  }
  /** A gesture the human made: dir in screen terms -> world x for this team's side. */
  const worldGesture = (g, side) => ({ dir: g.dir ? g.dir.replace(/left|right/, (m) => (side > 0 ? m : m === 'left' ? 'right' : 'left')) : (g.kind === 'tap' ? 'center' : null), short: !!g.short && g.kind === 'swipe' });

  function endPoint(loser, reason, p) {
    if (r.stage === 'point') return;
    r.stage = 'point'; r.pointAt = r.clock; r.plan = null;
    const winner = 1 - loser, ace = reason === 'in' && r.last?.team === r.serve.team && r.touches <= 1 && !r.rcvTouched && r.lastTeam === r.serve.team;
    r.ev.push({ type: 'point', winner, loser, reason: ace ? 'ace' : reason, p: p || (r.ball ? [...r.ball.p] : [0, 0, 0]) });
    for (const q of r.players) { q.busy = r.clock + 1.9; q.loco = null; }
  }

  /* ---------------------------------------------------------------- public API */
  r.start = ({ serving = 0, server = 0, snap = false } = {}) => {
    r.stage = 'prep'; r.serve = { team: serving, player: server }; r.touches = 0; r.last = null; r.lastTeam = null; r.rcvTouched = false; r.ball = null; r.plan = null; r.pre = [null, null, null, null];
    r.serveAt = r.clock + (snap ? 0.8 : 1.6);
    for (const p of r.players) { p.busy = 0; p.face = [0, -teams[p.team].side]; if (snap) { p.pos = [...baseSpot(p.team, p.idx)]; p.loco = 'idle_ready'; } }
  };
  /** The ball as the player sees it: held, tossed, or flying. null when there is none to show. */
  r.ballView = () => {
    if (r.ball) return r.ball.p;
    const pl = r.plan; if (!pl || pl.kind !== 'serve') return null;
    const t0 = pl.clipAt + 0.12, k = Math.max(0, Math.min(1, (r.clock - t0) / Math.max(0.05, pl.tc - t0)));
    return [pl.p[0], pl.p[1] - 1.1 * (1 - k) * (1 - k), pl.p[2]];
  };
  /** The timing ring the player must close, or null: {tc, p (the ball), kind, scale}. */
  r.ring = () => { const pl = r.plan; return pl && !pl.done && pl.human && (pl.kind !== 'serve' || r.clock > pl.clipAt) ? { tc: pl.tc, kind: pl.kind, scale: pl.scale, p: r.ballView() } : null; };

  r.step = (dt, inputs = []) => {
    r.clock += dt; r.ev = []; const ev = r.ev;
    for (const e of inputs) {                                                       // input events carry game-clock times
      const pl = r.plan; if (!pl || pl.done || !pl.human) continue;
      if (e.type === 'down' && pl.downAt === null && e.t >= pl.tc - EARLY * pl.scale) pl.downAt = e.t;
      if (e.type === 'gesture' && e.kind !== 'hold' && !pl.gesture) {
        const tj = e.kind === 'swipe' ? e.tEnd : e.t;
        if (judge(tj, pl.tc, { scale: pl.scale }) !== null) { pl.gesture = e; pl.tj = tj; }
      }
    }
    if (r.stage === 'prep' && !r.plan && r.clock >= r.serveAt) {                    // the serve: toss, ring, contact
      const sv = r.serve, spot = serveSpot(sv.team), p = contactPoint(spot, C.serve_float, -teams[sv.team].side);
      mkPlan({ team: sv.team, player: sv.player, kind: 'serve', clip: 'serve_float', spot, p, tc: r.clock + 1.25 });
    }
    const pl = r.plan;
    if (pl && !pl.done) {
      if (!pl.started && r.clock >= pl.clipAt) {
        pl.started = true; const p = P(pl.team, pl.player); p.busy = pl.clipAt + (DUR[pl.clip] || 0.9); p.loco = null; p.face = [0, -teams[pl.team].side];
        ev.push({ type: 'anim', team: pl.team, player: pl.player, clip: pl.clip, at: pl.clipAt });
      }
      if (r.clock >= pl.tc) {
        if (!pl.human) resolve(pl, pl.decided.band, pl.decided);
        else if (pl.gesture) resolve(pl, judge(pl.tj, pl.tc, { scale: pl.scale }), worldGesture(pl.gesture, teams[pl.team].side));
        else if (r.clock > pl.tc + LATE * pl.scale && (pl.downAt === null || r.clock > pl.downAt + 0.45)) {
          resolve(pl, pl.downAt === null ? 'miss' : (judge(pl.downAt, pl.tc, { scale: pl.scale }) || 'miss'), worldGesture({ kind: 'tap' }, teams[pl.team].side));
        }
      }
    }
    for (const p of r.players) {                                                     // athletes run to where they are needed
      const cur = r.plan && !r.plan.done && r.plan.team === p.team && r.plan.player === p.idx ? r.plan : null;
      if (cur && cur.started && r.clock < cur.tc) { const m = moveToward(p.pos, cur.spot, speedFor(p) * 1.4, dt); p.pos = m.pos; continue; }   // a last lunge
      if (r.clock < p.busy) continue;
      const spot = targetOf(p), m = moveToward(p.pos, spot, speedFor(p), dt); p.pos = m.pos;
      const d = dist(p.pos, spot), side = teams[p.team].side;
      if (!m.arrived && d > 0.04) {
        if (Math.abs(m.dir[0]) > 0.8 && d < 2) { p.loco = m.dir[0] < 0 ? 'shuffle_l' : 'shuffle_r'; p.face = [0, -side]; } else { p.loco = 'run'; p.face = m.dir; }
      } else { p.loco = 'idle_ready'; p.face = [0, -side]; }
    }
    if (r.ball) {                                                                    // the ball moves after this frame's touches are settled
      for (const e of stepBall(r.ball, dt)) {
        if (r.stage === 'point') break;
        if (e.type === 'over' || e.type === 'cord') ev.push({ type: 'cross', cord: e.type === 'cord', p: e.p });
        else if (FAULTS.has(e.type)) { ev.push({ type: e.type, p: e.p }); endPoint(r.lastTeam, e.type === 'net' ? 'net' : e.type === 'antenna' ? 'antenna' : 'out', e.p); }
        else if (e.type === 'land') {
          const side = e.p[2] >= 0 ? 1 : -1, inside = inCourt(e.p[0], e.p[2], side);
          ev.push({ type: 'land', p: e.p, inside });
          endPoint(inside ? (teams[0].side === side ? 0 : 1) : r.lastTeam, inside ? 'in' : 'out', e.p);
        }
      }
    }
    return ev;
  };
  r.done = () => r.stage === 'point' && r.clock - r.pointAt >= 1.9;
  return r;
}
