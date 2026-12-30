/* Arena Royale 2 — shared runtime state */

import * as THREE from 'three';
import { STORM_PHASES, STORM_WAIT, BOT_COUNT, difficultyDef } from './config.js';

export function freshStorm() {
  return {
    cx: 0, cz: 0,
    r: 120, startR: 120, targetR: STORM_PHASES[0].r,
    state: 'wait', timer: STORM_WAIT, phaseIdx: 0, dmgAcc: 0
  };
}

function freshInput() {
  return {
    joyMove: { active: false, id: null, bx: 0, by: 0, dx: 0, dy: 0, rad: 50 },
    joyAim: { active: false, id: null, bx: 0, by: 0, dx: 0, dy: 0, rad: 50 },
    mouseX: 0, mouseY: 0, mouseDown: false, mouseUsed: false,
    keys: { up: false, down: false, left: false, right: false },
    actions: { dash: false, grenade: false, medkit: false, swap: false }
  };
}

export const G = {
  phase: 'menu',
  started: false,
  lastT: 0,

  scene: null,
  camera: null,
  renderer: null,
  forestMesh: null,
  aimLine: null,
  aimDir: new THREE.Vector3(0, 0, -1),

  curDpr: 1,
  targetDpr: 1,
  fpsAcc: 0,
  fpsN: 0,
  fpsAvg: 60,
  fpsTimer: 0,

  diffId: 'normal',
  diff: difficultyDef('normal'),
  models: null,

  player: null,
  bots: [],
  projectiles: [],
  crates: [],
  rocks: [],
  barrels: [],
  trees: [],
  loot: [],
  explosions: [],
  particles: [],
  secrets: [],

  kills: 0,
  streak: 0,
  dropTimer: 25,
  dropActive: false,
  timeScale: 1,
  shake: 0,
  legendT: 0,
  legendUsed: false,
  chaosParty: false,
  matchShots: 0,
  matchHits: 0,
  matchTime: 0,
  matchCompleted: [],
  matchDailyDone: false,
  recorded: false,
  lastResult: null,

  storm: freshStorm(),
  input: freshInput()
};

export function resetRuntime() {
  G.player = null;
  G.bots = [];
  G.projectiles = [];
  G.crates = [];
  G.rocks = [];
  G.barrels = [];
  G.trees = [];
  G.loot = [];
  G.explosions = [];
  G.particles = [];
  G.secrets = [];
  G.kills = 0;
  G.streak = 0;
  G.dropTimer = 25;
  G.dropActive = false;
  G.timeScale = 1;
  G.shake = 0;
  G.legendT = 0;
  G.legendUsed = false;
  G.matchShots = 0;
  G.matchHits = 0;
  G.matchTime = 0;
  G.matchCompleted = [];
  G.matchDailyDone = false;
  G.recorded = false;
  G.lastResult = null;
  G.storm = freshStorm();
  G.aimDir.set(0, 0, -1);
  // Keep the same input objects: initInput() captures keys/joyMove/joyAim
  // once at boot, so replacing G.input here would leave the handlers writing
  // into a dead object (keyboard and touch would silently stop working).
  G.input.mouseX = 0;
  G.input.mouseY = 0;
  G.input.mouseDown = false;
  G.input.mouseUsed = false;
  for (const key of Object.keys(G.input.keys)) G.input.keys[key] = false;
  for (const key of Object.keys(G.input.actions)) G.input.actions[key] = false;
  for (const stick of [G.input.joyMove, G.input.joyAim]) {
    stick.active = false;
    stick.id = null;
    stick.dx = 0;
    stick.dy = 0;
  }
}

export const aliveBots = () => G.bots.filter(b => b.alive).length;
