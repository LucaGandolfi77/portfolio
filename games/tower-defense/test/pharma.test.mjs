/* Test della modalità Pharma: dati, meccaniche e bilanciamento (motore reale, nessun DOM). */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { cfg, stateMod, state, engine, entities, pharma, data, seedRandom, playGame } from './_sim.mjs';

const i18n = await import('../js/i18n.js');
const root = new URL('../', import.meta.url);

/* ---------------- dati e traduzioni ---------------- */

test('atlante Blender: nomi e ordine coincidono con js/pharma-data.js', () => {
  const atlas = JSON.parse(fs.readFileSync(new URL('assets/pharma-atlas.json', root), 'utf8'));
  assert.deepEqual(Object.keys(atlas.frames), data.SPRITE_NAMES);
  assert.equal(atlas.cell, data.ATLAS.cell);
  assert.equal(atlas.width, data.ATLAS.cols * atlas.cell);
  assert.ok(atlas.height <= data.ATLAS.rows * atlas.cell);
  Object.entries(atlas.frames).forEach(([name, [x, y, w, h]], idx) => {
    assert.equal(x, (idx % data.ATLAS.cols) * atlas.cell, name);
    assert.equal(y, Math.floor(idx / data.ATLAS.cols) * atlas.cell, name);
    assert.equal(w, atlas.cell); assert.equal(h, atlas.cell);
  });
  const png = fs.readFileSync(new URL('assets/pharma-atlas.png', root));
  assert.ok(png.length < 600 * 1024, 'atlante troppo pesante per il telefono: ' + png.length);
  assert.equal(png.readUInt32BE(16), atlas.width);
  assert.equal(png.readUInt32BE(20), atlas.height);
});

test('torri e nemici Pharma usano sprite esistenti e hanno efficacia definita', () => {
  for (const id of data.PHARMA_TOWER_ORDER) {
    const def = cfg.TOWERS[id];
    assert.ok(def && def.pharma, id);
    assert.ok(data.SPRITE_NAMES.includes(def.sprite), id);
    for (const kind of data.KINDS) assert.equal(typeof data.AFFINITY[id][kind], 'number', id + '/' + kind);
  }
  for (const [id, def] of Object.entries(data.PHARMA_ENEMIES)) {
    assert.ok(data.SPRITE_NAMES.includes(def.sprite), id);
    assert.ok(data.KINDS.includes(def.kind), id);
    assert.ok(cfg.ENEMIES[id], id);
  }
  assert.equal(data.PHARMA_TOWER_ORDER.length, 7);
});

test('scienza di base: antibiotici non agiscono sui virus, antivirali non sui batteri, antimicotici sui funghi', () => {
  assert.equal(data.AFFINITY.rx_muro.virus, 0);
  assert.equal(data.AFFINITY.rx_muro.fungus, 0);
  assert.equal(data.AFFINITY.rx_replico.bacteria, 0);
  assert.equal(data.AFFINITY.rx_replico.fungus, 0);
  assert.ok(data.AFFINITY.rx_ergo.fungus >= 2);
  assert.equal(data.AFFINITY.rx_ergo.bacteria, 0);
  assert.ok(data.AFFINITY.rx_muro.biofilm < 0.5, 'i biofilm resistono agli antibiotici');
  assert.equal(cfg.TOWERS.rx_fago.drug, null, 'il sistema immunitario non genera resistenza ai farmaci');
});

test('nessun nome commerciale: i nomi di fantasia non coincidono con marchi noti', () => {
  const banned = /(tachipirina|aspirina|amoxil|augmentin|zithromax|tamiflu|oseltamivir|paracetamol|ibuprof|moderna|pfizer|penicillin|cipro|xanax|viagra|nurofen|voltaren)/i;
  for (const lang of ['it', 'en']) {
    i18n.setLang(lang);
    const keys = [...data.PHARMA_TOWER_ORDER.map(k => 'tower.' + k), ...Object.keys(data.PHARMA_ENEMIES).map(k => 'enemy.' + k)];
    for (const k of keys) {
      assert.ok(!banned.test(i18n.t(k + '.name')), k);
      assert.ok(!banned.test(i18n.t(k + '.desc')), k);
    }
  }
});

test('interfaccia in italiano e inglese: tutte le chiavi Pharma sono tradotte', () => {
  const keys = ['menu.pharma', 'pharma.disclaimer', 'pharma.noteShort', 'resist.title', 'resist.hint', 'howto.p4',
    'howto.guide', 'howto.keysPharma', 'msg.abilityWait', 'msg.newEnemy', 'tip.germinate', 'tip.divide', 'tip.mutation',
    'over.completeN', 'upgrade.vuln', 'upgrade.effect'];
  data.PHARMA_MODE_ORDER.forEach(m => keys.push('mode.' + m + '.name', 'mode.' + m + '.desc'));
  data.PHARMA_TOWER_ORDER.forEach(k => keys.push('tower.' + k + '.name', 'tower.' + k + '.desc'));
  Object.keys(data.PHARMA_ENEMIES).forEach(k => keys.push('enemy.' + k + '.name', 'enemy.' + k + '.desc'));
  data.KINDS.forEach(k => keys.push('kind.' + k));
  data.DRUG_CLASSES.forEach(k => keys.push('drug.' + k));
  data.ABILITY_ORDER.forEach(k => keys.push('ability.' + k + '.name', 'ability.' + k + '.desc', 'ability.' + k + '.used'));
  const seen = {};
  for (const lang of ['it', 'en']) {
    i18n.setLang(lang);
    for (const k of keys) {
      const v = i18n.t(k, { s: 1, name: 'x', n: 3 });
      assert.notEqual(v, k, lang + ' manca ' + k);
      (seen[k] = seen[k] || []).push(v);
    }
  }
  const same = keys.filter(k => seen[k][0] === seen[k][1] && !/\.name$/.test(k) && k !== 'kind.biofilm');
  assert.deepEqual(same, [], 'testi identici in IT/EN (non tradotti?)');
  i18n.setLang('it');
});

test('avvertenza: gioco di fantasia, non è un consiglio medico (IT e EN)', () => {
  i18n.setLang('it');
  assert.match(i18n.t('pharma.disclaimer'), /fantasia.*non costituiscono un consiglio medico/i);
  i18n.setLang('en');
  assert.match(i18n.t('pharma.disclaimer'), /fantasy.*not medical advice/i);
  i18n.setLang('it');
  const html = fs.readFileSync(new URL('index.html', root), 'utf8');
  assert.ok(html.includes('pharma.disclaimer'));
});

test('mappe: percorsi dentro la zona costruibile e con corsie separate', () => {
  for (const id of data.MAP_IDS) {
    const path = data.PHARMA_MAPS[id].path;
    assert.ok(path[0].x < 0 || id === 'lung', id + ' entra da sinistra');
    path.forEach(p => { assert.ok(p.y >= 0.15 && p.y <= 0.85, id + ' y ' + p.y); });
    cfg.setMap(id);
    assert.ok(cfg.PATH_LENGTH > 1800, id + ' percorso troppo corto');
    /* ogni mappa deve lasciare molti punti costruibili vicini alla strada */
    stateMod.resetState('campaign');
    cfg.setMap(id);
    let spots = 0;
    for (let x = 40; x < cfg.VIEW_W - 40; x += 20) for (let y = 80; y < cfg.VIEW_H - 90; y += 20) if (entities.canPlace(x, y)) spots++;
    assert.ok(spots > 150, id + ' pochi spazi: ' + spots);
  }
  cfg.setMap('classic');
});

/* ---------------- ondate ---------------- */

test('ondate Pharma: deterministiche con seme, boss ogni 5, patogeni sbloccati per ondata', () => {
  const mode = cfg.MODES.pharma_blood;
  seedRandom(7);
  const a = pharma.buildPharmaWave(12, mode);
  seedRandom(7);
  const b = pharma.buildPharmaWave(12, mode);
  assert.deepEqual(a, b);
  assert.equal(pharma.buildPharmaWave(5, mode)[0], 'rx_boss_mdr');
  assert.equal(pharma.buildPharmaWave(10, mode)[0], 'rx_boss_variant');
  assert.deepEqual([...new Set(pharma.buildPharmaWave(1, mode))], ['rx_coccus']);
  for (let w = 1; w <= 3; w++) assert.ok(!pharma.buildPharmaWave(w, mode).includes('rx_virion'), 'virus troppo presto');
  const w8 = new Set(); for (let i = 0; i < 20; i++) pharma.buildPharmaWave(8, mode).forEach(k => w8.add(k));
  assert.ok(w8.has('rx_virion') && w8.has('rx_spore') && w8.has('rx_biofilm'));
  assert.ok(![...w8].includes('rx_fungus'), 'i funghi arrivano come spore germinate fino all\'ondata 9');
});

test('modalità Pharma: bias di mappa (virus nei polmoni, biofilm nell\'intestino)', () => {
  const count = (mode, kind) => {
    let n = 0;
    for (let i = 0; i < 40; i++) pharma.buildPharmaWave(12, cfg.MODES[mode]).forEach(k => { if (cfg.ENEMIES[k].kind === kind) n++; });
    return n;
  };
  seedRandom(3);
  assert.ok(count('pharma_lung', 'virus') > count('pharma_blood', 'virus'));
  seedRandom(3);
  assert.ok(count('pharma_gut', 'biofilm') > count('pharma_blood', 'biofilm'));
});

/* ---------------- meccaniche ---------------- */

function setup(modeId = 'pharma_blood') {
  seedRandom(11);
  engine.startGame(modeId);
  state.wave = 5;
  state.money = 9999;
  state.isWaveActive = true;
  state.spawnQueue = [];
  return state;
}
function place(type, x, y) {
  state.selectedTowerType = type;
  assert.ok(engine.placeTower(x, y), 'placeTower ' + type);
  return state.towers[state.towers.length - 1];
}
function enemyAt(type, x, y) {
  const e = entities.createEnemy(type, 1, state.modeConfig);
  e.x = x; e.y = y; e.pathIdx = 1;
  state.enemies.push(e);
  return e;
}
function run(ms, step = 16) { for (let t = 0; t < ms; t += step) engine.update(step); }

test('antibiotico: danneggia i batteri ma non i virus, e non spara ai virus', () => {
  setup();
  const spot = candidateOf(state);
  const tower = place('rx_muro', spot.x, spot.y);
  const virus = enemyAt('rx_virion', tower.x + 40, tower.y);
  virus.speed = virus.baseSpeed = 0;
  const hp = virus.hp;
  run(2000);
  assert.equal(virus.hp, hp, 'i virus non sono sensibili agli antibiotici');
  assert.equal(state.projectiles.length, 0, 'nessun colpo sprecato');
  const bact = enemyAt('rx_coccus', tower.x + 40, tower.y);
  bact.speed = bact.baseSpeed = 0;
  const hp2 = bact.hp;
  run(2000);
  assert.ok(bact.hp < hp2, 'i batteri sì');
});

function candidateOf(st) {
  for (let x = 120; x < 800; x += 10) for (let y = 130; y < 450; y += 10) if (entities.canPlace(x, y)) return { x, y };
  throw new Error('nessun punto libero');
}

test('resistenza ai farmaci: sale con l\'uso, scende col tempo, la pausa terapeutica la azzera', () => {
  setup();
  const spot = candidateOf(state);
  const tower = place('rx_muro', spot.x, spot.y);
  tower.damage *= 10;
  for (let i = 0; i < 6; i++) { const e = enemyAt('rx_coccus', tower.x + 30, tower.y + i * 2); e.speed = e.baseSpeed = 0; e.hp = e.maxHp = 5000; }
  run(8000);
  const high = state.resist.antibiotic;
  assert.ok(high > 0.05, 'resistenza cresciuta: ' + high);
  state.enemies.forEach(e => { e.dead = true; });
  run(5000);
  assert.ok(state.resist.antibiotic < high, 'decade senza uso');
  state.resist.antibiotic = 0.5; state.abilities.washout.cd = 0;
  assert.equal(engine.useAbility('washout'), true);
  assert.equal(state.resist.antibiotic, 0);
  assert.ok(state.abilities.washout.cd > 0);
  assert.equal(engine.useAbility('washout'), false, 'in ricarica');
});

test('la resistenza riduce davvero il danno, il sistema immunitario la ignora', () => {
  setup();
  const e = { kind: 'bacteria', resist: {}, vuln: 0, guard: 0 };
  const muro = { type: 'rx_muro', drug: 'antibiotic', pharma: true };
  const fago = { type: 'rx_fago', drug: null, pharma: true };
  state.resist.antibiotic = 0.5;
  assert.equal(pharma.resistanceFactor(muro, e), 0.5);
  assert.equal(pharma.resistanceFactor(fago, e), 1);
  e.resist.antibiotic = 0.65;
  assert.ok(Math.abs(pharma.resistanceFactor(muro, e) - 0.5 * 0.35) < 1e-9);
  e.vuln = 0.3; e.guard = 0.35;
  assert.ok(Math.abs(pharma.resistanceFactor(fago, e) - 1.3 * 0.65) < 1e-9);
});

test('i virus mutano e diventano resistenti al farmaco usato; il vaccino lo impedisce', () => {
  setup();
  const virus = entities.createEnemy('rx_virion', 5, state.modeConfig);
  const tower = { type: 'rx_replico', drug: 'antiviral', pharma: true };
  const hits = Math.ceil(virus.adaptAt * virus.maxHp / 10) + 1;
  virus.zone = true;
  for (let i = 0; i < hits; i++) pharma.registerExposure(tower, virus, 10);
  assert.equal(virus.resist.antiviral, undefined, 'dentro la zona vaccinale non muta');
  virus.zone = false;
  for (let i = 0; i < hits; i++) pharma.registerExposure(tower, virus, 10);
  assert.equal(virus.resist.antiviral, data.RESIST.enemyResist);
  assert.ok(state.mutations >= 1);
});

test('vaccino: i patogeni nella zona subiscono più danno', () => {
  setup();
  const spot = candidateOf(state);
  const vax = place('rx_mnemo', spot.x, spot.y);
  const inside = enemyAt('rx_coccus', vax.x + 30, vax.y); inside.speed = inside.baseSpeed = 0;
  const outside = enemyAt('rx_coccus', vax.x + 400, vax.y); outside.speed = outside.baseSpeed = 0;
  run(100);
  assert.ok(inside.vuln > 0.2 && inside.zone);
  assert.equal(outside.vuln, 0);
  assert.equal(state.projectiles.length, 0, 'il vaccino non spara');
});

test('biofilm protegge i vicini; fever response rallenta e rende fragili', () => {
  setup();
  const bio = enemyAt('rx_biofilm', 300, 300);
  const near = enemyAt('rx_coccus', 330, 300);
  bio.speed = bio.baseSpeed = 0; near.speed = near.baseSpeed = 0;
  run(50);
  assert.ok(near.guard >= 0.35);
  assert.equal(bio.guard, 0);
  state.abilities.inflam.cd = 0;
  engine.useAbility('inflam');
  run(50);
  assert.ok(near.vuln >= data.ABILITIES.inflam.vuln - 1e-9);
  assert.equal(near.slowFactor, data.ABILITIES.inflam.slow);
});

test('Gemino si divide (max 2 generazioni); la spora germina in fungo', () => {
  setup();
  const diplo = enemyAt('rx_diplo', 200, 200);
  diplo.speed = diplo.baseSpeed = 0;
  const hp = diplo.hp;
  run(30000);
  const twins = state.enemies.filter(e => e.type === 'rx_diplo');
  assert.ok(twins.length >= 2 && twins.length <= 4, 'copie: ' + twins.length);
  assert.ok(twins.every(e => e.hp < hp));
  state.enemies = [];
  const spore = enemyAt('rx_spore', 300, 300);
  spore.speed = spore.baseSpeed = 0;
  spore.travel = cfg.PATH_LENGTH;
  run(50);
  assert.equal(spore.type, 'rx_fungus');
  assert.equal(spore.kind, 'fungus');
});

test('abilità: booster accelera le torri, sterilizzazione danneggia tutti, ricariche ripartono', () => {
  setup();
  const a = enemyAt('rx_coccus', 100, 100), boss = enemyAt('rx_boss_mdr', 100, 140);
  a.speed = a.baseSpeed = 0; boss.speed = boss.baseSpeed = 0;
  const hpA = a.hp, hpB = boss.hp;
  state.abilities.autoclave.cd = 0;
  engine.useAbility('autoclave');
  assert.ok(a.hp < hpA * 0.75 || a.dead);
  assert.ok(boss.hp <= hpB * 0.93 && boss.hp > hpB * 0.5, 'boss colpito meno');
  state.abilities.booster.cd = 0;
  engine.useAbility('booster');
  assert.ok(state.hasteUntil > state.elapsed);
  const before = state.abilities.booster.cd;
  run(1000);
  assert.ok(state.abilities.booster.cd < before);
});

/* ---------------- modalità esistenti non rotte ---------------- */

test('modalità classiche: percorso originale, torri classiche, nessun nemico Pharma', () => {
  for (const id of ['campaign', 'endless', 'challenge', 'hardcore', 'sandbox']) {
    seedRandom(5);
    engine.startGame(id);
    assert.equal(state.mapId, 'classic');
    assert.equal(cfg.PATH.length, cfg.PATH_NORM.length);
    assert.equal(cfg.PATH[1].x, cfg.PATH_NORM[1].x * cfg.VIEW_W);
    assert.deepEqual(cfg.towerOrderFor(state.modeConfig), cfg.TOWER_ORDER);
    for (let w = 1; w <= 12; w++) {
      assert.ok(entities.buildWave(w, state.modeConfig).every(k => !cfg.ENEMIES[k].pharma), id);
    }
  }
  seedRandom(5);
  const r = playGame('campaign', { policy: 'diverse', seed: 5, maxWave: 1 });
  assert.ok(r.wave >= 1);
});

test('persistenza: record e modalità Pharma convivono con quelle classiche', () => {
  const order = cfg.MODE_ORDER.concat(cfg.PHARMA_MODE_ORDER);
  assert.equal(new Set(order).size, 9);
  order.forEach(id => assert.ok(cfg.MODES[id], id));
});

/* ---------------- bilanciamento (bot con seme) ---------------- */

test('bilanciamento: chi varia i farmaci e usa le abilità vince le mappe', () => {
  for (const [mode, seeds] of [['pharma_blood', [1, 2]], ['pharma_lung', [1, 2]], ['pharma_gut', [1, 2]]]) {
    for (const seed of seeds) {
      const r = playGame(mode, { policy: 'diverse', seed });
      assert.ok(r.victory, mode + ' seme ' + seed + ' onda ' + r.wave);
      assert.ok(r.lives >= 1);
    }
  }
});

test('bilanciamento: un solo tipo di farmaco, o due, non basta (resistenza e famiglie diverse)', () => {
  for (const policy of ['antibiotic', 'twotype']) {
    for (const mode of ['pharma_blood', 'pharma_gut']) {
      const r = playGame(mode, { policy, seed: 3 });
      assert.ok(r.gameOver && r.wave < 12, `${policy} ${mode} è arrivato all'ondata ${r.wave}`);
    }
  }
});

test('bilanciamento: un giocatore distratto (11 torri, niente abilità) non vince il torrente ematico', () => {
  const r = playGame('pharma_blood', { policy: 'casual', seed: 4 });
  assert.ok(r.gameOver, 'ha vinto con ' + r.lives + ' vite');
  assert.ok(r.wave >= 8, 'troppo difficile: ' + r.wave);
});

test('epidemia (infinita): sopravvivere a lungo richiede strategia ma non è impossibile', () => {
  const r = playGame('pharma_epidemic', { policy: 'diverse', seed: 2, maxWave: 30 });
  assert.ok(r.wave >= 30 || r.gameOver === false, 'sconfitta precoce all\'ondata ' + r.wave);
  assert.ok(r.mutations > 0);
});
