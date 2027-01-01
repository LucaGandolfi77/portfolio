/**
 * Ember Meridian — page glue: start screen, flight display, input and the main loop.
 * The command deck lives in panels.js, the small map in minimap.js.
 */
import { ALIENS, AMMO, DRONE_FORMATIONS, FACTIONS, MAPS, factionName, itemName, mapCode, rankForHonor, xpForLevel } from './data.js';
import { GameEngine, SAVE_KEY } from './engine.js';
import { getLang, setLang, t } from './i18n.js';
import { SpaceRenderer } from './renderer.js';
import { audio } from './audio.js';
import { musicState } from './music.js';
import { ACTIONS, isUnlocked, layoutActions, pinAction, unlockedBetween } from './actions.js';
import { icon, paintIcons } from './icons.js';
import { tx } from './campaign.js';
import { drawMinimap } from './minimap.js';
import { ammoNote, deckView, renderPanel, runCommand } from './panels.js';
import { SPEAKERS } from './story.js';
import { drawMenu, settleWindows, shutButton, tidyWindows, wireWindows } from './windows.js';
import { runSelfTests } from './test.js';

const LANG_KEY = 'darkorbit_reborn_lang_v1';
const MODE2D_KEY = 'darkorbit_reborn_2d_v1';
const BAR_KEY = 'ember_meridian_bar_v1';
const el = (id) => document.getElementById(id);

const engine = new GameEngine();
const renderer = new SpaceRenderer(el('glCanvas'), el('overlayCanvas'));

let chosenFaction = 'mmo';
let deck = deckView();
let paused = false;
let running = false;
let lastSave = 0;
let lastHud = 0;

const keys = new Set();
const joyVec = { x: 0, y: 0, active: false };
let boostHeld = false;

function formatCompact(n) {
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
  return Math.round(n).toLocaleString();
}

function applyI18n() {
  document.querySelectorAll('[data-i18n]').forEach((node) => {
    node.textContent = t(node.dataset.i18n);
  });
  document.querySelectorAll('[data-i18n-label]').forEach((node) => node.setAttribute('aria-label', t(node.dataset.i18nLabel)));
  document.querySelectorAll('[data-i18n-title]').forEach((node) => { node.title = t(node.dataset.i18nTitle); });
  document.documentElement.lang = getLang();
  el('btnOptions').title = `${t('options')} (P)`;
  if (engine.state) buildAmmoBar();
  drawMenu();
  syncOptions();
  if (!el('commandModal').classList.contains('hidden')) {
    renderDeck();
  }
}

/** Shows the current value of each option. */
function syncOptions() {
  const row = (btn, out, on, text) => {
    el(btn).classList.toggle('active', on);
    el(btn).setAttribute('aria-pressed', String(on));
    el(out).textContent = text ?? t(on ? 'on' : 'off');
  };
  row('btn2D', 'opt2D', renderer.mode2d, t(renderer.mode2d ? 'opt2D' : 'opt3D'));
  row('btnCine', 'optCine', !!renderer.cineCam);
  row('btnCombo', 'optCombo', !!engine.state?.rsbCombo);
  row('btnRetaliate', 'optRetaliate', !!engine.state?.autoRetaliate);
  row('btnAutoRkt', 'optAutoRkt', !!engine.state?.autoRocket);
  row('btnMusic', 'optMusic', audio.musicEnabled && !audio.muted);
  row('btnMute', 'optSound', !audio.muted);
  el('optLang').textContent = getLang() === 'it' ? 'Italiano' : 'English';
}

const optionsOpen = () => !el('optionsMenu').classList.contains('hidden');

function toggleOptions(open = !optionsOpen()) {
  const menu = el('optionsMenu');
  const btn = el('btnOptions');
  if (open === optionsOpen()) return;
  menu.classList.toggle('hidden', !open);
  btn.setAttribute('aria-expanded', String(open));
  if (open) {
    const r = btn.getBoundingClientRect();
    menu.style.top = `${Math.round(r.bottom + 10)}px`;
    menu.style.left = `${Math.round(Math.max(8, Math.min(innerWidth - menu.offsetWidth - 8, r.right - menu.offsetWidth)))}px`;
    keys.clear();
    syncOptions();
    el('btn2D').focus();
  } else if (menu.contains(document.activeElement)) {
    btn.focus();
  }
}

function toggleLang() {
  const next = getLang() === 'en' ? 'it' : 'en';
  setLang(next);
  try { localStorage.setItem(LANG_KEY, next); } catch {}
  applyI18n();
}

/** The player's own choice, else the site's, else the browser's. */
function restoreLang() {
  let lang = navigator.language?.slice(0, 2);
  try { lang = localStorage.getItem(LANG_KEY) || localStorage.getItem('site_lang') || lang; } catch {}
  setLang(lang);
  applyI18n();
}

function initStartScreen() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      el('resumeBox').classList.remove('hidden');
      el('newPilotForm').classList.add('hidden'); // one clear way on; a new pilot is a second choice
      el('newPilotWarn').classList.remove('hidden');
      el('resumeSummary').textContent = `${parsed.callsign} · ${factionName(parsed.faction)} · ${t('level')} ${parsed.level || 1} · ${itemName(parsed.shipId || 'phoenix')}`;
    }
  } catch {}

  el('factionGrid').addEventListener('click', (e) => {
    const btn = e.target.closest('.faction-btn');
    if (!btn) return;
    chosenFaction = btn.dataset.faction;
    document.querySelectorAll('.faction-btn').forEach((b) => b.classList.toggle('active', b === btn));
  });

  el('btnStartLang').onclick = toggleLang;
  el('btnNewPilot').onclick = () => {
    el('newPilotForm').classList.remove('hidden');
    el('btnNewPilot').classList.add('hidden');
    el('inputCallsign').focus();
  };

  el('btnLaunch').onclick = () => {
    const name = el('inputCallsign').value.trim() || 'VegaPilot';
    engine.createPilot(name, chosenFaction);
    engine.startCampaign(true);
    saveNow();
    enterGame();
  };

  el('btnResume').onclick = () => {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) engine.loadSerialized(raw);
      else engine.createPilot('VegaPilot', chosenFaction);
    } catch {
      engine.createPilot('VegaPilot', chosenFaction);
    }
    enterGame();
  };
}

function enterGame() {
  el('startScreen').classList.add('hidden');
  el('hud').classList.remove('hidden');
  buildAmmoBar();
  audio.startMusic();
  document.body.classList.add('in-game');
  barLevel = 0;
  layoutBar();
  renderer.resize();
  running = true;
  updateHUD();
  settleWindows();
}

// --- Action bar: a short row that grows with the pilot, plus a tray for the rest ---

let barLevel = 0;
let barMain;
try { barMain = JSON.parse(localStorage.getItem(BAR_KEY)) || undefined; } catch {}
if (!Array.isArray(barMain)) barMain = undefined;

const RUN = {
  rocket: () => engine.fireRocket(),
  volley: () => engine.fireHellstorm(),
  repair: () => engine.useRepairBot(),
  ability: () => engine.useShipAbility(),
  shield: () => engine.useInstantShield(),
  home: () => engine.startHomeJump(),
  orbit: () => engine.toggleAutoOrbit(),
  emp: () => engine.fireEmp(),
  mine: () => engine.dropMine('acm01'),
  nova: () => engine.useNovaBurst(),
  cloak: () => engine.useCloak(),
  squad: () => engine.toggleGroup(),
};
const actionName = (id) => (id === 'ability' && engine.state && engine.getShipDef().activeName) || t(`act_${id}`);

/** Buttons and keys both pass here, so a locked action behaves the same either way. */
function runAction(id) {
  const s = engine.state;
  if (!s) return;
  if (!isUnlocked(id, s.level)) {
    engine.toast(t('actLocked', { name: actionName(id), n: ACTIONS.find((a) => a.id === id).level }));
    return;
  }
  RUN[id]?.();
}

function layoutBar() {
  const s = engine.state;
  if (barLevel && s.level > barLevel) {
    const fresh = unlockedBetween(barLevel, s.level);
    const touch = document.body.classList.contains('touch');
    if (fresh.length) engine.toast(t('actUnlocked', { name: fresh.map((a) => actionName(a.id) + (touch ? '' : ` [${a.key}]`)).join(', ') }));
    for (const a of fresh) {
      el(a.btn).classList.add('fresh');
      setTimeout(() => el(a.btn).classList.remove('fresh'), 9000);
    }
  }
  barLevel = s.level;
  const { row, tray } = layoutActions(s.level, barMain);
  for (const a of ACTIONS) el(a.btn).classList.toggle('hidden', !isUnlocked(a.id, s.level));
  for (const [ids, host] of [[row, 'actionMain'], [tray, 'actionTrayRow']]) {
    for (const id of ids) el(host).append(el(ACTIONS.find((a) => a.id === id).btn));
  }
  el('btnMore').classList.toggle('hidden', !tray.length);
  if (!tray.length) toggleTray(false);
}

let pinning = false;
function setPinning(on) {
  pinning = on;
  el('btnPin').classList.toggle('active', on);
  el('btnPin').setAttribute('aria-pressed', String(on));
}
function toggleTray(open = el('actionTray').classList.contains('hidden')) {
  el('actionTray').classList.toggle('hidden', !open);
  el('btnMore').setAttribute('aria-expanded', String(open));
  if (!open) setPinning(false);
}

function pressAction(id, btn) {
  if (!pinning || !el('actionTrayRow').contains(btn)) { runAction(id); return; }
  barMain = pinAction(id, engine.state.level, barMain);
  try { localStorage.setItem(BAR_KEY, JSON.stringify(barMain)); } catch {}
  setPinning(false);
  layoutBar();
}

/** One key, one command. Actions of the bar go through runAction, which knows their level. */
const KEYS = {
  Space: () => runAction('rocket'), KeyB: () => runAction('volley'), KeyR: () => runAction('repair'), KeyT: () => runAction('ability'),
  Digit7: () => runAction('shield'), Digit8: () => runAction('nova'), Digit9: () => runAction('emp'), KeyX: () => runAction('emp'),
  Digit0: () => runAction('mine'), KeyG: () => runAction('mine'), KeyQ: () => runAction('cloak'), KeyO: () => runAction('orbit'),
  KeyN: () => runAction('squad'), KeyL: () => runAction('home'),
  ControlLeft: () => engine.quickAttack(), ControlRight: () => engine.quickAttack(),
  KeyF: () => { engine.state.autoFire = !engine.state.autoFire; },
  KeyE: () => engine.tryJumpPortal(), KeyJ: () => engine.tryJumpPortal(),
  KeyC: () => engine.switchConfig(engine.state.activeConfig === 1 ? 2 : 1),
  KeyV: () => el('btnForm').click(), KeyY: () => el('btnCombo').click(), KeyU: () => el('btnAutoRkt').click(), KeyK: () => el('btnCine').click(),
  KeyM: () => openDeck('starmap'), KeyH: () => openDeck('hangar'),
};
AMMO.forEach((a, i) => { KEYS[`Digit${i + 1}`] = () => engine.selectAmmo(a.id); });
/** Held down, these go on by themselves. */
const HOLD_KEYS = new Set(['Space', 'KeyB', 'KeyR', 'KeyT', 'KeyE', 'KeyJ', 'Digit7', 'Digit8', 'Digit9', 'KeyX', 'Digit0', 'KeyG', 'KeyQ']);

/** Touch controls appear with the first finger and leave when a mouse takes over. */
function setTouchMode(on) { document.body.classList.toggle('touch', on); }

function saveNow() {
  try {
    const json = engine.serialize();
    if (json) localStorage.setItem(SAVE_KEY, json);
  } catch {}
}

function buildAmmoBar() {
  const bar = el('ammoBar');
  bar.innerHTML = '';
  AMMO.forEach((a, idx) => {
    const btn = document.createElement('button');
    btn.className = 'ammo-btn';
    btn.dataset.ammo = a.id;
    btn.style.setProperty('--ammo', a.color);
    btn.setAttribute('aria-label', a.name);
    btn.innerHTML = `<kbd>${idx + 1}</kbd>${icon('bolt')}<span>${a.name}</span><small id="ammo_${a.id}">0</small>`;
    btn.title = `[${idx + 1}] ${a.name}: ${ammoNote(a)}`;
    btn.onclick = () => engine.selectAmmo(a.id);
    bar.appendChild(btn);
  });
}

let arrived = null;
let arrivalTimer = 0;
/** The name of the sector, large and short-lived, when you get there. */
function announce(m, s) {
  arrived = s.mapId;
  const zone = m.hasSafeZone ? 'zoneSafe' : m.palladiumField ? 'zoneHalcite' : m.isGate || m.isJackpot ? '' : 'zonePvp';
  const box = el('arrival');
  box.innerHTML = `${zone ? `<small>${t(zone)}</small>` : ''}<strong>${m.isGate || m.isJackpot ? m.name : t('sectorBig', { map: mapCode(s.mapId) })}</strong>`;
  box.classList.add('on');
  clearTimeout(arrivalTimer);
  arrivalTimer = setTimeout(() => box.classList.remove('on'), 3800);
}

const htmlCache = new Map();
/** Writes innerHTML only when it changed, so the browser does not re-layout every frame. */
function setHtml(id, html) {
  if (htmlCache.get(id) === html) return;
  htmlCache.set(id, html);
  el(id).innerHTML = html;
}

function updateHUD() {
  const s = engine.state;
  if (!s) return;
  const st = engine.getComputedStats();
  const p = s.player;
  const m = MAPS[s.mapId];

  el('hudLevel').textContent = `${t('level')} ${s.level}`;
  el('hudImmortal').classList.toggle('hidden', !s.immortalMode);
  el('hudPeace').classList.toggle('hidden', !p.inPeaceZone);
  el('hudAutoRep').classList.toggle('hidden', !p.autoRepairing);
  el('hudPilot').textContent = `[${factionName(s.faction)}] ${s.callsign}`;
  el('hudWanted').textContent = s.wanted > 0 ? '★'.repeat(s.wanted) : '';
  const rk = rankForHonor(s.honor);
  el('hudRank').textContent = getLang() === 'it' ? rk.it : rk.en;

  el('barHp').style.width = `${Math.max(0, Math.min(100, (p.hp / Math.max(1, st.maxHp)) * 100))}%`;
  el('valHp').textContent = formatCompact(p.hp);
  el('barShd').style.width = `${Math.max(0, Math.min(100, (p.shield / Math.max(1, st.maxShield)) * 100))}%`;
  el('valShd').textContent = formatCompact(p.shield);
  el('barEng').style.width = `${Math.max(0, Math.min(100, (p.energy / p.maxEnergy) * 100))}%`;
  el('valEng').textContent = Math.round(p.energy);

  el('valCredits').textContent = formatCompact(s.credits);
  el('valLumen').textContent = formatCompact(s.uridium);
  const enHud = el('valEnergyHud');
  if (enHud) enHud.textContent = `${s.extraEnergy ?? 0}`;
  el('hudMapName').textContent = m.name;
  el('hudShip').textContent = engine.getShipDef().name;
  el('userName').textContent = `[${factionName(s.faction)}] ${s.callsign}`;
  const fact = (ico, name, value, cls = '') => `<span class="${cls}" title="${name}">${icon(ico)}<span class="sr">${name}</span><b>${value}</b></span>`;
  setHtml('userGrid', fact('coin', t('credits'), formatCompact(s.credits), 'cur-cr') + fact('upgrade', t('level'), `${s.level} · ${Math.min(99, Math.floor((s.xp / xpForLevel(s.level)) * 100))}%`)
    + fact('lumen', 'Lumen', formatCompact(s.uridium), 'cur-lum') + fact('ability', t('honor'), formatCompact(s.honor))
    + fact('charge', t('charge'), s.extraEnergy ?? 0, 'cur-en') + fact('pilot', t('rankLabel'), getLang() === 'it' ? rk.it : rk.en));
  if (arrived !== s.mapId) announce(m, s);

  const ratio = engine.getReserveShieldRatio();
  const reserve = Math.round(ratio * 100);
  setHtml('btnCfg', `${t('config')} ${s.activeConfig}${ratio === null ? '' : ` <small class="reserve${reserve < 35 ? ' low' : ''}">${s.activeConfig === 1 ? 2 : 1}: ${reserve}%</small>`}`);
  if (s.level !== barLevel) layoutBar();
  el('btnCfg').classList.toggle('hidden', s.level < 2);
  el('btnForm').classList.toggle('hidden', s.ownedFormations.length < 2);
  el('btnForm').textContent = `❖ ${(getLang() === 'it' ? DRONE_FORMATIONS[s.droneFormation].nameIt : DRONE_FORMATIONS[s.droneFormation].nameEn)}`;
  el('btnAuto').classList.toggle('active', s.autopilot);
  el('btnOrbit').classList.toggle('active', s.autoOrbit);
  el('btnSquad').classList.toggle('active', s.groupIds.length > 0);
  el('btnHome').classList.toggle('active', s.jumpIsHome && s.jumpTimer > 0);
  updateOps(s);
  el('btnQuickAttack').classList.toggle('active', !!(s.autoFire && s.targetId));

  // Target Inspector (supports Dreadnought, Leviathan, aliens, rival pilots)
  const dn = s.dreadnought?.alive ? s.dreadnought : null;
  const lv = s.leviathan?.alive ? s.leviathan : null;
  const tgt = (dn ? dn.nodes.find((n) => n.alive && n.id === s.targetId) : null)
    || (dn && s.targetId === dn.id ? dn : null)
    || (lv ? lv.segments.find((sg) => sg.alive && sg.id === s.targetId) : null)
    || (lv && s.targetId === lv.id ? lv : null)
    || s.aliens.find((a) => a.id === s.targetId)
    || s.pilots.find((pl) => pl.id === s.targetId);
  const ti = el('targetInspector');
  if (tgt) {
    ti.classList.remove('hidden');
    el('tgtName').textContent = tgt.isPilot ? tgt.callsign : tgt.name;
    el('tgtTag').textContent = tgt.id?.startsWith('dread_node')
      ? t('tagGenerator')
      : tgt.id === 'dread_core'
        ? `${t('bossPhase', { n: dn.bossPhase || 1 })}/3`
        : tgt.id?.startsWith('lev_seg')
          ? t('tagSegment')
          : tgt.id === 'lev_head'
            ? `${t('bossPhase', { n: lv.bossPhase || 1 })}/3`
            : tgt.isPilot
              ? `${tgt.isPro ? '★ PRO · ' : ''}${itemName(tgt.shipId)} · ${itemName(tgt.activeAmmo || 'mcb25')}`
              : tgt.isBoss || ALIENS[tgt.typeId]?.isBoss ? `BOSS · ${t('bossPhase', { n: tgt.bossPhase || 1 })}/3` : t('tagAlien');
    el('tgtHpBar').style.width = `${Math.max(0, Math.min(100, (tgt.hp / Math.max(1, tgt.maxHp)) * 100))}%`;
    el('tgtHpVal').textContent = formatCompact(tgt.hp);
    el('tgtShdBar').style.width = `${(tgt.maxShield || 0) > 0 ? Math.max(0, Math.min(100, (tgt.shield / tgt.maxShield) * 100)) : 0}%`;
    el('tgtShdVal').textContent = formatCompact(tgt.shield || 0);
  } else {
    ti.classList.add('hidden');
  }

  AMMO.forEach((a) => {
    const cnt = el(`ammo_${a.id}`);
    if (cnt) {
      const text = (a.id === 'rsb75' && s.rsbCd > 0)
        ? `${s.rsbCd.toFixed(1)}s`
        : `${a.leech ? '' : `<i>×${a.mult}</i>`}${formatCompact(s.ammo[a.id] || 0)}`;
      if (cnt.innerHTML !== text) cnt.innerHTML = text;
    }
  });
  document.querySelectorAll('.ammo-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.ammo === s.ammoId);
    b.classList.toggle('hidden', !(s.ammo[b.dataset.ammo] > 0) && b.dataset.ammo !== s.ammoId);
  });

  el('valRockets').textContent = s.rockets[s.rocketId] || 0;
  el('valHst').textContent = `${s.launcherLoaded}/${s.launcherMax}`;
  el('btnHellstorm').classList.toggle('active', s.launcherLoaded >= s.launcherMax);
  el('valShieldCd').textContent = s.shieldCd > 0 ? `${Math.ceil(s.shieldCd)}s` : '';
  el('valBombCd').textContent = s.bombCd > 0 ? `${Math.ceil(s.bombCd)}s` : '';
  el('valEmpCd').textContent = s.empCd > 0 ? `${Math.ceil(s.empCd)}s` : '';
  el('valMineCd').textContent = s.mineCd > 0 ? `${Math.ceil(s.mineCd)}s` : '';
  el('valCloakCd').textContent = s.cloakCd > 0 ? `${Math.ceil(s.cloakCd)}s` : '';
  el('valRepairCd').textContent = s.repairCd > 0 ? `${Math.ceil(s.repairCd)}s` : '';
  el('valAbilityCd').textContent = s.abilityCd > 0 ? `${Math.ceil(s.abilityCd)}s` : '';

  const wb = el('warpBanner');
  if (s.jumpTimer > 0 && s.jumpTarget) {
    wb.classList.remove('hidden');
    const destName = MAPS[s.jumpTarget]?.name || s.jumpTarget;
    wb.textContent = t('warping', { map: destName, n: s.jumpTimer.toFixed(1) });
  } else {
    wb.classList.add('hidden');
  }

  const bb = el('beaconBar');
  if (s.beacons && s.beacons.length > 0 && s.event?.type !== 'jackpot') {
    bb.classList.remove('hidden');
    const pills = s.beacons.map((b) => {
      const col = b.owner ? (FACTIONS[b.owner]?.color || '#38bdf8') : '#94a3b8';
      return `<span style="color:${col}">🚩 ${b.owner ? factionName(b.owner) : '—'} ${Math.round(b.progress)}%</span>`;
    }).join('');
    const bonusTag = s.beaconController
      ? `<span class="badge" style="color:${FACTIONS[s.beaconController]?.color || '#facc15'}">${factionName(s.beaconController)} +25%</span>`
      : `<span class="muted">${t('contested')}</span>`;
    bb.innerHTML = `${pills} ${bonusTag}`;
  } else {
    bb.classList.add('hidden');
  }

  const sb = el('streakBanner');
  if (s.streakBanner) {
    sb.classList.remove('hidden');
    sb.innerHTML = `<strong style="color:${s.streakBanner.color}">${s.streakBanner.title}</strong><small>${s.streakBanner.sub}</small>`;
  } else {
    sb.classList.add('hidden');
  }

  el('bhWarning').classList.toggle('hidden', !s.blackHoleWarn);
  el('radWarning').classList.toggle('hidden', !s.inRadiation);
  const pp = el('portalPrompt');
  if (s.nearbyPortal && s.jumpTimer <= 0) {
    pp.classList.remove('hidden');
    pp.textContent = t('portalJump', { map: s.nearbyPortal.label }) + (document.body.classList.contains('touch') ? '' : ' [E]');
  } else {
    pp.classList.add('hidden');
  }
  el('deathModal').classList.toggle('hidden', p.alive);

  setHtml('toastStack', engine.toasts.slice(-3).map((x) => `<div class="toast-item">${x.msg}</div>`).join(''));
  setHtml('commsLog', `<div class="win-title"><span class="win-name">${icon('log')}<b>${t('log')}</b></span></div>${s.logs.slice(0, 4).map((l) => `<div style="color:${l.color}">${l.msg}</div>`).join('')}${shutButton('log')}`);

  el('hudCoords').textContent = `${mapCode(s.mapId)}  ${String(Math.round(p.x / 10)).padStart(3, '0')}/${String(Math.round(p.y / 10)).padStart(3, '0')}`;
  const jpBar = el('jackpotBar');
  if (s.event?.type === 'jackpot') {
    const counts = { mmo: 0, eic: 0, vru: 0 };
    if (p.alive) counts[s.faction]++;
    for (const pl of s.pilots) counts[pl.faction] = (counts[pl.faction] || 0) + 1;
    jpBar.classList.remove('hidden');
    jpBar.innerHTML = `
      <span style="color:#ef4444">KHF ${counts.mmo}</span>
      <span style="color:#38bdf8">TDL ${counts.eic}</span>
      <span style="color:#22c55e">VDA ${counts.vru}</span>
      <span class="badge">${t(s.event.ffa ? 'allVsAll' : 'factionWar')}</span>
      <span style="color:#fb7185">${t('storm')} ${Math.round((s.event.zone?.r || 0) / 10)}</span>
    `;
  } else {
    jpBar.classList.add('hidden');
  }
  drawMinimap(el('minimap'), engine);
}

const COOLDOWNS = [
  ['btnShield', 'shieldCd'], ['btnBomb', 'bombCd'], ['btnEmp', 'empCd'], ['btnMine', 'mineCd'],
  ['btnCloak', 'cloakCd'], ['btnRepair', 'repairCd'], ['btnAbility', 'abilityCd'], ['btnRocket', 'rocketCd'],
];
const cdPeak = {};

/** Story card and radio: what to do now, and who is asking. */
function updateStory(s, esc) {
  const info = engine.missionInfo();
  const here = MAPS[s.mapId];
  const show = !!info && !here.isGate && !here.isJackpot;
  const wasGuide = document.body.classList.contains('in-guide');
  document.body.classList.toggle('in-guide', show && info.guide);
  if (wasGuide && !(info?.guide)) engine.toast(t(document.body.classList.contains('touch') ? 'ammoIntroTouch' : 'ammoIntro'));
  document.body.classList.toggle('in-story', show);
  el('missionCard').classList.toggle('hidden', !show);
  if (show) {
    const touch = document.body.classList.contains('touch');
    const live = info.phase === 'live';
    const text = info.locked ? t('needLevel', { n: info.locked })
      : info.phase === 'wait' ? t('retrying')
        : info.waiting && live ? t('convoyWaits')
          : tx((touch && info.step.touch) || info.step.goalText);
    const pct = info.wardHp !== null;
    const progress = !live || !info.goal ? '' : info.goal === 100 ? `${info.count}%` : info.goal > 1 ? `${Math.min(info.count, info.goal)}/${info.goal}` : '';
    const label = info.guide ? t('lesson', { n: s.campaign.step + 1, total: engine.currentChapter().steps.length }) : t('chapter', { n: info.number, total: info.total });
    const far = !info.locked && s.mission.mark && info.step.type !== 'act' && !(live && info.here) && s.gpsDest !== info.map;
    setHtml('missionCard', `<div class="ops-row"><small>${label}</small><span>${progress}</span></div>
      <strong class="mission-title">${icon('flag')} ${esc(info.title)}</strong>
      <p class="mission-text">${esc(text)}</p>
      ${pct && live ? `<div class="ops-row"><span>${esc(info.wardName)}</span><i class="mini-bar ward${info.wardHp < 0.35 ? ' low' : ''}"><b style="width:${Math.round(info.wardHp * 100)}%"></b></i></div>` : ''}
      ${far ? `<button class="mini-btn accent" data-cmd="mission">${icon('compass')} ${info.here ? t('goThere') : mapCode(info.map)}</button>` : ''}
      ${info.guide ? `<button class="mini-btn" data-cmd="skipGuide">${t('skipGuide')}</button>` : ''}${shutButton('story')}`);
  }
  const r = s.radio;
  el('radioCard').classList.toggle('hidden', !r);
  document.body.classList.toggle('on-air', !!r);
  if (r) {
    const who = SPEAKERS[r.who];
    setHtml('radioCard', `<span class="radio-face" style="color:${FACTIONS[r.who].color}">${icon('radio')}</span><div><strong style="color:${FACTIONS[r.who].color}">${who.name}</strong> <small>${tx(who.role)}</small><p>${esc(tx(r.text))}</p></div>`);
  }
}

/** Bounty, squad, radar, navigator, live event, kill feed and cooldown sweeps. */
function updateOps(s) {
  const esc = (x) => String(x).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const colorOf = (f) => FACTIONS[f]?.color || '#94a3b8';
  const pct = (v, max) => Math.round(Math.max(0, Math.min(100, (v / Math.max(1, max)) * 100)));

  updateStory(s, esc);
  const b = s.activeBounty;
  const done = b.progress >= b.goal;
  el('bountyCard').classList.toggle('ready', done);
  setHtml('bountyCard', `<div class="ops-row"><strong>${icon('bounty')} ${t('bounty')} #${b.chain}</strong><span>${b.progress}/${b.goal}</span></div>
    <div class="ops-row"><span>${t(`bounty_${b.kind}`)}</span>${done
      ? `<button class="mini-btn accent" data-cmd="claim">${t('claim')}</button>`
      : s.mapId === b.hint || s.gpsDest === b.hint ? '' : `<button class="mini-btn" data-cmd="gps" data-arg="${b.hint}">${icon('compass')} ${mapCode(b.hint)}</button>`}</div>${shutButton('bounty')}`);

  const mates = engine.getGroupMembers();
  if (s.groupIds.length !== mates.length) s.groupIds = mates.map((x) => x.id);
  el('squadCard').classList.toggle('hidden', !mates.length);
  setHtml('squadCard', `<div class="ops-row"><strong>${icon('squad')} ${t('act_squad')}</strong></div>${mates.map((x) => `<div class="ops-row"><span>👥 ${esc(x.baseName)}</span><i class="mini-bar"><b style="width:${pct(x.hp, x.maxHp)}%"></b><b class="shd" style="width:${pct(x.shield, x.maxShield)}%"></b></i></div>`).join('')}${shutButton('squad')}`);

  const near = engine.getNearbyTargets(6, 1100);
  el('radarCount').textContent = near.length;
  setHtml('radarList', near.length
    ? near.map((x) => `<button class="radar-row ${x.kind}${x.id === s.targetId ? ' active' : ''}" data-cmd="lock" data-arg="${x.id}"><span>${esc(x.name)}</span><i class="mini-bar"><b style="width:${pct(x.hp, x.maxHp)}%"></b></i><em>${Math.round(x.d / 10)}</em></button>`).join('')
    : `<p class="muted">${t('radarClear')}</p>`);

  el('gpsBar').classList.toggle('hidden', !s.gpsDest);
  if (s.gpsDest) setHtml('gpsBar', `<span>${icon('compass')} ${s.gpsRoute.map(mapCode).join(' › ')}</span><button class="mini-btn" data-cmd="gpsOff">${t('cancel')}</button>`);
  const here = MAPS[s.mapId];
  const ev = here.isGate || here.isJackpot ? null : s.liveEvent;
  el('liveBar').classList.toggle('hidden', !ev);
  if (ev) setHtml('liveBar', `<span>${ev.icon} ${t(`live_${ev.id}`)} · ${mapCode(ev.mapId)} · ×${ev.rewardMult} · ${Math.max(0, Math.ceil(ev.timeLeft))}s</span><button class="mini-btn accent" data-cmd="join">${t(s.mapId === ev.mapId ? 'goHere' : 'join')}</button>`);

  const c = engine.getSectorFactionCounts();
  setHtml('factionCounts', Object.keys(c).map((f) => `<span style="color:${colorOf(f)}">${factionName(f)} ${c[f]}</span>`).join(''));
  setHtml('killFeed', s.killFeed.map((k) => `<div><b style="color:${colorOf(k.killerFaction)}">${esc(k.killer)}</b> ${k.weapon} <b style="color:${colorOf(k.victimFaction)}">${esc(k.victim)}</b></div>`).join(''));

  for (const [id, key] of COOLDOWNS) {
    const v = s[key] || 0;
    cdPeak[key] = v > 0 ? Math.max(cdPeak[key] || 0, v) : 0;
    el(id).style.setProperty('--cd', v > 0 ? `${Math.round((v / cdPeak[key]) * 360)}deg` : '0deg');
  }
}

// --- Command deck ---

const deckOpen = () => !el('commandModal').classList.contains('hidden');

function openDeck(tab = 'hangar', section = '') {
  if (section) deck.section[tab] = section;
  toggleOptions(false);
  deck.sector = null;
  paused = true;
  keys.clear(); // a key held while opening must not steer after closing
  el('commandModal').classList.remove('hidden');
  showTab(tab);
  el('btnCloseModal').focus();
}

function closeDeck() {
  paused = false;
  el('commandModal').classList.add('hidden');
}

function showTab(tab) {
  deck.tab = tab;
  deck.sure = false;
  for (const b of document.querySelectorAll('.tab-btn')) {
    b.classList.toggle('active', b.dataset.tab === tab);
    b.setAttribute('aria-current', b.dataset.tab === tab ? 'page' : 'false');
  }
  renderDeck('', true);
}

/** Redraws the open panel. `fresh` starts from the top; otherwise scroll and focus stay put. */
function renderDeck(note = '', fresh = false) {
  const s = engine.state;
  const body = el('modalBody');
  const map = body.querySelector('.starmap-svg-wrap')?.scrollLeft;
  const focused = body.contains(document.activeElement) ? document.activeElement.dataset.do : null;
  el('modalWallet').innerHTML = `${icon('coin')} ${formatCompact(s.credits)} ${icon('lumen')} ${formatCompact(s.uridium)}`;
  el('modalTitle').textContent = t(`tab_${deck.tab}`);
  el('modalSub').textContent = t(`sub_${deck.tab}`);
  el('modalNote').textContent = note;
  body.innerHTML = renderPanel(engine, deck);
  if (fresh) body.scrollTop = 0;
  if (focused) body.querySelector(`[data-do="${CSS.escape(focused)}"]`)?.focus({ preventScroll: true });
  const wrap = body.querySelector('.starmap-svg-wrap');
  if (wrap) {
    const here = wrap.querySelector(`[data-sector="${s.mapId}"] .node-core`);
    const scale = wrap.scrollWidth / 840;
    wrap.scrollLeft = map ?? (here ? here.getAttribute('cx') * scale - wrap.clientWidth / 2 : 0);
  }
  const host = el('turntableHost');
  if (host) {
    host.appendChild(renderer.getTurntableCanvas());
    renderer.renderTurntable(s, performance.now() / 1000);
  }
}

/** The few commands that need the browser: clipboard, prompt, storage. */
const SYS = {
  export: () => { navigator.clipboard?.writeText(engine.serialize() || '').catch(() => {}); return t('saveCopied'); },
  import: () => {
    const text = prompt(t('savePaste'));
    if (!text) return '';
    try { engine.loadSerialized(text); return ''; } catch { return t('saveBad'); }
  },
  redeem: () => {
    const res = engine.redeemCode(el('redeemInput').value);
    return res.ok ? engine.toasts.at(-1)?.msg : t(res.reason === 'used' ? 'codeUsed' : 'codeBad');
  },
  reset: () => {
    if (deck.sure) { localStorage.removeItem(SAVE_KEY); location.reload(); return null; }
    deck.sure = true;
    return '';
  },
  test: () => { closeDeck(); showTestReport(); return null; },
};

function pressDeck(command) {
  if (command.startsWith('sys:')) {
    const note = SYS[command.slice(4)]();
    if (note === null) return;
    saveNow();
    renderDeck(note);
    return;
  }
  const { close, note } = runCommand(engine, deck, command);
  audio.handleEvents(engine.drainEvents());
  saveNow();
  if (close) closeDeck();
  else renderDeck(note, command.startsWith('section:'));
}

function wireEvents() {
  window.addEventListener('resize', () => renderer.resize());

  wireWindows(openDeck);
  el('btnTidy').onclick = () => { tidyWindows(); toggleOptions(false); };
  el('btnCfg').onclick = () => engine.switchConfig(engine.state.activeConfig === 1 ? 2 : 1);
  el('btnForm').onclick = () => {
    const owned = engine.state.ownedFormations;
    const idx = owned.indexOf(engine.state.droneFormation);
    engine.buyFormation(owned[(idx + 1) % owned.length]);
  };
  el('btnAuto').onclick = () => { engine.state.autopilot = !engine.state.autopilot; };
  el('btn2D').onclick = () => {
    const next = !renderer.mode2d;
    renderer.setMode2D(next);
    el('overlayCanvas').style.pointerEvents = next ? 'auto' : 'none';
    try { localStorage.setItem(MODE2D_KEY, next ? '1' : '0'); } catch {}
    syncOptions();
  };
  el('btnCine').onclick = () => { renderer.cineCam = !renderer.cineCam; syncOptions(); };
  el('btnCombo').onclick = () => { engine.toggleRsbCombo(); syncOptions(); };
  el('btnRetaliate').onclick = () => { engine.toggleAutoRetaliate(); syncOptions(); };
  el('btnRadar').onclick = () => {
    const open = el('radarCard').classList.toggle('closed') === false;
    el('btnRadar').setAttribute('aria-expanded', String(open));
  };
  // Panels redraw often, so presses are caught on the way down, not as full clicks
  const command = (e) => {
    const b = e.target.closest('[data-cmd]');
    if (!b || (e.type === 'click' && e.detail > 0)) return; // detail 0 = keyboard
    e.preventDefault();
    const { cmd, arg } = b.dataset;
    if (cmd === 'claim') { engine.claimActiveBounty(); saveNow(); }
    if (cmd === 'mission') engine.goToMission();
    if (cmd === 'skipGuide') { engine.skipGuide(); saveNow(); }
    if (cmd === 'gps') engine.setGpsDestination(arg);
    if (cmd === 'gpsOff') engine.cancelGps();
    if (cmd === 'join') engine.joinLiveEvent();
    if (cmd === 'lock') { engine.state.targetId = arg; engine.state.autoFire = true; }
  };
  for (const id of ['opsPanel', 'noticeStack']) {
    el(id).addEventListener('pointerdown', command);
    el(id).addEventListener('click', command);
  }
  el('btnStarMap').onclick = () => openDeck('starmap');
  el('btnLang').onclick = toggleLang;
  el('btnMusic').onclick = () => {
    audio.setMusicEnabled(!audio.musicEnabled);
    syncOptions();
  };
  el('btnMute').onclick = () => {
    audio.setMuted(!audio.muted);
    syncOptions();
  };
  el('btnOptions').onclick = () => toggleOptions();
  // A tap outside only closes the menu: it must not also steer the ship
  window.addEventListener('pointerdown', (e) => {
    if (!optionsOpen() || el('optionsMenu').contains(e.target) || el('btnOptions').contains(e.target)) return;
    toggleOptions(false);
    if (e.target.tagName === 'CANVAS') e.stopPropagation();
  }, true);
  window.addEventListener('resize', () => toggleOptions(false));
  el('btnCommand').onclick = () => openDeck('hangar');
  el('btnCloseModal').onclick = closeDeck;
  el('modalTabs').addEventListener('click', (e) => {
    const tab = e.target.closest('.tab-btn')?.dataset.tab;
    if (tab) showTab(tab);
  });
  el('modalBody').addEventListener('click', (e) => {
    const b = e.target.closest('[data-do]');
    if (b && !b.disabled) pressDeck(b.dataset.do);
  });
  // Map sectors are drawn, not buttons: the keyboard needs a hand
  el('modalBody').addEventListener('keydown', (e) => {
    const node = e.target.closest?.('.starmap-node');
    if (!node || (e.code !== 'Enter' && e.code !== 'Space')) return;
    e.preventDefault();
    pressDeck(node.dataset.do);
  });

  el('btnQuickAttack').onclick = () => engine.quickAttack();
  el('btnAutoRkt').onclick = () => { engine.toggleAutoRocket(); syncOptions(); };
  for (const a of ACTIONS) if (RUN[a.id]) el(a.btn).onclick = (e) => pressAction(a.id, e.currentTarget);
  el('btnMore').onclick = () => toggleTray();
  el('btnPin').onclick = () => setPinning(!pinning);
  el('btnExit').onclick = () => { saveNow(); location.href = '../../index.html'; };
  setTouchMode(matchMedia('(pointer: coarse)').matches);
  window.addEventListener('pointerdown', (e) => {
    if (e.pointerType) setTouchMode(e.pointerType !== 'mouse');
  }, true);
  el('portalPrompt').onclick = () => engine.tryJumpPortal();
  el('btnRespawn').onclick = () => engine.respawnPlayer();

  el('btnBoost').addEventListener('pointerdown', () => { boostHeld = true; });
  window.addEventListener('pointerup', () => { boostHeld = false; });

  // Wheel and two-finger zoom
  const touches = new Map();
  let pinch = 0;
  const spread = () => { const [a, b] = [...touches.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  for (const id of ['glCanvas', 'overlayCanvas']) {
    const cv = el(id);
    cv.style.touchAction = 'none';
    cv.addEventListener('wheel', (e) => {
      e.preventDefault();
      renderer.setZoom(renderer.userZoom * Math.exp(-e.deltaY * 0.0012));
    }, { passive: false });
    cv.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch') return;
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      pinch = touches.size === 2 ? spread() : 0;
    });
  }
  window.addEventListener('pointermove', (e) => {
    if (!touches.has(e.pointerId)) return;
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.size !== 2 || !pinch) return;
    const now = spread();
    renderer.setZoom(renderer.userZoom * (now / pinch));
    pinch = now;
  });
  for (const type of ['pointerup', 'pointercancel']) {
    window.addEventListener(type, (e) => { touches.delete(e.pointerId); pinch = 0; });
  }

  const handleCanvasPointer = (e) => {
    if (!running || paused || !engine.state) return;
    const wp = renderer.screenToWorld(e.clientX, e.clientY);
    if (!wp) return;
    const s = engine.state;
    if (s.dreadnought?.alive) {
      const hitNode = s.dreadnought.nodes.find((n) => n.alive && Math.hypot(n.x - wp.x, n.y - wp.y) < 58);
      if (hitNode) {
        s.targetId = hitNode.id;
        s.autoFire = true;
        return;
      }
      if (Math.hypot(s.dreadnought.x - wp.x, s.dreadnought.y - wp.y) < 130) {
        s.targetId = s.dreadnought.id;
        s.autoFire = true;
        return;
      }
    }
    if (s.leviathan?.alive) {
      const hitSeg = s.leviathan.segments.find((sg) => sg.alive && Math.hypot(sg.x - wp.x, sg.y - wp.y) < 52);
      if (hitSeg) {
        s.targetId = hitSeg.id;
        s.autoFire = true;
        return;
      }
      if (Math.hypot(s.leviathan.x - wp.x, s.leviathan.y - wp.y) < 68) {
        s.targetId = s.leviathan.id;
        s.autoFire = true;
        return;
      }
    }
    if (s.spaceball && Math.hypot(s.spaceball.x - wp.x, s.spaceball.y - wp.y) < 55) {
      s.targetId = 'spaceball';
      s.autoFire = true;
      return;
    }
    const isFfa = s.event?.type === 'jackpot' && s.event.ffa;
    // Nearest unit under the tap; fingers get a wider catch than the mouse
    let hitUnit = null;
    let best = (e.pointerType === 'touch' ? 78 : 46) / renderer.userZoom;
    for (const u of [...s.pilots, ...s.aliens]) {
      if (u.isPilot && !isFfa && u.faction === s.faction) continue;
      const d = Math.hypot(u.x - wp.x, u.y - wp.y) - Math.max(0, (u.size || 0) - 30);
      if (d < best) { best = d; hitUnit = u; }
    }
    if (hitUnit) {
      s.targetId = hitUnit.id;
      s.autoFire = true;
      return;
    }
    s.waypoint = { x: wp.x, y: wp.y };
    s.autopilot = false;
  };
  // A mouse acts at once; a finger acts when lifted, unless a second one made it a pinch
  let tapId = null;
  for (const id of ['glCanvas', 'overlayCanvas']) {
    el(id).addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch') handleCanvasPointer(e);
      else tapId = touches.size > 1 ? null : e.pointerId;
    });
    el(id).addEventListener('pointerup', (e) => {
      if (e.pointerId === tapId) { tapId = null; handleCanvasPointer(e); }
    });
    el(id).addEventListener('pointercancel', () => { tapId = null; });
  }

  el('minimap').addEventListener('pointerdown', (e) => {
    if (!engine.state) return;
    const rect = e.target.getBoundingClientRect();
    const rx = (e.clientX - rect.left) / rect.width;
    const ry = (e.clientY - rect.top) / rect.height;
    const bounds = engine.getMapBounds();
    engine.state.waypoint = { x: rx * bounds.width, y: ry * bounds.height };
    engine.state.autopilot = false;
  });

  window.addEventListener('keydown', (e) => {
    if (document.activeElement?.tagName === 'INPUT') return;
    if (e.code === 'Escape' && optionsOpen()) { toggleOptions(false); return; }
    if (e.code === 'KeyP' && running && !paused && !e.repeat) { toggleOptions(); return; }
    // Inside the menu, Space and Enter press the focused option instead of firing
    if (optionsOpen() && el('optionsMenu').contains(document.activeElement)) return;
    if (!running || !engine.state) return;
    // With the deck open the ship stands still: only the keys that close it count
    if (deckOpen()) {
      if (e.code === 'Escape' || e.code === 'KeyM' || e.code === 'KeyH') closeDeck();
      return;
    }
    keys.add(e.code);
    if (e.code === 'Space') e.preventDefault();
    if (e.code.startsWith('Control') && (e.repeat || e.metaKey || e.altKey)) return;
    if (e.repeat && !HOLD_KEYS.has(e.code)) return;
    KEYS[e.code]?.();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));

  const jz = el('joystickZone');
  const jk = el('joystickKnob');
  jz.addEventListener('pointerdown', (e) => { joyVec.active = true; jz.setPointerCapture(e.pointerId); });
  jz.addEventListener('pointermove', (e) => {
    if (!joyVec.active) return;
    const r = jz.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    const d = Math.min(34, Math.hypot(dx, dy));
    const ang = Math.atan2(dy, dx);
    joyVec.x = (Math.cos(ang) * d) / 34;
    joyVec.y = (Math.sin(ang) * d) / 34;
    jk.style.transform = `translate(${Math.cos(ang) * d}px, ${Math.sin(ang) * d}px)`;
  });
  const resetJoy = () => { joyVec.active = false; joyVec.x = 0; joyVec.y = 0; jk.style.transform = ''; };
  jz.addEventListener('pointerup', resetJoy);
  jz.addEventListener('pointercancel', resetJoy);

  el('btnCloseTest').onclick = () => el('testModal').classList.add('hidden');
}

function showTestReport() {
  const report = runSelfTests();
  el('testOutput').textContent = report.lines.join('\n');
  el('testModal').classList.remove('hidden');
}

let lastLock = null;
let prevTime = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  renderer.frameMs = now - prevTime;
  const dt = Math.min(0.05, (now - prevTime) / 1000);
  prevTime = now;

  // The score goes on while a menu is open
  if (running && engine.state) audio.updateMusic(musicState(engine.state), engine.state.faction);
  if (running && !paused && engine.state) {
    let mx = joyVec.x;
    let my = joyVec.y;
    if (keys.has('KeyW') || keys.has('ArrowUp')) my -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) my += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
    const boost = boostHeld || keys.has('ShiftLeft') || keys.has('ShiftRight');

    engine.step(dt, { moveX: mx, moveY: my, boost }, Date.now());
    const events = engine.drainEvents();
    if (engine.state.targetId !== lastLock) {
      lastLock = engine.state.targetId;
      if (lastLock) events.push({ type: 'targetLock' });
    }
    audio.handleEvents(events);
    const s = engine.state;
    renderer.handleEvents(events);
    renderer.render(s, dt, now / 1000);
    // HUD and minimap do not need 60 Hz
    if (now - lastHud > 70) {
      lastHud = now;
      updateHUD();
    }

    if (now - lastSave > 15000) {
      lastSave = now;
      saveNow();
    }
  } else if (running && paused && engine.state && el('turntableHost')) {
    renderer.renderTurntable(engine.state, now / 1000);
  }
}

async function boot() {
  paintIcons();
  restoreLang();
  wireEvents();
  // Panels under the top bar follow its real height, whatever the font or the language
  new ResizeObserver(() => {
    document.body.style.setProperty('--hud-bottom', `${Math.round(el('hudTop').getBoundingClientRect().bottom)}px`);
  }).observe(el('hudTop'));
  try {
    if (localStorage.getItem(MODE2D_KEY) === '1') {
      renderer.setMode2D(true);
      el('overlayCanvas').style.pointerEvents = 'auto';
    }
  } catch {}
  await renderer.preloadModels((pct) => {
    el('loadFill').style.width = `${Math.round(pct * 100)}%`;
  });
  el('loadingOverlay').classList.add('hidden');

  const params = new URLSearchParams(location.search);
  if (params.get('test') === '1') {
    engine.createPilot('AutoTester', 'mmo');
    enterGame();
    showTestReport();
  } else {
    el('startScreen').classList.remove('hidden');
    initStartScreen();
  }

  // ?debug=1 exposes the live game for playtests and skips the offline cache
  if (params.get('debug') === '1') {
    window.__game = { engine, renderer, updateHUD };
  } else if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
  requestAnimationFrame(loop);
}

boot();
