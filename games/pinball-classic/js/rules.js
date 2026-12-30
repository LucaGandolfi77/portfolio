/* Pinball Classic 3D — table rules, scoring, modes, missions and multiball */

import {
  activeBallCount,
  createPhysicsState,
  launchBall,
  nudge,
  releaseCapturedBall,
  resetBallInLane,
  resetTargets,
  spawnBall,
  update as updatePhysics
} from './physics.js';
import { getTable } from './tables.js';

const MOVE_MAX = 5;
const BALL_SAVE_TIME = 12;

function pushFx(session, fx) {
  session.fx.push(fx);
}

function banner(session, key, tone = 'info', vars) {
  pushFx(session, { type: 'banner', key, tone, vars });
}

function sound(session, name) {
  pushFx(session, { type: 'sound', name });
}

function tableBonus(session) {
  const t = session.table.id;
  let bonus = 1;
  if (t === 'clockwork' && session.elapsed < session.modes.transmuteUntil) bonus *= 2;
  if (t === 'clockwork' && session.elapsed < session.modes.timeDilationUntil) bonus *= 3;
  if (t === 'orbital' && session.elapsed < session.modes.overdriveUntil) bonus *= 2;
  if (t === 'abyssal' && session.elapsed < session.modes.surgeUntil) bonus *= 2;
  if (t === 'vinyl' && session.elapsed < session.modes.scratchUntil) bonus *= 3;
  if (t === 'vinyl' && session.bassDropActive) bonus *= 2;
  return bonus;
}

function addScore(session, base, x, y, multiplierExtra = 1) {
  const amount = Math.round(base * session.multiplier * tableBonus(session) * multiplierExtra);
  session.score += amount;
  pushFx(session, { type: 'score', amount, x: x == null ? 50 : x, y: y == null ? 80 : y });
  return amount;
}

function progressMission(session, type, amount = 1) {
  for (const mission of session.missions) {
    if (mission.done || mission.type !== type) continue;
    mission.progress = Math.min(mission.target, mission.progress + amount);
    if (mission.progress >= mission.target) {
      mission.done = true;
      session.score += Math.round(mission.points * session.multiplier);
      pushFx(session, { type: 'score', amount: Math.round(mission.points * session.multiplier), x: 50, y: 70 });
      banner(session, 'bannerMission', 'gold', { name: mission.key });
      sound(session, 'mission');
    }
  }
}

function updateMultiplier(session, next) {
  const value = Math.max(1, Math.min(10, next));
  if (value !== session.multiplier) {
    session.multiplier = value;
    pushFx(session, { type: 'multiplier', value });
  }
}

function startMultiball(session, count, bannerKey) {
  const free = session.physics.balls.filter((b) => b.active).length;
  const toSpawn = Math.min(count, Math.max(0, 4 - free));
  for (let i = 0; i < toSpawn; i += 1) {
    spawnBall(session.physics, {
      x: 38 + i * 12 + Math.random() * 4,
      y: 54 + i * 5,
      vx: (i % 2 === 0 ? -1 : 1) * (80 + Math.random() * 60),
      vy: -120 + Math.random() * 80,
      extra: true
    });
  }
  session.multiball = true;
  session.stats.multiballs += 1;
  session.stats.maxBallsInPlay = Math.max(session.stats.maxBallsInPlay, session.physics.balls.filter((b) => b.active).length);
  if (bannerKey) banner(session, bannerKey, 'gold');
  sound(session, 'multiball');
  progressMission(session, 'multiball', 1);
}

function isOnBeat(session) {
  const period = 60 / session.bpm;
  const phase = session.elapsed % period;
  const dist = Math.min(phase, period - phase);
  const window = session.elapsed < session.modes.scratchUntil ? 0.16 : 0.09;
  return dist <= window;
}

function moveCharge(session) {
  return Math.min(MOVE_MAX, session.moveCharge);
}

function awardBeatIfAny(session, base, x, y, event) {
  if (session.table.id !== 'vinyl') return false;
  if (!isOnBeat(session)) return false;
  session.stats.beatHits += 1;
  progressMission(session, 'beatHits', 1);
  pushFx(session, { type: 'beat', x, y, amount: addScore(session, base, x, y, 1) });
  sound(session, 'beat');
  bumpGroove(session, 1);
  return true;
}

function bumpGroove(session, amount) {
  if (session.table.id !== 'vinyl') return;
  if (session.bassDropActive) return;
  session.groove = Math.min(8, session.groove + amount);
  if (session.groove >= 8) {
    session.groove = 0;
    session.bassDropActive = true;
    session.stats.bassDrops += 1;
    progressMission(session, 'bassDrops', 1);
    updateMultiplier(session, session.multiplier + 1);
    banner(session, 'bannerDropTheBass', 'gold');
    session.physics.kickbackArmed = true;
    startMultiball(session, 2, null);
    sound(session, 'jackpot');
  }
}

function resetTargetsLater(session, ids, delay = 1.0) {
  session.pendingResets.push({ ids, at: session.elapsed + delay });
}

function spawnCaptureRelease(session, sensorId, delay, vx, vy) {
  session.captures[sensorId] = { at: session.elapsed + delay, vx, vy };
  session.captureSensorsPlayed = session.captureSensorsPlayed || [];
}

function handleDrain(session, event) {
  sound(session, 'drain');
  const remaining = activeBallCount(session.physics);
  if (remaining > 0) {
    return;
  }
  if (session.elapsed < session.ballSaveUntil && !session.ballSaveUsed) {
    session.ballSaveUsed = true;
    resetBallInLane(session.physics);
    banner(session, 'bannerBallSave', 'mint');
    sound(session, 'ballSave');
    return;
  }
  session.multiball = false;
  session.bassDropActive = false;
  session.ballsLeft -= 1;
  if (session.ballsLeft <= 0) {
    session.ballsLeft = 0;
    session.state = 'gameover';
    banner(session, 'bannerGameOver', 'coral');
    sound(session, 'gameover');
    return;
  }
  prepareNewBall(session);
}

function prepareNewBall(session) {
  session.ballNumber += 1;
  session.multiplier = 1;
  session.combo = 0;
  session.comboUntil = 0;
  session.ballSaveUntil = session.elapsed + BALL_SAVE_TIME;
  session.ballSaveUsed = false;
  session.moveCharge = 0;
  session.skillArmed = false;
  session.multiball = false;
  session.bassDropActive = false;
  session.modes = {
    overdriveUntil: 0,
    timeDilationUntil: 0,
    transmuteUntil: 0,
    surgeUntil: 0,
    scratchUntil: 0
  };
  session.krakenWindowUntil = 0;
  session.captures = {};
  session.cannonHeldUntil = 0;
  session.pendingResets = [];
  session.gearIndex = 0;
  session.gearLevel = 0;
  session.lanes = { C: false, D: false, T: false };
  session.orbits = 0;
  session.warpReady = false;
  session.orbitTotal = 0;
  session.alchemy = { ignis: false, aqua: false, aer: false };
  session.pearls = { pearl0: false, pearl1: false, pearl2: false, pearl3: false };
  session.clamOpen = false;
  session.tracks = { trackA: false, trackB: false, trackC: false, trackD: false };
  session.trackRound = 0;
  session.groove = 0;
  session.spinnerCharge = 0;
  session.tide = 1;
  session.physics.timeScale = 1;
  session.physics.currentX = 0;
  session.physics.kickbackArmed = false;
  resetBallInLane(session.physics);
  resetTargets(session.physics);
  pushFx(session, { type: 'newBall', ballNumber: session.ballNumber });
}

function tableSetup(session) {
  const id = session.table.id;
  if (id === 'orbital') {
    session.modes = { overdriveUntil: 0, timeDilationUntil: 0, transmuteUntil: 0, surgeUntil: 0, scratchUntil: 0 };
    session.lanes = { C: false, D: false, T: false };
    session.orbits = 0;
    session.orbitTotal = 0;
    session.warpReady = false;
    session.moveCharge = 0;
  } else if (id === 'clockwork') {
    session.modes = { overdriveUntil: 0, timeDilationUntil: 0, transmuteUntil: 0, surgeUntil: 0, scratchUntil: 0 };
    session.gearIndex = 0;
    session.gearLevel = 0;
    session.alchemy = { ignis: false, aqua: false, aer: false };
    session.spinnerCharge = 0;
    session.moveCharge = 0;
  } else if (id === 'abyssal') {
    session.modes = { overdriveUntil: 0, timeDilationUntil: 0, transmuteUntil: 0, surgeUntil: 0, scratchUntil: 0 };
    session.pearls = { pearl0: false, pearl1: false, pearl2: false, pearl3: false };
    session.clamOpen = false;
    session.tide = 1;
    session.krakenWindowUntil = 0;
    session.cannonHeldUntil = 0;
    session.moveCharge = 0;
  } else if (id === 'vinyl') {
    session.modes = { overdriveUntil: 0, timeDilationUntil: 0, transmuteUntil: 0, surgeUntil: 0, scratchUntil: 0 };
    session.tracks = { trackA: false, trackB: false, trackC: false, trackD: false };
    session.trackRound = 0;
    session.groove = 0;
    session.spinnerCharge = 0;
    session.bassDropActive = false;
    session.moveCharge = 0;
  }
  session.lanes = session.lanes || { C: false, D: false, T: false };
  session.orbits = session.orbits || 0;
  session.orbitTotal = session.orbitTotal || 0;
  session.warpReady = Boolean(session.warpReady);
  session.alchemy = session.alchemy || { ignis: false, aqua: false, aer: false };
  session.pearls = session.pearls || { pearl0: false, pearl1: false, pearl2: false, pearl3: false };
  session.tracks = session.tracks || { trackA: false, trackB: false, trackC: false, trackD: false };
  session.captures = session.captures || {};
  session.pendingResets = session.pendingResets || [];
  session.missions = session.table.missions.map((m) => ({ ...m, progress: 0, done: false }));
  session.stats = {
    bumpers: 0, slings: 0, targets: 0, spinners: 0, lanes: 0, orbits: 0, drains: 0,
    multiballs: 0, maxBallsInPlay: 1, skillShots: 0, cannonShots: 0, beatHits: 0,
    gears: 0, transmutations: 0, bells: 0, pearlBanks: 0, krakenMultiballs: 0,
    tracks: 0, bassDrops: 0, tilt: 0, nudges: 0
  };
}

export function createSession(tableId, options = {}) {
  const table = getTable(tableId);
  const physics = createPhysicsState(table);
  const session = {
    table,
    physics,
    bpm: table.bpm,
    state: 'ready',
    score: 0,
    ballsLeft: options.balls == null ? 3 : options.balls,
    ballNumber: 1,
    multiplier: 1,
    combo: 0,
    comboUntil: 0,
    elapsed: 0,
    ballSaveUntil: 0,
    ballSaveUsed: false,
    movesUsed: 0,
    moveCharge: 0,
    multiball: false,
    bassDropActive: false,
    skillArmed: false,
    skillDeadline: 0,
    launches: 0,
    fx: [],
    events: [],
    beatIndex: 0,
    beatPulse: 0,
    mode: options.mode || 'single',
    circuitTables: options.circuitTables || null
  };
  tableSetup(session);
  resetBallInLane(physics);
  return session;
}

export function startSession(session) {
  if (session.state === 'playing') return;
  session.state = 'playing';
  session.elapsed = 0;
  session.ballSaveUntil = BALL_SAVE_TIME;
  session.ballSaveUsed = false;
  session.beatIndex = 0;
  sound(session, 'start');
}

export function launch(session, power = 0.7) {
  if (session.state !== 'playing') return false;
  const ok = launchBall(session.physics, power);
  if (!ok) return false;
  session.launches += 1;
  session.skillArmed = true;
  session.skillDeadline = session.elapsed + 4;
  session.ballSaveUntil = session.elapsed + BALL_SAVE_TIME;
  sound(session, 'launch');
  return true;
}

export function nudgeSession(session, dir = 1) {
  if (session.state !== 'playing') return { tilted: false };
  const result = nudge(session.physics, dir);
  if (!result.tilted && !result.cooldown) session.stats.nudges += 1;
  return result;
}

export function canFireCannon(session) {
  return session.table.id === 'abyssal' && Boolean(session.captures && session.captures.cannon);
}

export function fireCannon(session) {
  if (session.state !== 'playing') return false;
  if (!canFireCannon(session)) return false;
  delete session.captures.cannon;
  releaseCapturedBall(session.physics, 'cannon', 70, -610);
  session.krakenWindowUntil = session.elapsed + 8;
  session.stats.cannonShots += 1;
  progressMission(session, 'cannonShots', 1);
  addScore(session, 3000, 78, 102);
  banner(session, 'bannerCannonShot', 'cyan');
  sound(session, 'cannon');
  return true;
}

export function actionMove(session) {
  if (session.state !== 'playing') return false;
  if (session.moveCharge < MOVE_MAX) return false;
  const id = session.table.id;
  session.moveCharge = 0;
  session.movesUsed += 1;
  if (id === 'orbital') {
    session.modes.overdriveUntil = session.elapsed + 8;
    banner(session, 'bannerOverdrive', 'gold');
    sound(session, 'move');
    return true;
  }
  if (id === 'clockwork') {
    session.modes.timeDilationUntil = session.elapsed + 6;
    banner(session, 'bannerTimeDilation', 'gold');
    sound(session, 'timeDilation');
    return true;
  }
  if (id === 'abyssal') {
    session.tide *= -1;
    session.modes.surgeUntil = session.elapsed + 10;
    banner(session, 'bannerTideSurge', 'cyan');
    sound(session, 'tide');
    return true;
  }
  if (id === 'vinyl') {
    session.modes.scratchUntil = session.elapsed + 6;
    for (const ball of session.physics.balls) {
      if (ball.active && !ball.capturedBy) ball.vy -= 120;
    }
    updateMultiplier(session, session.multiplier + 1);
    banner(session, 'bannerScratchBurst', 'gold');
    sound(session, 'scratch');
    return true;
  }
  return false;
}

function handleHit(session, event) {
  const base = event.points || 0;
  if (event.kind === 'sling') {
    session.stats.slings += 1;
    addScore(session, base, event.x, event.y);
    sound(session, 'sling');
    if (session.table.id === 'orbital') {
      session.moveCharge = Math.min(MOVE_MAX, session.moveCharge + 1);
    }
    awardBeatIfAny(session, 60, event.x, event.y, event);
    pushFx(session, { type: 'burst', x: event.x, y: event.y, color: session.table.accent, count: 6 });
    return;
  }
  if (event.kind === 'bumper') {
    session.stats.bumpers += 1;
    addScore(session, base, event.x, event.y);
    sound(session, 'bumper');
    const id = session.table.id;
    if (id === 'orbital') {
      if (session.stats.bumpers % 3 === 0) session.physics.kickbackArmed = true;
    } else if (id === 'clockwork') {
      const order = ['b0', 'b1', 'b2'];
      if (event.id === order[session.gearIndex]) {
        session.gearIndex += 1;
        session.moveCharge = Math.min(MOVE_MAX, session.moveCharge + 1);
        if (session.gearIndex >= order.length) {
          session.gearIndex = 0;
          session.gearLevel = Math.min(5, session.gearLevel + 1);
          session.stats.gears += 1;
          session.physics.kickbackArmed = true;
          updateMultiplier(session, session.multiplier + 1);
          progressMission(session, 'gears', 1);
          addScore(session, 1200, event.x, event.y);
          banner(session, 'bannerGearWound', 'gold');
          sound(session, 'jackpot');
        }
      } else {
        session.gearIndex = event.id === order[0] ? 1 : 0;
      }
    } else if (id === 'abyssal') {
      session.moveCharge = Math.min(MOVE_MAX, session.moveCharge + 1);
    } else if (id === 'vinyl') {
      awardBeatIfAny(session, base, event.x, event.y, event);
    }
    pushFx(session, { type: 'burst', x: event.x, y: event.y, color: session.table.accent, count: 8 });
    return;
  }
  if (event.kind === 'target') {
    session.stats.targets += 1;
    addScore(session, base, event.x, event.y);
    sound(session, 'target');
    const id = session.table.id;
    if (id === 'clockwork') {
      if (Object.prototype.hasOwnProperty.call(session.alchemy, event.id)) {
        session.alchemy[event.id] = true;
        if (Object.values(session.alchemy).every(Boolean)) {
          session.alchemy = { ignis: false, aqua: false, aer: false };
          session.modes.transmuteUntil = session.elapsed + 12;
          session.stats.transmutations += 1;
          updateMultiplier(session, session.multiplier + 1);
          progressMission(session, 'transmutations', 1);
          addScore(session, 5000, event.x, event.y);
          banner(session, 'bannerTransmutation', 'gold');
          sound(session, 'jackpot');
          resetTargetsLater(session, ['ignis', 'aqua', 'aer'], 1.1);
        }
      }
    } else if (id === 'abyssal') {
      if (Object.prototype.hasOwnProperty.call(session.pearls, event.id)) {
        session.pearls[event.id] = true;
        if (Object.values(session.pearls).every(Boolean)) {
          session.clamOpen = true;
          session.stats.pearlBanks += 1;
          progressMission(session, 'pearlBanks', 1);
          updateMultiplier(session, session.multiplier + 1);
          addScore(session, 2500, event.x, event.y);
          banner(session, 'bannerPearlsOpen', 'mint');
          sound(session, 'jackpot');
        }
      }
    } else if (id === 'vinyl') {
      if (Object.prototype.hasOwnProperty.call(session.tracks, event.id)) {
        session.tracks[event.id] = true;
        if (Object.values(session.tracks).every(Boolean)) {
          session.tracks = { trackA: false, trackB: false, trackC: false, trackD: false };
          session.trackRound += 1;
          session.stats.tracks += 1;
          progressMission(session, 'tracks', 1);
          updateMultiplier(session, session.multiplier + 1);
          addScore(session, 4000, event.x, event.y);
          banner(session, 'bannerTrackComplete', 'gold');
          sound(session, 'jackpot');
          resetTargetsLater(session, ['trackA', 'trackB', 'trackC', 'trackD'], 1.2);
        }
      }
    } else if (id === 'orbital') {
      if (event.id === 't0') {
        session.orbits += 1;
        awardOrbit(session, event.x, event.y);
      } else if (event.id === 't1') {
        session.moveCharge = Math.min(MOVE_MAX, session.moveCharge + 2);
        addScore(session, 800, event.x, event.y);
      }
      resetTargetsLater(session, [event.id], 4.0);
    }
    awardBeatIfAny(session, base, event.x, event.y, event);
    pushFx(session, { type: 'burst', x: event.x, y: event.y, color: session.table.accent2, count: 7 });
  }
}

function awardOrbit(session, x, y) {
  session.orbitTotal += 1;
  session.stats.orbits += 1;
  progressMission(session, 'orbits', 1);
  addScore(session, 500, x, y);
  if (session.orbits >= 3) {
    session.orbits = 0;
    session.warpReady = true;
    session.moveCharge = Math.min(MOVE_MAX, session.moveCharge + 1);
    banner(session, 'bannerWarpReady', 'cyan');
    sound(session, 'warp');
  }
}

function handleSensor(session, event) {
  const id = session.table.id;
  const kind = event.kind;
  if (kind === 'skill') {
    if (session.skillArmed && session.elapsed <= session.skillDeadline) {
      session.skillArmed = false;
      session.stats.skillShots += 1;
      addScore(session, 7500, event.x, event.y);
      updateMultiplier(session, session.multiplier + 1);
      banner(session, 'bannerSkillShot', 'gold');
      sound(session, 'skill');
    }
    return;
  }
  if (kind === 'lane') {
    if (id === 'orbital') {
      if (session.lanes[event.label] === undefined) session.lanes[event.label] = false;
      if (!session.lanes[event.label]) {
        session.lanes[event.label] = true;
        addScore(session, 250, event.x, event.y);
        sound(session, 'sensor');
        if (Object.values(session.lanes).every(Boolean)) {
          session.lanes = { C: false, D: false, T: false };
          session.stats.lanes += 1;
          updateMultiplier(session, session.multiplier + 1);
          progressMission(session, 'lanes', 1);
          addScore(session, 2500, event.x, event.y);
          banner(session, 'bannerCadetBonus', 'gold');
          sound(session, 'jackpot');
        }
      }
    }
    return;
  }
  if (kind === 'orbit') {
    if (id === 'orbital') {
      session.orbits += 1;
      awardOrbit(session, event.x, event.y);
    }
    return;
  }
  if (kind === 'tide') {
    if (id === 'abyssal') {
      session.tide *= -1;
      addScore(session, 600, event.x, event.y);
      banner(session, session.tide > 0 ? 'bannerTideLeft' : 'bannerTideRight', 'cyan');
      sound(session, 'tide');
    }
    return;
  }
  if (kind === 'spinner') {
    session.stats.spinners += 1;
    addScore(session, 120, event.x, event.y);
    sound(session, 'spinner');
    if (id === 'clockwork') {
      session.moveCharge = Math.min(MOVE_MAX, session.moveCharge + 1);
      const wasCharged = session.spinnerCharge >= 5;
      session.spinnerCharge = Math.min(5, session.spinnerCharge + 1);
      if (session.spinnerCharge >= 5) {
        session.moveCharge = MOVE_MAX;
        if (!wasCharged) banner(session, 'bannerGearTick', 'gold');
      }
    } else if (id === 'vinyl') {
      session.moveCharge = Math.min(MOVE_MAX, session.moveCharge + 1);
      session.spinnerCharge = Math.min(5, session.spinnerCharge + 1);
      awardBeatIfAny(session, 100, event.x, event.y, event);
      bumpGroove(session, 1);
    } else if (id === 'orbital') {
      session.moveCharge = Math.min(MOVE_MAX, session.moveCharge + 1);
    } else if (id === 'abyssal') {
      session.moveCharge = Math.min(MOVE_MAX, session.moveCharge + 1);
    }
    return;
  }
  if (kind === 'diverter') {
    if (id === 'clockwork') {
      const ball = session.physics.balls.find((b) => b.id === event.ballId);
      if (ball && ball.active && !ball.capturedBy) {
        ball.vx = -260;
        ball.vy = -120;
        addScore(session, 400, event.x, event.y);
        sound(session, 'sensor');
        pushFx(session, { type: 'burst', x: event.x, y: event.y, color: '#ffd166', count: 8 });
        banner(session, 'bannerDiverter', 'info');
      }
    }
    return;
  }
  if (kind === 'kraken') {
    if (id === 'abyssal') {
      if (session.elapsed <= session.krakenWindowUntil) {
        session.krakenWindowUntil = 0;
        session.stats.krakenMultiballs += 1;
        progressMission(session, 'krakenMultiballs', 1);
        addScore(session, 10000, event.x, event.y);
        banner(session, 'bannerKrakenMultiball', 'gold');
        startMultiball(session, 2, null);
        resetTargetsLater(session, ['pearl0', 'pearl1', 'pearl2', 'pearl3'], 1.5);
      } else {
        addScore(session, 600, event.x, event.y);
        sound(session, 'sensor');
      }
    }
    return;
  }
  if (kind === 'saucer' || kind === 'cannon') {
    // capture events are handled below
  }
}

function handleCapture(session, event) {
  const id = session.table.id;
  const sensorId = event.sensorId;
  if (event.kind === 'cannon') {
    if (id === 'abyssal') {
      session.captures.cannon = { at: session.elapsed + 4, manual: true };
      session.cannonHeldUntil = session.elapsed + 4;
      addScore(session, 1000, 78, 102);
      banner(session, 'bannerCannonReady', 'cyan');
      sound(session, 'cannonReady');
      pushFx(session, { type: 'burst', x: 78, y: 102, color: '#62f5b5', count: 10 });
    }
    return;
  }
  if (sensorId === 'saucer') {
    if (id === 'orbital') {
      if (session.warpReady) {
        session.warpReady = false;
        session.moveCharge = MOVE_MAX;
        addScore(session, 8000, 50, 112);
        banner(session, 'bannerSatelliteSwarm', 'gold');
        startMultiball(session, 2, null);
        sound(session, 'jackpot');
      } else {
        addScore(session, 2000, 50, 112);
        banner(session, 'bannerSaucer', 'info');
        sound(session, 'saucer');
      }
      spawnCaptureRelease(session, 'saucer', 1.0, 0, -340);
    }
    return;
  }
  if (sensorId === 'bell') {
    if (id === 'clockwork') {
      session.stats.bells += 1;
      progressMission(session, 'bells', 1);
      const base = 2500 * (1 + session.gearLevel);
      addScore(session, base, 76, 68);
      banner(session, 'bannerMidnightBell', 'gold');
      sound(session, 'bell');
      spawnCaptureRelease(session, 'bell', 1.1, -150, -330);
    }
    return;
  }
  if (sensorId === 'clam') {
    if (id === 'abyssal') {
      if (session.clamOpen) {
        session.clamOpen = false;
        addScore(session, 8000, 50, 112);
        banner(session, 'bannerPearlJackpot', 'gold');
        sound(session, 'jackpot');
        resetTargetsLater(session, ['pearl0', 'pearl1', 'pearl2', 'pearl3'], 1.2);
        session.pearls = { pearl0: false, pearl1: false, pearl2: false, pearl3: false };
      } else {
        addScore(session, 1200, 50, 112);
        banner(session, 'bannerClam', 'info');
        sound(session, 'saucer');
      }
      spawnCaptureRelease(session, 'clam', 1.1, 0, -340);
    }
    return;
  }
  if (sensorId === 'jukebox') {
    if (id === 'vinyl') {
      if (Object.values(session.tracks).some(Boolean)) {
        addScore(session, 3500, 50, 112);
        banner(session, 'bannerJukebox', 'gold');
        sound(session, 'jackpot');
      } else {
        addScore(session, 1000, 50, 112);
        banner(session, 'bannerSaucer', 'info');
        sound(session, 'saucer');
      }
      spawnCaptureRelease(session, 'jukebox', 1.0, 0, -340);
    }
  }
}

function handleEvents(session, events) {
  for (const event of events) {
    if (event.type === 'hit') handleHit(session, event);
    else if (event.type === 'sensor') handleSensor(session, event);
    else if (event.type === 'capture') handleCapture(session, event);
    else if (event.type === 'kickback') {
      addScore(session, 500, event.x || 10, event.y || 130);
      banner(session, 'bannerKickback', 'mint');
      sound(session, 'kickback');
      pushFx(session, { type: 'burst', x: 12, y: 128, color: '#62f5b5', count: 10 });
    } else if (event.type === 'tilt') {
      session.stats.tilt += 1;
      banner(session, 'bannerTilt', 'coral');
      sound(session, 'tilt');
    } else if (event.type === 'nudge') {
      sound(session, 'nudge');
    } else if (event.type === 'drain') {
      session.stats.drains += 1;
      handleDrain(session, event);
    }
  }
}

export function updateSession(session, realDt, input = {}) {
  if (session.state !== 'playing') {
    session.events = [];
    return [];
  }
  const dt = Math.max(0, Math.min(0.1, Number(realDt) || 0));
  session.elapsed += dt;

  // Beat clock (Vinyl Rush) — always tracked for HUD/audio.
  const beatIndex = Math.floor((session.elapsed * session.bpm) / 60);
  if (beatIndex !== session.beatIndex) {
    session.beatIndex = beatIndex;
    session.beatPulse = 1;
  } else {
    session.beatPulse = Math.max(0, session.beatPulse - dt * 4.5);
  }

  // Expire timed modes.
  if (session.elapsed >= session.modes.timeDilationUntil) session.physics.timeScale = 1;
  else session.physics.timeScale = 0.62;

  if (session.table.id === 'abyssal') {
    const surge = session.elapsed < session.modes.surgeUntil;
    session.physics.currentX = session.tide * (surge ? 26 : 11);
  } else {
    session.physics.currentX = 0;
  }
  if (session.elapsed >= session.skillDeadline) session.skillArmed = false;

  // Auto release captured saucers.
  for (const [sensorId, capture] of Object.entries(session.captures || {})) {
    if (capture.manual) continue;
    if (session.elapsed >= capture.at) {
      delete session.captures[sensorId];
      releaseCapturedBall(session.physics, sensorId, capture.vx, capture.vy);
    }
  }
  if (session.table.id === 'abyssal' && session.captures && session.captures.cannon && session.elapsed >= session.cannonHeldUntil) {
    fireCannon(session);
  }

  // Pending target resets.
  if (session.pendingResets && session.pendingResets.length) {
    const remaining = [];
    for (const reset of session.pendingResets) {
      if (session.elapsed >= reset.at) resetTargets(session.physics, reset.ids);
      else remaining.push(reset);
    }
    session.pendingResets = remaining;
  }

  // Table-specific timed effects: none extra beyond physics fields.

  const events = updatePhysics(session.physics, dt, input);
  session.events = events;
  handleEvents(session, events);

  // Vinyl beat groove expiration handled by bassDropActive reset when multiball ends.
  if (session.table.id === 'vinyl' && session.bassDropActive && activeBallCount(session.physics) <= 1) {
    session.bassDropActive = false;
  }

  return events;
}

export function drainFx(session) {
  const list = session.fx;
  session.fx = [];
  return list;
}

export function getHud(session) {
  const activeBalls = session.physics.balls.filter((b) => b.active && !b.capturedBy).length;
  const common = {
    score: session.score,
    ballsLeft: session.ballsLeft,
    ballNumber: session.ballNumber,
    multiplier: session.multiplier,
    activeBalls,
    elapsed: session.elapsed,
    state: session.state,
    moveCharge: Math.min(MOVE_MAX, session.moveCharge),
    moveMax: MOVE_MAX,
    moveReady: session.moveCharge >= MOVE_MAX,
    ballSaveRemaining: session.ballSaveUsed ? 0 : Math.max(0, session.ballSaveUntil - session.elapsed),
    tilt: session.physics.time < session.physics.tiltedUntil,
    missions: session.missions.map((m) => ({ id: m.id, key: m.key, progress: m.progress, target: m.target, done: m.done, points: m.points })),
    skills: { skillArmed: session.skillArmed, skillRemaining: Math.max(0, session.skillDeadline - session.elapsed) }
  };
  const id = session.table.id;
  if (id === 'orbital') {
    common.widget = {
      type: 'orbital',
      lanes: { ...session.lanes },
      orbits: session.orbits,
      warpReady: session.warpReady,
      overdriveCharge: Math.min(MOVE_MAX, session.moveCharge),
      overdriveRemaining: Math.max(0, session.modes.overdriveUntil - session.elapsed),
      kickbackArmed: session.physics.kickbackArmed
    };
  } else if (id === 'clockwork') {
    common.widget = {
      type: 'clockwork',
      gearIndex: session.gearIndex,
      gearLevel: session.gearLevel,
      alchemy: { ...session.alchemy },
      transmuteRemaining: Math.max(0, session.modes.transmuteUntil - session.elapsed),
      spinnerCharge: session.spinnerCharge,
      timeDilationCharge: Math.min(MOVE_MAX, session.moveCharge),
      timeDilationRemaining: Math.max(0, session.modes.timeDilationUntil - session.elapsed),
      kickbackArmed: session.physics.kickbackArmed
    };
  } else if (id === 'abyssal') {
    common.widget = {
      type: 'abyssal',
      tide: session.tide,
      tideSurge: session.elapsed < session.modes.surgeUntil,
      surgeRemaining: Math.max(0, session.modes.surgeUntil - session.elapsed),
      pearls: { ...session.pearls },
      clamOpen: session.clamOpen,
      cannonReady: canFireCannon(session),
      krakenWindow: Math.max(0, session.krakenWindowUntil - session.elapsed),
      kickbackArmed: session.physics.kickbackArmed
    };
  } else if (id === 'vinyl') {
    common.widget = {
      type: 'vinyl',
      groove: session.groove,
      grooveMax: 8,
      bpm: session.bpm,
      beatPulse: session.beatPulse,
      beatIndex: session.beatIndex,
      scratchCharge: Math.min(MOVE_MAX, session.moveCharge),
      scratchRemaining: Math.max(0, session.modes.scratchUntil - session.elapsed),
      tracks: { ...session.tracks },
      bassDropActive: session.bassDropActive,
      onBeat: isOnBeat(session),
      kickbackArmed: session.physics.kickbackArmed
    };
  }
  return common;
}

export function pauseSession(session) {
  if (session.state === 'playing') session.state = 'paused';
}
export function resumeSession(session) {
  if (session.state === 'paused') session.state = 'playing';
}
