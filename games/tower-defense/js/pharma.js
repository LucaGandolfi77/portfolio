/* Modalità Pharma — regole: efficacia dei farmaci, resistenza, comportamento dei patogeni, ondate.
   Gioco di fantasia: non è un consiglio medico. */

import { ENEMIES, PATH_LENGTH, TOWERS } from './config.js';
import { state, addFloater, addParticles } from './state.js';
import { createEnemy, hpForWave } from './entities.js';
import {
  AFFINITY, DRUG_CLASSES, PHARMA_UNLOCKS, WAVE_THEMES, RESIST, ABILITIES, ABILITY_ORDER
} from './pharma-data.js';

export const MAX_ENEMIES = 90;

export function isPharma(mode) {
  return !!mode && mode.theme === 'pharma';
}

export function affinity(towerType, kind) {
  const row = AFFINITY[towerType];
  return row ? (row[kind] || 0) : 1;
}

/* Una torre-farmaco spara solo a patogeni su cui ha effetto (gli antibiotici non agiscono sui virus). */
export function canTarget(tower, enemy) {
  if (!tower.pharma) return true;
  if (tower.kind === 'zone') return false;
  return affinity(tower.type, enemy.kind) > 0;
}

/* Fattore finale del danno di una torre-farmaco su un patogeno (dopo l'efficacia di famiglia). */
export function resistanceFactor(tower, enemy) {
  let f = 1;
  const drug = tower.drug;
  if (drug) {
    f *= 1 - (state.resist[drug] || 0);
    f *= 1 - ((enemy.resist && enemy.resist[drug]) || 0);
  }
  f *= 1 + (enemy.vuln || 0);
  f *= 1 - (enemy.guard || 0);
  return f;
}

/* Registra l'esposizione: la classe di farmaco usata troppo seleziona ceppi resistenti. */
export function registerExposure(tower, enemy, effDamage) {
  const drug = tower.drug;
  if (!drug || effDamage <= 0) return;
  state.resist[drug] = Math.min(RESIST.cap, (state.resist[drug] || 0) + effDamage * RESIST.gain);

  if (enemy.adaptAt && !enemy.zone && !(enemy.resist && enemy.resist[drug])) {
    enemy.exposure[drug] = (enemy.exposure[drug] || 0) + effDamage;
    if (enemy.exposure[drug] >= enemy.adaptAt * enemy.maxHp) {
      enemy.resist = enemy.resist || {};
      enemy.resist[drug] = RESIST.enemyResist;
      state.mutations++;
      addFloater(enemy.x, enemy.y - enemy.radius - 14, '🧬!', '#f0abfc', 14);
      addParticles(enemy.x, enemy.y, '#f0abfc', 10, 110);
      window.dispatchEvent(new CustomEvent('td:mutation', { detail: { drug } }));
    }
  }
}

/* ---------------- Ondate ---------------- */

export function buildPharmaWave(wave, mode, rand) {
  const rnd = rand || Math.random;
  const queue = [];
  if (mode.bossEvery && wave % mode.bossEvery === 0) {
    queue.push(Math.floor(wave / mode.bossEvery) % 2 === 1 ? 'rx_boss_mdr' : 'rx_boss_variant');
  }
  const theme = WAVE_THEMES[(wave - 1) % WAVE_THEMES.length];
  const bias = mode.bias || {};
  const available = PHARMA_UNLOCKS.filter(u => wave >= u.wave).map(u => u.key);

  const weightOf = key => {
    const kind = ENEMIES[key].kind;
    let w = 1;
    if (theme === 'bacteria' && kind === 'bacteria') w = 4;
    else if (theme === 'virus' && kind === 'virus') w = 4;
    else if (theme === 'fungal' && (kind === 'fungus' || kind === 'spore' || kind === 'biofilm')) w = 4;
    return w * (bias[kind] || 1);
  };

  let points = 10 + wave * 7.5;
  let guard = 0;
  while (points > 0 && guard++ < 500) {
    const pool = available.filter(k => ENEMIES[k].cost <= points);
    if (!pool.length) break;
    const total = pool.reduce((sum, k) => sum + weightOf(k), 0);
    let pick = rnd() * total;
    let chosen = pool[pool.length - 1];
    for (const k of pool) {
      pick -= weightOf(k);
      if (pick <= 0) { chosen = k; break; }
    }
    queue.push(chosen);
    points -= ENEMIES[chosen].cost;
  }

  const start = queue.length && queue[0].indexOf('boss') !== -1 ? 1 : 0;
  for (let i = queue.length - 1; i > start; i--) {
    const j = start + Math.floor(rnd() * (i - start + 1));
    const tmp = queue[i];
    queue[i] = queue[j];
    queue[j] = tmp;
  }
  return queue;
}

/* ---------------- Trasformazioni e clonazione ---------------- */

function transform(enemy, key, mode) {
  const def = ENEMIES[key];
  const frac = enemy.hp / enemy.maxHp;
  const hp = hpForWave(def.hp, state.wave, mode);
  Object.assign(enemy, {
    type: key, kind: def.kind, sprite: def.sprite, color: def.color, radius: def.radius,
    sizeMul: def.sizeMul || 1, armor: def.armor || 0, maxHp: hp, hp: Math.max(1, hp * frac),
    speed: def.speed * mode.speedScale, baseSpeed: def.speed * mode.speedScale,
    germinate: null, divide: null, adaptAt: def.adaptAt || 0
  });
}

export function spawnClone(parent, mode) {
  const def = ENEMIES[parent.type];
  const child = createEnemy(parent.type, state.wave, mode);
  child.x = parent.x;
  child.y = parent.y;
  child.pathIdx = parent.pathIdx;
  child.travel = parent.travel;
  child.angle = parent.angle;
  child.gen = (parent.gen || 0) + 1;
  child.maxHp = parent.maxHp;
  child.hp = parent.hp;
  child.reward = Math.max(1, Math.round(parent.reward * 0.6));
  child.divide = child.gen < def.divide.max ? { every: def.divide.every, max: def.divide.max } : null;
  child.divideT = def.divide.every * (0.8 + Math.random() * 0.4);
  return child;
}

/* ---------------- Aggiornamento per frame ---------------- */

export function pharmaTick(dt, mode, toast) {
  const s = state;

  for (const c of DRUG_CLASSES) {
    s.resist[c] = Math.max(0, s.resist[c] - RESIST.decayPerSec * dt / 1000);
  }
  for (const id of ABILITY_ORDER) {
    const a = s.abilities[id];
    if (a && a.cd > 0) a.cd = Math.max(0, a.cd - dt);
  }

  const fever = s.feverUntil > s.elapsed;
  const feverVuln = fever ? ABILITIES.inflam.vuln : 0;
  for (const e of s.enemies) {
    if (e.dead) continue;
    e.guard = 0;
    e.vuln = feverVuln;
    e.zone = false;
  }

  /* Vaccini: zone di immunizzazione */
  for (const tower of s.towers) {
    if (tower.kind !== 'zone') continue;
    const def = TOWERS[tower.type];
    const vuln = def.vulnBase + def.vulnPerLevel * (tower.level - 1);
    tower.zoneVuln = vuln;
    for (const e of s.enemies) {
      if (e.dead) continue;
      if (Math.hypot(e.x - tower.x, e.y - tower.y) <= tower.range) {
        if (vuln > e.vuln - feverVuln) e.vuln = feverVuln + vuln;
        e.zone = true;
      }
    }
  }

  /* Biofilm e boss resistenti: proteggono i patogeni vicini */
  for (const m of s.enemies) {
    if (m.dead || !m.aura) continue;
    for (const o of s.enemies) {
      if (o.dead || o === m) continue;
      if (Math.hypot(o.x - m.x, o.y - m.y) <= m.aura.radius && m.aura.guard > o.guard) o.guard = m.aura.guard;
    }
  }

  const born = [];
  for (const e of s.enemies) {
    if (e.dead) continue;

    /* Spore: germinano dopo un tratto di percorso */
    if (e.germinate && e.travel >= PATH_LENGTH * e.germinateAt) {
      const was = e.type;
      transform(e, e.germinate, mode);
      addParticles(e.x, e.y, e.color, 14, 120);
      addFloater(e.x, e.y - e.radius - 12, '🍄', '#ead7ff', 16);
      if (was === 'rx_spore' && !s.seenTips.germinate) {
        s.seenTips.germinate = true;
        toast('tip.germinate');
      }
      continue;
    }

    /* Divisione binaria */
    if (e.divide) {
      e.divideT -= dt;
      if (e.divideT <= 0) {
        e.divideT = e.divide.every;
        if (s.enemies.length + born.length < MAX_ENEMIES && e.hp > 6) {
          e.hp = e.hp / 2;
          e.maxHp = e.maxHp / 2;
          const child = spawnClone(e, mode);
          child.maxHp = e.maxHp;
          child.hp = e.hp;
          child.gen = (e.gen || 0) + 1;
          e.gen = child.gen;
          if (child.gen >= ENEMIES[e.type].divide.max) { e.divide = null; }
          born.push(child);
          s.divisions++;
          addParticles(e.x, e.y, e.color, 6, 70);
          if (!s.seenTips.divide) { s.seenTips.divide = true; toast('tip.divide'); }
        }
      }
    }

    /* Boss resistente: rilascia batteri */
    if (e.shed) {
      e.shedT -= dt;
      if (e.shedT <= 0) {
        e.shedT = e.shed.every;
        if (s.enemies.length + born.length < MAX_ENEMIES) {
          const child = createEnemy(e.shed.type, s.wave, mode);
          child.x = e.x; child.y = e.y; child.pathIdx = e.pathIdx; child.travel = e.travel;
          born.push(child);
        }
      }
    }
  }
  if (born.length) s.enemies.push(...born);
}


