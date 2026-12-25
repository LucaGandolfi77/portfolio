/**
 * Smoke test headless: verifica che la modalità Continente produca davvero un
 * mondo più grande e che il regista applichi le regole knockout.
 * Eseguire con: node scripts/smoke-modes.mjs
 */
import * as THREE from 'three';
import { MODES, MODE_IDS, mode, propDensity } from '../src/game/modes.js';
import { THEMES, THEME_IDS, WEATHER, setTheme, setScale, currentTheme } from '../src/world/themes.js';
import { applyLayout, MAP, groundY, isRoad, BOUNDS, SPAWNS } from '../src/world/layout.js';
import { PropWorld } from '../src/world/propworld.js';
import { PROP_DEFS_SHOW } from '../src/world/props-show.js';
import { Hole, TIERS, tierOf } from '../src/game/hole.js';
import { Director } from '../src/game/director.js';
import { createBrain } from '../src/game/ai.js';
import { POWERS, applyPower, makePowerState } from '../src/game/powerups.js';
import {
  SKINS,
  dailyMissions,
  dayKey,
  levelFromXp,
  loadProfile,
  missionState,
  recordRun,
  resetProgression,
  setSkin,
  skinById,
  skinState,
  xpForLevel,
  xpForRun,
} from '../src/game/progression.js';
import { makeRng } from '../src/core/utils.js';

// Shim minimo di localStorage per provare la progressione anche in Node.
globalThis.localStorage = {
  _data: new Map(),
  getItem(k) {
    return this._data.has(k) ? this._data.get(k) : null;
  },
  setItem(k, v) {
    this._data.set(k, String(v));
  },
  removeItem(k) {
    this._data.delete(k);
  },
  clear() {
    this._data.clear();
  },
};

let failures = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? '  ok  ' : ' FAIL '} ${msg}`);
  if (!cond) failures++;
};

/* ------------------------------------------------------- 1. mondo più grande */
console.log('\n— mondo —');
setTheme('portomarina');
setScale(1);
applyLayout('portomarina');
const small = { half: MAP.half, z: groundY(20, -30), road: isRoad(0, -34), min: BOUNDS.minX };
setScale(mode('continente').scale);
applyLayout('portomarina');
const big = { half: MAP.half, z: groundY(20, -30), road: isRoad(0, -34 * 1.8), min: BOUNDS.minX };

ok(big.half > small.half * 1.7, `semi-mappa ${small.half} → ${big.half.toFixed(1)}`);
ok(big.min < small.min, `confini ${small.min} → ${big.min.toFixed(1)}`);
ok(big.road, 'le strade esistono anche nella mappa grande (posizioni riscalate)');
ok(!isRoad(0, -34), 'la vecchia posizione della strada non è più una strada');
ok(currentTheme().id === 'portomarina', 'il tema scalato conserva l\'id');
ok(Number.isFinite(groundY(big.half - 6, 10)), 'groundY finito ai bordi');

/* ----------------------------------------------------- 2. props in tutta la mappa */
console.log('\n— oggetti —');
const scene = new THREE.Scene();
const measure = (mid) => {
  const m = mode(mid);
  setScale(m.scale);
  applyLayout('portomarina');
  const w = new PropWorld(scene, { density: propDensity(1, mid) });
  return { alive: w.aliveCount, perKm2: w.aliveCount / (MAP.half * 2) ** 2, world: w };
};
const city = measure('citta');
const big2 = measure('continente');
const world = big2.world;
const items = world.items;
const span = Math.max(...items.filter((i) => i.alive).map((i) => Math.abs(i.x)));

ok(big2.alive > city.alive * 2.3, `istanze vive: ${city.alive} → ${big2.alive} (${(big2.alive / city.alive).toFixed(2)}×)`);
ok(
  big2.perKm2 > city.perKm2 * 0.65,
  `densità per m²: ${(city.perKm2 * 1e6).toFixed(0)} → ${(big2.perKm2 * 1e6).toFixed(0)} (non deve collassare)`
);
ok(span > MAP.half * 0.7, `gli oggetti arrivano fino a x=${span.toFixed(0)} (mappa ±${MAP.half})`);
ok(world.byDef.size > 10, `${world.byDef.size} tipi di oggetto distinti`);

/* ---------------------------------------------- 2b. ogni ambientazione */
console.log('\n— ambientazioni —');
{
  const { THEME_IDS } = await import('../src/world/themes.js');
  const { readFileSync, existsSync } = await import('node:fs');
  const py = ['blender/build_kit.py', 'blender/props_themes.py', 'blender/props_new.py', 'blender/props_show.py']
    .map((f) => new URL(`../${f}`, import.meta.url))
    .filter((u) => existsSync(u))
    .map((u) => readFileSync(u, 'utf8'))
    .join('\n');
  // gli id dei modelli Blender: def palazzo_alto() → palazzo-alto
  const modelled = new Set([...py.matchAll(/@kit\s*\ndef (\w+)\(/g)].map((m) => m[1].replace(/_/g, '-')));
  const showId = new Set(PROP_DEFS_SHOW.map((d) => d.id));
  for (const id of THEME_IDS) {
    setTheme(id);
    setScale(1);
    applyLayout(id);
    const w = new PropWorld(scene, { density: 1 });
    const alive = w.items.filter((i) => i.alive);
    const south = alive.filter((i) => i.z > MAP.half * 0.25).length;
    const defs = PropWorld.defsFor(id);
    const missing = defs.filter((d) => !modelled.has(d.id)).map((d) => d.id);
    ok(alive.length > 500 && w.golds.length > 0, `${id}: ${alive.length} oggetti vivi, ${w.golds.length} ori`);
    if (!MAP.water) ok(south > alive.length * 0.12, `${id}: ${south} oggetti nella fascia sud (la mappa non è vuota a metà)`);
    ok(missing.length === 0, `${id}: ${defs.length} oggetti, tutti con un modello Blender${missing.length ? ` (mancano: ${missing})` : ''}`);
    // ogni tema ha la sua attrazione animata (parti rotanti nel kit) e il meteo
    const shows = defs.filter((d) => d.anim && Object.keys(d.anim).length > 0);
    ok(shows.length === 1, `${id}: un'attrazione animata (${shows.map((d) => d.id).join(', ') || 'nessuna'})`);
    ok(shows.every((d) => showId.has(d.id) && d.build()), `${id}: il modello procedurale dell'attrazione si costruisce`);
    ok(Boolean(WEATHER[id]?.type) && WEATHER[id].count > 0, `${id}: meteo ${WEATHER[id]?.type}`);
  }
  ok(!PropWorld.defsFor('luna').some((d) => d.id === 'palloncino'), 'luna: niente palloncini sulla Luna');
  ok(PropWorld.defsFor('portomarina').some((d) => d.id === 'palloncino'), 'portomarina: palloncini fluttuanti');
  ok(existsSync(new URL('../public/models/kit-powers.glb', import.meta.url)), 'esiste il kit delle gemme dei potenziamenti');
  ok(
    ['power-turbo', 'power-magnetismo', 'power-punti', 'power-gigante', 'power-scudo', 'power-ruba', 'power-gelo', 'power-tempo'].every((id) => modelled.has(id)),
    'tutte le 8 gemme dei potenziamenti hanno un modello Blender'
  );
  for (const d of PROP_DEFS_SHOW) {
    if (!d.anim) continue;
    for (const part of Object.keys(d.anim)) {
      ok(Boolean(part) && d.anim[part].speed !== 0, `animazione ${d.id}__${part} con velocità non nulla`);
    }
  }
  setTheme('portomarina');
  setScale(1);
  applyLayout('portomarina');
}

/* ------------------------------------------------- 3. regole del knockout */
console.log('\n— knockout —');
const fx = { ring() {}, pop() {}, text() {}, trail() {} };
const noop = () => {};
const audio = {
  jingle: noop,
  devour: noop,
  bite: noop,
  pulse: noop,
  gold: noop,
  combo: noop,
  tick: noop,
  glurp: noop,
};

/** Cinque buchi nuovi, con i primi due sovrapposti: uno divorerà l'altro. */
const makeHoles = () => {
  const hs = [0, 1, 2, 3, 4].map((i) =>
    new Hole({
      isPlayer: i === 0,
      name: i === 0 ? 'Tu' : `R${i}`,
      color: 0x884422,
      x: -60 + i * 30,
      z: -40,
    })
  );
  hs[0].x = hs[1].x;
  hs[0].z = hs[1].z;
  return hs;
};

for (const id of MODE_IDS) {
  const m = mode(id);
  setScale(m.scale);
  applyLayout('portomarina');
  const holes = makeHoles();
  const brains = [0.9, 0.85, 0.8, 0.75].map((s) => createBrain(makeRng(1), s));
  const d = new Director({
    world,
    holes,
    brains,
    effects: fx,
    audio,
    cam: { shake: noop },
    powers: null,
    mode: m,
  });
  ok(d.timeTotal === m.time, `${id}: partita di ${d.timeTotal}s`);
  for (const h of holes) h.mass = 40;
  holes[0].mass = 80;
  d.update(1 / 60, 1);
  const loser = holes[1];
  const winner = holes[0];
  if (m.knockout) {
    ok(loser.out === true, `${id}: il divorato è fuori dalla partita`);
    ok(loser.group.visible === false, `${id}: il divorato sparisce dalla scena`);
    ok(winner.kills === 1 && winner.score > 0, `${id}: chi divorata incassa il KO (+${winner.score})`);
    ok(d.aliveHoles.length === 4, `${id}: in gioco restano ${d.aliveHoles.length} buchi`);
  } else {
    ok(loser.out === false && loser.mass < 40, `${id}: il morso non è definitivo (massa ${loser.mass.toFixed(1)})`);
    ok(loser.group.visible === true, `${id}: il morso normale lascia il rivale in scena`);
    ok(winner.kills === 1, `${id}: il morso normale conta come kill`);
  }
}

/* ------------------------------------------ 4. l'ultimo buco in piedi vince */
console.log('\n— ultimo buco in piedi —');
setScale(MODES.continente.scale);
applyLayout('portomarina');
const finalHoles = makeHoles();
const brains = [0.9, 0.85, 0.8, 0.75].map((s) => createBrain(makeRng(1), s));
let ended = null;
const d2 = new Director({
  world,
  holes: finalHoles,
  brains,
  effects: fx,
  audio,
  cam: { shake: noop },
  powers: null,
  mode: MODES.continente,
  hooks: { onEnd: (r) => (ended = r) },
});
// quattro rivali fuori, il giocatore no: deve chiudere la partita da solo
for (const h of finalHoles.slice(1)) h.eliminate();
d2.update(1 / 60, 1);
ok(ended !== null, 'la partita finisce quando rimane un solo buco');
ok(ended?.reason === 'last', `motivo: ${ended?.reason}`);
ok(ended?.player.place === 1, `posto del giocatore: ${ended?.player.place}`);
ok(
  ended?.ranking.filter((r) => r.out).length === 4,
  `la classifica finale porta i 4 KO (${ended?.ranking.filter((r) => r.out).length})`
);
ok(!finalHoles[0].out, 'il giocatore è ancora in piedi');

/* --------------------------------- 5. se ti mangiano, la partita finisce */
console.log('\n— se ti mangiano —');
const dead = makeHoles();
for (const h of dead) h.mass = 40;
dead[1].mass = 80;
dead[1].x = dead[0].x;
dead[1].z = dead[0].z;
let ended2 = null;
const d3 = new Director({
  world,
  holes: dead,
  brains: [0.9, 0.85, 0.8, 0.75].map((s) => createBrain(makeRng(1), s)),
  effects: fx,
  audio,
  cam: { shake: noop },
  powers: null,
  mode: MODES.continente,
  hooks: { onEnd: (r) => (ended2 = r) },
});
d3.update(1 / 60, 1);
ok(dead[0].out === true, 'il giocatore divorato sparisce davvero');
ok(ended2?.reason === 'out', `motivo: ${ended2?.reason}`);
ok(ended2?.player.place > 1, `posto finale: ${ended2?.player.place}`);

/* ---------------------------------- 6. partita completa, simulata senza render */
console.log('\n— partita completa simulata —');

/** Un giocatore mediocre: va a mangiare il prop più vicino, se lo raggiunge. */
function autopilot(hole, world, dt, t) {
  let best = null;
  let bd = Infinity;
  world.scan(hole.x, hole.z, 40, hole.eatReach, (item, dist) => {
    if (dist < bd) {
      bd = dist;
      best = item;
    }
  });
  const tx = best ? best.x : 0;
  const tz = best ? best.z : 0;
  const dx = tx - hole.x;
  const dz = tz - hole.z;
  const len = Math.hypot(dx, dz) || 1;
  hole.input.x = dx / len;
  hole.input.y = dz / len;
  hole.input.mag = best ? 1 : 0.7;
}

for (const id of MODE_IDS) {
  const m = mode(id);
  setScale(m.scale);
  applyLayout('portomarina');
  const matchWorld = new PropWorld(scene, { density: propDensity(1, id) });
  const hs = SPAWNS.slice(0, 5).map((s, i) =>
    new Hole({ isPlayer: i === 0, name: i === 0 ? 'Tu' : `R${i}`, color: 0x884422, x: s.x, z: s.z })
  );
  let done = null;
  const dd = new Director({
    world: matchWorld,
    holes: hs,
    brains: [0.95, 0.82, 0.9, 0.72].map((s) => createBrain(makeRng(31), s)),
    effects: fx,
    audio,
    cam: { shake: noop },
    powers: null,
    mode: m,
    hooks: { onEnd: (r) => (done = r) },
  });
  const dt = 1 / 30;
  let t = 0;
  let steps = 0;
  const t0 = Date.now();
  while (!done && t < m.time + 5) {
    t += dt;
    steps++;
    autopilot(hs[0], matchWorld, dt, t);
    matchWorld.update(dt, t, hs);
    dd.update(dt, t);
  }
  const ms = Date.now() - t0;
  const kos = done ? done.ranking.filter((r) => r.out).length : 0;
  console.log(
    `  ${m.emoji} ${m.name}: ${done ? `finita a ${t.toFixed(0)}s (${done.reason})` : 'ANCORA APERTA'} · ${kos} KO · ${steps} passi in ${ms} ms`
  );
  ok(done !== null, `${id}: la partita si chiude da sola entro il tempo`);
  if (m.knockout) {
    ok(kos >= 1, `${id}: in ${m.time}s succede almeno un'eliminazione (${kos})`);
    ok(
      done.ranking.filter((r) => !r.out).length === 5 - kos,
      `${id}: in classifica i buchi fuori partita sono ${kos}`
    );
  } else {
    ok(kos === 0, `${id}: nessuna eliminazione nella modalità classica`);
  }
}

/* --------------------------------------- 7. potenziamenti, skin e livelli */
console.log('\n— potenziamenti, skin e livelli —');
ok(MODE_IDS.length === 3 && MODE_IDS.includes('oro'), 'tre modalità: Città, Continente e Corsa all’Oro');
ok(
  MODES.oro.time === 100 && MODES.oro.goldEvery === 10 && MODES.oro.goldFirst === 6 && MODES.oro.goldValue === 750 && MODES.oro.goldBurst === 2 && !MODES.oro.knockout,
  'Corsa all’Oro: 100 s, oro ogni 10 s (doppio) da 750 punti, senza knockout'
);
ok(Object.keys(POWERS).length === 8 && Boolean(POWERS.gelo) && Boolean(POWERS.tempo), '8 potenziamenti, inclusi Gelo e Tempo extra');
ok(TIERS.length === 6 && TIERS[5].name === 'Singolarità', 'sesto livello di crescita: Singolarità');

{
  const ph = new Hole({ isPlayer: true, name: 'Tu', color: 0x884422, x: 0, z: 0 });
  const rivals3 = [1, 2, 3].map(
    (i) => new Hole({ name: `P${i}`, color: 0x884422, x: i * 12, z: 0 })
  );
  const all = [ph, ...rivals3];
  const tempo = applyPower(ph, 'tempo', { rivals: all });
  ok(tempo?.amount === 8, 'Tempo extra vale +8 secondi');
  const gelo = applyPower(ph, 'gelo', { rivals: all });
  ok(gelo?.amount === 3 && rivals3.every((r) => r.frozen > 0 && r.stun > 0), 'Gelo congela i rivali vicini');
  ok(ph.frozen === 0, 'Gelo non congela chi lo raccoglie');
  applyPower(ph, 'scudo', { rivals: all });
  ok(ph.shielded && ph.powers.scudo === POWERS.scudo.dur, 'Scudo attivo per la durata prevista');
  const lone = new Hole({ name: 'Lontano', color: 0x884422, x: 500, z: 500 });
  ph.frozen = 0;
  const g2 = applyPower(ph, 'gelo', { rivals: [ph, lone] });
  ok(g2?.amount === 1 && lone.frozen > 0, 'Gelo ripiega sul rivale più vicino se nessuno è nel raggio');
  const bigHole = new Hole({ isPlayer: true, name: 'Tu', color: 0x884422, x: 0, z: 0 });
  bigHole.r = 13;
  bigHole.tier = tierOf(bigHole.r);
  ok(bigHole.tier === 5 && bigHole.scoreMul >= 1.79, 'Singolarità: +50% punti (×1.8 con Fame)');
  ok(bigHole.pulseReady, 'Singolarità può usare l’ondata');
  // il tempo extra allunga davvero il timer della partita
  setScale(1);
  applyLayout('portomarina');
  const tHoles = makeHoles();
  const tDir = new Director({
    world,
    holes: tHoles,
    brains: [0.9, 0.85, 0.8, 0.75].map((s) => createBrain(makeRng(1), s)),
    effects: fx,
    audio,
    cam: { shake: noop },
    powers: null,
    mode: MODES.citta,
  });
  const before = tDir.timeTotal;
  tDir.onPickup(tHoles[0], { id: 'tempo', ...POWERS.tempo }, { x: 0, z: 0, y: 0 });
  ok(tDir.timeTotal === before + 8, `Tempo extra allunga la partita (${before} → ${tDir.timeTotal} s)`);
  ok(tHoles[0].score > 0, 'Raccogliere un potenziamento dà punti');
}

/* --------------------------------------------- 8. progressione e sfide */
console.log('\n— progressione, skin e sfide giornaliere —');
resetProgression();
ok(xpForLevel(1) === 100 && xpForLevel(10) === 505, 'curva XP: 100 al livello 1, 505 al livello 10');
ok(levelFromXp(0).level === 1 && levelFromXp(100).level === 2 && levelFromXp(245).level === 3, 'levelFromXp sale di livello alle soglie');
ok(levelFromXp(100).xpInto === 0 && levelFromXp(100).xpNeed === 145, 'XP nel livello e fabbisogno corretti');
const xr1 = xpForRun({ player: { score: 1000, maxR: 3.15 } });
const xr2 = xpForRun({ player: { score: 1000, maxR: 3.15 }, record: true });
ok(xr1.total === 120 && xr2.total === 145 && xr2.record === 25, 'XP partita = punti/10 + raggio + 25 di record');
ok(SKINS.length >= 6 && SKINS.every((s) => s.rim !== undefined && s.accent !== undefined), 'skin del buco definite');
ok(!setSkin('oro') && loadProfile().skin === 'classico', 'skin Oro bloccata al livello 1');

const day = '2026-12-22';
const dm1 = dailyMissions(day);
const dm2 = dailyMissions(day);
ok(dm1.length === 3 && new Set(dm1.map((m) => m.id)).size === 3, 'tre sfide del giorno distinte');
ok(JSON.stringify(dm1) === JSON.stringify(dm2), 'sfide deterministiche per la stessa data');
ok(dailyMissions('2026-12-23').length === 3 && JSON.stringify(dailyMissions('2026-12-23')) !== JSON.stringify(dm1), 'cambia il giorno, cambiano le sfide');
ok(missionState(day).every((m) => m.value === 0 && !m.done), 'le sfide nuove partono da zero');

const bigRun = {
  record: true,
  player: { score: 9000, eaten: 400, kills: 4, gold: 5, bestCombo: 30, tier: 5, powers: 9, place: 1, maxR: 12, out: false },
};
const sum1 = recordRun(bigRun, { key: day });
ok(sum1.xp.total === sum1.xp.base + sum1.xp.record + sum1.xp.missions && sum1.xp.missions > 0, 'recordRun somma XP base, record e sfide');
ok(sum1.missions.every((m) => m.done && m.justCompleted), 'una partita enorme completa le tre sfide del giorno');
ok(sum1.profile.runs === 1 && sum1.profile.bestScore === 9000 && sum1.profile.totalGold === 5, 'statistiche profilo aggiornate');
ok(levelFromXp(sum1.profile.xp).level >= 2 && sum1.unlocked.some((s) => s.id === 'oro'), 'il livello 2 sblocca la skin Oro');
ok(skinState(sum1.profile).skins.find((s) => s.id === 'oro').unlocked, 'skinState segnala Oro sbloccata');
ok(setSkin('oro') && loadProfile().skin === 'oro', 'skin Oro selezionabile dopo lo sblocco');
ok(!setSkin('singolarita'), 'le skin di livello alto restano bloccate');
const smallRun = {
  record: false,
  player: { score: 10, eaten: 1, kills: 0, gold: 0, bestCombo: 1, tier: 0, powers: 0, place: 5, maxR: 1.2, out: false },
};
const sum2 = recordRun(smallRun, { key: day });
ok(sum2.xp.missions === 0, 'le sfide già completate non danno XP due volte');
ok(sum2.profile.runs === 2 && sum2.xp.total >= 0, 'seconda partita registrata');
ok(dayKey(new Date(2026, 11, 22)) === '2026-12-22', 'dayKey formatta la data locale');

console.log(`\n${failures ? `${failures} FALLIMENTI` : 'tutto verde'}\n`);
process.exit(failures ? 1 : 0);