/* RPG Adventure — game loop and orchestration */

import { ZONES, SKILLS, QUESTS, COMBO_WINDOW, WORLD, PALETTE } from './config.js';
import { detect, initLang, setLang, getLang, t } from './i18n.js';
import { loadGame, saveGame, clearGame, loadPrefs, savePrefs } from './storage.js';
import { initialState, addItem, addLoot, useItem, equipItem, dropItem, sellItem, buyItem,
  questProgress, claimQuest, tickCooldowns, respawnState } from './core/progression.js';
import { comboFor, meleeDamage, canCast, cast, dashTarget, damageTaken, aimAt } from './core/combat.js';
import { spawnEnemies, distance, clamp, moveTowards, separate } from './core/entities.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { Sfx } from './audio.js';
import { ui } from './ui.js';
import * as glass from './glass.js';

const $ = id => document.getElementById(id);
let state = loadGame();
if (state.hp <= 0) state.hp = Math.ceil(state.maxHp / 2);
let prefs = loadPrefs();
const sfx = new Sfx(prefs);
const renderer = new Renderer($('gameCanvas'));

let zone = ZONES.find(z => z.id === state.zone) || ZONES[0];
state.zone = zone.id;
let npcs = zone.npcs.map(n => ({ ...n }));
let enemies = spawnEnemies(zone, 8, 7);
let projectiles = [], particles = [], floaters = [];
let player = { x: state.x, y: state.y, facing: state.facing || 1 };
let invuln = 0, shield = 0, attacking = 0, combo = 0, lastAttack = 0, attackCd = 0, dodgeCd = 0;
let portalCd = 0, waveCd = 0, wave = 0, paused = false, dead = false, time = 0, shake = 0, combatTimer = 99;
let fpsAcc = 0, fpsFrames = 0, saveAcc = 0, resetArmed = false, hiddenPause = false;

function toast(msg, warn) { ui.toast(msg, warn); }
const saveNow = () => saveGame({ ...state, x: player.x, y: player.y, facing: player.facing });

/* ---------- effects ---------- */
function burst(x, y, color, count = 8) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, sp = 30 + Math.random() * 90;
    particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life: 0.45, maxLife: 0.45, size: 2 + Math.random() * 3, color });
  }
}
function floater(x, y, text, color) {
  floaters.push({ x, y, text, color, life: 0.8, maxLife: 0.8 });
}

/* ---------- combat resolution ---------- */
function hurtPlayer(amount, source) {
  const dmg = damageTaken(state, amount, invuln > 0, shield > 0);
  if (!dmg) return;
  state.hp = Math.max(0, state.hp - dmg);
  invuln = 0.8;
  combatTimer = 0;
  shake = Math.max(shake, 0.22);
  sfx.hurt(); sfx.vibrate(60);
  floater(player.x, player.y - 26, '-' + dmg, PALETTE.hp);
  burst(player.x, player.y, PALETTE.hp, 7);
  if (source) {
    const dx = player.x - source.x, dy = player.y - source.y;
    const len = Math.hypot(dx, dy) || 1;
    const p = clamp({ x: player.x + dx / len * 16, y: player.y + dy / len * 16 });
    player.x = p.x; player.y = p.y;
  }
  if (state.hp <= 0) {
    dead = true;
    ui.showModal('deathModal');
    sfx.hurt();
  }
}

function damageEnemy(enemy, amount, kbX = 0, kbY = 0) {
  if (!enemy.alive) return;
  enemy.hp -= amount;
  enemy.hitFlash = 0.14;
  enemy.stun = Math.max(enemy.stun, 0.12);
  combatTimer = 0;
  const p = clamp({ x: enemy.x + kbX, y: enemy.y + kbY });
  enemy.x = p.x; enemy.y = p.y;
  sfx.hit();
  floater(enemy.x, enemy.y - 24, '-' + amount, PALETTE.gold);
  burst(enemy.x, enemy.y, enemy.def.color, 5);
  if (enemy.hp > 0) return;
  enemy.alive = false;
  const mult = enemy.elite ? 3 : 1;
  const gold = Math.round(enemy.def.gold * mult);
  const xp = Math.round(enemy.def.xp * mult);
  const loot = addLoot(state, gold, xp);
  state = loot.state;

  const roll = Math.random();
  const drop = roll < 0.14 ? 'health_potion' : roll < 0.26 ? 'mana_potion' : roll < 0.32 ? 'amber' : null;
  if (drop && (state.inventory.some(s => s.itemId === drop) || state.inventory.length < 24)) {
    state = addItem(state, drop);
    const icon = drop === 'health_potion' ? '🧪' : drop === 'mana_potion' ? '💧' : '🔶';
    floater(enemy.x, enemy.y - 40, '+ ' + icon, PALETTE.green);
  }

  const q = questProgress(state, 'kill', 1, zone.id);
  state = q.state;
  const g = questProgress(state, 'gold', gold);
  state = g.state;
  [...new Set([...q.ready, ...g.ready])].forEach(id => {
    state = claimQuest(state, id) || state;
    toast(t('questDone') + ': ' + QUEST_NAME(id));
    sfx.quest();
  });
  if (loot.levels) {
    toast(t('levelUp') + ' ' + state.level);
    sfx.level();
    burst(player.x, player.y, PALETTE.violet, 16);
  }
  sfx.pickup(); sfx.vibrate(25);
}

function QUEST_NAME(id) {
  const q = QUESTS.find(x => x.id === id);
  return q ? q[getLang()] : id;
}

function attack() {
  if (paused || dead || ui.anyModalOpen() || attackCd > 0) return;
  combo = comboFor(combo, Date.now(), lastAttack);
  lastAttack = Date.now();
  const dmg = meleeDamage(state, combo);
  attackCd = combo === 3 ? 0.55 : 0.32;
  attacking = combo === 3 ? 0.5 : 0.3;
  if (combo === 3) shake = Math.max(shake, 0.16);
  sfx.attack(combo); sfx.vibrate(combo === 3 ? 45 : 15);
  ui.setCombo(combo);
  enemies.forEach(e => {
    if (!e.alive) return;
    const d = distance(player, e);
    const ahead = (e.x - player.x) * player.facing > -10;
    const lateral = Math.abs(e.y - player.y) < 46;
    if (d < 70 && ahead && lateral) {
      const k = combo === 3 ? 26 : 12;
      damageEnemy(e, dmg, player.facing * k, 0);
    }
  });
  burst(player.x + player.facing * 30, player.y, combo === 3 ? PALETTE.gold : PALETTE.cyan, combo === 3 ? 9 : 4);
}

function castSkill(i) {
  if (paused || dead || ui.anyModalOpen()) return;
  const skill = SKILLS[i];
  if (skill.id === 'heal' && state.hp >= state.maxHp) { toast(t('noEffect'), true); return; }
  const error = canCast(state, skill);
  if (error) { toast(t(error), true); return; }
  const beforeHp = state.hp;
  state = cast(state, skill);
  sfx.skill(skill.id); sfx.vibrate(30);
  if (skill.id === 'fireball') {
    const dir = aimAt(player, enemies, player.facing, 340);
    projectiles.push({
      x: player.x + dir.x * 20, y: player.y - 2 + dir.y * 20,
      vx: dir.x * 440, vy: dir.y * 440,
      life: 1.3, r: 8, damage: skill.damage, color: '#ff8a3d', hit: false
    });
    burst(player.x + dir.x * 22, player.y + dir.y * 22, '#ffb45a', 6);
  } else if (skill.id === 'shield') {
    shield = skill.duration;
    burst(player.x, player.y, PALETTE.mana, 14);
    floater(player.x, player.y - 30, '🛡', PALETTE.mana);
  } else if (skill.id === 'dash') {
    const dest = dashTarget(player, player.facing, 110);
    player = { ...dest, facing: player.facing };
    invuln = Math.max(invuln, skill.duration);
    burst(player.x, player.y, PALETTE.cyan, 10);
  } else if (skill.id === 'heal') {
    const healed = state.hp - beforeHp;
    burst(player.x, player.y, PALETTE.green, 14);
    floater(player.x, player.y - 26, '+' + Math.round(healed), PALETTE.green);
  }
}

function dodge() {
  if (paused || dead || ui.anyModalOpen() || dodgeCd > 0) return;
  const dest = dashTarget(player, player.facing, 76);
  player = { ...dest, facing: player.facing };
  invuln = Math.max(invuln, 0.4);
  dodgeCd = 0.9;
  sfx.skill('dash'); sfx.vibrate(20);
  burst(player.x, player.y, PALETTE.cyan, 6);
}

function interact() {
  if (paused || dead || ui.anyModalOpen()) return;
  const near = npcs.find(n => distance(player, n) < 70);
  if (near) {
    ui.showDialog(near.name, near[getLang()]);
    if (near.shop) ui.renderShop(zone, state);
    sfx.click();
    return;
  }
  toast(t('talk') + ' —');
}

function changeZone(to, from = zone.id) {
  const target = ZONES.find(z => z.id === to);
  if (!target) return;
  zone = target;
  state.zone = zone.id;
  npcs = zone.npcs.map(n => ({ ...n }));
  projectiles = [];
  renderer.setZone(zone.id);
  /* enter near the portal that leads back */
  const back = zone.portals.find(p => p.to === from) || zone.portals[0];
  let x = 410, y = 300, facing = 1;
  if (back) {
    facing = back.x > WORLD.width / 2 ? -1 : 1;
    x = clamp({ x: back.x + facing * 54, y: back.y }).x;
    y = back.y;
  }
  player = { x, y, facing };
  state.x = x; state.y = y; state.facing = facing;
  enemies = spawnEnemies(zone, zone.id === 'crypt' ? 7 : 8, ++wave + 7, { avoid: player });
  portalCd = 1.6;
  toast(zone[getLang()]);
  saveNow();
}

/* ---------- inventory handlers ---------- */
function refreshInventory() { ui.renderInventory(state); }
const doUse = i => {
  const s = useItem(state, i);
  if (s) { state = s; sfx.click(); refreshInventory(); }
  else toast(t('noEffect'), true);
};
const doEquip = i => { const s = equipItem(state, i); if (s) { state = s; sfx.click(); refreshInventory(); } };
const doDrop = i => { const s = dropItem(state, i); if (s) { state = s; refreshInventory(); } };
const doSell = i => {
  const s = sellItem(state, i);
  if (s) { state = s; sfx.pickup(); refreshInventory(); }
};
const doBuy = id => {
  const s = buyItem(state, id);
  if (!s) { toast(t('noGold'), true); return; }
  state = s; sfx.click(); ui.renderShop(zone, state);
};
const doClaim = id => {
  const s = claimQuest(state, id);
  if (s) { state = s; ui.renderQuests(state); toast(t('questClaimed')); sfx.quest(); }
};

function pause(on) {
  if (dead) return;
  if (on && ui.anyModalOpen()) return;
  paused = !!on;
  if (paused) ui.showModal('pauseModal'); else ui.closeModal('pauseModal');
}

function respawn() {
  const r = respawnState(state, zone.id);
  state = r.state;
  player = { x: 410, y: 300, facing: 1 };
  state.x = player.x; state.y = player.y; state.facing = 1;
  enemies = spawnEnemies(zone, zone.id === 'crypt' ? 7 : 8, 7 + wave, { avoid: player });
  projectiles = []; particles = []; floaters = [];
  invuln = 2; shield = 0; combo = 0; attacking = 0; attackCd = 0; dodgeCd = 0;
  dead = false; paused = false; shake = 0; combatTimer = 99;
  ui.closeModal('deathModal'); ui.closeModal('pauseModal');
  toast(r.lost ? t('respawnLost').replace('{gold}', r.lost) : t('respawn'));
  saveNow();
}

function restart() {
  clearGame();
  state = initialState();
  zone = ZONES[0]; state.zone = zone.id;
  npcs = zone.npcs.map(n => ({ ...n }));
  enemies = spawnEnemies(zone, 8, 7);
  projectiles = []; particles = []; floaters = [];
  player = { x: 410, y: 300, facing: 1 };
  combo = 0; invuln = 0; shield = 0; dead = false; paused = false;
  wave = 0; waveCd = 0; portalCd = 0; attacking = 0; attackCd = 0; dodgeCd = 0; shake = 0; combatTimer = 99;
  renderer.setZone(zone.id);
  ui.closeModal('deathModal'); ui.closeModal('pauseModal');
  toast(t('reset'));
  saveNow();
}

function resetGame() {
  if (!resetArmed) {
    resetArmed = true;
    $('btnResetSave').textContent = t('ok') + '?';
    setTimeout(() => { resetArmed = false; $('btnResetSave').textContent = t('reset'); }, 3000);
    return;
  }
  resetArmed = false;
  $('btnResetSave').textContent = t('reset');
  restart();
}

const input = new Input({
  attack, dodge, interact,
  skill0: () => castSkill(0), skill1: () => castSkill(1),
  skill2: () => castSkill(2), skill3: () => castSkill(3),
  menu: () => pause(!paused), pause: () => pause(!paused),
  inventory: () => { ui.renderInventory(state); ui.showModal('inventoryModal'); }
});

function updateEnemies(dt) {
  enemies.forEach(e => {
    if (!e.alive) return;
    e.hitFlash = Math.max(0, e.hitFlash - dt);
    e.attackCd = Math.max(0, e.attackCd - dt);
    e.stun = Math.max(0, e.stun - dt);
    const d = distance(player, e);
    if (!e.alert && d < (e.def.aggro || 260)) e.alert = true;
    if (e.alert && d > 560) e.alert = false;
    if (e.stun > 0) return;

    if (e.windup > 0) {
      e.windup -= dt;
      if (e.windup <= 0) {
        e.attackCd = e.def.attackCd || 1.2;
        if (distance(player, e) <= (e.def.range || 40) + 8) {
          hurtPlayer(e.def.damage * (e.elite ? 1.5 : 1), e);
        } else {
          floater(e.x, e.y - 20, 'miss', '#9fb2d4');
        }
      }
      return;
    }
    if (e.alert && d > (e.def.range || 38)) {
      moveTowards(e, player, dt, e.def.speed * (e.elite ? 1.12 : 1));
    } else if (e.alert && e.attackCd <= 0) {
      e.windup = e.def.windup || 0.4;
    } else if (!e.alert) {
      e.wander += dt * 0.7;
      moveTowards(e, {
        x: e.home.x + Math.cos(e.wander) * 26,
        y: e.home.y + Math.sin(e.wander * 1.3) * 20
      }, dt, e.def.speed * 0.25);
    }
  });
  separate(enemies.filter(e => e.alive));
}

function update(dt) {
  time += dt;
  invuln = Math.max(0, invuln - dt);
  attacking = Math.max(0, attacking - dt);
  attackCd = Math.max(0, attackCd - dt);
  dodgeCd = Math.max(0, dodgeCd - dt);
  portalCd = Math.max(0, portalCd - dt);
  shield = Math.max(0, shield - dt);
  shake = Math.max(0, shake - dt * 1.6);
  state = tickCooldowns(state, dt);
  if (state.mana < state.maxMana) state.mana = Math.min(state.maxMana, state.mana + 4 * dt);
  combatTimer += dt;
  if (combatTimer > 6 && state.hp < state.maxHp) {
    state.hp = Math.min(state.maxHp, state.hp + 2 * dt);
  }

  const v = input.vector();
  if (v.x || v.y) {
    const speed = 170;
    const p = clamp({ x: player.x + v.x * speed * dt, y: player.y + v.y * speed * dt });
    player.x = p.x; player.y = p.y;
    if (Math.abs(v.x) > 0.1) player.facing = Math.sign(v.x);
    state.x = player.x; state.y = player.y; state.facing = player.facing;
  }

  updateEnemies(dt);

  projectiles.forEach(p => {
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0 || p.hit) return;
    for (const e of enemies) {
      if (!e.alive) continue;
      if (Math.hypot(p.x - e.x, p.y - e.y) < 22 + p.r) {
        p.hit = true; p.life = 0;
        damageEnemy(e, p.damage, p.vx * 0.035, p.vy * 0.035);
        burst(p.x, p.y, '#ffb45a', 12);
        enemies.forEach(o => {
          if (o !== e && o.alive && Math.hypot(o.x - p.x, o.y - p.y) < 60) {
            damageEnemy(o, Math.round(p.damage * 0.5));
          }
        });
        break;
      }
    }
  });
  projectiles = projectiles.filter(p =>
    p.life > 0 && p.x > -60 && p.x < WORLD.width + 60 && p.y > -60 && p.y < WORLD.height + 60);

  particles.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; });
  particles = particles.filter(p => p.life > 0);
  floaters.forEach(f => { f.y -= 24 * dt; f.life -= dt; });
  floaters = floaters.filter(f => f.life > 0);

  zone.portals.forEach(p => {
    if (portalCd <= 0 && distance(player, p) < 26) changeZone(p.to, zone.id);
  });

  if (!enemies.some(e => e.alive)) {
    waveCd += dt;
    if (waveCd > 1.6) {
      waveCd = 0; wave++;
      enemies = spawnEnemies(zone, zone.id === 'crypt' ? 7 : 8, 11 + wave, {
        avoid: player,
        eliteChance: Math.min(0.4, 0.06 + wave * 0.045),
        eliteMin: zone.id === 'crypt' && wave % 2 === 0
      });
      toast(t('wave') + ' ' + wave);
    }
  } else waveCd = 0;

  if (combo > 0 && Date.now() - lastAttack > COMBO_WINDOW) { combo = 0; ui.setCombo(0); }

  saveAcc += dt;
  if (saveAcc > 5) { saveAcc = 0; saveNow(); }
}

function render() {
  renderer.draw({
    zone, npcs, enemies, projectiles, particles, floaters,
    player, time, invuln, shield, attacking, shake,
    hp: state.hp, maxHp: state.maxHp
  });
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const blocked = paused || dead || hiddenPause || ui.anyModalOpen();
  if (!blocked) update(dt);
  render();
  ui.renderHUD(state, zone);
  ui.updateSkills(state);
  ui.setEnemies(enemies.filter(e => e.alive).length);

  fpsAcc += dt; fpsFrames++;
  if (fpsAcc >= 0.5) {
    if (prefs.showFps) ui.setFps(Math.round(fpsFrames / fpsAcc));
    else ui.setFps(0);
    fpsAcc = 0; fpsFrames = 0;
  }
}

initLang(detect());
document.body.dataset.theme = prefs.theme || 'dark';
renderer.setZone(zone.id);
ui.initUI({
  state: () => state,
  lang: () => setLang(getLang() === 'en' ? 'it' : 'en'),
  theme: () => {
    prefs.theme = prefs.theme === 'dark' ? 'light' : 'dark';
    document.body.dataset.theme = prefs.theme; savePrefs(prefs);
  },
  prefs: patch => { prefs = { ...prefs, ...patch }; savePrefs(prefs); },
  pause, reset: resetGame, retry: respawn,
  attack, dodge, interact,
  skill0: () => castSkill(0), skill1: () => castSkill(1),
  skill2: () => castSkill(2), skill3: () => castSkill(3),
  use: doUse, equip: doEquip, drop: doDrop, sell: doSell, buy: doBuy, claim: doClaim,
  renderAll: () => ui.renderHUD(state, zone)
});

/* reflect stored preferences in the settings panel */
$('soundCheck').checked = !!prefs.sound;
$('vibrateCheck').checked = !!prefs.vibration;
$('motionCheck').checked = !!prefs.reducedMotion;
$('fpsCheck').checked = !!prefs.showFps;
document.body.classList.toggle('reduced', !!prefs.reducedMotion);

glass.enable(document.querySelector('.game-frame'), 22, 16);
glass.enable(document.querySelector('.topbar'), 18, 12);

document.addEventListener('visibilitychange', () => {
  hiddenPause = document.hidden;
  if (!document.hidden) saveNow();
});
addEventListener('pagehide', saveNow);

ui.renderHUD(state, zone);
requestAnimationFrame(frame);

/* Read-only-ish handle used by automated playtests: index.html?debug=1 */
if (location.search.includes('debug')) {
  window.__rpg = {
    state: () => state, player: () => player, enemies: () => enemies, zone: () => zone,
    projectiles: () => projectiles,
    flags: () => ({ dead, paused, invuln, shield, dodgeCd, attackCd, wave }),
    place: (x, y) => { player.x = x; player.y = y; state.x = x; state.y = y; },
    enemyAt: (x, y) => { const e = enemies.find(e => e.alive); e.x = x; e.y = y; e.home = { x, y }; return e; },
    attack: () => attack(), cast: i => castSkill(i), dodge: () => dodge(),
    hurt: n => hurtPlayer(n), use: i => doUse(i), changeZone: (id, from) => changeZone(id, from),
    respawn: () => respawn(), update: dt => update(dt), pause: on => pause(on)
  };
}

if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
