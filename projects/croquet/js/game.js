/* Crochet Studio 3D — pure rhythm game logic (no DOM, deterministic, testable) */

export const MODES = Object.freeze([
  { id: 'zen', key: 'modeZen', subKey: 'modeZenSub' },
  { id: 'timed', key: 'modeTimed', subKey: 'modeTimedSub' },
  { id: 'levels', key: 'modeLevels', subKey: 'modeLevelsSub' }
]);

export const DIFFS = Object.freeze([
  { id: 'easy', key: 'diffEasy', period: 1800, minPeriod: 950 },
  { id: 'normal', key: 'diffNormal', period: 1500, minPeriod: 820 },
  { id: 'hard', key: 'diffHard', period: 1250, minPeriod: 720 }
]);

export const PERFECT_MS = 45;
export const GOOD_MS = 90;
export const TARGET_PHASE = 0.82;
export const PERFECT_POINTS = 150;
export const GOOD_POINTS = 80;
export const MULT_STEP = 5;
export const MAX_MULT = 5;
export const TIMED_SECONDS = 60;
export const LEVEL_START_GOAL = 12;
export const LEVEL_GOAL_STEP = 4;
export const MAX_LEVELS = 5;
export const MAX_PERIOD = 1800;
export const MAX_FABRIC = 180;
export const PERIOD_REDUCE_PERFECT = 26;
export const PERIOD_REDUCE_GOOD = 14;
export const PERIOD_ADD_MISS = 55;
export const PERIOD_ADD_TAP_MISS = 45;
export const LEVEL_SPEEDUP = 70;
export const MODE_IDS = Object.freeze(MODES.map((m) => m.id));
export const DIFF_IDS = Object.freeze(DIFFS.map((d) => d.id));
export const BEST_LEGACY_PREFIX = 'crochet_best_v2_';

export function getDiff(id) {
  return DIFFS.find((d) => d.id === id) || DIFFS[1];
}

export function getMode(id) {
  return MODES.find((m) => m.id === id) || MODES[0];
}

export function bestKey(mode, diff) {
  return `${BEST_LEGACY_PREFIX}${MODE_IDS.includes(mode) ? mode : 'zen'}_${DIFF_IDS.includes(diff) ? diff : 'normal'}`;
}

export function createGame(mode = 'zen', diff = 'normal') {
  const m = getMode(mode);
  const d = getDiff(diff);
  return {
    mode: m.id,
    diff: d.id,
    status: 'idle',
    score: 0,
    stitches: 0,
    hits: 0,
    perfect: 0,
    good: 0,
    miss: 0,
    combo: 0,
    maxCombo: 0,
    period: d.period,
    phase: 0,
    cycleHit: false,
    timeLeft: TIMED_SECONDS,
    level: 1,
    levelGoal: LEVEL_START_GOAL,
    levelHits: 0,
    fabric: [],
    won: false,
    elapsed: 0
  };
}

export function resetGame(state) {
  const fresh = createGame(state.mode, state.diff);
  Object.assign(state, fresh);
  return state;
}

export function setMode(state, mode) {
  if (MODE_IDS.includes(mode)) state.mode = mode;
  resetGame(state);
  return state;
}

export function setDiff(state, diff) {
  if (DIFF_IDS.includes(diff)) state.diff = diff;
  resetGame(state);
  return state;
}

export function startGame(state) {
  if (!state || state.status === 'running') return [];
  if (state.status === 'idle' || state.status === 'over') resetGame(state);
  state.status = 'running';
  return [{ type: 'start' }];
}

export function pauseGame(state) {
  if (!state || state.status !== 'running') return [];
  state.status = 'paused';
  return [{ type: 'pause' }];
}

export function resumeGame(state) {
  if (!state || state.status !== 'paused') return [];
  state.status = 'running';
  return [{ type: 'resume' }];
}

export function finishGame(state, won = false, reason = 'manual') {
  if (!state || state.status === 'over') return [];
  state.status = 'over';
  state.won = Boolean(won);
  return [{ type: 'gameover', won: state.won, reason }];
}

export function multiplier(state) {
  return Math.min(MAX_MULT, 1 + Math.floor((state.combo || 0) / MULT_STEP));
}

export function accuracy(state) {
  return state.stitches ? Math.round((state.hits / state.stitches) * 100) : 0;
}

export function gradeAt(phase, period) {
  const distMs = Math.abs((Number(phase) || 0) - TARGET_PHASE) * (Number(period) || 1500);
  if (distMs <= PERFECT_MS + 1e-6) return { grade: 'perfect', distMs };
  if (distMs <= GOOD_MS + 1e-6) return { grade: 'good', distMs };
  return { grade: null, distMs };
}

function pushFabric(state, grade) {
  state.fabric.push(grade);
  if (state.fabric.length > MAX_FABRIC) state.fabric.splice(0, state.fabric.length - MAX_FABRIC);
}

function perfectFloor(state) {
  return getDiff(state.diff).minPeriod;
}

export function tap(state) {
  if (!state || state.status !== 'running') return [{ type: 'ignored' }];
  if (state.cycleHit) return [{ type: 'wait' }];
  const { grade } = gradeAt(state.phase, state.period);
  if (grade) {
    state.cycleHit = true;
    state.hits += 1;
    state.stitches += 1;
    state.combo += 1;
    state.maxCombo = Math.max(state.maxCombo, state.combo);
    const mult = multiplier(state);
    const events = [];
    if (grade === 'perfect') {
      const points = PERFECT_POINTS * mult;
      state.perfect += 1;
      state.score += points;
      state.period = Math.max(perfectFloor(state), state.period - PERIOD_REDUCE_PERFECT);
      pushFabric(state, 'perfect');
      events.push({ type: 'hit', grade: 'perfect', points, multiplier: mult, combo: state.combo });
    } else {
      const points = GOOD_POINTS * mult;
      state.good += 1;
      state.score += points;
      state.period = Math.max(perfectFloor(state), state.period - PERIOD_REDUCE_GOOD);
      pushFabric(state, 'good');
      events.push({ type: 'hit', grade: 'good', points, multiplier: mult, combo: state.combo });
    }
    if (state.mode === 'levels') {
      state.levelHits += 1;
      if (state.levelHits >= state.levelGoal) {
        if (state.level >= MAX_LEVELS) {
          events.push(...finishGame(state, true, 'levels'));
        } else {
          state.level += 1;
          state.levelGoal += LEVEL_GOAL_STEP;
          state.levelHits = 0;
          state.period = Math.max(perfectFloor(state), state.period - LEVEL_SPEEDUP);
          events.push({ type: 'levelup', level: state.level });
        }
      }
    }
    return events;
  }
  state.stitches += 1;
  state.miss += 1;
  state.combo = 0;
  state.period = Math.min(MAX_PERIOD, state.period + PERIOD_ADD_TAP_MISS);
  return [{ type: 'miss', reason: 'tap' }];
}

export function stepGame(state, dtMs) {
  if (!state || state.status !== 'running') return [];
  const dt = Math.max(0, Number(dtMs) || 0);
  if (dt <= 0) return [];
  const events = [];
  state.elapsed += dt;
  state.phase += dt / state.period;
  let guard = 0;
  while (state.phase >= 1 && guard < 10000) {
    guard += 1;
    state.phase -= 1;
    if (!state.cycleHit) {
      state.miss += 1;
      state.stitches += 1;
      state.combo = 0;
      state.period = Math.min(MAX_PERIOD, state.period + PERIOD_ADD_MISS);
      events.push({ type: 'miss', reason: 'slow' });
    }
    state.cycleHit = false;
  }
  if (state.mode === 'timed') {
    state.timeLeft -= dt / 1000;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      events.push(...finishGame(state, false, 'time'));
      return events;
    }
  }
  return events;
}

/* Renderer helper: normalised 0..1 phase mapped to linear lane coordinates. */
export function markerPosition(state) {
  const phase = Number(state && state.phase);
  if (!Number.isFinite(phase)) return 0;
  return Math.max(0, Math.min(1, phase));
}
