/* CPU fighters. An AI is an input source: (fight, side) -> intent. It only sees the opponent through
   a delayed copy of the same telegraph the player sees, so its reactions are human-like and beatable. */
import { telegraph } from './fight.js';
import { makeRng } from './rng.js';

/** Skill presets. react = ticks of perception delay; read = chance to pick the right answer to a telegraph;
    aim = timing error (ticks) on counter-dodges; think = ticks between neutral decisions; adapt = learns your habits. */
export const SKILL = {
  easy:   { react: 24, read: 0.30, aim: 9, think: 32, adapt: 0.1,   punish: 0.35, greed: 0.5 },
  normal: { react: 15, read: 0.58, aim: 5, think: 20, adapt: 0.6, punish: 0.7,  greed: 0.8 },
  hard:   { react: 10, read: 0.80, aim: 3, think: 13, adapt: 1.2, punish: 0.92, greed: 1.0 },
};

export function makeAI({ skill = 'normal', seed = 7, style } = {}) {
  const S = typeof skill === 'string' ? SKILL[skill] : skill;
  const rng = makeRng(seed);
  const seen = [];            // opponent telegraph snapshots, newest last
  let plan = null;            // { at: tick, intent }
  let guardUntil = 0, nextThink = 0, lastWindupStart = -1, answered = -1;
  const habits = { jab: 1, heavy: 1, special: 1, taunt: 1 };

  return function ai(f, side) {
    const me = f.fighters[side], op = f.fighters[1 - side];
    const W = style || me.def.ai;
    const intent = {};
    if (f.phase !== 'fight') { seen.length = 0; plan = null; guardUntil = 0; return intent; }
    seen.push({ tel: telegraph(op), state: op.state, tick: f.tick, t: op.t, len: op.windupLen });
    if (seen.length > 40) seen.shift();
    const view = seen[Math.max(0, seen.length - 1 - S.react)];

    // learn the opponent's habits (what they start)
    if (view.tel && view.tel.left === view.tel.total - 1 && view.tick !== lastWindupStart) {
      lastWindupStart = view.tick; if (habits[view.tel.move] != null) habits[view.tel.move]++;
    }

    if (plan && f.tick >= plan.at) { Object.assign(intent, plan.intent); plan = null; if (intent.guard) return intent; return intent; }
    if (f.tick < guardUntil) { intent.guard = true; }

    // React to a telegraph we have just perceived.
    if (view.tel && view.tick !== answered && op.state === 'windup' && view.tel.kind !== 'taunt') {
      answered = view.tick;
      const actualLeft = op.windupLen - op.t;          // the AI knows the move's length once it has seen it start
      const right = rng() < S.read;
      const kind = view.tel.kind;
      if (kind === 'light') {
        if (right && me.st > 8) { guardUntil = f.tick + actualLeft + 6; intent.guard = true; }
        else if (rng() < 0.4) intent.jab = true;
      } else {
        const jabW = me.moves.jab.windup;
        if (right) {
          // heavy: interrupt with a jab if there is time, otherwise dodge on the last ticks
          if (kind === 'heavy' && actualLeft > jabW + 2 && rng() < 0.45) intent.jab = true;
          else if (me.st >= me.moves.dodge.st * 0.5 && !me.winded) {
            const lead = 2 + Math.floor(rng() * Math.max(1, me.perfect - 2)) + Math.round((rng() * 2 - 1) * S.aim);
            plan = { at: f.tick + Math.max(0, actualLeft - Math.max(1, lead)), intent: { dodge: rng() < 0.5 ? -1 : 1 } };
          } else { guardUntil = f.tick + actualLeft + 6; intent.guard = true; }
        } else {
          const r = rng();
          if (r < 0.45) { guardUntil = f.tick + actualLeft + 8; intent.guard = true; }
          else if (r < 0.75) intent.jab = true;
          else plan = { at: f.tick + Math.floor(rng() * actualLeft), intent: { dodge: 1 } };
        }
      }
      return intent;
    }

    // Punish openings.
    const OPEN = { exposed: 1, hitstun: 1, recovery: 1 };
    const left = op.state === 'exposed' ? op.exposedLen - op.t : op.state === 'hitstun' ? op.stunLen - op.t
      : op.state === 'recovery' ? (op.move?.recovery ?? 10) - op.t : op.state === 'windup' && op.move?.kind === 'taunt' ? op.windupLen - op.t : 0;
    const open = (OPEN[view.state] || (view.state === 'windup' && view.tel?.kind === 'taunt')) && left > me.moves.jab.windup - 2;
    if (open && (me.state === 'idle' || me.state === 'guard') && rng() < S.punish) {
      guardUntil = 0;
      if (me.meter >= 100 && rng() < 0.6) intent.special = true;
      else if ((op.state === 'exposed' || me.counter > 0) && left > me.moves.heavy.windup) intent.heavy = true;
      else intent.jab = true;
      return intent;
    }

    if (f.tick < nextThink || me.state !== 'idle' && me.state !== 'guard') return intent;
    nextThink = f.tick + S.think + Math.floor(rng() * S.think * 0.6);

    // Neutral game: weighted choice, adjusted for stamina, meter and the opponent's habits.
    const stLow = me.st < me.stMax * 0.28;
    const fav = S.adapt > 0 ? Object.entries(habits).sort((a, b) => b[1] - a[1])[0][0] : null;
    const w = {
      jab: W.jab * (stLow ? 0.4 : 1) * S.greed,
      heavy: W.heavy * (stLow ? 0.2 : 0.8) * S.greed,
      guard: W.guard * (stLow ? 2.2 : 0.7) * (fav === 'jab' ? 1 + S.adapt : 1),
      taunt: W.taunt * (me.meter < 100 ? 0.45 : 0) * (op.state === 'idle' ? 0.6 : 1.2),
      wait: 0.8,
      special: me.meter >= 100 ? 2.2 * S.greed : 0,
    };
    let total = 0; for (const v of Object.values(w)) total += v;
    let r = rng() * total, pick = 'wait';
    for (const [k, v] of Object.entries(w)) { r -= v; if (r <= 0) { pick = k; break; } }
    if (pick === 'guard') { guardUntil = f.tick + 20 + Math.floor(rng() * 30); intent.guard = true; }
    else if (pick !== 'wait') intent[pick] = true;
    return intent;
  };
}

/** Scripted degenerate policies used by the balance tests. */
export const POLICIES = {
  jabSpam: () => () => ({ jab: true }),
  heavySpam: () => () => ({ heavy: true }),
  turtle: () => (f, side) => { const me = f.fighters[side]; return me.st > me.stMax * 0.5 || me.state === 'guard' ? { guard: true } : { jab: true }; },
  dodgeSpam: () => () => ({ dodge: 1 }),
  tauntSpam: () => (f, side) => (f.fighters[side].meter >= 100 ? { special: true } : { taunt: true }),
  idle: () => () => ({}),
};
