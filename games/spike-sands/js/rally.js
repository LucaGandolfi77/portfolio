/* The rally engine: four athletes, one ball, the touches in order (serve, dig, set, attack), who runs where, and how a point ends.
   Pure: the browser, the bots and the tests all drive the same code. The caller feeds input events and reads events and state back.
   Teams are 0 and 1; a team's `side` (+1 camera half, -1 far half) says where it stands. A human team gets its band from the player's
   taps; a computer team (or a human team with `bot`) gets it from ai.js. */
import { createBall, stepBall, predict, aim, inCourt, netCross, COURT, R } from './ball.js';
import { judge, touchScale, LATE, EARLY, LEAD } from './timing.js';
import { spotFor, moveToward, speedOf, chooseDig, gapAt, contactPoint, DUR } from './positioning.js';
import { shotFor, openSide, openDepth, fireVelocity, lateral, SETTER_Z, ATTACK_Z } from './shots.js';
import { decide, levelOf, styleOf } from './ai.js';
import { touchRule } from './rules.js';
import { rng } from './drill.js';

const BLOCK_LAG = 0.07;           // the spike crosses the net about this long after the hitter's contact
export const LATE_SLOW = 0.1;     // how much of its speed the ball keeps while a late tap can still count
const FAULTS = new Set(['net', 'antenna', 'under', 'outside']);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** The Jump stat widens a blocker's reach: 4 adds 0.15 m, 5 adds 0.30 m. Jump 3 (the old value) adds nothing. */
const jumpReach = (p) => 0.15 * ((p.stats.jump || 3) - 3);

/** Momentum: what each touch adds to a team's heat (0..1). At 1 the next well-timed spike is a fire spike. */
export const HEAT = { perfect: 0.16, good: 0.07, weak: -0.04, miss: -0.1, won: 0.05 };
const WIDE = 2.3;                 // how far from the middle a directed set goes (m)

/** flair: athlete styles, momentum and the computer's varied sets (the plain rules without it are what the older tests check). */
export function createRally({ contacts, teams, seed = 1, flair = false, heatRate = 1 }) {
  const rand = rng(seed), C = contacts;
  const r = { clock: 0, stage: 'idle', ball: null, plan: null, touches: 0, last: null, lastTeam: null, rcvTouched: false, pre: [null, null, null, null], block: null, blk: [1, 1], jump: false, used: [], serve: { team: 0, player: 0 }, serveAt: 0, pointAt: 0, teams, players: [], stats: null, heat: [0, 0] };
  teams.forEach((T, ti) => T.players.forEach((P, pi) => r.players.push({ team: ti, idx: pi, stats: P.stats, pos: [...P.pos], loco: 'idle_ready', face: [0, -T.side], busy: 0, key: ti * 2 + pi })));
  const P = (ti, pi) => r.players[ti * 2 + pi];
  const fx = (ti) => (teams[ti].human ? { speed: 1, react: 0.3 } : levelOf(teams[ti].level));
  const speedFor = (p) => speedOf(p.stats.speed) * fx(p.team).speed;
  const reactOf = (p) => fx(p.team).react * (flair ? styleOf(p.stats).react || 1 : 1);
  const styled = (p) => (flair ? styleOf(p.stats) : undefined);
  const warm = (ti, k) => { if (flair) r.heat[ti] = Math.max(0, Math.min(1, r.heat[ti] + k * (k > 0 ? heatRate * (isHuman(ti) || teams[ti].bot ? 1 : { rookie: 0.25, legend: 0.5 }[teams[ti].level] || 0.35) : 1))); };
  const foesOf = (ti) => [P(1 - ti, 0).pos, P(1 - ti, 1).pos];
  const isHuman = (ti) => !!teams[ti].human && !teams[ti].bot;

  /* ---------------------------------------------------------------- where athletes stand */
  const serveSpot = (ti) => [0, teams[ti].side * 9.4];
  const baseSpot = (ti, pi) => {                              // before the serve
    const side = teams[ti].side;
    if (ti === r.serve.team) return pi === r.serve.player ? serveSpot(ti) : [-3.4, side * 7.2];
    return [pi ? 1.5 : -1.5, side * 5.6];
  };
  /** A defender stands either at the net (the blocker, who follows the ball sideways) or back in the court. */
  const defSpot = (ti, pi) => {
    const side = teams[ti].side, bx = r.ball ? Math.max(-2.2, Math.min(2.2, r.ball.p[0] * 0.6)) : 1.6;
    return pi === r.blk[ti] ? [bx, side * 1.4] : [-bx * 0.4, side * 5.0];
  };
  const targetOf = (p) => {
    const pl = r.plan;
    if (pl && !pl.done && pl.team === p.team && pl.player === p.idx) return pl.spot;
    const bk = r.block; if (bk && !bk.done && bk.team === p.team && bk.player === p.idx) return bk.spot;
    if (r.pre[p.key]) return r.pre[p.key];
    return r.stage === 'prep' ? baseSpot(p.team, p.idx) : defSpot(p.team, p.idx);
  };

  /* ---------------------------------------------------------------- plans: the next touch of a team */
  function mkPlan(o) {
    const pl = { done: false, started: false, gesture: null, downAt: null, tj: 0, human: isHuman(o.team), scale: touchScale(P(o.team, o.player).stats.touch) * (teams[o.team].assist || 1), ...o };
    pl.clipAt = pl.tc - C[pl.clip].t;
    if (pl.kind === 'serve' && pl.jump) { pl.clip = 'serve_jump'; pl.clipAt = pl.tc - C.serve_jump.t; }
    pl.decided = pl.human ? null : decide(teams[pl.team].level, pl.kind === 'attack' ? 'attack' : 'x', rand, teams[pl.team].bot, foesOf(o.team) && openSide(foesOf(o.team), teams[o.team].side), styled(P(o.team, o.player)));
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
        const p = P(ti, pi), ch = chooseDig(p.pos, pr.p, pr.t, speedFor(p), C, facing, reactOf(p)); if (!ch.clip) continue;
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
      planBlock(1 - ti, mkPlan({ team: ti, player: pi, kind: 'attack', clip: 'spike', spot, p: pr.p, tc: r.clock + pr.t }));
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

  /** The block: planned together with the attack, because the blocker must already be in the air when the hitter swings. */
  function planBlock(bt, atk) {
    r.block = null; const T = teams[bt], L = levelOf(T.level), side = T.side, c = C.block;
    const bx = Math.max(-3, Math.min(3, atk.p[0])), spot = spotFor([bx, c.y, 0], c, -side), tc = atk.tc + BLOCK_LAG;
    let pi = r.blk[bt]; const gap = (i) => gapAt(P(bt, i).pos, spot, tc - c.t - r.clock, speedFor(P(bt, i)), fx(bt).react) - jumpReach(P(bt, i));
    if (gap(1 - pi) < gap(pi)) pi = 1 - pi;
    if (gap(pi) > 0.6) return;
    const bk = { team: bt, player: pi, kind: 'block', clip: 'block', spot, p: [bx, c.y, 0], tc, done: false, started: false, downAt: null, human: isHuman(bt), scale: touchScale(P(bt, pi).stats.touch) * (T.assist || 1) };
    if (!bk.human) { const d = decide(T.level, 'x', rand, T.bot); bk.band = d.band; bk.jump = T.bot ? true : rand() < L.block + (styled(P(bt, pi))?.block || 0); }
    bk.clipAt = tc - c.t; r.block = bk;
  }
  function resolveBlock(bk) {
    bk.done = true; const p = P(bk.team, bk.player), side = teams[bk.team].side, ev = r.ev, b = r.ball;
    let band = bk.human ? (bk.downAt === null ? 'miss' : judge(bk.downAt, bk.tc, { scale: bk.scale }) || 'miss') : bk.band, reach = jumpReach(p);
    if (bk.dir && b) {                                                             // the blocker guessed a side: right = a longer reach and a better block, wrong = a hole
      const went = Math.sign(Math.abs(b.v[0]) > 1.6 ? b.v[0] : 0), guess = lateral(bk.dir);
      if (guess === went) { reach += 0.35; band = { good: 'perfect', weak: 'good' }[band] || band; } else reach -= 0.4;
    }
    if (r.fire && band !== 'miss') band = band === 'perfect' ? 'good' : 'miss';      // a fire spike goes through anything but a perfect block
    if (!b || r.stage === 'point' || (bk.human ? false : !bk.jump)) return;
    const near = Math.abs(b.p[2]) < 0.75 && b.p[1] > COURT.net - 0.35 && b.p[1] < C.block.y + 0.45 && Math.abs(b.p[0] - p.pos[0]) < 0.85 + reach && dist(p.pos, bk.spot) < 0.6 + jumpReach(p) && b.v[2] * side > 8;     // only a hard ball is blocked, not a tip
    if (!near) return;
    if (band === 'miss') { ev.push({ type: 'blockMiss', team: bk.team }); return; }
    const x = b.p[0], from = [...b.p];
    let to, apex;
    let stuff = null;
    if (band === 'perfect') { to = [Math.max(-3.4, Math.min(3.4, x + (rand() - 0.5) * 2.4)), 0.3, -side * (1 + rand() * 2)]; const T = 0.2 + rand() * 0.06; stuff = [(to[0] - from[0]) / T, (to[1] - from[1]) / T + 4.905 * T, (to[2] - from[2]) / T]; }   // a stuff: driven down into their court
    else if (band === 'good') { to = [x * 0.5, 0.3, -side * (3.5 + rand() * 3)]; apex = 4.6; }                                                          // a soft block: it floats back, playable
    else { to = [x * 0.7, 0.3, side * (0.8 + rand() * 1.6)]; apex = from[1] + 0.3; }                                                                    // weak: it is slowed and drops on the blockers' side
    r.ball = createBall(from, stuff || aim(from, to, apex).v);
    warm(bk.team, HEAT[band]); r.fire = false;
    ev.push({ type: 'touch', team: bk.team, player: bk.player, kind: 'block', read: !!bk.dir, band, p: from, power: band === 'perfect' ? 1 : 0.5 });
    r.plan = null; r.touches = 0; r.last = null; r.lastTeam = bk.team; for (let i = 0; i < 4; i++) r.pre[i] = null;
    const pr = predict(r.ball, R); if (!pr || pr.events.some((e) => FAULTS.has(e.type))) return;
    planNext(pr.p[2] >= 0 ? (teams[0].side > 0 ? 0 : 1) : (teams[0].side > 0 ? 1 : 0));
  }

  /* ---------------------------------------------------------------- one touch: judge, aim, launch */
  function resolve(pl, band, g) {
    pl.done = true; const p = P(pl.team, pl.player), T = teams[pl.team], side = T.side, ev = r.ev;
    if (pl.kind !== 'serve' && dist(p.pos, pl.spot) > 0.5) { ev.push({ type: 'whiff', team: pl.team, player: pl.player }); return; }      // too far: it swings at air
    const lastP = r.last && r.last.team === pl.team ? r.last.player : -1, rule = touchRule({ touches: r.touches, last: lastP }, pl.player);
    if (rule !== 'ok') { endPoint(pl.team, rule, pl.p); return; }
    const kind = { serve: pl.jump ? 'serve_jump' : 'serve', receive: 'dig', set: 'set', attack: g.short ? 'shot' : 'spike' }[pl.kind];
    const aimAt = kind === 'dig' ? [0, C.set.y, side * SETTER_Z] : kind === 'set' ? setSpot(pl, g) : null;
    const shot = shotFor({ kind, band, dir: g.dir, from: pl.p, side, stats: p.stats, rand, aimAt, foes: foesOf(pl.team) });
    if (aimAt && aimAt.apex && g.dir !== 'up') shot.apex = Math.max(shot.apex, aimAt.apex);
    const fire = flair && kind === 'spike' && r.heat[pl.team] >= 1 && (band === 'perfect' || band === 'good');
    if (fire) { r.heat[pl.team] = 0; shot.to = [Math.max(-3.5, Math.min(3.5, shot.to[0])), 0.3, -side * Math.max(4.4, Math.min(7.2, Math.abs(shot.to[2]) + 0.8))]; } else warm(pl.team, HEAT[band]);
    r.fire = fire; r.ball = createBall(pl.p, fire ? fireVelocity(pl.p, shot.to) : aim(pl.p, shot.to, shot.apex).v);
    if (r.clock > pl.tc) stepBall(r.ball, r.clock - pl.tc);                          // the gesture arrived a little after the contact moment
    r.touches++; r.last = { team: pl.team, player: pl.player }; r.lastTeam = pl.team; if (r.stage === 'prep') r.stage = 'play';
    if (pl.team !== r.serve.team && pl.kind === 'receive') r.rcvTouched = true;
    ev.push({ type: 'touch', team: pl.team, player: pl.player, kind: kind === 'serve_jump' ? 'serve' : kind, jump: kind === 'serve_jump', fire, off: pl.human ? (pl.gesture ? pl.tj : pl.downAt ?? pl.tc) - pl.tc : 0, band, p: pl.p, power: kind === 'spike' ? 1 : kind === 'serve_jump' ? 0.9 : kind === 'serve' ? 0.7 : 0.35 });
    afterTouch(pl.team);
  }
  /** Where a set goes. Without a direction: in front of the attacker. With one: wide to that side, higher when the attacker has far to run,
   *  and never farther than they can reach. The computer varies its sets too (flair). */
  function setSpot(pl, g) {
    const side = teams[pl.team].side, q = P(pl.team, 1 - pl.player), near = (q.pos[0] >= 0 ? 1 : -1) * 1.3; let lat = 0;
    if (pl.human) lat = lateral(g.dir); else if (flair && !teams[pl.team].bot && levelOf(teams[pl.team].level).read > 0.5 && rand() < 0.45) lat = rand() < 0.5 ? -1 : 1;
    let x = lat ? lat * WIDE : near, apex = lat && Math.sign(q.pos[0] || 1) !== lat ? 5.7 : 0;
    const t = (a) => Math.sqrt(2 * (a - pl.p[1]) / 9.81) + Math.sqrt(2 * (a - C.spike.y) / 9.81) - C.spike.t;
    for (let i = 0; i < 8 && lat; i++) { if (gapAt(q.pos, spotFor([x, 0, side * ATTACK_Z], C.spike, -side), t(apex || 4.8), speedFor(q), reactOf(q)) < 0.02) break; x += (near - x) * 0.2; }
    const to = [x, C.spike.y, side * ATTACK_Z]; to.apex = apex; return to;
  }
  /** A gesture the human made: dir in screen terms -> world x for this team's side. */
  const worldGesture = (g, side) => ({ dir: g.dir ? g.dir.replace(/left|right/, (m) => (side > 0 ? m : m === 'left' ? 'right' : 'left')) : (g.kind === 'tap' ? 'center' : null), short: !!g.short && g.kind === 'swipe' });

  function endPoint(loser, reason, p) {
    if (r.stage === 'point') return;
    r.stage = 'point'; r.pointAt = r.clock; r.plan = null;
    const winner = 1 - loser; warm(winner, HEAT.won); const ace = reason === 'in' && r.last?.team === r.serve.team && r.touches <= 1 && !r.rcvTouched && r.lastTeam === r.serve.team;
    r.ev.push({ type: 'point', winner, loser, reason: ace ? 'ace' : reason, p: p || (r.ball ? [...r.ball.p] : [0, 0, 0]) });
    for (const q of r.players) { q.busy = r.clock + 1.9; q.loco = null; }
  }

  /* ---------------------------------------------------------------- public API */
  r.start = ({ serving = 0, server = 0, snap = false } = {}) => {
    r.stage = 'prep'; r.serve = { team: serving, player: server }; r.touches = 0; r.last = null; r.lastTeam = null; r.rcvTouched = false; r.ball = null; r.plan = null; r.pre = [null, null, null, null]; r.block = null; r.jump = false; r.used = []; r.fire = false;
    r.blk = [1, 1]; r.blk[serving] = 1 - server;
    r.serveAt = r.clock + (snap ? 0.8 : 1.6) + (isHuman(serving) ? 0.6 : 0);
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
  r.ring = () => {
    const pl = r.plan, bk = r.block;
    if (pl && !pl.done && pl.human && (pl.kind !== 'serve' || r.clock > pl.clipAt)) return { tc: pl.tc, kind: pl.kind, scale: pl.scale, p: r.ballView() };
    if (bk && !bk.done && bk.human) return { tc: bk.tc, kind: 'block', scale: bk.scale, p: bk.p };
    return null;
  };

  /** What the player can aim at right now, for the marks on the sand: {spots: [left, centre, right as seen on screen], on, kind}, or null. */
  r.aimView = () => {
    const pl = r.plan; if (!pl || pl.done || !pl.human || !['attack', 'serve', 'set'].includes(pl.kind) || r.clock < pl.tc - LEAD) return null;
    const side = teams[pl.team].side, far = -side, g = pl.aim ? worldGesture({ kind: 'swipe', dir: pl.aim.dir, short: pl.aim.short }, side) : null, short = !!g?.short;
    const xs = [-1, 0, 1].map((k) => k * side), foes = foesOf(pl.team);
    const spots = xs.map((k) => (pl.kind === 'serve' ? [k * 2.3, far * 5.4] : pl.kind === 'set' ? (k ? [k * WIDE, side * ATTACK_Z] : null) : short ? [k * 2.4, far * openDepth(foes, k * 2.4, far, 1, 2.8)] : [k * 3, far * openDepth(foes, k * 3, far, 2.4, 6.6)]));
    return { kind: pl.kind, spots, on: g ? xs.indexOf(lateral(g.dir) || 0) : -1 };
  };

  r.step = (dt, inputs = []) => {
    r.clock += dt; r.ev = []; const ev = r.ev;
    for (const e of inputs) {                                                       // input events carry game-clock times
      const bk = r.block;
      if (e.type === 'aim' || (e.type === 'gesture' && e.kind === 'swipe')) {          // a direction: it steers the block while one is on, else it is the aim of the next touch
        if (bk && !bk.done && bk.human && (bk.downAt !== null || e.type === 'aim')) bk.dir = e.dir ? worldGesture({ kind: 'swipe', dir: e.dir }, teams[bk.team].side).dir : null;
        else if (e.type === 'aim' && r.plan && !r.plan.done && r.plan.human) r.plan.aim = e.dir ? { dir: e.dir, short: e.short } : null;
        if (e.type === 'aim') continue;
      }
      if (bk && !bk.done && bk.human && e.t >= bk.tc - EARLY * bk.scale && e.t <= bk.tc + LATE * bk.scale) {          // a press in the block window is the block's
        if (e.type === 'down' && bk.downAt === null) bk.downAt = e.t;
        r.used.push(e.t); continue;
      }
      if (r.used.includes(e.t)) continue;
      const pl = r.plan;
      if (r.stage === 'prep' && !pl && e.type === 'gesture' && e.kind === 'swipe' && e.dir === 'up' && isHuman(r.serve.team)) { r.jump = true; r.ev.push({ type: 'jump' }); continue; }   // swipe up before the toss: a jump serve
      if (!pl || pl.done || !pl.human) continue;
      if (e.type === 'down' && pl.downAt === null && e.t >= pl.tc - EARLY * pl.scale) pl.downAt = e.t;
      if (e.type === 'gesture' && e.kind !== 'hold' && !pl.gesture) {
        const tj = e.kind === 'swipe' ? e.tEnd : e.t;
        if (judge(tj, pl.tc, { scale: pl.scale }) !== null) { pl.gesture = e; pl.tj = tj; }
      }
    }
    if (r.stage === 'prep' && !r.plan && r.clock >= r.serveAt) {                    // the serve: toss, ring, contact
      const sv = r.serve, spot = serveSpot(sv.team);
      const chance = levelOf(teams[sv.team].level).jump + (styled(P(sv.team, sv.player))?.jump || 0), jump = isHuman(sv.team) ? r.jump : chance > 0 && rand() < chance, cj = jump ? C.serve_jump : C.serve_float;
      mkPlan({ team: sv.team, player: sv.player, kind: 'serve', clip: 'serve_float', jump, spot, p: contactPoint(spot, cj, -teams[sv.team].side), tc: r.clock + (jump ? 1.5 : 1.25) });
    }
    const pl = r.plan;
    if (pl && !pl.done) {
      if (!pl.started && r.clock >= pl.clipAt) {
        pl.started = true; const p = P(pl.team, pl.player); p.busy = pl.clipAt + (DUR[pl.clip] || 0.9); p.loco = null;
        p.face = [pl.kind === 'attack' && pl.decided ? lateral(pl.decided.dir) * 0.6 : 0, -teams[pl.team].side];                     // the hitter's shoulders give the shot away: read them to block it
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
    const bk = r.block;
    if (bk && !bk.done) {
      if (!bk.started && r.clock >= bk.clipAt && (bk.human || bk.jump)) {
        bk.started = true; const p = P(bk.team, bk.player); p.busy = bk.clipAt + (DUR.block || 0.9); p.loco = null; p.face = [0, -teams[bk.team].side];
        ev.push({ type: 'anim', team: bk.team, player: bk.player, clip: 'block', at: bk.clipAt });
      }
      const atkPending = r.plan && !r.plan.done && r.plan.kind === 'attack';
      if (r.clock >= bk.tc && (!atkPending || r.clock > bk.tc + 0.3) && (bk.human ? r.clock > bk.tc + LATE * bk.scale || bk.downAt !== null : true)) resolveBlock(bk);
    }
    for (const p of r.players) {                                                     // athletes run to where they are needed
      const cur = r.plan && !r.plan.done && r.plan.team === p.team && r.plan.player === p.idx ? r.plan : (r.block && !r.block.done && r.block.started && r.block.team === p.team && r.block.player === p.idx ? r.block : null);
      if (cur && cur.started && r.clock < cur.tc) { const m = moveToward(p.pos, cur.spot, speedFor(p) * 1.4, dt); p.pos = m.pos; continue; }   // a last lunge
      if (r.clock < p.busy) continue;
      const spot = targetOf(p), m = moveToward(p.pos, spot, speedFor(p), dt); p.pos = m.pos;
      const d = dist(p.pos, spot), side = teams[p.team].side;
      if (!m.arrived && d > 0.04) {
        if (Math.abs(m.dir[0]) > 0.8 && d < 2) { p.loco = m.dir[0] < 0 ? 'shuffle_l' : 'shuffle_r'; p.face = [0, -side]; } else { p.loco = 'run'; p.face = m.dir; }
      } else { p.loco = 'idle_ready'; p.face = [0, -side]; }
    }
    if (r.ball) {                                                                    // the ball moves after this frame's touches are settled
      // The player's timing window stays open after the ideal moment, but a dig is met 60 cm from the sand and the ball would land long before
      // the window closes. So it nearly stops at the arms while a late tap can still count.
      const w = r.plan, held = w && !w.done && w.human && w.kind !== 'serve' && r.clock >= w.tc && dist(P(w.team, w.player).pos, w.spot) < 0.5;
      for (const e of stepBall(r.ball, held ? dt * LATE_SLOW : dt)) {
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
