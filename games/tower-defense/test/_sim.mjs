/* Simulatore headless della modalità Pharma: usa il motore reale (js/engine.js) senza DOM.
   I bot giocano partite complete con un generatore casuale con seme, per testare il bilanciamento. */


const bus = new globalThis.EventTarget();
globalThis.window = {
  dispatchEvent: e => bus.dispatchEvent(e),
  addEventListener: (...a) => bus.addEventListener(...a),
  AudioContext: undefined
};

export function seedRandom(seed) {
  let a = seed >>> 0;
  Math.random = () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const cfg = await import('../js/config.js');
const stateMod = await import('../js/state.js');
const engine = await import('../js/engine.js');
const entities = await import('../js/entities.js');
const pharma = await import('../js/pharma.js');
const data = await import('../js/pharma-data.js');

export { cfg, stateMod, engine, entities, pharma, data };
export const state = stateMod.state;

/* Posizioni candidate ordinate per copertura del percorso. */
export function candidateSpots(range = 120) {
  const spots = [];
  const samples = [];
  const P = cfg.PATH;
  for (let i = 0; i < P.length - 1; i++) {
    const len = Math.hypot(P[i + 1].x - P[i].x, P[i + 1].y - P[i].y);
    for (let d = 0; d < len; d += 12) {
      samples.push({ x: P[i].x + (P[i + 1].x - P[i].x) * d / len, y: P[i].y + (P[i + 1].y - P[i].y) * d / len });
    }
  }
  for (let x = 40; x < cfg.VIEW_W - 40; x += 14) {
    for (let y = 80; y < cfg.VIEW_H - 90; y += 14) {
      let cover = 0;
      for (const s of samples) if (Math.hypot(s.x - x, s.y - y) <= range) cover++;
      if (cover > 0) spots.push({ x, y, cover });
    }
  }
  spots.sort((a, b) => b.cover - a.cover);
  return spots;
}

function nextSpot(spots) {
  for (const s of spots) {
    if (entities.canPlace(s.x, s.y)) return s;
  }
  return null;
}

const WEIGHTS = { rx_muro: 3, rx_replico: 2, rx_termo: 1, rx_mnemo: 1, rx_fago: 2, rx_ergo: 1.5, rx_luce: 1 };

function chooseTower(policy, unlocked) {
  if (policy === 'antibiotic') return 'rx_muro';
  if (policy === 'twotype') unlocked = unlocked.filter(k => k === 'rx_muro' || k === 'rx_replico');
  const counts = {};
  state.towers.forEach(t => { counts[t.type] = (counts[t.type] || 0) + 1; });
  let best = null, bestScore = Infinity;
  for (const key of unlocked) {
    const score = (counts[key] || 0) / WEIGHTS[key];
    if (score < bestScore) { bestScore = score; best = key; }
  }
  return best;
}

function buyAndUpgrade(policy, spots) {
  const unlocked = data.PHARMA_TOWER_ORDER.filter(k => state.wave >= cfg.TOWERS[k].unlockWave);
  let guard = 0;
  while (guard++ < 60) {
    const type = chooseTower(policy, unlocked);
    const def = cfg.TOWERS[type];
    const spot = nextSpot(spots);
    const upgradeTarget = state.towers.filter(t => t.level < 8 && t.kind !== 'zone')
      .sort((a, b) => a.level - b.level)[0];
    const placeOk = spot && state.money >= def.cost && state.towers.length < (policy === 'casual' ? 11 : 22);
    const preferUpgrade = upgradeTarget && state.towers.length >= 6 && state.money >= cfg.upgradeCost(upgradeTarget) &&
      (state.towers.length % 3 !== 0 || !placeOk);
    if (preferUpgrade) {
      state.selectedTower = upgradeTarget;
      engine.upgradeTower();
    } else if (placeOk) {
      state.selectedTowerType = type;
      engine.placeTower(spot.x, spot.y);
      state.selectedTower = null;
    } else if (upgradeTarget && state.money >= cfg.upgradeCost(upgradeTarget) && !placeOk) {
      state.selectedTower = upgradeTarget;
      engine.upgradeTower();
    } else break;
  }
}

function manageAbilities(policy) {
  if (policy === 'antibiotic' || policy === 'casual' || policy === 'twotype') return;
  const ab = state.abilities;
  const maxRes = Math.max(...Object.values(state.resist));
  const live = state.enemies.length;
  const boss = state.enemies.some(e => e.boss);
  if (maxRes > 0.3 && ab.washout.cd <= 0) engine.useAbility('washout');
  if ((live >= 14 || boss) && ab.autoclave.cd <= 0) engine.useAbility('autoclave');
  if (live >= 8 && ab.booster.cd <= 0) engine.useAbility('booster');
  if (live >= 10 && ab.inflam.cd <= 0) engine.useAbility('inflam');
}

/* Gioca una partita; ritorna statistiche. */
export function playGame(modeId, { policy = 'diverse', seed = 1, maxWave = 40, dt = 32 } = {}) {
  seedRandom(seed);
  engine.startGame(modeId);
  const spots = candidateSpots();
  const maxResistSeen = { antibiotic: 0, antiviral: 0, antifungal: 0 };
  let stepsTotal = 0;

  while (state.running && state.wave < maxWave) {
    buyAndUpgrade(policy, spots);
    engine.startNextWave();
    let steps = 0;
    while (state.running && state.isWaveActive && steps++ < 6000) {
      manageAbilities(policy);
      engine.update(dt);
      for (const c of data.DRUG_CLASSES) maxResistSeen[c] = Math.max(maxResistSeen[c], state.resist[c]);
      if (steps % 20 === 0) buyAndUpgrade(policy, spots);
      stepsTotal++;
    }
    /* breve pausa tra le ondate (il giocatore compra) */
    for (let i = 0; i < 20 && state.running; i++) engine.update(dt);
  }
  return {
    victory: state.victory, gameOver: state.gameOver, wave: state.wave, lives: state.lives,
    towers: state.towers.length, mutations: state.mutations, divisions: state.divisions,
    leaked: state.leaked, maxResistSeen, score: state.score, steps: stepsTotal, money: state.money
  };
}
