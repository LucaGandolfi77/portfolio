/* Collegamento tra logica di gioco e DOM */

import { TOWERS, ENEMIES, towerOrderFor, MODES, MODE_ORDER, PHARMA_MODE_ORDER, upgradeCost, sellValue, maxLevel, TARGETING } from './config.js';
import {
  ATLAS, SPRITE_NAMES, KINDS, DRUG_CLASSES, DRUG_COLORS, DRUG_ICONS, ABILITIES, ABILITY_ORDER, AFFINITY, PHARMA_UNLOCKS
} from './pharma-data.js';
import { isPharma } from './pharma.js';
import { state, getModeRecord, getRecords } from './state.js';
import { t, getLang, setLang, onLangChange, formatTime } from './i18n.js';
import {
  startGame, startNextWave, setSpeed, togglePause, abandonToMenu,
  selectTowerType, upgradeTower, sellTower, setTargeting, clearSelection, useAbility
} from './engine.js';
import { isSoundOn, toggleSound } from './audio.js';

const $ = id => document.getElementById(id);

const MODE_ICONS = {
  campaign: '🛡️', endless: '♾️', challenge: '⏱️', hardcore: '💀', sandbox: '🧪',
  pharma_blood: '🩸', pharma_lung: '🫁', pharma_gut: '🦠', pharma_epidemic: '☣️'
};
const MODE_TINTS = {
  campaign: 'rgba(56,189,248,.22)', endless: 'rgba(167,139,250,.22)',
  challenge: 'rgba(251,191,36,.2)', hardcore: 'rgba(248,113,113,.22)', sandbox: 'rgba(74,222,128,.18)',
  pharma_blood: 'rgba(251,113,133,.24)', pharma_lung: 'rgba(94,234,212,.2)',
  pharma_gut: 'rgba(251,191,36,.2)', pharma_epidemic: 'rgba(192,132,252,.24)'
};
const ALL_MODES = MODE_ORDER.concat(PHARMA_MODE_ORDER);

/* Icona sprite dall'atlante Blender (CSS background sull'atlante). */
function spriteIcon(name, cls) {
  const idx = SPRITE_NAMES.indexOf(name);
  if (idx < 0) return '';
  const x = (idx % ATLAS.cols) / (ATLAS.cols - 1) * 100;
  const y = Math.floor(idx / ATLAS.cols) / (ATLAS.rows - 1) * 100;
  return '<span class="sprite-icon ' + (cls || '') + '" style="background-position:' + x.toFixed(2) + '% ' + y.toFixed(2) + '%"></span>';
}

let currentScreen = 'menu';
let lastResistSig = '';
let lastAbilitySig = '';

let deferredPrompt = null;
let waitingWorker = null;
let lastShopSig = '';
let lastUpgradeSig = '';
let lastHudSig = '';
let toastCounter = 0;

function emit(name, detail) {
  window.dispatchEvent(new CustomEvent(name, { detail: detail || {} }));
}

function isUnlocked(def) {
  return state.modeConfig.unlimitedMoney || state.wave >= def.unlockWave;
}

/* ---------------- Traduzioni ---------------- */

function applyTranslations() {
  document.querySelectorAll('[data-i18n]').forEach(el => {
    el.textContent = t(el.getAttribute('data-i18n'));
  });
  document.querySelectorAll('[data-i18n-aria]').forEach(el => {
    el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria')));
  });
  document.documentElement.lang = getLang();
  $('langBtn').textContent = getLang() === 'it' ? '🇮🇹 IT' : '🇬🇧 EN';
  $('soundBtn').textContent = isSoundOn() ? '🔊' : '🔇';
  renderModes();
  renderRecords();
  renderShop(true);
  renderUpgrade(true);
  renderGuide();
  lastResistSig = '';
  lastAbilitySig = '';
  lastHudSig = '';
}

/* ---------------- Render ---------------- */

function renderShop(force) {
  const sig = [state.money, state.wave, state.selectedTowerType, state.mode, state.mapId,
    state.modeConfig.unlimitedMoney, getLang()].join('|');
  if (!force && sig === lastShopSig) return;
  lastShopSig = sig;

  const shop = $('shop');
  shop.innerHTML = '';
  towerOrderFor(state.modeConfig).forEach((key, idx) => {
    const def = TOWERS[key];
    const unlocked = isUnlocked(def);
    const affordable = state.modeConfig.unlimitedMoney || state.money >= def.cost;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tower-btn' + (state.selectedTowerType === key ? ' selected' : '');
    btn.disabled = !unlocked || (!affordable && !state.modeConfig.unlimitedMoney);
    btn.style.setProperty('--tint', def.color);
    btn.title = t('tower.' + key + '.name') + ' — ' + t('tower.' + key + '.desc');
    btn.innerHTML =
      '<span class="key">' + (idx + 1) + '</span>' +
      (unlocked ? '' : '<span class="lock">🔒</span>') +
      (def.sprite ? spriteIcon(def.sprite, 'tower-sprite') : '<span class="glyph" style="color:' + def.color + '">' + def.glyph + '</span>') +
      '<span class="cost">' + def.cost + '</span>';
    btn.addEventListener('click', () => selectTowerType(key));
    shop.appendChild(btn);
  });
}

function renderSpeeds() {
  const box = $('speedBtns');
  box.innerHTML = '';
  [1, 2, 4].forEach(speed => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'speed-btn' + (state.speed === speed ? ' active' : '');
    b.textContent = speed + '×';
    b.addEventListener('click', () => setSpeed(speed));
    box.appendChild(b);
  });
}

function renderModeGrid(grid, order) {
  grid.innerHTML = '';
  order.forEach(id => {
    const mode = MODES[id];
    const rec = getModeRecord(id);
    const card = document.createElement('div');
    card.className = 'mode-card';
    card.style.setProperty('--tint', MODE_TINTS[id]);
    const recText = rec
      ? t('menu.best', { wave: rec.bestWave || 0, score: (rec.bestScore || 0).toLocaleString() })
      : '';
    card.innerHTML =
      '<span class="mode-icon">' + MODE_ICONS[id] + '</span>' +
      '<span class="mode-name">' + t('mode.' + id + '.name') + '</span>' +
      '<span class="mode-desc">' + t('mode.' + id + '.desc') + '</span>' +
      (recText ? '<span class="mode-rec">' + recText + '</span>' : '') +
      '<span class="mode-start">' + t('menu.start') + '</span>';
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    card.setAttribute('data-mode', mode.id);
    card.addEventListener('click', () => startGame(id));
    card.addEventListener('keydown', e => { if (e.key === 'Enter') startGame(id); });
    grid.appendChild(card);
  });
}

function renderModes() {
  renderModeGrid($('modeGrid'), MODE_ORDER);
  renderModeGrid($('pharmaGrid'), PHARMA_MODE_ORDER);
}

function renderRecords() {
  const box = $('recordsList');
  const all = getRecords();
  const hasAny = ALL_MODES.some(id => all[id]);
  if (!hasAny) {
    box.innerHTML = '<p class="records-empty">' + t('menu.noRecord') + '</p>';
    return;
  }
  box.innerHTML = ALL_MODES.filter(id => all[id]).map(id => {
    const r = all[id];
    const extra = r.bestTimeMs ? ' · ' + t('menu.bestTime', { time: formatTime(r.bestTimeMs) }) : '';
    return '<div class="records-row">' +
      '<span class="dot" style="background:' + (MODE_TINTS[id] || '#38bdf8') + '"></span>' +
      '<span class="label">' + t('mode.' + id + '.name') + '</span>' +
      '<span class="val">' + t('menu.best', { wave: r.bestWave || 0, score: (r.bestScore || 0).toLocaleString() }) + extra + '</span>' +
      '</div>';
  }).join('');
}

function effectRow(type) {
  const row = AFFINITY[type];
  if (!row) return '';
  return '<div class="effect-row" title="' + t('upgrade.effect') + '">' + KINDS.map(k => {
    const v = row[k];
    return '<span class="eff ' + (v > 1 ? 'good' : v > 0 ? 'mid' : 'none') + '"><i>' + t('kind.' + k) + '</i><b>' +
      (v > 0 ? '×' + v : '✕') + '</b></span>';
  }).join('') + '</div>';
}

function renderUpgrade(force) {
  const panel = $('upgradePanel');
  const tower = state.selectedTower;
  if (!tower) { panel.hidden = true; lastUpgradeSig = ''; return; }

  const cost = upgradeCost(tower);
  const sig = [tower.type, tower.level, state.money, tower.targeting, getLang()].join('|');
  if (!force && sig === lastUpgradeSig) return;
  lastUpgradeSig = sig;
  panel.hidden = false;

  const def = TOWERS[tower.type];
  const isZone = tower.kind === 'zone';
  const dps = tower.kind === 'beam'
    ? Math.round(tower.damage)
    : tower.rate > 0 ? Math.round(tower.damage * 1000 / tower.rate) : Math.round(tower.damage);
  const maxed = tower.level >= maxLevel(tower);

  panel.innerHTML =
    '<div class="upgrade-head"><h3>' + t('upgrade.title') + '</h3>' +
    '<button class="upgrade-close" type="button" aria-label="' + t('common.close') + '">✕</button></div>' +
    '<div class="upgrade-name" style="color:' + def.color + '">' + (def.pharma ? '' : def.glyph + ' ') + t('tower.' + tower.type + '.name') + ' · ' + t('common.level', { n: tower.level }) + '</div>' +
    (def.pharma ? '<p class="upgrade-desc">' + t('tower.' + tower.type + '.desc') + '</p>' + effectRow(tower.type) : '') +
    '<div class="upgrade-stats">' +
      '<div><span>' + (isZone ? t('upgrade.vuln') : t('upgrade.damage')) + '</span><b>' +
        (isZone ? '+' + Math.round((def.vulnBase + def.vulnPerLevel * (tower.level - 1)) * 100) + '%' : Math.round(tower.damage)) + '</b></div>' +
      '<div><span>' + t('upgrade.range') + '</span><b>' + Math.round(tower.range) + '</b></div>' +
      '<div><span>' + t('upgrade.rate') + '</span><b>' + (isZone ? '—' : tower.rate > 0 ? (tower.rate / 1000).toFixed(2) + 's' : '∞') + '</b></div>' +
      '<div><span>' + t('upgrade.dps') + '</span><b>' + (isZone ? '—' : dps) + '</b></div>' +
    '</div>' +
    (isZone ? '' : '<div class="target-row">') + (isZone ? '' : TARGETING.map(strategy =>
      '<button type="button" data-target="' + strategy + '" class="' + (tower.targeting === strategy ? 'active' : '') + '">' +
      t('target.' + strategy) + '</button>').join('')) + (isZone ? '' : '</div>') +
    '<div class="upgrade-actions">' +
      '<button class="btn-up" type="button" ' + (maxed || state.money < cost ? 'disabled' : '') + '>' +
        (maxed ? t('upgrade.max') : t('upgrade.button') + ' · ' + cost) + '</button>' +
      '<button class="btn-sell" type="button">' + t('upgrade.sell') + ' · ' + sellValue(tower) + '</button>' +
    '</div>';

  panel.querySelector('.upgrade-close').addEventListener('click', clearSelection);
  panel.querySelector('.btn-up').addEventListener('click', upgradeTower);
  panel.querySelector('.btn-sell').addEventListener('click', sellTower);
  panel.querySelectorAll('[data-target]').forEach(btn => {
    btn.addEventListener('click', () => setTargeting(btn.getAttribute('data-target')));
  });
}

function updateHUD() {
  const s = state;
  $('hudLives').textContent = s.modeConfig.noLose ? '∞' : s.lives;
  $('hudMoney').textContent = s.modeConfig.unlimitedMoney ? '∞' : Math.floor(s.money);
  $('hudWave').textContent = s.wave + (s.modeConfig.waveCap ? '/' + s.modeConfig.waveCap : '');
  $('hudScore').textContent = s.score.toLocaleString();
  $('hudTime').textContent = formatTime(s.elapsed);

  const btn = $('waveBtn');
  btn.disabled = s.isWaveActive || !s.running || s.paused || s.gameOver || s.victory;
  btn.classList.toggle('pulse', !btn.disabled && s.wave === 0);
  $('waveBtnText').textContent = s.isWaveActive ? t('hud.waveActive') : t('hud.nextWave');

  const total = s.waveTotal || 0;
  const progress = s.isWaveActive && total > 0
    ? Math.max(0, Math.min(1, 1 - (s.spawnQueue.length + s.enemies.length) / total))
    : (s.wave > 0 && !s.isWaveActive ? 1 : 0);
  $('waveFill').style.width = (progress * 100).toFixed(1) + '%';

  const speedSig = String(s.speed);
  if (speedSig !== lastHudSig) {
    document.querySelectorAll('.speed-btn').forEach(b => b.classList.toggle('active', b.textContent.indexOf(String(s.speed)) === 0));
    lastHudSig = speedSig;
  }
  renderShop();
  renderUpgrade();
  renderPharmaHud();
}

/* ---------------- HUD Pharma: resistenze e abilità ---------------- */

function renderPharmaHud() {
  const on = isPharma(state.modeConfig) && (currentScreen === 'game' || currentScreen === 'pause');
  const box = $('resistBox');
  const bar = $('abilityBar');
  box.classList.toggle('hidden', !on);
  bar.classList.toggle('hidden', !on);
  if (!on) return;

  const rsig = DRUG_CLASSES.map(c => Math.round(state.resist[c] * 100)).join(',') + getLang();
  if (rsig !== lastResistSig) {
    lastResistSig = rsig;
    box.innerHTML = '<div class="resist-title">' + t('resist.title') + '</div>' + DRUG_CLASSES.map(c => {
      const pct = Math.round(state.resist[c] * 100);
      return '<div class="resist-row' + (pct >= 35 ? ' hot' : '') + '" title="' + t('resist.hint') + '">' +
        '<span class="rname">' + DRUG_ICONS[c] + '<em>' + t('drug.' + c) + '</em></span>' +
        '<span class="rbar"><i style="width:' + Math.min(100, pct / 0.7) + '%;background:' + DRUG_COLORS[c] + '"></i></span>' +
        '<b>' + pct + '%</b></div>';
    }).join('');
  }

  const asig = ABILITY_ORDER.map(id => {
    const cd = state.abilities[id] ? state.abilities[id].cd : 0;
    return Math.ceil(cd / 250);
  }).join(',') + getLang();
  if (asig !== lastAbilitySig) {
    lastAbilitySig = asig;
    bar.innerHTML = ABILITY_ORDER.map(id => {
      const def = ABILITIES[id];
      const cd = state.abilities[id] ? state.abilities[id].cd : 0;
      const ready = cd <= 0;
      const frac = ready ? 1 : 1 - cd / def.cooldown;
      return '<button type="button" class="ability-btn' + (ready ? ' ready' : '') + '" data-ability="' + id + '"' +
        ' style="--tint:' + def.color + ';--p:' + (frac * 100).toFixed(0) + '%"' +
        ' title="' + t('ability.' + id + '.name') + ' — ' + t('ability.' + id + '.desc') + '"' +
        ' aria-label="' + t('ability.' + id + '.name') + '">' +
        spriteIcon(def.sprite, 'ability-sprite') +
        '<span class="akey">' + def.key.toUpperCase() + '</span>' +
        (ready ? '' : '<span class="acd">' + Math.ceil(cd / 1000) + '</span>') + '</button>';
    }).join('');
    bar.querySelectorAll('[data-ability]').forEach(b => {
      b.addEventListener('click', () => useAbility(b.getAttribute('data-ability')));
    });
  }
}

function renderGuide() {
  const box = $('pathogenGuide');
  if (!box) return;
  box.innerHTML = PHARMA_UNLOCKS.map(u => u.key).concat(['rx_boss_mdr', 'rx_boss_variant']).map(key => {
    const def = ENEMIES[key];
    return '<div class="guide-row">' + spriteIcon(def.sprite, 'guide-sprite') +
      '<div><b>' + t('enemy.' + key + '.name') + '</b> <em>' + t('kind.' + def.kind) + '</em><br>' +
      '<span>' + t('enemy.' + key + '.desc') + '</span></div></div>';
  }).join('');
}

/* ---------------- Schermate e messaggi ---------------- */

function showScreen(name) {
  currentScreen = name;
  const inPharma = isPharma(state.modeConfig) && (name === 'game' || name === 'pause');
  const note = $('pharmaNote');
  if (note) note.classList.toggle('hidden', !(inPharma || name === 'menu'));
  $('board').classList.toggle('is-pharma', inPharma);
  const overlays = {
    menu: 'menuOverlay', pause: 'pauseOverlay', gameover: 'endOverlay',
    victory: 'endOverlay', howto: 'howtoOverlay'
  };
  Object.values(overlays).forEach(id => $(id).classList.add('hidden'));
  const inGame = name === 'game' || name === 'pause';
  $('hud').style.opacity = inGame ? '1' : '.35';
  $('actionbar').style.opacity = inGame ? '1' : '.25';
  $('actionbar').style.pointerEvents = inGame ? '' : 'none';

  if (name === 'game') return;
  if (name === 'menu') {
    renderModes();
    renderRecords();
  }
  if (overlays[name]) $(overlays[name]).classList.remove('hidden');
}

function toast(text, kind) {
  const el = document.createElement('div');
  el.className = 'toast ' + (kind || '');
  el.textContent = text;
  el.dataset.id = String(++toastCounter);
  $('toasts').appendChild(el);
  setTimeout(() => el.remove(), 2300);
  const box = $('toasts');
  while (box.children.length > 4) box.removeChild(box.firstChild);
}

function showEnd(data) {
  $('endTitle').textContent = data.victory ? t('over.victory') : t('over.title');
  $('endIcon').textContent = data.victory ? '🏆' : '💀';
  const cap = MODES[data.mode] && MODES[data.mode].waveCap;
  $('endSub').textContent = data.victory
    ? (MODES[data.mode] && MODES[data.mode].theme === 'pharma' ? t('over.completeN', { n: cap }) : t('over.complete'))
    : t('over.defeat');
  $('newRecord').classList.toggle('hidden', !(data.isNewScore || data.isNewWave));
  $('endStats').innerHTML =
    '<div class="end-stat"><span>' + t('over.score') + '</span><b>' + data.score.toLocaleString() + '</b></div>' +
    '<div class="end-stat"><span>' + t('over.wave') + '</span><b>' + data.wave + '</b></div>' +
    '<div class="end-stat"><span>' + t('over.kills') + '</span><b>' + data.kills + '</b></div>' +
    '<div class="end-stat"><span>' + t('over.time') + '</span><b>' + formatTime(data.timeMs) + '</b></div>';
  $('retryBtn').setAttribute('data-mode', data.mode);
}

/* ---------------- Inizializzazione ---------------- */

export function initUI() {
  applyTranslations();
  renderSpeeds();
  showScreen('menu');

  $('langBtn').addEventListener('click', () => setLang(getLang() === 'it' ? 'en' : 'it'));
  $('soundBtn').addEventListener('click', () => {
    const on = toggleSound();
    $('soundBtn').textContent = on ? '🔊' : '🔇';
  });
  $('pauseBtn').addEventListener('click', () => togglePause());
  $('waveBtn').addEventListener('click', startNextWave);
  $('resumeBtn').addEventListener('click', () => togglePause(false));
  $('restartBtn').addEventListener('click', () => startGame(state.mode));
  $('pauseMenuBtn').addEventListener('click', abandonToMenu);
  $('retryBtn').addEventListener('click', e => startGame(e.currentTarget.getAttribute('data-mode')));
  $('endMenuBtn').addEventListener('click', abandonToMenu);
  $('howtoBtn').addEventListener('click', () => showScreen('howto'));
  if ($('topHowtoBtn')) $('topHowtoBtn').addEventListener('click', () => showScreen('howto'));
  $('howtoCloseBtn').addEventListener('click', () => showScreen(state.running ? (state.paused ? 'pause' : 'game') : 'menu'));

  $('installBtn').addEventListener('click', async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    try { await deferredPrompt.userChoice; } catch (e) { /* ignore */ }
    deferredPrompt = null;
    $('installBtn').classList.add('hidden');
  });
  $('updateBtn').addEventListener('click', () => {
    if (waitingWorker) waitingWorker.postMessage({ type: 'SKIP_WAITING' });
    $('updateBar').classList.add('hidden');
  });

  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferredPrompt = e;
    $('installBtn').classList.remove('hidden');
  });
  window.addEventListener('appinstalled', () => $('installBtn').classList.add('hidden'));

  function updateConnection() {
    $('offlineChip').classList.toggle('hidden', navigator.onLine !== false);
  }
  window.addEventListener('online', updateConnection);
  window.addEventListener('offline', updateConnection);
  updateConnection();

  onLangChange(applyTranslations);

  window.addEventListener('td:toast', e => toast(e.detail.text, e.detail.kind));
  window.addEventListener('td:screen', e => showScreen(e.detail.screen));
  window.addEventListener('td:end', e => showEnd(e.detail));
  window.addEventListener('td:selection', () => { lastShopSig = ''; lastUpgradeSig = ''; renderShop(true); renderUpgrade(true); });
  window.addEventListener('td:mutation', () => {
    if (!state.seenTips.mutation) { state.seenTips.mutation = true; toast(t('tip.mutation'), 'info'); }
  });
  window.addEventListener('td:ability', () => { lastAbilitySig = ''; });
  window.addEventListener('td:wave', () => {
    if (!isPharma(state.modeConfig)) return;
    const fresh = [];
    state.spawnQueue.forEach(key => {
      if (!state.seenTips['e_' + key] && fresh.indexOf(key) === -1) fresh.push(key);
    });
    fresh.slice(0, 2).forEach(key => {
      state.seenTips['e_' + key] = true;
      toast(t('msg.newEnemy', { name: t('enemy.' + key + '.name') }), 'info');
    });
  });
  window.addEventListener('td:sound', e => { $('soundBtn').textContent = e.detail.on ? '🔊' : '🔇'; });
  window.addEventListener('td:hud', () => { lastShopSig = ''; lastUpgradeSig = ''; renderShop(true); renderUpgrade(true); });
  window.addEventListener('td:sw-update', e => {
    waitingWorker = e.detail.worker;
    $('updateBar').classList.remove('hidden');
  });
}

export { updateHUD, applyTranslations };
