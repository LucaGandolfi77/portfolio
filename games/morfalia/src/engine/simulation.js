/* ===== MORFALIA · Core Simulation Engine ===== */
import {
  MAP_W, MAP_H, DAY_LENGTH_SECONDS, TILES, POWERS, REGIONS, WEATHERS, getTimePeriod, getHarmonyLevel
} from '../data/config.js';
import { ITEMS, CROPS, RECIPES } from '../data/items.js';
import { BIOMINI_BY_ID } from '../data/biomini.js';
import { HABITATS } from '../data/habitats.js';
import { CHAPTERS, QUESTS, LORE_LOGS } from '../data/story.js';
import { VISITORS, VISITORS_BY_ID, VISITOR_CHATTER, visitorLines } from '../data/visitors.js';
import { generateRegionWorld, replenishRegionNodes } from './worldgen.js';
import { findPath, smoothPath } from './pathfind.js';
import { sound } from './audio.js';
import { saveGame } from './storage.js';

export const NODE_DROPS = {
  node_wood: { item: 'wood', qty: 2, label: 'Rami raccolti' },
  node_stone: { item: 'stone', qty: 2, label: 'Pietre raccolte' },
  node_clay: { item: 'clay', qty: 2, label: 'Argilla raccolta' },
  node_berry: { item: 'berry', qty: 2, label: 'Bacche raccolte' },
  node_herb: { item: 'herb', qty: 2, label: 'Erbe raccolte' },
  node_sand: { item: 'sand_ore', qty: 2, label: 'Sabbia silicea raccolta' },
  node_shell: { item: 'shell', qty: 2, label: 'Conchiglie raccolte' },
  node_iron: { item: 'iron_ore', qty: 2, label: 'Ferro grezzo raccolto' },
  node_spark: { item: 'spark_core', qty: 1, label: 'Nucleo Scintilla trovato' },
  node_mushroom: { item: 'glow_mushroom', qty: 2, label: 'Funghi luminosi raccolti' },
  node_pollen: { item: 'pollen', qty: 2, label: 'Polline dorato raccolto' },
  node_crystal: { item: 'crystal', qty: 2, label: 'Cristallo armonico raccolto' }
};

export function createInitialState() {
  const regions = {};
  for (const r of REGIONS) {
    regions[r.id] = generateRegionWorld(r.id);
  }
  return {
    version: 1,
    chapter: 1,
    epilogue: false,
    day: 1,
    timeOfDay: 8.0, // 0..24
    weather: 'sunny',
    currentRegion: 'landa',
    unlockedRegions: ['landa'],
    visitedRegions: ['landa'],
    unlockedPowers: ['hand'],
    activePower: 'hand',
    buildItemId: null,
    player: {
      x: 30.0,
      y: 26.2,
      facingX: 0,
      facingY: 1,
      energy: 100,
      maxEnergy: 100,
      morphPower: null,
      morphTimer: 0
    },
    inventory: {
      wood: 3,
      stone: 2,
      berry: 3,
      seed_turnip: 2
    },
    befriended: [],
    discoveredHabitats: [],
    completedQuests: [],
    readLogs: [],
    seenChapters: [],
    visitors: {},   // id -> { step, seen, done }: the Custodi come back home
    library: [],    // Pages of the Biblioteca delle Vele
    stats: {
      gathered: {},
      crafted: 0,
      cooked: 0,
      harvested: 0
    },
    regions
  };
}

/** Tiles per second. Slow enough to stop on the tile you mean, on a phone too. */
export const WALK_SPEED = 3.8;
const STROLL_SPEED = 0.9;    // Biomini and Custodi
const STRIDE = 1.5;          // tiles between two step sounds
const PACE_TIME = 0.2;       // seconds to reach full pace: a short press is a short step

export class GameSimulation {
  constructor(state, callbacks = {}) {
    this.state = state;
    this.cb = callbacks; // { onToast, onDialog, onHudDirty, onHabitat }
    this.particles = [];
    this.floatingTexts = [];
    this.habitatRings = [];
    this.walkTarget = null; // { x, y, onArrive }
    this.worldRev = 0;      // bumped when tiles or objects change: the renderer redraws them
    this.saveCooldown = 8;
    this.stepSoundTimer = 0;
    this.energyRegenTimer = 0;
    this.profPos = this.computeProfPos();
    // gestures for the 3D characters: the renderer plays each new one once
    this.gestures = { mimo: { seq: 0, name: '' }, prof: { seq: 0, name: '' } };
    this.state.visitors = this.state.visitors || {};
    this.state.library = this.state.library || [];
    this.visitorsHere = [];
    this.arrivalTimer = 0;
    this.syncVisitors();
  }

  gesture(who, name) {
    const g = this.gestures[who] || (this.gestures[who] = { seq: 0, name: '' });
    g.seq++;
    g.name = name;
  }

  get region() {
    return this.state.regions[this.state.currentRegion];
  }

  get regionMeta() {
    return REGIONS.find((r) => r.id === this.state.currentRegion);
  }

  computeProfPos() {
    const meta = this.regionMeta;
    return { x: meta.spawnPos.x + 1.4, y: meta.spawnPos.y - 1.2 };
  }

  notifyDirty() {
    this.worldRev++;
    this.cb.onHudDirty && this.cb.onHudDirty();
  }

  toast(msg, gold = false) {
    this.cb.onToast && this.cb.onToast(msg, gold);
  }

  openDialog(entries, onDone) {
    this.cb.onDialog && this.cb.onDialog(entries, onDone);
  }

  spawnParticles(wx, wy, color, count = 10, speed = 2.2) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.4 + Math.random() * 0.9) * speed;
      this.particles.push({
        x: wx,
        y: wy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.8,
        life: 0.45 + Math.random() * 0.4,
        maxLife: 0.85,
        color,
        size: 3 + Math.random() * 4
      });
    }
  }

  spawnText(wx, wy, text, color = '#fff7d4') {
    this.floatingTexts.push({ x: wx, y: wy, text, color, life: 1.35, maxLife: 1.35 });
  }

  addItem(itemId, qty = 1, trackGather = false) {
    if (!ITEMS[itemId] || qty <= 0) return;
    this.state.inventory[itemId] = (this.state.inventory[itemId] || 0) + qty;
    if (trackGather) {
      this.state.stats.gathered[itemId] = (this.state.stats.gathered[itemId] || 0) + qty;
    }
    this.notifyDirty();
    this.checkQuests();
  }

  consumeItems(cost) {
    for (const [id, need] of Object.entries(cost)) {
      if ((this.state.inventory[id] || 0) < need) return false;
    }
    for (const [id, need] of Object.entries(cost)) {
      this.state.inventory[id] -= need;
      if (this.state.inventory[id] <= 0) delete this.state.inventory[id];
    }
    this.notifyDirty();
    return true;
  }

  hasItems(cost) {
    for (const [id, need] of Object.entries(cost)) {
      if ((this.state.inventory[id] || 0) < need) return false;
    }
    return true;
  }

  addHarmony(pts, regionId = this.state.currentRegion) {
    const reg = this.state.regions[regionId];
    const prevLv = getHarmonyLevel(reg.harmony).level;
    reg.harmony += pts;
    const nextLv = getHarmonyLevel(reg.harmony).level;
    if (regionId === this.state.currentRegion) sound.setHarmonyLevel(nextLv);
    if (nextLv > prevLv) {
      sound.playQuest();
      this.toast(`🌟 Armonia di ${REGIONS.find((r) => r.id === regionId).name} salita al Livello ${nextLv}!`, true);
    }
    this.notifyDirty();
    this.checkQuests();
  }

  unlockPower(powerId) {
    if (!this.state.unlockedPowers.includes(powerId)) {
      this.state.unlockedPowers.push(powerId);
      const p = POWERS.find((x) => x.id === powerId);
      if (p) {
        sound.playQuest();
        this.toast(`🌱 Nuovo innesto: ${p.icon} ${p.name}!`, true);
      }
      this.notifyDirty();
    }
  }

  setActivePower(powerId) {
    if (!this.state.unlockedPowers.includes(powerId)) {
      const p = POWERS.find((x) => x.id === powerId);
      const teacher = p && p.taughtBy ? BIOMINI_BY_ID[p.taughtBy] : null;
      this.toast(`🔒 Fai amicizia con ${teacher ? teacher.name : 'un Biomino'} per imparare ${p ? p.name : ''}!`);
      return;
    }
    this.state.buildItemId = null;
    this.state.activePower = powerId;
    this.notifyDirty();
  }

  setBuildItem(itemId) {
    if (!itemId || !(this.state.inventory[itemId] > 0)) {
      this.state.buildItemId = null;
    } else {
      this.state.buildItemId = itemId;
    }
    this.notifyDirty();
  }

  isWalkable(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return false;
    const tile = TILES[this.region.tiles[ty][tx]];
    if (!tile || !tile.walkable) return false;
    const obj = this.region.objects[`${tx},${ty}`];
    if (obj && obj.solid) return false;
    return true;
  }

  movePlayerBy(dx, dy, dt) {
    if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) return;
    this.walkTarget = null; // manual stick cancels tap-to-walk
    const len = Math.hypot(dx, dy);
    const nx = dx / len;
    const ny = dy / len;
    // the stick sets the pace: a light tilt is a slow, precise step; letting go stops at once
    const tilt = Math.max(0, (Math.min(1, len) - 0.25) / 0.75);
    this.pace = Math.min(1, (this.pace || 0) + dt / PACE_TIME);
    this.steered = true;
    const speed = WALK_SPEED * (0.25 + 0.75 * tilt) * (0.35 + 0.65 * this.pace);
    const p = this.state.player;
    p.facingX = nx;
    p.facingY = ny;

    const tryX = p.x + nx * speed * dt;
    const tryY = p.y + ny * speed * dt;
    if (this.canStepTo(tryX, p.y)) p.x = tryX;
    if (this.canStepTo(p.x, tryY)) p.y = tryY;
    this.markWalked(speed * dt);
    this.keepApart();

    this.stepSoundTimer -= dt;
    if (this.stepSoundTimer <= 0) {
      sound.playStep();
      this.stepSoundTimer = Math.min(0.6, STRIDE / speed);
    }
  }

  /** The first steps teach the first lesson: Orsola's guide moves on once Gemma has walked a little. */
  markWalked(d) {
    if (this.state.tutWalk) return;
    this.walked = (this.walked || 0) + d;
    if (this.walked > 1.6) { this.state.tutWalk = true; this.notifyDirty(); }
  }

  /** Gemma does not walk through anybody: Biomini and Custodi step aside, Orsola (a bell!) does not. */
  keepApart() {
    const p = this.state.player;
    const room = 0.62;
    const side = (o) => {
      let dx = p.x - o.x, dy = p.y - o.y, d = Math.hypot(dx, dy);
      if (d >= room) return null;
      if (d < 0.01) { dx = 1; dy = 0; d = 1; }
      return { x: dx / d, y: dy / d, push: room - Math.min(d, room) };
    };
    for (const o of [...this.region.residents, ...this.visitorsHere]) {
      const s = side(o);
      if (!s) continue;
      const nx = o.x - s.x * s.push, ny = o.y - s.y * s.push;
      if (this.isWalkable(Math.floor(nx), Math.floor(ny))) { o.x = nx; o.y = ny; }
    }
    const s = side(this.profPos);
    if (s) {
      const nx = p.x + s.x * s.push, ny = p.y + s.y * s.push;
      if (this.canStandAt(nx, p.y)) p.x = nx;
      if (this.canStandAt(p.x, ny)) p.y = ny;
    }
  }

  /** Free for walking a route: like isWalkable, and not where Orsola stands. */
  isRouteFree(tx, ty) {
    return this.isWalkable(tx, ty) && !(tx === Math.floor(this.profPos.x) && ty === Math.floor(this.profPos.y));
  }

  /** Starts a walk around the obstacles; the target may be a tile, a place or somebody who moves. */
  walkTo(target) {
    const p = this.state.player;
    const r = findPath((x, y) => this.isRouteFree(x, y), MAP_W, MAP_H, Math.floor(p.x), Math.floor(p.y), Math.floor(target.x), Math.floor(target.y));
    target.path = smoothPath(r.path, { x: p.x, y: p.y }, (x, y) => this.canStandAt(x, y));
    target.far = r.gap > 1.5;                // not even next to it: the way is closed
    target.goalX = target.x;
    target.goalY = target.y;
    this.walkTarget = target;
  }

  /** True if Gemma's footprint (the same square canStandAt tests) overlaps tile tx,ty. */
  touchesPlayer(tx, ty) {
    const p = this.state.player;
    const r = 0.28;
    return Math.floor(p.x - r) <= tx && tx <= Math.floor(p.x + r) && Math.floor(p.y - r) <= ty && ty <= Math.floor(p.y + r);
  }

  /** A step is allowed onto free ground, or out of any spot Gemma is already stuck in (an old save, a pond dug next to him). */
  canStepTo(wx, wy) {
    const p = this.state.player;
    return this.canStandAt(wx, wy) || !this.canStandAt(p.x, p.y);
  }

  canStandAt(wx, wy) {
    const r = 0.28;
    const pts = [
      [wx - r, wy - r],
      [wx + r, wy - r],
      [wx - r, wy + r],
      [wx + r, wy + r]
    ];
    for (const [px, py] of pts) {
      if (!this.isWalkable(Math.floor(px), Math.floor(py))) return false;
    }
    return true;
  }

  setTapTarget(worldX, worldY) {
    const tx = Math.floor(worldX);
    const ty = Math.floor(worldY);
    if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return;

    // Check if tapped Orsola
    if (Math.hypot(worldX - this.profPos.x, worldY - this.profPos.y) < 0.95) {
      this.walkTo({ x: this.profPos.x, y: this.profPos.y + 0.9, interactType: 'prof' });
      return;
    }

    // Check if tapped a returning Custode
    for (const v of this.visitorsHere) {
      if (Math.hypot(worldX - v.x, worldY - v.y) < 0.85) {
        this.walkTo({ x: v.x, y: v.y + 0.8, interactType: 'visitor', visitorId: v.id });
        return;
      }
    }

    // Check if tapped a Biomino resident
    for (const res of this.region.residents) {
      if (Math.hypot(worldX - res.x, worldY - res.y) < 0.85) {
        this.walkTo({ x: res.x, y: res.y, interactType: 'resident', residentId: res.id });
        return;
      }
    }

    // Otherwise walk near tile and trigger action on arrival
    const dist = Math.hypot(worldX - this.state.player.x, worldY - this.state.player.y);
    // a tap on open ground with the bare hand is just a walk, right up to that point: next to her it is one small step
    const open = this.state.activePower === 'hand' && !this.state.buildItemId && !this.region.objects[`${tx},${ty}`] && this.isWalkable(tx, ty);
    const near = (o) => Math.hypot(tx + 0.5 - o.x, ty + 0.5 - o.y) < 1.2;   // the hand reaches them from there
    const step = open && !near(this.profPos) && !this.region.residents.some(near);
    if (dist <= 1.85 && !step) {
      this.state.player.facingX = worldX - this.state.player.x;
      this.state.player.facingY = worldY - this.state.player.y;
      this.interactAtTile(tx, ty);
      return;
    }
    this.walkTo({ x: tx + 0.5, y: ty + 0.5, interactType: open ? 'walk' : 'tile', tx, ty });
  }

  triggerPrimaryAction() {
    const p = this.state.player;
    // First check nearby Prof or Resident if using Hand and not in build mode
    if (!this.state.buildItemId && this.state.activePower === 'hand') {
      if (Math.hypot(p.x - this.profPos.x, p.y - this.profPos.y) < 1.7) {
        this.talkToProfessor();
        return;
      }
      for (const v of this.visitorsHere) {
        if (Math.hypot(p.x - v.x, p.y - v.y) < 1.6) {
          this.talkToVisitor(v.id);
          return;
        }
      }
      for (const res of this.region.residents) {
        if (Math.hypot(p.x - res.x, p.y - res.y) < 1.6) {
          this.interactWithResident(res);
          return;
        }
      }
    }
    const len = Math.hypot(p.facingX, p.facingY) || 1;
    const fx = p.facingX / len;
    const fy = p.facingY / len;
    const tx = Math.floor(p.x + fx * 0.95);
    const ty = Math.floor(p.y + fy * 0.95);
    this.interactAtTile(tx, ty);
  }

  interactAtTile(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return;
    const k = `${tx},${ty}`;
    const obj = this.region.objects[k];
    const tile = this.region.tiles[ty][tx];
    this.gesture('mimo', this.state.buildItemId ? 'pick-up' : 'interact-right');

    // 1. Build / Seed Placement mode
    if (this.state.buildItemId) {
      this.placeSelectedItem(tx, ty);
      return;
    }

    // 2. Always allow interacting with Sanctuary, Lore Capsules, Terrarium
    if (obj && obj.type === 'sanctuary') {
      this.interactSanctuary(obj);
      return;
    }
    if (obj && obj.type === 'lore_capsule') {
      this.readLoreCapsule(obj);
      return;
    }
    if (obj && obj.type === 'terrarium') {
      this.openDialog([
        { speaker: 'Teca del Risveglio', role: 'Ricordo', portrait: '🫧', text: 'La teca di vetro in cui Gemma ha dormito per secoli. Una targhetta incisa recita: "Per quando la valle sarà pronta a fiorire di nuovo".' }
      ]);
      return;
    }

    // 3. Dispatch active Mimic Power
    const powerId = this.state.activePower;
    const powerMeta = POWERS.find((p) => p.id === powerId);
    if (powerMeta && powerMeta.energy > 0) {
      if (this.state.player.energy < powerMeta.energy) {
        this.toast('⚡ Energia bassa! Mangia una bacca/piatto dallo Zaino o riposa toccando l\'orologio.');
        return;
      }
    }

    // Visual morph feedback
    if (powerId !== 'hand') {
      this.state.player.morphPower = powerId;
      this.state.player.morphTimer = 0.7;
    }

    if (powerId === 'hand') {
      this.useHand(tx, ty, obj);
    } else if (powerId === 'sprout') {
      this.useSprout(tx, ty, tile, obj, powerMeta.energy);
    } else if (powerId === 'splash') {
      this.useSplash(tx, ty, tile, obj, powerMeta.energy);
    } else if (powerId === 'flame') {
      this.useFlame(tx, ty, tile, obj, powerMeta.energy);
    } else if (powerId === 'cut') {
      this.useCut(tx, ty, obj, powerMeta.energy);
    } else if (powerId === 'smash') {
      this.useSmash(tx, ty, obj, powerMeta.energy);
    } else if (powerId === 'spark') {
      this.useSpark(tx, ty, obj, powerMeta.energy);
    } else if (powerId === 'breeze') {
      this.useBreeze(tx, ty, tile, obj, powerMeta.energy);
    } else if (powerId === 'echo') {
      this.useEcho(tx, ty, powerMeta.energy);
    }
  }

  spendEnergy(amount) {
    this.state.player.energy = Math.max(0, this.state.player.energy - amount);
    this.notifyDirty();
  }

  useHand(tx, ty, obj) {
    const k = `${tx},${ty}`;
    if (!obj) {
      // Check adjacent Prof / Resident
      const p = this.state.player;
      if (Math.hypot(tx + 0.5 - this.profPos.x, ty + 0.5 - this.profPos.y) < 1.2) {
        this.talkToProfessor();
        return;
      }
      for (const res of this.region.residents) {
        if (Math.hypot(tx + 0.5 - res.x, ty + 0.5 - res.y) < 1.2) {
          this.interactWithResident(res);
          return;
        }
      }
      return;
    }

    // Harvestable natural node
    if (NODE_DROPS[obj.type]) {
      const drop = NODE_DROPS[obj.type];
      delete this.region.objects[k];
      this.addItem(drop.item, drop.qty, true);
      sound.playGather();
      this.spawnParticles(tx + 0.5, ty + 0.5, '#a8f0b6', 10);
      this.spawnText(tx + 0.5, ty + 0.2, `+${drop.qty} ${ITEMS[drop.item].icon}`, '#b4ffb8');
      return;
    }

    // Ready crop harvest
    if (obj.type === 'crop') {
      if (obj.stage >= 2) {
        const crop = CROPS[obj.cropId];
        delete this.region.objects[k];
        this.addItem(crop.produce, 2, true);
        this.state.stats.harvested++;
        this.addHarmony(6);
        sound.playGather();
        this.spawnParticles(tx + 0.5, ty + 0.5, crop.color, 12);
        this.spawnText(tx + 0.5, ty + 0.2, `+2 ${ITEMS[crop.produce].icon}`, '#ffe680');
      } else {
        this.toast(obj.watered ? '🌱 Sta crescendo bene!' : '💧 Innaffia questa pianta con Zampillo!');
      }
      return;
    }

    // Obstacles hints
    if (obj.type === 'dead_tree') {
      this.toast('🪓 Usa il Ronzio (da Ramosauro) o Fiammata per abbattere questo tronco.');
      return;
    }
    if (obj.type === 'bramble') {
      this.toast('🔥 Usa Fiammata (da Bracino) o Ronzio per liberare i rovi!');
      return;
    }
    if (obj.type === 'boulder') {
      this.toast('🪨 Usa il Rintocco (da Ciottolaia) per aprire questo masso!');
      return;
    }

    // Campfire rest option
    if (obj.type === 'campfire') {
      this.openDialog([
        {
          speaker: 'Falò Accogliente', role: 'Riposo', portrait: '🔥',
          text: 'Il crepitio del falò rilassa Gemma. Vuoi riposare fino al prossimo momento del giorno per ricaricare l\'energia?',
          choices: [
            { label: '😴 Riposa (+100⚡, +6 ore)', action: () => this.restAtCamp() },
            { label: '📦 Raccogli Falò nello Zaino', action: () => this.pickupPlacedObject(tx, ty) },
            { label: 'Annulla', action: () => {} }
          ]
        }
      ]);
      return;
    }

    // Workstations open craft/cook directly or pickup
    if (obj.type === 'workbench' || obj.type === 'furnace' || obj.type === 'kitchen') {
      const tab = obj.type === 'kitchen' ? 'cook' : obj.type === 'furnace' ? 'material' : 'build';
      this.openDialog([
        {
          speaker: ITEMS[obj.type]?.name || 'Stazione', role: 'Artigianato', portrait: ITEMS[obj.type]?.icon || '🛠️',
          text: 'Cosa desideri fare con questa stazione?',
          choices: [
            { label: '🔨 Apri Ricette', action: () => this.cb.onOpenPanel && this.cb.onOpenPanel('craft', tab) },
            { label: '📦 Riponi nello Zaino', action: () => this.pickupPlacedObject(tx, ty) },
            { label: 'Chiudi', action: () => {} }
          ]
        }
      ]);
      return;
    }

    // Any other player-placed furniture can be picked up cleanly
    if (ITEMS[obj.type]) {
      this.pickupPlacedObject(tx, ty);
    }
  }

  pickupPlacedObject(tx, ty) {
    const k = `${tx},${ty}`;
    const obj = this.region.objects[k];
    if (!obj || !ITEMS[obj.type]) return;
    delete this.region.objects[k];
    this.addItem(obj.type, 1);
    sound.playPlace();
    this.spawnText(tx + 0.5, ty + 0.2, `Riposto ${ITEMS[obj.type].icon}`);
  }

  useSprout(tx, ty, tile, obj, cost) {
    if (obj) {
      this.toast('Libera la casella prima di far germogliare il terreno.');
      return;
    }
    let nextTile = null;
    if (tile === 'withered' || tile === 'ash' || tile === 'rock') nextTile = 'grass';
    else if (tile === 'grass') nextTile = 'tall_grass';
    else if (tile === 'tall_grass') nextTile = 'flowers';
    else {
      this.toast('🌱 Germoglio funziona su terra arida, prato o erba alta!');
      return;
    }
    this.spendEnergy(cost);
    this.region.tiles[ty][tx] = nextTile;
    sound.playPower('sprout');
    this.spawnParticles(tx + 0.5, ty + 0.5, '#86ef96', 12);
    this.addHarmony(nextTile === 'flowers' ? 4 : 2);
    if (Math.random() < 0.35) this.addItem('herb', 1, true);
    this.scanHabitatsAround(tx, ty);
  }

  useSplash(tx, ty, tile, obj, cost) {
    // Water a crop
    if (obj && obj.type === 'crop') {
      this.spendEnergy(cost);
      obj.watered = true;
      sound.playPower('splash');
      this.spawnParticles(tx + 0.5, ty + 0.5, '#68d2ff', 12);
      this.spawnText(tx + 0.5, ty + 0.2, '💧 Innaffiato!', '#8fe2ff');
      return;
    }
    // Wash ash into golden sand!
    if (tile === 'ash') {
      this.spendEnergy(cost);
      this.region.tiles[ty][tx] = 'sand';
      sound.playPower('splash');
      this.spawnParticles(tx + 0.5, ty + 0.5, '#72d4ff', 12);
      this.addHarmony(4);
      if (Math.random() < 0.4) this.addItem('sand_ore', 1, true);
      this.scanHabitatsAround(tx, ty);
      return;
    }
    // Dig a small pond on empty ground (not directly under player)
    if (!obj && (tile === 'withered' || tile === 'grass' || tile === 'sand')) {
      if (this.touchesPlayer(tx, ty)) {
        this.toast('Fai un passo indietro per scavare uno stagno qui!');
        return;
      }
      this.spendEnergy(cost);
      this.region.tiles[ty][tx] = 'water';
      sound.playPower('splash');
      this.spawnParticles(tx + 0.5, ty + 0.5, '#59c7ff', 14);
      this.addHarmony(3);
      this.scanHabitatsAround(tx, ty);
      return;
    }
    this.toast('💧 Usa Zampillo su colture, sabbia di cenere o terra libera!');
  }

  useFlame(tx, ty, tile, obj, cost) {
    const k = `${tx},${ty}`;
    if (obj && (obj.type === 'bramble' || obj.type === 'dead_tree')) {
      this.spendEnergy(cost);
      delete this.region.objects[k];
      this.addItem('wood', 2, true);
      sound.playPower('flame');
      this.spawnParticles(tx + 0.5, ty + 0.5, '#ff9955', 16);
      this.spawnText(tx + 0.5, ty + 0.2, '+2 🪵', '#ffc478');
      this.addHarmony(3);
      return;
    }
    if (obj && (obj.type === 'campfire' || obj.type === 'lantern' || obj.type === 'furnace')) {
      this.spendEnergy(cost);
      obj.lit = true;
      sound.playPower('flame');
      this.spawnParticles(tx + 0.5, ty + 0.5, '#ffbb55', 14);
      this.spawnText(tx + 0.5, ty + 0.2, '🔥 Acceso!', '#ffd97d');
      this.scanHabitatsAround(tx, ty);
      return;
    }
    if (tile === 'sand' && !obj) {
      this.spendEnergy(cost);
      this.addItem('glass', 1, true);
      sound.playPower('flame');
      this.spawnParticles(tx + 0.5, ty + 0.5, '#ffd480', 12);
      this.spawnText(tx + 0.5, ty + 0.2, '+1 🪟 Vetro!', '#c4f5ff');
      return;
    }
    this.toast('🔥 Usa Fiammata su rovi, tronchi, falò/fornaci o sulla sabbia dorata!');
  }

  useCut(tx, ty, obj, cost) {
    const k = `${tx},${ty}`;
    if (obj && (obj.type === 'dead_tree' || obj.type === 'bramble')) {
      this.spendEnergy(cost);
      delete this.region.objects[k];
      this.addItem('wood', 3, true);
      if (obj.type === 'dead_tree') this.addItem('lumber', 1, true);
      sound.playPower('cut');
      this.spawnParticles(tx + 0.5, ty + 0.5, '#a8e878', 14);
      this.spawnText(tx + 0.5, ty + 0.2, '+3 🪵', '#c4ff96');
      this.addHarmony(3);
      return;
    }
    this.toast('🌿 Usa Ronzio su tronchi secchi o rovi spinosi!');
  }

  useSmash(tx, ty, obj, cost) {
    const k = `${tx},${ty}`;
    if (obj && (obj.type === 'boulder' || obj.type === 'node_iron' || obj.type === 'node_stone' || obj.type === 'node_crystal')) {
      this.spendEnergy(cost);
      delete this.region.objects[k];
      if (obj.type === 'boulder') {
        this.addItem('stone', 3, true);
        this.addItem('iron_ore', 2, true);
        this.spawnText(tx + 0.5, ty + 0.2, '+3 🪨 +2 ⛏️', '#ffe0a3');
      } else {
        const drop = NODE_DROPS[obj.type];
        this.addItem(drop.item, drop.qty + 1, true);
        this.spawnText(tx + 0.5, ty + 0.2, `+${drop.qty + 1} ${ITEMS[drop.item].icon}`, '#ffe0a3');
      }
      sound.playPower('smash');
      this.spawnParticles(tx + 0.5, ty + 0.5, '#d6c2a5', 16);
      this.addHarmony(3);
      return;
    }
    this.toast('🔔 Usa Rintocco su massi di basalto o vene minerali!');
  }

  useSpark(tx, ty, obj, cost) {
    if (obj && (obj.type === 'generator' || obj.type === 'street_lamp' || obj.type === 'crystal_pillar')) {
      this.spendEnergy(cost);
      obj.powered = true;
      obj.lit = true;
      sound.playPower('spark');
      this.spawnParticles(tx + 0.5, ty + 0.5, '#ffe866', 16);
      this.spawnText(tx + 0.5, ty + 0.2, '⚡ Caricato!', '#fff28c');
      this.addHarmony(5);
      this.scanHabitatsAround(tx, ty);
      return;
    }
    this.toast('⚡ Usa Scintilla su Generatori Solari, Lampioni Elettrici o Pilastri!');
  }

  useBreeze(tx, ty, tile, obj, cost) {
    if (tile === 'mist') {
      this.spendEnergy(cost);
      // Clear a 3x3 patch of mist!
      let cleared = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = tx + dx;
          const ny = ty + dy;
          if (nx >= 0 && ny >= 0 && nx < MAP_W && ny < MAP_H && this.region.tiles[ny][nx] === 'mist') {
            this.region.tiles[ny][nx] = 'grass';
            cleared++;
          }
        }
      }
      sound.playPower('breeze');
      this.spawnParticles(tx + 0.5, ty + 0.5, '#9bf5e5', 18);
      this.addItem('pollen', 1, true);
      this.addHarmony(cleared * 4);
      this.spawnText(tx + 0.5, ty + 0.2, '🍃 Spore dissolte!', '#aefcf0');
      this.scanHabitatsAround(tx, ty);
      return;
    }
    if (obj && obj.type === 'windmill') {
      this.spendEnergy(cost);
      sound.playPower('breeze');
      this.spawnParticles(tx + 0.5, ty + 0.5, '#aefcf0', 16);
      this.addItem('pollen', 2, true);
      this.spawnText(tx + 0.5, ty + 0.2, '+2 🌼', '#ffe785');
      return;
    }
    this.toast('🍃 Usa Brezza sulle Spore viola nella Foresta o sui Mulini a Vento!');
  }

  useEcho(tx, ty, cost) {
    this.spendEnergy(cost);
    sound.playPower('echo');
    let affected = 0;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = tx + dx;
        const ny = ty + dy;
        if (nx < 1 || ny < 1 || nx >= MAP_W - 1 || ny >= MAP_H - 1) continue;
        const t = this.region.tiles[ny][nx];
        const o = this.region.objects[`${nx},${ny}`];
        if (t === 'withered' || t === 'mist') { this.region.tiles[ny][nx] = 'flowers'; affected++; }
        else if (t === 'ash') { this.region.tiles[ny][nx] = 'sand'; affected++; }
        else if (t === 'grass') { this.region.tiles[ny][nx] = 'flowers'; affected++; }
        if (o && o.type === 'crop') { o.watered = true; o.progress = (o.progress || 0) + 25; affected++; }
        if (o && (o.type === 'generator' || o.type === 'street_lamp' || o.type === 'campfire')) { o.lit = true; o.powered = true; affected++; }
      }
    }
    this.spawnParticles(tx + 0.5, ty + 0.5, '#f2b8ff', 24, 3.2);
    this.habitatRings.push({ x: tx + 0.5, y: ty + 0.5, r: 0.2, maxR: 2.5, life: 1.0, color: '#f2b8ff' });
    this.addHarmony(Math.max(4, affected * 2));
    this.scanHabitatsAround(tx, ty);
  }

  placeSelectedItem(tx, ty) {
    const itemId = this.state.buildItemId;
    const item = ITEMS[itemId];
    if (!item || !(this.state.inventory[itemId] > 0)) {
      this.state.buildItemId = null;
      this.notifyDirty();
      return;
    }
    const k = `${tx},${ty}`;
    const existing = this.region.objects[k];
    const tile = this.region.tiles[ty][tx];

    // Seed planting
    if (item.cat === 'seed') {
      if (existing || tile === 'water' || tile === 'mist') {
        this.toast('Pianta i semi su terra coltivata o prato libero!');
        return;
      }
      if (tile !== 'soil') this.region.tiles[ty][tx] = 'soil';
      this.consumeItems({ [itemId]: 1 });
      this.region.objects[k] = {
        x: tx, y: ty, type: 'crop', cropId: item.cropId, solid: false,
        watered: this.state.weather === 'rain', progress: 0, stage: 0
      };
      sound.playPlace();
      this.spawnParticles(tx + 0.5, ty + 0.5, '#9bf096', 8);
      if (!(this.state.inventory[itemId] > 0)) this.state.buildItemId = null;
      this.scanHabitatsAround(tx, ty);
      this.notifyDirty();
      return;
    }

    // Tile placement (path, bridge, soil)
    if (item.placeTile) {
      if (item.placeTile === 'bridge' && tile !== 'water') {
        this.toast('🌉 Il Ponte di Legno si posiziona sopra l\'Acqua!');
        return;
      }
      if (item.placeTile !== 'bridge' && (tile === 'water' || tile === 'mist')) {
        this.toast('Non puoi posizionare questo su acqua o spore.');
        return;
      }
      this.consumeItems({ [itemId]: 1 });
      this.region.tiles[ty][tx] = item.placeTile;
      sound.playPlace();
      this.spawnParticles(tx + 0.5, ty + 0.5, '#e8d5a7', 8);
      this.addHarmony(2);
      if (!(this.state.inventory[itemId] > 0)) this.state.buildItemId = null;
      this.scanHabitatsAround(tx, ty);
      this.notifyDirty();
      return;
    }

    // Placeable object/furniture
    if (item.objType) {
      if (existing || tile === 'water' || tile === 'mist') {
        this.toast('Casella occupata o non edificabile!');
        return;
      }
      const p = this.state.player;
      if (item.solid && this.touchesPlayer(tx, ty)) {
        this.toast('Spostati di un passo per costruire qui!');
        return;
      }
      this.consumeItems({ [itemId]: 1 });
      this.region.objects[k] = {
        x: tx, y: ty, type: item.objType, solid: !!item.solid,
        lit: !!item.light, powered: false
      };
      sound.playPlace();
      this.spawnParticles(tx + 0.5, ty + 0.5, '#ffe79e', 12);
      this.addHarmony(item.harmony || 6);
      if (!(this.state.inventory[itemId] > 0)) this.state.buildItemId = null;
      this.scanHabitatsAround(tx, ty);
      this.notifyDirty();
    }
  }

  scanHabitatsAround(cx, cy) {
    // Check generous 7×7 window centered on (cx, cy) so rows & gardens register effortlessly
    const tileCounts = {};
    const objCounts = {};
    for (let y = Math.max(0, cy - 3); y <= Math.min(MAP_H - 1, cy + 3); y++) {
      for (let x = Math.max(0, cx - 3); x <= Math.min(MAP_W - 1, cx + 3); x++) {
        const t = this.region.tiles[y][x];
        tileCounts[t] = (tileCounts[t] || 0) + 1;
        const o = this.region.objects[`${x},${y}`];
        if (o) objCounts[o.type] = (objCounts[o.type] || 0) + 1;
      }
    }

    for (const hab of HABITATS) {
      if (hab.region && hab.region !== this.state.currentRegion) continue;
      if (this.region.habitatsFound.includes(hab.id)) continue;

      let ok = true;
      if (hab.reqs.tiles) {
        for (const [t, need] of Object.entries(hab.reqs.tiles)) {
          if ((tileCounts[t] || 0) < need) { ok = false; break; }
        }
      }
      if (ok && hab.reqs.objs) {
        for (const [o, need] of Object.entries(hab.reqs.objs)) {
          if ((objCounts[o] || 0) < need) { ok = false; break; }
        }
      }

      if (ok) {
        this.registerHabitatDiscovery(hab, cx, cy);
      }
    }
  }

  registerHabitatDiscovery(hab, cx, cy) {
    this.region.habitatsFound.push(hab.id);
    if (!this.state.discoveredHabitats.includes(hab.id)) {
      this.state.discoveredHabitats.push(hab.id);
    }
    sound.playHabitat();
    this.habitatRings.push({ x: cx + 0.5, y: cy + 0.5, r: 0.3, maxR: 3.2, life: 1.6, color: '#ffe078' });
    this.spawnParticles(cx + 0.5, cy + 0.5, '#ffe078', 24, 3.0);
    this.toast(`🏡 Nuovo Habitat scoperto: ${hab.icon} ${hab.name}!`, true);
    this.addHarmony(hab.harmony);

    // Invite the attracted Biomino!
    const bio = BIOMINI_BY_ID[hab.attracts];
    if (bio) {
      const alreadyHere = this.region.residents.some((r) => r.id === bio.id);
      if (!alreadyHere) {
        this.region.residents.push({
          id: bio.id,
          x: Math.max(2, Math.min(MAP_W - 2, cx + 0.5)),
          y: Math.max(2, Math.min(MAP_H - 2, cy + 1.1)),
          targetX: cx + 0.5,
          targetY: cy + 1.1,
          hearts: 1,
          giftTimer: 30,
          hasGift: false,
          met: true
        });
      }
      if (!this.state.befriended.includes(bio.id)) {
        this.state.befriended.push(bio.id);
        this.toast(`🐾 ${bio.icon} ${bio.name} è venuto a vivere qui!`, true);
      }
      if (bio.teaches) {
        this.unlockPower(bio.teaches);
      }
    }
    this.cb.onHabitat && this.cb.onHabitat(hab, bio);
    this.checkQuests();
    this.notifyDirty();
    saveGame(this.state);
  }

  interactSanctuary(obj) {
    const meta = this.regionMeta;
    if (this.region.sanctuaryRepaired) {
      this.openDialog([
        {
          speaker: meta.sanctuaryName, role: 'La campana suona', portrait: '🔔',
          text: `${meta.sanctuaryName} risplende d'armonia! Vuoi riposare qui per ricaricare l'energia e avanzare il giorno?`,
          choices: [
            { label: '✨ Riposa (+100⚡, Mattino)', action: () => this.restAtCamp(true) },
            { label: 'Chiudi', action: () => {} }
          ]
        }
      ]);
      return;
    }

    const costText = Object.entries(meta.sanctuaryCost)
      .map(([id, n]) => `${ITEMS[id].icon} ${ITEMS[id].name} (${this.state.inventory[id] || 0}/${n})`)
      .join(' · ');

    const canRepair = this.hasItems(meta.sanctuaryCost);
    this.openDialog([
      {
        speaker: meta.sanctuaryName, role: 'Rovina Antica', portrait: '🏚️',
        text: `La campana è muta: aspetta chi la ripari.\nOccorrente: ${costText}`,
        choices: canRepair
          ? [
              { label: '🔨 Ripara la campana!', action: () => this.repairSanctuary(obj) },
              { label: 'Più tardi', action: () => {} }
            ]
          : [{ label: 'Cercherò i materiali', action: () => {} }]
      }
    ]);
  }

  repairSanctuary(obj) {
    const meta = this.regionMeta;
    if (!this.consumeItems(meta.sanctuaryCost)) return;
    obj.repaired = true;
    this.region.sanctuaryRepaired = true;
    sound.playHabitat();
    sound.playBell();
    this.spawnParticles(obj.x + 0.5, obj.y + 0.5, '#ffe57f', 30, 3.5);
    this.habitatRings.push({ x: obj.x + 0.5, y: obj.y + 0.5, r: 0.4, maxR: 4.5, life: 1.8, color: '#9bf7b5' });
    this.addHarmony(55);
    this.toast(`🔔 ${meta.sanctuaryName}: la campana suona di nuovo! (+55 Armonia)`, true);
    this.checkQuests();
    saveGame(this.state);
  }

  readLoreCapsule(obj) {
    const log = LORE_LOGS.find((l) => l.id === obj.logId);
    if (!log) return;
    const isNew = !this.state.readLogs.includes(log.id);
    if (isNew) {
      this.state.readLogs.push(log.id);
      obj.read = true;
      this.addHarmony(18);
      sound.playQuest();
    }
    this.openDialog([
      {
        speaker: log.title,
        role: log.author,
        portrait: '📜',
        text: log.text + (isNew ? '\n\n(+18 Armonia · Salvato nel Diario Storia)' : '')
      }
    ]);
    this.notifyDirty();
    saveGame(this.state);
  }

  interactWithResident(res) {
    const bio = BIOMINI_BY_ID[res.id];
    if (!bio) return;
    this.gesture('mimo', 'emote-yes');
    const firstMeet = !this.state.befriended.includes(bio.id);
    if (firstMeet) {
      this.state.befriended.push(bio.id);
      res.met = true;
      this.addHarmony(20);
    }
    if (bio.teaches && !this.state.unlockedPowers.includes(bio.teaches)) {
      this.unlockPower(bio.teaches);
    }

    // Collect passive gift if ready
    if (res.hasGift) {
      res.hasGift = false;
      res.giftTimer = 42;
      this.addItem(bio.gift, 2, true);
      sound.playGather();
      this.spawnParticles(res.x, res.y, '#ffe27a', 12);
      this.spawnText(res.x, res.y - 0.5, `Dono +2 ${ITEMS[bio.gift].icon}!`, '#ffe88f');
    }

    const favItem = ITEMS[bio.favFood];
    const hasFav = favItem && (this.state.inventory[bio.favFood] || 0) > 0;
    const anyFoodId = Object.keys(this.state.inventory).find((id) => ITEMS[id]?.cat === 'food' && this.state.inventory[id] > 0);
    const quote = bio.quotes[Math.floor(Math.random() * bio.quotes.length)];

    const choices = [
      {
        label: '💛 Accarezza (+Amicizia)',
        action: () => {
          res.hearts = Math.min(5, (res.hearts || 1) + 1);
          sound.playPet();
          this.spawnParticles(res.x, res.y, '#ff9ec4', 12);
          this.spawnText(res.x, res.y - 0.5, '💛 Felice!', '#ffb8d6');
          // Harmony from petting once a day per resident: repeated taps were an endless source
          if (res.petDay !== this.state.day) {
            res.petDay = this.state.day;
            this.addHarmony(4);
          }
        }
      }
    ];
    if (hasFav) {
      choices.push({
        label: `🍽️ Offri ${favItem.icon} ${favItem.name}`,
        action: () => {
          if (this.consumeItems({ [bio.favFood]: 1 })) {
            res.hearts = Math.min(5, (res.hearts || 1) + 2);
            this.addItem(bio.gift, 3, true);
            sound.playHabitat();
            this.spawnParticles(res.x, res.y, '#ffe078', 16);
            this.toast(`${bio.name} adora ${favItem.name}! Ti regala 3× ${ITEMS[bio.gift].icon}!`, true);
            this.addHarmony(12);
          }
        }
      });
    } else if (anyFoodId) {
      const f = ITEMS[anyFoodId];
      choices.push({
        label: `🫐 Offri ${f.icon} ${f.name}`,
        action: () => {
          if (this.consumeItems({ [anyFoodId]: 1 })) {
            res.hearts = Math.min(5, (res.hearts || 1) + 1);
            sound.playPet();
            this.spawnParticles(res.x, res.y, '#9bf5b2', 12);
            this.addHarmony(6);
          }
        }
      });
    }
    choices.push({ label: 'A presto!', action: () => {} });

    this.openDialog([
      {
        speaker: `${bio.name} ${'♥'.repeat(res.hearts || 1)}`,
        role: `Biomino ${bio.element}`,
        portrait: bio.icon,
        text: quote + (firstMeet && bio.teaches ? `\n\n✨ ${bio.name} ti ha lasciato un innesto: ${POWERS.find((p) => p.id === bio.teaches)?.name}!` : ''),
        choices
      }
    ]);
    this.checkQuests();
    this.notifyDirty();
  }

  /* ===== The Custodi come back: one per repaired Sanctuary ===== */
  checkArrivals() {
    const s = this.state;
    const lines = [];
    for (const v of VISITORS) {
      if (s.visitors[v.id] || !s.regions[v.region]?.sanctuaryRepaired) continue;
      s.visitors[v.id] = { step: 0, seen: 0, done: false, day: s.day };
      const reg = REGIONS.find((r) => r.id === v.region);
      this.toast(`⛵ Una chiatta solare è tornata! ${v.name} ti aspetta: ${reg.icon} ${reg.name}`, true);
      if (v.region === s.currentRegion) {
        this.syncVisitors();
        lines.push({ speaker: 'Chiatta Solare', role: `Ritorno a Morfalia · ${v.name}`, portrait: '⛵', text: v.arrival });
      }
      this.notifyDirty();
      saveGame(s);
    }
    if (lines.length) this.openDialog(lines);
  }

  /** The Custodi of the current region, standing near Orsola. */
  syncVisitors() {
    const s = this.state;
    const here = VISITORS.filter((v) => v.region === s.currentRegion && s.visitors?.[v.id]);
    const keep = new Map(this.visitorsHere.map((v) => [v.id, v]));
    this.visitorsHere = here.map((v, i) => {
      if (keep.has(v.id)) return keep.get(v.id);
      const home = this.walkableNear(this.profPos.x + (i ? -2.2 : 2.4), this.profPos.y + 1.6, 3, i + 1) || { x: this.profPos.x + 1.5, y: this.profPos.y + 1.5 };
      return { id: v.id, x: home.x, y: home.y, homeX: home.x, homeY: home.y, target: null, wait: 1 + i * 2, seed: i + 7 };
    });
  }

  walkableNear(cx, cy, r, seed = 1) {
    let k = seed * 9973;
    const rnd = () => ((k = (k * 16807) % 2147483647) / 2147483647);
    for (let t = 0; t < 40; t++) {
      const tx = Math.floor(cx + (rnd() * 2 - 1) * r);
      const ty = Math.floor(cy + (rnd() * 2 - 1) * r);
      if (this.isWalkable(tx, ty)) return { x: tx + 0.5, y: ty + 0.5 };
    }
    return null;
  }

  updateVisitors(dt) {
    const p = this.state.player;
    for (const v of this.visitorsHere) {
      // they stop to greet Gemma when close
      if (Math.hypot(p.x - v.x, p.y - v.y) < 1.4) { v.target = null; v.wait = Math.max(v.wait, 1.5); continue; }
      if (v.target) {
        const dx = v.target.x - v.x, dy = v.target.y - v.y, d = Math.hypot(dx, dy);
        if (d < 0.08) { v.target = null; v.wait = 2 + ((v.seed = (v.seed * 7 + 3) % 11) / 11) * 4; continue; }
        const step = Math.min(d, STROLL_SPEED * dt);
        const nx = v.x + (dx / d) * step, ny = v.y + (dy / d) * step;
        if (this.isWalkable(Math.floor(nx), Math.floor(ny))) { v.x = nx; v.y = ny; } else v.target = null;
      } else {
        v.wait -= dt;
        if (v.wait <= 0) {
          v.seed = (v.seed * 31 + 17) % 9973;
          v.target = this.walkableNear(v.homeX, v.homeY, 3.5, v.seed);
          if (!v.target) v.wait = 3;
        }
      }
    }
  }

  /** Where a Custode's story stands: for the dialogs, the labels and the Diary. */
  visitorStatus(id) {
    const s = this.state, v = VISITORS_BY_ID[id], st = s.visitors?.[id];
    if (!v || !st) return { arrived: false };
    if (st.done) return { arrived: true, done: true, step: v.steps.length };
    const step = v.steps[st.step];
    const hasItems = !step.need || this.hasItems(step.need);
    const condOk = !step.cond || step.cond(s);
    const needText = step.need ? Object.entries(step.need).map(([k, n]) => `${ITEMS[k]?.icon || ''} ${Math.min(n, s.inventory[k] || 0)}/${n}`).join(' · ') : '';
    return {
      arrived: true, done: false, step: st.step, goal: step.goal,
      fresh: st.seen <= st.step,                  // a new chapter to tell
      ready: st.seen > st.step && hasItems && condOk,
      progress: [needText, step.progress ? step.progress(s) : ''].filter(Boolean).join(' · ')
    };
  }

  talkToVisitor(id) {
    const s = this.state, v = VISITORS_BY_ID[id], st = s.visitors?.[id];
    if (!v || !st) return;
    this.gesture('mimo', 'emote-yes');
    this.gesture(id, 'emote-yes');
    if (st.done) {
      this.openDialog(visitorLines(v, [VISITOR_CHATTER[id]]));
      return;
    }
    const lines = [];
    const status = this.visitorStatus(id);
    const step = v.steps[st.step];
    if (status.fresh) {
      // first time on this step: the story, then what is needed
      lines.push(...visitorLines(v, step.intro));
      st.seen = st.step + 1;
      lines.push({ speaker: '📖 ' + v.book.title, role: v.book.author, portrait: '🎯', text: `Nuovo obiettivo: ${step.goal}` });
    } else if (status.ready) {
      if (step.need) this.consumeItems(step.need);
      lines.push(...visitorLines(v, step.thanks));
      const got = [];
      for (const [k, n] of Object.entries(step.reward || {})) {
        this.addItem(k, n);
        got.push(`${ITEMS[k]?.icon || ''} ${ITEMS[k]?.name || k} x${n}`);
      }
      this.addHarmony(12, v.region);
      sound.playQuest();
      st.step += 1;
      if (st.step >= v.steps.length) {
        st.done = true;
        if (!s.library.includes(id)) s.library.push(id);
        got.push(`📜 Pagina: ${v.book.title}`);
        this.addHarmony(20, v.region);
      }
      if (got.length) lines.push({ speaker: 'Ricompensa', role: v.name, portrait: '🎁', text: got.join('\n') });
      if (st.done) {
        lines.push({ speaker: `Biblioteca delle Vele · ${s.library.length}/${VISITORS.length}`, role: `${v.book.author} — ${v.book.title}`, portrait: '📜', text: v.page });
        if (step.finale) lines.push(...this.libraryFinale());
      } else {
        // the next step follows straight away
        const next = v.steps[st.step];
        lines.push(...visitorLines(v, next.intro));
        st.seen = st.step + 1;
        lines.push({ speaker: '📖 ' + v.book.title, role: v.book.author, portrait: '🎯', text: `Nuovo obiettivo: ${next.goal}` });
      }
    } else {
      lines.push(...visitorLines(v, [`Ti aspetto, Gemma. ${step.goal}` + (status.progress ? `\n(${status.progress})` : '')]));
    }
    this.openDialog(lines);
    this.notifyDirty();
    saveGame(s);
  }

  libraryFinale() {
    return [
      { speaker: 'Orsola', role: 'Campanaia della Valle', portrait: '🔔', text: 'Una biblioteca... Gemma, i Custodi non hanno solo riportato le vele: hanno riportato le storie. Un mondo senza racconti è un giardino senza semi.' },
      { speaker: 'Biblioteca delle Vele', role: 'Sottotrame completate', portrait: '📚', text: 'Hai aiutato tutti e 7 i Custodi a tornare a casa e raccolto le loro Pagine. Le trovi nel Diario della Storia, scheda Custodi.' }
    ];
  }

  talkToProfessor() {
    this.gesture('prof', 'emote-yes');
    const activeQuest = this.getCurrentQuest();
    const lines = [];
    if (activeQuest) {
      lines.push({
        speaker: 'Orsola', role: 'Campanaia della Valle', portrait: '🔔',
        text: `Obiettivo attuale — ${activeQuest.title}:\n${activeQuest.desc}\n(${activeQuest.progress(this.state)})`
      });
    } else {
      lines.push({
        speaker: 'Orsola', role: 'Campanaia della Valle', portrait: '🔔',
        text: 'La Valle canta come nei giorni migliori, Gemma! Restano Habitat, Biomini e Diari da scoprire: non c\'è fretta, io non mi scarico.'
      });
    }
    lines.push({
      speaker: 'Orsola', role: 'Campanaia della Valle', portrait: '🔔',
      text: 'Vuoi riposare un momento alla mia ombra, o sfogliare gli Habitat?',
      choices: [
        { label: '😴 Riposa (+100⚡)', action: () => this.restAtCamp() },
        { label: '🏡 Apri Diario Habitat', action: () => this.cb.onOpenPanel && this.cb.onOpenPanel('habitats') },
        { label: 'Grazie, Orsola!', action: () => {} }
      ]
    });
    this.openDialog(lines);
  }

  craftRecipe(recipeId) {
    const rec = RECIPES.find((r) => r.id === recipeId);
    if (!rec) return false;
    if (!this.consumeItems(rec.cost)) {
      this.toast('Materiali insufficienti!');
      return false;
    }
    this.addItem(rec.out, rec.qty);
    if (rec.tab === 'cook') this.state.stats.cooked++;
    else this.state.stats.crafted++;
    sound.playCraft();
    const outItem = ITEMS[rec.out];
    this.toast(`✨ Creato: ${outItem.icon} ${outItem.name} ×${rec.qty}!`);
    this.addHarmony(2);
    return true;
  }

  eatItem(itemId) {
    const item = ITEMS[itemId];
    if (!item || item.cat !== 'food') return;
    if (!this.consumeItems({ [itemId]: 1 })) return;
    this.state.player.energy = Math.min(this.state.player.maxEnergy, this.state.player.energy + (item.energy || 20));
    sound.playPet();
    this.spawnParticles(this.state.player.x, this.state.player.y, '#9bf5b2', 12);
    this.toast(`😋 Mangiato ${item.icon} ${item.name} (+${item.energy}⚡)!`);
    this.notifyDirty();
  }

  restAtCamp(toMorning = false) {
    this.state.player.energy = this.state.player.maxEnergy;
    if (toMorning) {
      this.state.day += 1;
      this.state.timeOfDay = 7.5;
      this.onNewDay();
    } else {
      this.state.timeOfDay += 6;
      if (this.state.timeOfDay >= 24) {
        this.state.timeOfDay -= 24;
        this.state.day += 1;
        this.onNewDay();
      }
    }
    sound.playPet();
    this.toast(`🌅 Che bella dormita! Energia al massimo (Giorno ${this.state.day}).`);
    this.notifyDirty();
    saveGame(this.state);
  }

  onNewDay() {
    // Rotate weather
    const pick = WEATHERS[Math.floor(Math.random() * WEATHERS.length)];
    this.state.weather = pick.id;
    // Replenish resources across all unlocked regions
    for (const rid of this.state.unlockedRegions) {
      replenishRegionNodes(this.state.regions[rid]);
      // Rain waters all crops automatically!
      if (this.state.weather === 'rain') {
        for (const obj of Object.values(this.state.regions[rid].objects)) {
          if (obj.type === 'crop') obj.watered = true;
        }
      }
    }
  }

  travelToRegion(regionId) {
    if (!this.state.unlockedRegions.includes(regionId)) {
      this.toast('🔒 Regione ancora bloccata! Segui le Richieste Importanti.');
      return false;
    }
    this.state.currentRegion = regionId;
    if (!this.state.visitedRegions.includes(regionId)) {
      this.state.visitedRegions.push(regionId);
    }
    const meta = this.regionMeta;
    this.state.player.x = meta.spawnPos.x;
    this.state.player.y = meta.spawnPos.y;
    this.walkTarget = null;
    this.profPos = this.computeProfPos();
    this.syncVisitors();
    this.particles = [];
    this.floatingTexts = [];
    sound.setRegion(regionId);
    sound.setHarmonyLevel(getHarmonyLevel(this.region.harmony).level);
    sound.playPower('breeze');
    this.toast(`🧭 ${meta.icon} ${meta.name}!`);
    this.checkQuests();
    this.notifyDirty();
    saveGame(this.state);
    return true;
  }

  getCurrentQuest() {
    return QUESTS.find((q) => q.chapter <= this.state.chapter && !this.state.completedQuests.includes(q.id)) || null;
  }

  triggerChapterIntro(chapterNum) {
    if (this.state.seenChapters.includes(chapterNum)) return;
    const ch = CHAPTERS.find((c) => c.id === chapterNum);
    if (!ch) return;
    this.state.seenChapters.push(chapterNum);
    this.openDialog(ch.introDialog);
  }

  checkQuests() {
    let progressed = true;
    while (progressed) {
      progressed = false;
      const q = this.getCurrentQuest();
      if (!q) break;
      if (q.check(this.state)) {
        this.state.completedQuests.push(q.id);
        progressed = true;
        sound.playQuest();
        this.toast(`⭐ Richiesta completata: ${q.title}!`, true);

        if (q.reward) {
          for (const [id, qty] of Object.entries(q.reward)) {
            this.state.inventory[id] = (this.state.inventory[id] || 0) + qty;
          }
        }
        if (q.unlockRegion && !this.state.unlockedRegions.includes(q.unlockRegion)) {
          this.state.unlockedRegions.push(q.unlockRegion);
          const rm = REGIONS.find((r) => r.id === q.unlockRegion);
          if (rm) this.toast(`🗺️ Nuova Regione sbloccata: ${rm.icon} ${rm.name}!`, true);
        }
        if (q.advanceChapter && this.state.chapter < q.advanceChapter) {
          this.state.chapter = q.advanceChapter;
          this.triggerChapterIntro(q.advanceChapter);
        } else if (q.onCompleteDialog) {
          this.openDialog(q.onCompleteDialog);
        }
        if (q.isFinale) {
          this.state.epilogue = true;
        }
        saveGame(this.state);
        this.notifyDirty();
      }
    }
  }

  /** What happens at the end of a walk. */
  arrive(wt) {
    const p = this.state.player;
    this.walkTarget = null;
    if (wt.interactType === 'prof') this.talkToProfessor();
    else if (wt.interactType === 'visitor') this.talkToVisitor(wt.visitorId);
    else if (wt.interactType === 'resident') {
      const r = this.region.residents.find((x) => x.id === wt.residentId);
      if (r) this.interactWithResident(r);
    } else if (wt.interactType === 'tile') {
      p.facingX = wt.tx + 0.5 - p.x;
      p.facingY = wt.ty + 0.5 - p.y;
      this.interactAtTile(wt.tx, wt.ty);
    }
  }

  updateWalk(dt) {
    const p = this.state.player;
    const wt = this.walkTarget;
    // somebody who strolls: follow them, and find the way again when they moved
    const who = wt.interactType === 'resident' ? this.region.residents.find((r) => r.id === wt.residentId)
      : wt.interactType === 'visitor' ? this.visitorsHere.find((v) => v.id === wt.visitorId) : null;
    if (who) { wt.x = who.x; wt.y = who.y; }
    if (Math.hypot(wt.x - wt.goalX, wt.y - wt.goalY) > 0.7) { this.walkTo(wt); wt.best = undefined; }

    const dist = Math.hypot(wt.x - p.x, wt.y - p.y);
    if (wt.interactType !== 'walk' && dist <= 1.05) { this.arrive(wt); return; }
    while (wt.path.length && Math.hypot(wt.path[0].x - p.x, wt.path[0].y - p.y) < 0.1) { wt.path.shift(); wt.best = undefined; }
    if (!wt.path.length) {
      // the end of the way: use what is within reach, or say that it is closed
      if (wt.interactType === 'walk') this.walkTarget = null;
      else if (dist <= 1.85) this.arrive(wt);
      else {
        this.walkTarget = null;
        if (wt.far) this.toast('🧭 Da qui non si passa: serve un ponte, o liberare la strada.');
      }
      return;
    }
    const to = wt.path[0];
    const dx = to.x - p.x, dy = to.y - p.y, d = Math.hypot(dx, dy);
    const step = Math.min(d, WALK_SPEED * dt);
    p.facingX = dx / d;
    p.facingY = dy / d;
    const nextX = p.x + (dx / d) * step, nextY = p.y + (dy / d) * step;
    if (this.canStepTo(nextX, p.y)) p.x = nextX;
    if (this.canStepTo(p.x, nextY)) p.y = nextY;
    this.markWalked(step);
    this.keepApart();
    // the world changed under the route (a rock, a pond): look for another way once, then stop
    if (wt.best === undefined || d < wt.best - 0.02) { wt.best = d; wt.stuck = 0; }
    else if ((wt.stuck += dt) > 0.4) {
      if (dist <= 1.85 && wt.interactType !== 'walk') this.arrive(wt);
      else if (!wt.retried) { wt.retried = true; wt.best = undefined; this.walkTo(wt); }
      else this.walkTarget = null;
      return;
    }
    this.stepSoundTimer -= dt;
    if (this.stepSoundTimer <= 0) {
      sound.playStep();
      this.stepSoundTimer = STRIDE / WALK_SPEED;
    }
  }

  update(dt) {
    // 1. Time progression
    this.state.timeOfDay += (24 / DAY_LENGTH_SECONDS) * dt;
    if (this.state.timeOfDay >= 24) {
      this.state.timeOfDay -= 24;
      this.state.day += 1;
      this.onNewDay();
    }

    // Returning Custodi: arrivals and their strolls
    this.arrivalTimer -= dt;
    if (this.arrivalTimer <= 0) {
      this.arrivalTimer = 1;
      this.checkArrivals();
    }
    this.updateVisitors(dt);

    // Gentle passive energy regeneration
    this.energyRegenTimer += dt;
    if (this.energyRegenTimer >= 3.5) {
      this.energyRegenTimer = 0;
      if (this.state.player.energy < this.state.player.maxEnergy) {
        this.state.player.energy = Math.min(this.state.player.maxEnergy, this.state.player.energy + 1);
      }
    }

    // Morph animation decay
    if (this.state.player.morphTimer > 0) {
      this.state.player.morphTimer = Math.max(0, this.state.player.morphTimer - dt);
      if (this.state.player.morphTimer === 0) this.state.player.morphPower = null;
    }

    // 2. Tap-to-walk steering
    if (!this.steered) this.pace = 0;
    this.steered = false;
    if (this.walkTarget) this.updateWalk(dt);

    // 3. Crops growth
    for (const obj of Object.values(this.region.objects)) {
      if (obj.type === 'crop' && obj.stage < 2) {
        if (this.state.weather === 'rain') obj.watered = true;
        if (obj.watered) {
          const crop = CROPS[obj.cropId];
          obj.progress = (obj.progress || 0) + dt;
          if (obj.progress >= crop.growTime) obj.stage = 2;
          else if (obj.progress >= crop.growTime * 0.45) obj.stage = 1;
        }
      }
    }

    // 4. Biomini wander AI & passive gift timers
    for (const res of this.region.residents) {
      if (!res.hasGift) {
        res.giftTimer = (res.giftTimer || 30) - dt;
        if (res.giftTimer <= 0) res.hasGift = true;
      }
      const dx = res.targetX - res.x;
      const dy = res.targetY - res.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.12) {
        const sp = STROLL_SPEED;
        const nx = res.x + (dx / d) * sp * dt;
        const ny = res.y + (dy / d) * sp * dt;
        if (this.isWalkable(Math.floor(nx), Math.floor(ny))) {
          res.x = nx;
          res.y = ny;
        } else {
          res.targetX = res.x;
          res.targetY = res.y;
        }
      } else if (Math.random() < dt * 0.35) {
        const rx = Math.max(2, Math.min(MAP_W - 2, res.x + (Math.random() - 0.5) * 4.5));
        const ry = Math.max(2, Math.min(MAP_H - 2, res.y + (Math.random() - 0.5) * 4.5));
        if (this.isWalkable(Math.floor(rx), Math.floor(ry))) {
          res.targetX = rx;
          res.targetY = ry;
        }
      }
    }

    // 5. Particles, rings & floating texts
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 1.6 * dt;
      pt.life -= dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y -= 0.7 * dt;
      ft.life -= dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
    for (let i = this.habitatRings.length - 1; i >= 0; i--) {
      const hr = this.habitatRings[i];
      hr.life -= dt;
      hr.r += (hr.maxR - hr.r) * Math.min(1, dt * 3.5);
      if (hr.life <= 0) this.habitatRings.splice(i, 1);
    }

    // 6. Periodic auto-save
    this.saveCooldown -= dt;
    if (this.saveCooldown <= 0) {
      this.saveCooldown = 12;
      saveGame(this.state);
    }
  }

  getTimeInfo() {
    const h = Math.floor(this.state.timeOfDay);
    const m = Math.floor((this.state.timeOfDay - h) * 60);
    const clock = `G${this.state.day} · ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    const period = getTimePeriod(this.state.timeOfDay);
    const weather = WEATHERS.find((w) => w.id === this.state.weather) || WEATHERS[0];
    return { clock, period, weather };
  }
}
