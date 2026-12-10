import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { createInitialState, computeStats } from '../js/state.js';
import { UPGRADES, getUpgradeCost } from '../js/upgrades.js';
import { CAMPAIGN_CHAPTERS, POWERUP_TYPES } from '../js/campaign.js';
import { EXP_TREE, EVO_TREE } from '../js/trees.js';
import { createSim, stepSim, switchChapter, triggerDash } from '../js/sim.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function parseGlbNodes(filePath) {
  const buf = fs.readFileSync(filePath);
  assert.equal(buf.readUInt32LE(0), 0x46546c67, `${path.basename(filePath)} must be valid GLB`);
  const jsonLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
  return (json.nodes || []).map((n) => n.name).filter(Boolean);
}

test('Blender GLB models contain all expected nodes', () => {
  const alienNodes = parseGlbNodes(path.join(ROOT, 'models/alien.glb'));
  for (const name of ['AlienRoot', 'BioSac', 'Jaw_L', 'Jaw_R', 'Spines_T2', 'Spines_T3', 'Leg_L0', 'Leg_R2', 'DroneRoot']) {
    assert.ok(alienNodes.includes(name), `alien.glb missing ${name}`);
  }

  const humanNodes = parseGlbNodes(path.join(ROOT, 'models/humans.glb'));
  for (const name of ['Scientist', 'Guard', 'Hazmat', 'EliteSniper', 'BossMech']) {
    assert.ok(humanNodes.includes(name), `humans.glb missing ${name}`);
  }

  const propNodes = parseGlbNodes(path.join(ROOT, 'models/props.glb'));
  for (const name of ['BioPod', 'Crate', 'Pillar', 'CryoTube', 'GatePost', 'MeatPickup', 'DnaPickup']) {
    assert.ok(propNodes.includes(name), `props.glb missing ${name}`);
  }
});

test('PWA manifest, icons, and sw.js assets exist', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8'));
  assert.equal(manifest.display, 'standalone');
  for (const icon of manifest.icons) {
    assert.ok(fs.existsSync(path.join(ROOT, icon.src)), `Missing icon ${icon.src}`);
  }

  const swSrc = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const matches = [...swSrc.matchAll(/'(\.[^']+)'/g)].map((m) => m[1]);
  assert.ok(matches.length > 10, 'sw.js should list cached assets');
  for (const rel of matches) {
    if (rel === './') continue;
    assert.ok(fs.existsSync(path.resolve(ROOT, rel)), `Missing SW asset ${rel}`);
  }
  /* the site build excludes these from deployment: precaching them breaks install */
  for (const excluded of ['./version.json', './metadata.json']) {
    assert.ok(!matches.includes(excluded), `${excluded} must not be precached: it is not published`);
  }
});

test('Simulation loop: dash, devour, deposit at Bio-Pod, and upgrades', () => {
  const save = createInitialState();
  let devoured = 0;
  let deposited = 0;
  const sim = createSim(save, {
    onDevour: () => { devoured += 1; },
    onDeposit: () => { deposited += 1; }
  });

  // Trigger dash
  assert.equal(triggerDash(sim), true);
  assert.equal(triggerDash(sim), false); // on cooldown

  // Move player away from BioPod so cargo stays in stomach
  sim.player.x = 0;
  sim.player.z = 8.0;

  // Place a scientist right next to player so tentacles latch & devour
  sim.enemies.push({
    id: 9999,
    kind: 'Scientist',
    zone: sim.enemies[0].zone,
    x: sim.player.x + 1.0,
    z: sim.player.z,
    vx: 0, vz: 0, yaw: 0,
    hp: 10, maxHp: 30,
    fireCd: 1, wanderAngle: 0, wanderTimer: 2, hitFlash: 0
  });

  for (let i = 0; i < 20; i++) {
    stepSim(sim, { x: 0, y: 0 }, 0.05);
  }
  assert.ok(devoured >= 1, 'Alien should devour nearby scientist');
  assert.ok(sim.player.cargoCount > 0, 'Cargo should increase after devouring');

  // Move to BioPod (0, 0) and step to deposit
  sim.player.x = 0;
  sim.player.z = 0;
  const meatBefore = save.meat;
  for (let i = 0; i < 5; i++) {
    stepSim(sim, { x: 0, y: 0 }, 0.05);
  }
  assert.ok(deposited >= 1, 'BioPod should trigger deposit');
  assert.ok(save.meat > meatBefore, 'Biomass should increase after deposit');
  assert.equal(sim.player.cargoCount, 0, 'Cargo should empty at BioPod');

  // Upgrade stat scaling
  const dmgUpg = UPGRADES.find((u) => u.id === 'damage');
  const cost = getUpgradeCost(dmgUpg, 0);
  assert.equal(cost, 20);
  save.upgrades.damage = 2;
  const nextStats = computeStats(save);
  assert.ok(nextStats.dps > 22, 'Upgrading damage should increase DPS');
});

test('Boss fires a three-shot spread without throwing', () => {
  const save = createInitialState();
  const sim = createSim(save, {});
  switchChapter(sim, 2);
  const boss = sim.enemies.find((e) => e.kind === 'CryoWarden');
  assert.ok(boss, 'chapter 2 should spawn the CryoWarden boss');
  boss.x = sim.player.x + 2;
  boss.z = sim.player.z;
  boss.fireCd = 0;
  sim.projectiles.length = 0;
  stepSim(sim, { x: 0, y: 0 }, 0.05);
  const shots = sim.projectiles.filter((p) => p.isBoss);
  assert.equal(shots.length, 3, 'the boss fires a spread of three');
  const angles = shots.map((p) => Math.atan2(p.vx, p.vz)).sort((a, b) => a - b);
  assert.ok(angles[1] - angles[0] > 0.2 && angles[2] - angles[1] > 0.2, 'the shots should fan out');
});

test('Campaign chapters, Power-Ups, EXP Tree, and Evolutionary Tree', () => {
  assert.equal(CAMPAIGN_CHAPTERS.length, 3);
  assert.equal(POWERUP_TYPES.length, 4);
  assert.ok(EXP_TREE.length >= 6);
  assert.ok(EVO_TREE.length >= 6);

  const save = createInitialState();
  save.expTree.xp_surge = 2;
  save.expTree.crit_lash = 1;
  save.evoTree.pred_fangs = true;
  save.evoTree.pred_apex = true;

  const stats = computeStats(save);
  assert.ok(stats.xpMult > 1.3, 'EXP Tree should boost xpMult');
  assert.ok(stats.tentacles >= 3, 'Apex Predator should add extra tentacle');
  assert.ok(stats.dps > 40, 'Trees should scale DPS');

  const sim = createSim(save, {});
  // Test Power-Up collection
  sim.powerups.push({ id: 8888, typeId: 'frenzy', color: 0xff3b6b, x: sim.player.x, z: sim.player.z, age: 0 });
  stepSim(sim, { x: 0, y: 0 }, 0.05);
  assert.ok(sim.activePowerups.frenzy > 0, 'Collecting power-up orb should activate frenzy');

  // Test Campaign Chapter switch
  switchChapter(sim, 2);
  assert.equal(sim.chapter.id, 2);
  assert.ok(sim.enemies.some((e) => e.kind === 'CryoWarden'), 'Chapter 2 should spawn CryoWarden boss');
});
