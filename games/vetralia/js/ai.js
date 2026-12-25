/* Vetralia — IA di squadra. Ogni bot valuta alcuni compiti, sceglie il più
   utile e, mentre lo svolge, combatte e gestisce la propria molla. */

import { RULES, SPRING } from './config.js';
import { BASES, findPath, clearLine, blocksWalk } from './map.js';
import { foes, nearestFoe, supportTarget } from './sim.js';

/* Quanto ogni ruolo tiene a ciascun compito. */
const TASTE = {
  defender: { collect: 0.9, deliver: 1.1, steal: 0.8, defend: 1.35, hunt: 0.95 },
  thrower: { collect: 1, deliver: 1, steal: 0.85, defend: 1.1, hunt: 1.1 },
  scout: { collect: 1.15, deliver: 1, steal: 1.75, defend: 0.7, hunt: 0.8 },
  healer: { collect: 0.95, deliver: 1.05, steal: 0.7, defend: 1.2, hunt: 0.8 },
  marksman: { collect: 1, deliver: 1, steal: 0.95, defend: 1.1, hunt: 1.1 },
  disruptor: { collect: 1.05, deliver: 1, steal: 1, defend: 1.15, hunt: 1 }
};
/* Distanza preferita in combattimento, come parte della gittata. */
const STANCE = { defender: 0.45, healer: 0.6, marksman: 0.75 };

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

function brainOf(m, u) {
  if (!u.brain) u.brain = { think: m.rand() * 0.3, goal: null, path: [], repath: 0, seen: 0, target: -1, wind: false, weave: 1, weaveT: 0, err: 0, fireOk: true };
  return u.brain;
}

/** Sceglie il compito. Esportata per i test. */
export function decide(m, u) {
  const own = BASES[u.team], foe = BASES[1 - u.team], taste = TASTE[u.def.role];
  const mates = m.units.filter((o) => o.team === u.team && o !== u && o.alive);
  const enemies = foes(m, u);
  const mine = m.score[u.team], theirs = m.score[1 - u.team];
  const options = [];
  const add = (kind, value, p, extra) => options.push({ kind, value, x: p.x, z: p.z, ...extra });

  const threat = nearestFoe(m, u, 7);
  if (u.hp / u.maxHp < 0.32 && threat) add('retreat', 2.1, own);

  if (u.gears) add('deliver', taste.deliver * (0.75 + 0.45 * u.gears + (mine + u.gears >= RULES.goal ? 2 : 0)), own);

  if (u.gears < RULES.carryMax) {
    for (const g of m.gears) {
      if (g.wait > 0.3) continue;
      const d = dist(u, g);
      // se un compagno ci sta già andando, meglio cercarne un altro
      if (mates.some((o) => (o.brain?.goal?.gear === g.id && dist(o, g) < d + 1) || (o.human && dist(o, g) < 2.5 && d > 2))) continue;
      add('collect', taste.collect * (1.35 - d / 22), g, { gear: g.id });
    }
    if (theirs > 0) {
      const raiders = mates.filter((o) => o.brain?.goal?.kind === 'steal').length;
      const guards = enemies.filter((o) => dist(o, foe) < 5).length;
      add('steal', taste.steal * (0.6 + theirs * 0.1 + (theirs >= RULES.goal - 2 ? 0.6 : 0)) - raiders * 0.5 - guards * 0.1, foe);
    }
  }

  const raider = enemies.filter((o) => dist(o, own) < 5.5).sort((a, b) => dist(a, own) - dist(b, own))[0];
  if (raider && mine > 0) {
    const helpers = mates.filter((o) => o.brain?.goal?.kind === 'defend').length;
    add('defend', taste.defend * (0.8 + mine * 0.1) - helpers * 0.4 - dist(u, own) / 40, raider);
  }

  if (u.def.attack.heal) {
    const hurt = mates.filter((o) => o.hp / o.maxHp < 0.7).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (hurt) add('mend', 0.9 + (1 - hurt.hp / hurt.maxHp) - dist(u, hurt) / 25, hurt, { unit: hurt.id });
  }

  const carrier = enemies.filter((o) => o.gears).sort((a, b) => dist(a, u) - dist(b, u))[0];
  const prey = carrier || enemies.sort((a, b) => dist(a, u) - dist(b, u))[0];
  if (prey) add('hunt', taste.hunt * (0.55 + (prey.gears || 0) * 0.25 - dist(prey, u) / 50), prey, { unit: prey.id });
  add('wait', 0.1, { x: own.x + (u.team ? -4 : 4), z: own.z });

  return options.sort((a, b) => b.value - a.value)[0];
}

function steer(u, b, goal, dt, stop) {
  b.repath -= dt;
  const moved = !b.dest || Math.hypot(b.dest.x - goal.x, b.dest.z - goal.z) > 1;
  if (b.repath <= 0 || moved) {
    b.repath = 0.6; b.dest = { x: goal.x, z: goal.z };
    b.path = findPath(u.x, u.z, goal.x, goal.z);
  }
  if (Math.hypot(goal.x - u.x, goal.z - u.z) < stop) return [0, 0];
  const pad = u.def.radius * 0.95;
  // salta i punti intermedi che si possono raggiungere in linea retta
  while (b.path.length > 1 && clearLine(u.x, u.z, b.path[1].x, b.path[1].z, blocksWalk, pad)) b.path.shift();
  while (b.path.length && Math.hypot(b.path[0].x - u.x, b.path[0].z - u.z) < 0.25) b.path.shift();
  const p = b.path[0] || goal;
  const d = Math.hypot(p.x - u.x, p.z - u.z) || 1;
  return [(p.x - u.x) / d, (p.z - u.z) / d];
}

/** Produce il comando di un bot per questo istante. */
export function think(m, u, dt) {
  const input = { mx: 0, mz: 0, ax: 0, az: 0, reach: 1, fire: false, tap: false, full: false, wind: false };
  if (!u.alive) { u.brain = null; return input; }
  const b = brainOf(m, u), L = u.level, atk = u.def.attack, lob = atk.kind === 'lob';

  b.think -= dt;
  if (b.think <= 0 || !b.goal) {
    b.think = L.think * (0.7 + m.rand() * 0.6);
    b.goal = decide(m, u);
    b.err = (m.rand() * 2 - 1) * L.aim;
    b.fireOk = m.rand() < L.fire;
  }
  const goal = b.goal;
  // il bersaglio mobile va inseguito dov'è adesso
  if (goal.kind === 'hunt' || goal.kind === 'mend') { const o = m.units[goal.unit]; if (o.alive) { goal.x = o.x; goal.z = o.z; } else b.think = 0; }
  if (goal.kind === 'collect' && !m.gears.some((g) => g.id === goal.gear)) b.think = 0;

  const foe = nearestFoe(m, u, atk.range * 1.05, !lob);
  const danger = nearestFoe(m, u, 7.5);
  const d = foe ? dist(u, foe) : Infinity;

  // la molla: si carica al riparo, o comunque quando è quasi scarica
  const cautious = L.think < 0.3 ? 55 : 35;
  if (u.flooded) b.wind = false;   // nella marea la chiave non gira: prima si esce
  else if (b.wind) { if (u.spring > (danger ? 55 : 92)) b.wind = false; }
  else if (u.spring < atk.cost || (u.spring < cautious && !danger)) b.wind = true;
  const cornered = danger && dist(u, danger) < 3.2 && u.spring >= atk.cost;
  if (b.wind && !cornered && !(goal.kind === 'deliver' && dist(u, goal) < 3)) {
    // sotto tiro prima si allontana, poi gira la chiave
    if (danger && u.spring > 4 && dist(u, danger) < 5 && L.think < 0.7) [input.mx, input.mz] = steer(u, b, BASES[u.team], dt, 0.5);
    if (!input.mx && !input.mz) { input.wind = true; return input; }
  } else {
    const engaged = foe && (goal.kind === 'hunt' || goal.kind === 'defend') && u.spring >= atk.cost;
    if (engaged) {
      b.weaveT -= dt;
      if (b.weaveT <= 0) { b.weaveT = 0.5 + m.rand() * 0.8; b.weave = m.rand() < 0.5 ? -1 : 1; }
      const ideal = atk.range * (STANCE[u.def.role] || 0.72);
      const nx = (foe.x - u.x) / (d || 1), nz = (foe.z - u.z) / (d || 1), push = Math.max(-1, Math.min(1, (d - ideal) * 0.8));
      input.mx = nx * push - nz * b.weave * 0.7; input.mz = nz * push + nx * b.weave * 0.7;
    } else {
      const stop = goal.kind === 'deliver' || goal.kind === 'steal' ? 1.2 : goal.kind === 'collect' ? 0.1 : goal.kind === 'mend' ? 2.5 : 0.6;
      [input.mx, input.mz] = steer(u, b, goal, dt, stop);
    }
  }

  const patient = supportTarget(m, u);
  if (patient && u.cool <= 0 && u.spring >= atk.cost + 10 && b.fireOk) {
    const d0 = dist(u, patient) || 1;
    input.ax = (patient.x - u.x) / d0; input.az = (patient.z - u.z) / d0; input.fire = true;
  }
  if (u.def.full.kind === 'rewind' && u.charge >= 1 && L.full > 0.3) {
    const team = m.units.filter((o) => o.team === u.team && o.alive);
    if (team.some((o) => o.hp / o.maxHp < 0.45) || team.reduce((n, o) => n + o.spring, 0) < team.length * 45) input.full = true;
  }
  if (patient) return input;

  if (!foe) { b.seen = 0; b.target = -1; return input; }
  if (b.target !== foe.id) { b.target = foe.id; b.seen = 0; }
  b.seen += dt;
  if (b.seen < L.react) return input;

  const flight = atk.speed ? d / atk.speed : 0;
  const px = foe.x + foe.vx * flight * L.lead, pz = foe.z + foe.vz * flight * L.lead;
  const a = Math.atan2(px - u.x, pz - u.z) + b.err;
  const reach = Math.hypot(px - u.x, pz - u.z);
  const reserve = goal.kind === 'deliver' || goal.kind === 'retreat' ? atk.cost + 12 : atk.cost;
  if (u.cool <= 0 && b.fireOk && u.spring >= reserve && reach < atk.range + 0.3) {
    input.ax = Math.sin(a); input.az = Math.cos(a); input.fire = true;
    if (lob) input.point = reach * (1 + b.err * 0.5);
  }

  if (u.charge >= 1 && m.rand() < L.full * dt * 2.5) {
    const kind = u.def.full.kind;
    const use = kind === 'shield' ? d < 5 : kind === 'rain' || kind === 'rewind' ? kind === 'rain' : kind === 'tide' ? d < 7 : kind === 'mirror' ? d > 2.5 && foe.def.attack.speed && foe.def.attack.kind !== 'lob' : d < 5.5 && foe.hp < 60 && u.hp > 30;
    if (use) { input.full = true; input.ax = Math.sin(a); input.az = Math.cos(a); if (kind === 'rain' || kind === 'tide') input.point = reach; }
  }
  // chi fugge con la Mossa pronta la usa per staccarsi
  if (u.def.full.kind === 'shift' && u.charge >= 1 && (goal.kind === 'retreat' || (goal.kind === 'deliver' && u.gears)) && danger && L.think < 0.5) {
    input.full = true; input.fire = false; input.ax = input.mx || Math.sin(u.face); input.az = input.mz || Math.cos(u.face);
  }
  return input;
}

/** Comandi di tutti i bot; `human` sostituisce quelli del giocatore.
    Chi decide prima prenota l'ingranaggio, perciò l'ordine è per ruolo e
    identico nelle due squadre, qualunque eroe abbia scelto il giocatore. */
export function commands(m, dt, human) {
  const out = [];
  for (const u of [...m.units].sort((a, b) => a.slot - b.slot)) out[u.id] = u.human ? human : think(m, u, dt);
  return out;
}
