/**
 * Ember Meridian — UI, Input, Minimap, Target Inspector, Star Map, Auction & INFINITY Redeem
 */
import {
  ALIENS, AMMO, AUCTION_ITEMS, BOOSTERS, DRONE_DEF, DRONE_DESIGNS, DRONE_FORMATIONS,
  ENGINES, FACTIONS, GALAXY_GATES, LASERS, LAUNCHER_ROCKETS, MAPS,
  PET_GEARS, PILOT_SKILLS, QUESTS, ROCKETS, SHIELDS, SHIPS,
  SHIP_SKINS, SKYLAB, STARMAP_LAYOUT, UPGRADE_COSTS, factionName, gateShort, itemName, mapCode, rankForHonor,
} from './data.js';
import { GameEngine, SAVE_KEY } from './engine.js';
import { getLang, setLang, t } from './i18n.js';
import { SpaceRenderer } from './renderer.js';
import { audio } from './audio.js';
import { musicState } from './music.js';
import { ACTIONS, isUnlocked, layoutActions, pinAction, unlockedBetween } from './actions.js';
import { icon, paintIcons } from './icons.js';
import { tx } from './campaign.js';
import { MODS, modSlots } from './mods.js';
import { SPEAKERS } from './story.js';
import { runSelfTests } from './test.js';

const LANG_KEY = 'darkorbit_reborn_lang_v1';
const MODE2D_KEY = 'darkorbit_reborn_2d_v1';
const BAR_KEY = 'ember_meridian_bar_v1';
const el = (id) => document.getElementById(id);

const engine = new GameEngine();
const renderer = new SpaceRenderer(el('glCanvas'), el('overlayCanvas'));

let chosenFaction = 'mmo';
let activeTab = 'hangar';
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
  el('btnOptions').title = `${t('options')} (P)`;
  syncOptions();
  if (!el('commandModal').classList.contains('hidden')) {
    renderModalTab();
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

function initStartScreen() {
  try {
    const savedLang = localStorage.getItem(LANG_KEY);
    if (savedLang) setLang(savedLang);
  } catch {}
  applyI18n();

  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      el('resumeBox').classList.remove('hidden');
      el('resumeSummary').textContent = `${parsed.callsign} · ${factionName(parsed.faction)} · LVL ${parsed.level || 1} · ${itemName(parsed.shipId || 'phoenix')}`;
    }
  } catch {}

  el('factionGrid').addEventListener('click', (e) => {
    const btn = e.target.closest('.faction-btn');
    if (!btn) return;
    chosenFaction = btn.dataset.faction;
    document.querySelectorAll('.faction-btn').forEach((b) => b.classList.toggle('active', b === btn));
  });

  el('btnStartLang').onclick = toggleLang;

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
    const tag = a.id === 'rsb75' ? `${a.name} x6` : a.name;
    btn.innerHTML = `<kbd>${idx + 1}</kbd><span style="color:${a.color}">${tag}</span><small id="ammo_${a.id}">0</small>`;
    btn.title = `[${idx + 1}] ${a.name} (${a.mult}x${a.cd ? `, ${a.cd}s CD` : ''})`;
    btn.onclick = () => engine.selectAmmo(a.id);
    bar.appendChild(btn);
  });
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
      ? 'SHIELD GEN'
      : tgt.id === 'dread_core'
        ? `${t('bossPhase', { n: dn.bossPhase || 1 })}/3`
        : tgt.id?.startsWith('lev_seg')
          ? 'SEGMENT'
          : tgt.id === 'lev_head'
            ? `${t('bossPhase', { n: lv.bossPhase || 1 })}/3`
            : tgt.isPilot
              ? `${tgt.isPro ? '★ PRO · ' : ''}${itemName(tgt.shipId)} · ${itemName(tgt.activeAmmo || 'mcb25')}`
              : tgt.isBoss || ALIENS[tgt.typeId]?.isBoss ? `BOSS · ${t('bossPhase', { n: tgt.bossPhase || 1 })}/3` : 'ALIEN';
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
      cnt.textContent = (a.id === 'rsb75' && s.rsbCd > 0)
        ? `${s.rsbCd.toFixed(1)}s`
        : (s.ammo[a.id] || 0);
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
    wb.textContent = `⬡ WARP JUMP → ${destName} · ${s.jumpTimer.toFixed(1)}s`;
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
      : '<span class="muted">CONTESTED</span>';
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
    pp.textContent = `⬡ JUMP → ${s.nearbyPortal.label} [E]`;
  } else {
    pp.classList.add('hidden');
  }
  el('deathModal').classList.toggle('hidden', p.alive);

  setHtml('toastStack', engine.toasts.map((x) => `<div class="toast-item">${x.msg}</div>`).join(''));
  setHtml('commsLog', s.logs.slice(0, 4).map((l) => `<div style="color:${l.color}">${l.msg}</div>`).join(''));

  el('hudCoords').textContent = `X: ${String(Math.round(p.x / 10)).padStart(3, '0')} · Y: ${String(Math.round(p.y / 10)).padStart(3, '0')}`;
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
      <span class="badge">${s.event.ffa ? '🔥 ALL VS ALL' : '⚔️ FACTION WAR'}</span>
      <span style="color:#fb7185">${t('storm')} ${Math.round((s.event.zone?.r || 0) / 10)}</span>
    `;
  } else {
    jpBar.classList.add('hidden');
  }
  drawMinimap(s, m);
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
  document.body.classList.toggle('in-guide', show && info.guide);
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
      ${info.guide ? `<button class="mini-btn" data-cmd="skipGuide">${t('skipGuide')}</button>` : ''}`);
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
      : s.mapId === b.hint || s.gpsDest === b.hint ? '' : `<button class="mini-btn" data-cmd="gps" data-arg="${b.hint}">${icon('compass')} ${mapCode(b.hint)}</button>`}</div>`);

  const mates = engine.getGroupMembers();
  if (s.groupIds.length !== mates.length) s.groupIds = mates.map((x) => x.id);
  el('squadCard').classList.toggle('hidden', !mates.length);
  setHtml('squadCard', mates.map((x) => `<div class="ops-row"><span>👥 ${esc(x.baseName)}</span><i class="mini-bar"><b style="width:${pct(x.hp, x.maxHp)}%"></b><b class="shd" style="width:${pct(x.shield, x.maxShield)}%"></b></i></div>`).join(''));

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

function drawMinimap(s, m) {
  const cv = el('minimap');
  if (!cv) return;
  const ctx = cv.getContext('2d');
  const W = cv.width;
  const H = cv.height;
  const bounds = engine.getMapBounds();
  const sx = W / bounds.width;
  const sy = H / bounds.height;

  ctx.fillStyle = '#030712';
  ctx.fillRect(0, 0, W, H);

  if (m.station) {
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(m.station.x * sx - 3, m.station.y * sy - 3, 6, 6);
  }
  if (m.blackHole) {
    ctx.strokeStyle = '#a855f7';
    ctx.beginPath();
    ctx.arc(m.blackHole.x * sx, m.blackHole.y * sy, m.blackHole.horizon * sx, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const pt of m.portals) {
    ctx.strokeStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(pt.x * sx, pt.y * sy, 3.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (s.dreadnought?.alive) {
    ctx.fillStyle = s.dreadnought.shieldsDown ? '#f43f5e' : '#facc15';
    ctx.fillRect(s.dreadnought.x * sx - 5, s.dreadnought.y * sy - 5, 10, 10);
  }
  if (s.leviathan?.alive) {
    ctx.fillStyle = '#a855f7';
    for (const sg of s.leviathan.segments) {
      if (sg.alive) ctx.fillRect(sg.x * sx - 2, sg.y * sy - 2, 4, 4);
    }
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(s.leviathan.x * sx - 4, s.leviathan.y * sy - 4, 8, 8);
  }
  if (s.skirmish) {
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.skirmish.x * sx, s.skirmish.y * sy, 7 + Math.sin(performance.now() / 180) * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1;
  }
  for (const bc of s.beacons || []) {
    ctx.fillStyle = bc.owner ? (FACTIONS[bc.owner]?.color || '#38bdf8') : '#cbd5e1';
    ctx.fillRect(bc.x * sx - 3, bc.y * sy - 3, 6, 6);
  }
  for (const a of s.aliens) {
    if (a.typeId === 'cubikon' || a.typeId === 'battleray') {
      ctx.fillStyle = a.typeId === 'battleray' ? '#facc15' : '#f472b6';
      ctx.fillRect(a.x * sx - 2.5, a.y * sy - 2.5, 5, 5);
    } else {
      ctx.fillStyle = a.typeId === 'protegit' ? '#fbcfe8' : '#ef4444';
      ctx.fillRect(a.x * sx - 1, a.y * sy - 1, 2.2, 2.2);
    }
  }
  for (const pl of s.pilots) {
    if (pl.isAceBounty) {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(pl.x * sx, pl.y * sy, 4.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.fillRect(pl.x * sx - 2, pl.y * sy - 2, 4, 4);
    } else {
      ctx.fillStyle = pl.faction === s.faction ? '#4ade80' : '#fb923c';
      ctx.fillRect(pl.x * sx - 1.5, pl.y * sy - 1.5, 3, 3);
    }
  }
  if (s.event?.zone) {
    ctx.strokeStyle = '#f43f5e';
    ctx.beginPath();
    ctx.ellipse(s.event.zone.x * sx, s.event.zone.y * sy, s.event.zone.r * sx, s.event.zone.r * sy, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (s.mission?.mark) {
    const x = s.mission.mark.x * sx;
    const y = s.mission.mark.y * sy;
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(x, y - 5); ctx.lineTo(x + 5, y); ctx.lineTo(x, y + 5); ctx.lineTo(x - 5, y);
    ctx.fill();
  }
  if (s.waypoint) {
    ctx.strokeStyle = 'rgba(56,189,248,0.65)';
    ctx.setLineDash([3, 3]);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(s.player.x * sx, s.player.y * sy);
    ctx.lineTo(s.waypoint.x * sx, s.waypoint.y * sy);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(s.player.x * sx, s.player.y * sy, 3, 0, Math.PI * 2);
  ctx.fill();
}

// --- Modal Rendering ---

function openModal(tab = 'hangar') {
  toggleOptions(false);
  activeTab = tab;
  paused = true;
  el('commandModal').classList.remove('hidden');
  document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  renderModalTab();
}

function closeModal() {
  paused = false;
  el('commandModal').classList.add('hidden');
}

function renderModalTab() {
  const s = engine.state;
  const st = engine.getComputedStats();
  const body = el('modalBody');
  const slots = modSlots(s.level);
  const isIt = getLang() === 'it';
  const wallet = el('modalWallet');
  if (wallet) wallet.innerHTML = `${icon('coin')} ${formatCompact(s.credits)} ${icon('lumen')} ${formatCompact(s.uridium)}`;

  if (activeTab === 'hangar') {
    const ship = engine.getShipDef();
    const cfg = s.configs[s.activeConfig];
    const renderSlotChips = (kind, arr) => arr.map((id, i) => `<button class="slot-pill" data-unequip="${kind}:${i}">${itemName(id)} ✕</button>`).join('') || '<span class="muted">—</span>';
    const renderInvButtons = (kind, list) => list.map((item) => {
      const owned = s.inventory[kind][item.id] || 0;
      const used = cfg[kind].filter((x) => x === item.id).length;
      const free = owned - used;
      return `<div class="item-card">
        <strong>${item.name}</strong>
        <p>Owned: ${owned} · Free: ${free}</p>
        <div class="row-between">
          <button class="mini-btn" data-buy-eq="${kind}:${item.id}">${t('buy')} (${item.cost.toLocaleString()} ${item.cur === 'uridium' ? 'LUM' : 'CR'})</button>
          ${free > 0 ? `<button class="mini-btn accent" data-equip="${kind}:${item.id}">${t('equip')}</button>` : ''}
        </div>
      </div>`;
    }).join('');

    body.innerHTML = `
      <div class="item-card hangar-showcase">
        <div id="turntableHost" class="turntable-host"></div>
        <div style="display:flex;flex-direction:column;gap:6px">
          <div class="row-between">
            <strong>${ship.name} · ${t('config')} ${s.activeConfig}</strong>
            <button class="mini-btn accent" data-switch-cfg="${s.activeConfig === 1 ? 2 : 1}">Switch → CFG ${s.activeConfig === 1 ? 2 : 1}</button>
          </div>
          <p><span class="badge">✨ [T] ${ship.activeName || 'Shield Surge'}</span></p>
          <p>${t('hull')}: ${st.maxHp} · ${t('maxShield')}: ${st.maxShield} · ${t('speed')}: ${st.speed} · ${t('dps')}: ${st.baseLaserDmg}</p>
          <p>${t('laserSlots')} (${cfg.lasers.length}/${ship.laserSlots}):</p>
          <div class="slot-pills">${renderSlotChips('lasers', cfg.lasers)}</div>
          <p>${t('genSlots')} (${cfg.shields.length + cfg.engines.length}/${ship.genSlots}):</p>
          <div class="slot-pills">${renderSlotChips('shields', cfg.shields)} ${renderSlotChips('engines', cfg.engines)}</div>
        </div>
      </div>
      <section id="modulePanel" class="module-panel">
        <strong>${t('modules')}</strong>
        <p class="muted">${t('modulesHint', { used: s.mods.fit.length, n: slots })}${slots < 2 ? ` ${t('modSlot2')}` : ''}</p>
        <div class="grid-cards">
          ${Object.values(MODS).filter((x) => s.mods.owned[x.id]).map((x) => {
            const rank = s.mods.owned[x.id];
            const on = s.mods.fit.includes(x.id);
            return `<div class="item-card module-card${on ? ' on' : ''}" style="--mod:${x.color}">
              <strong>${icon(x.id)} ${x.name}</strong><small>${t('rank', { n: rank })}</small>
              <p>${(isIt ? x.it : x.en).replace('{v}', x.val[rank - 1])}</p>
              <button class="mini-btn ${on ? 'active' : 'accent'}" data-mod="${x.id}" aria-pressed="${on}">${on ? t('remove') : t('equip')}</button>
            </div>`;
          }).join('') || `<p class="muted">${t('modNone')}</p>`}
        </div>
      </section>
      <strong>${t('formations')} · ${t('droneDesign')} · ${t('skins')}</strong>
      <div class="grid-cards">
        ${Object.values(DRONE_FORMATIONS).map((f) => {
          const owned = s.ownedFormations.includes(f.id);
          const act = s.droneFormation === f.id;
          return `<div class="item-card">
            <strong>❖ ${isIt ? f.nameIt : f.nameEn}</strong>
            <p>DMG ${Math.round(f.dmgMult * 100)}% · SHD ${Math.round(f.shdMult * 100)}% · SPD ${Math.round(f.spdMult * 100)}%</p>
            <button class="mini-btn ${act ? 'active' : 'accent'}" data-buy-form="${f.id}">${act ? t('equipped') : owned ? t('equip') : `${t('buy')} (${f.cost} LUM)`}</button>
          </div>`;
        }).join('')}
        ${Object.values(DRONE_DESIGNS).map((d) => {
          const owned = s.ownedDroneDesigns.includes(d.id);
          const act = s.droneDesign === d.id;
          return `<div class="item-card">
            <strong style="color:${d.color || '#e2e8f0'}">💠 ${d.name}</strong>
            <p>DMG ${Math.round(d.dmgMult * 100)}% · SHD ${Math.round(d.shdMult * 100)}%</p>
            <button class="mini-btn ${act ? 'active' : 'accent'}" data-buy-design="${d.id}">${act ? t('equipped') : owned ? t('equip') : `${t('buy')} (${d.cost} LUM)`}</button>
          </div>`;
        }).join('')}
        ${Object.values(SHIP_SKINS).map((sk) => {
          const owned = s.ownedSkins.includes(sk.id);
          const act = s.skinId === sk.id;
          return `<div class="item-card">
            <strong>🎨 ${sk.name}</strong>
            <button class="mini-btn ${act ? 'active' : 'accent'}" data-buy-skin="${sk.id}">${act ? t('equipped') : owned ? t('equip') : `${t('buy')} (${sk.cost} LUM)`}</button>
          </div>`;
        }).join('')}
      </div>
      <strong>${t('shipsTab')} (${t('dronesCount', { n: s.drones })})</strong>
      <div class="row-between">
        <span class="muted">Wisp Drone (+54 DMG each)</span>
        <button class="mini-btn accent" data-buy-drone="1">${t('buy')} (${DRONE_DEF.baseCost * (s.drones + 1)} LUM)</button>
      </div>
      <div class="grid-cards">
        ${SHIPS.map((sh) => {
          const owned = s.ownedShips.includes(sh.id);
          const cur = s.shipId === sh.id;
          return `<div class="item-card">
            <img class="ship-portrait-3d" src="./assets/ui/ships/${sh.id}.png" alt="${sh.name} 3D Render" loading="lazy">
            <strong>${sh.name} ${cur ? '✓' : ''}</strong>
            <p>${isIt ? sh.descIt : sh.descEn}</p>
            <p>HP ${sh.hp} · SPD ${sh.speed} · Slots ${sh.laserSlots}/${sh.genSlots}</p>
            <button class="mini-btn ${cur ? 'active' : 'accent'}" data-buy-ship="${sh.id}">
              ${cur ? t('equipped') : owned ? t('equip') : `${t('buy')} (${sh.cost.toLocaleString()} ${sh.cur === 'uridium' ? 'LUM' : 'CR'} · Lvl ${sh.level})`}
            </button>
          </div>`;
        }).join('')}
      </div>
      <strong>Lasers / Shields / Engines</strong>
      <div class="grid-cards">
        ${renderInvButtons('lasers', LASERS)}
        ${renderInvButtons('shields', SHIELDS)}
        ${renderInvButtons('engines', ENGINES)}
      </div>
    `;
    const ttHost = el('turntableHost');
    if (ttHost) {
      ttHost.appendChild(renderer.getTurntableCanvas());
      renderer.renderTurntable(s, performance.now() / 1000);
    }
  } else if (activeTab === 'shop') {
    body.innerHTML = `
      <div class="item-card">
        <strong>🎁 ${t('redeemCode')}</strong>
        <div class="row-between">
          <input id="redeemInputShop" class="code-input" type="text" placeholder="${t('codePlaceholder')}" style="flex:1">
          <button class="mini-btn accent" data-redeem-src="redeemInputShop">${t('redeemBtn')}</button>
        </div>
      </div>
      <strong>Laser Ammo & Rockets</strong>
      <div class="grid-cards">
        ${AMMO.map((a) => `<div class="item-card">
          <strong style="color:${a.color}">${a.name} (${a.mult}x)</strong>
          <p>+${a.pack} · Owned: ${s.ammo[a.id] || 0}</p>
          <button class="mini-btn accent" data-buy-ammo="${a.id}">${t('buy')} (${a.cost} ${a.cur === 'uridium' ? 'LUM' : 'CR'})</button>
        </div>`).join('')}
        ${Object.values(ROCKETS).map((r) => `<div class="item-card">
          <strong>${r.name} (${r.dmg} DMG)</strong>
          <p>+${r.pack} · Owned: ${s.rockets[r.id] || 0}</p>
          <button class="mini-btn accent" data-buy-rkt="${r.id}">${t('buy')} (${r.cost} ${r.cur === 'uridium' ? 'LUM' : 'CR'})</button>
        </div>`).join('')}
        ${Object.values(LAUNCHER_ROCKETS).map((lr) => {
          const act = s.launcherId === lr.id;
          return `<div class="item-card">
            <strong style="color:${lr.color}">🔥 ${lr.name}</strong>
            <p>+${lr.pack} · Owned: ${s.launcherAmmo[lr.id] || 0}</p>
            <div class="row-between">
              <button class="mini-btn accent" data-buy-lrkt="${lr.id}">${t('buy')} (${lr.cost} LUM)</button>
              <button class="mini-btn ${act ? 'active' : ''}" data-sel-lrkt="${lr.id}">${act ? t('equipped') : t('equip')}</button>
            </div>
          </div>`;
        }).join('')}
      </div>
      <strong>Boosters (1h)</strong>
      <div class="grid-cards">
        ${BOOSTERS.map((b) => `<div class="item-card">
          <strong style="color:${b.color}">${isIt ? b.nameIt : b.nameEn}</strong>
          <p>${engine.hasBooster(b.id) ? t('active') : '1h'}</p>
          <button class="mini-btn accent" data-buy-boost="${b.id}">${t('buy')} (${b.uridium} LUM)</button>
        </div>`).join('')}
      </div>
    `;
  } else if (activeTab === 'auction') {
    body.innerHTML = `
      <div class="row-between">
        <strong>${t('auction')}</strong>
        <span class="badge">⏳ ${Math.ceil(s.auction.timeLeft)}s</span>
      </div>
      <div class="grid-cards">
        ${AUCTION_ITEMS.map((it) => {
          const rec = s.auction.bids[it.id];
          return `<div class="item-card">
            <strong>${it.name}</strong>
            <p>Current: ${rec.amount.toLocaleString()} CR (${rec.bidder})</p>
            <button class="mini-btn ${rec.isPlayer ? 'active' : 'accent'}" data-bid="${it.id}">${rec.isPlayer ? '✓ Leading' : t('placeBid')}</button>
          </div>`;
        }).join('')}
      </div>
    `;
  } else if (activeTab === 'starmap') {
    const sectorIds = Object.keys(STARMAP_LAYOUT);
    const seenEdges = new Set();
    const edgeLines = [];
    for (const id of sectorIds) {
      const m = MAPS[id];
      const a = STARMAP_LAYOUT[id];
      if (!m || !a) continue;
      for (const pt of m.portals || []) {
        const b = STARMAP_LAYOUT[pt.to];
        if (!b) continue;
        const key = [id, pt.to].sort().join('--');
        if (seenEdges.has(key)) continue;
        seenEdges.add(key);
        edgeLines.push(`<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="rgba(125,211,252,0.32)" stroke-width="1.6" stroke-dasharray="4 3"/>`);
      }
    }
    const nodeColor = (m) => {
      if (m.tier === 'blacklight') return '#22d3ee';
      if (m.tier === 'pirate') return '#f43f5e';
      if (m.tier === 'battle') return m.id === '4-5' ? '#facc15' : '#fb923c';
      if (m.faction === 'mmo') return '#ef4444';
      if (m.faction === 'eic') return '#38bdf8';
      if (m.faction === 'vru') return '#22c55e';
      if (m.leviathan) return '#e879f9';
      if (m.dreadnought) return '#facc15';
      if (m.id === 'B-1') return '#bae6fd';
      if (m.id === 'CG-1') return '#f472b6';
      return '#c084fc';
    };
    const svgNodes = sectorIds.map((id) => {
      const m = MAPS[id];
      const pos = STARMAP_LAYOUT[id];
      if (!m || !pos) return '';
      const cur = s.mapId === id;
      const locked = s.level < m.reqLevel;
      const col = nodeColor(m);
      const sub = m.tier === 'lower' ? `${factionName(m.faction)}·SAFE`
        : m.tier === 'upper' ? `${factionName(m.faction)}·PVP`
          : m.tier === 'blacklight' ? 'UMBRA'
            : m.tier === 'pirate' ? (id === '5-3' ? '💎' : '☠')
              : m.id === '4-5' ? '👑BOSS'
                : m.id === 'CG-1' ? 'HIVE'
                  : `L${m.reqLevel}`;
      return `<g class="starmap-node" data-jump-map="${id}">
        ${cur ? `<circle cx="${pos.x}" cy="${pos.y}" r="20" fill="none" stroke="#facc15" stroke-width="2.4" stroke-dasharray="4 3"/>` : ''}
        ${m.tier === 'upper' ? `<circle cx="${pos.x}" cy="${pos.y}" r="16" fill="none" stroke="rgba(239,68,68,0.45)" stroke-width="1.2" stroke-dasharray="2 2"/>` : ''}
        <circle class="node-core" cx="${pos.x}" cy="${pos.y}" r="13" fill="${locked ? '#1e293b' : '#0f172a'}" stroke="${col}" stroke-width="${cur ? 2.8 : 1.8}"/>
        <text x="${pos.x}" y="${pos.y + 3.5}" text-anchor="middle" fill="${locked ? '#64748b' : '#f8fafc'}" font-size="9" font-weight="700">${mapCode(id)}</text>
        <text x="${pos.x}" y="${pos.y + 23}" text-anchor="middle" fill="${col}" font-size="7.5" font-weight="600">${sub}</text>
      </g>`;
    }).join('');

    const tiers = [
      { key: 'lower',      title: '🛡 Lowers (X-1 – X-4 · Safe Zones near Bases & Portals)' },
      { key: 'upper',      title: '⚔️ Uppers (X-5 – X-8 · High Level, NO Safe Zones · Constant PvP)' },
      { key: 'battle',     title: '🔥 Battle Maps (C-1 – C-5 · Open PvP, Boss/Prime Hub & Special Portals)' },
      { key: 'pirate',     title: '☠ Pirate Sectors (P-1 – P-3 · Pirates & Halcite Fog Field)' },
      { key: 'blacklight', title: '⚡ Umbral Sectors (K-9, T-9, V-9 · Endgame High-Gear Zone)' },
      { key: 'special',    title: '🌌 Special & Event Sectors (Brood Spire Graveyard, Dreadnought, Leviathan)' },
    ];
    const allMaps = Object.values(MAPS).filter((m) => !m.isGate && !m.isJackpot);

    body.innerHTML = `
      <div class="starmap-svg-wrap">
        <div class="row-between" style="margin-bottom:6px">
          <strong>🌌 Galactic Star Chart (${allMaps.length} Sectors)</strong>
          <span class="muted">Click any node to use the Jump Drive (50 LUM)</span>
        </div>
        <svg class="starmap-svg" viewBox="0 0 840 420" xmlns="http://www.w3.org/2000/svg">
          <text x="102" y="14" text-anchor="middle" fill="#94a3b8" font-size="9" font-weight="700">LOWERS (SAFE)</text>
          <text x="332" y="14" text-anchor="middle" fill="#fb923c" font-size="9" font-weight="700">BATTLE &amp; PIRATE</text>
          <text x="688" y="14" text-anchor="middle" fill="#f87171" font-size="9" font-weight="700">UPPERS (NO SAFE) &amp; UMBRAL</text>
          ${edgeLines.join('')}
          ${svgNodes}
        </svg>
      </div>
      ${tiers.map((tr) => {
        const list = allMaps.filter((m) => m.tier === tr.key);
        if (!list.length) return '';
        return `
          <strong style="display:block;margin:10px 0 6px">${tr.title}</strong>
          <div class="grid-cards">
            ${list.map((m) => {
              const cur = s.mapId === m.id;
              const zoneTag = m.hasSafeZone ? `${factionName(m.faction)} Safe Zones` : (m.palladiumField ? 'Halcite Field · PvP' : 'NO Safe Zone · PvP');
              return `<div class="item-card">
                <strong>${m.name} ${cur ? '📍' : ''}</strong>
                <p>Req Lvl ${m.reqLevel} · ${zoneTag}</p>
                <button class="mini-btn ${cur ? 'active' : 'accent'}" data-jump-map="${m.id}">${cur ? 'Current Sector' : t('jumpCpu')}</button>
                ${cur ? '' : `<button class="mini-btn" data-gps="${m.id}">🧭 ${t('navigate')}</button>`}
              </div>`;
            }).join('')}
          </div>
        `;
      }).join('')}
    `;
  } else if (activeTab === 'ore') {
    body.innerHTML = `
      <strong>⚙️ ${t('upgrade')} (Permanent Ship Tech)</strong>
      <div class="grid-cards">
        ${Object.entries(UPGRADE_COSTS).map(([k, u]) => {
          const lvl = s.upgrades[k] || 0;
          return `<div class="item-card">
            <strong>${k.toUpperCase()} Lv.${lvl}/${u.max}</strong>
            <p>+${Math.round(u.bonusPerLvl * 100)}% per level</p>
            <button class="mini-btn accent" data-up-stat="${k}">${t('upgrade')} (${u.credits * (lvl + 1)} CR + ${u.uridium * (lvl + 1)} LUM)</button>
          </div>`;
        }).join('')}
      </div>
      <strong>🛰️ ${t('skylab')} (Passive Credits)</strong>
      <div class="grid-cards">
        ${SKYLAB.map((sk) => {
          const done = s.skylabLevel >= sk.level;
          const next = s.skylabLevel + 1 === sk.level;
          return `<div class="item-card">
            <strong>${sk.name}</strong>
            <p>+${sk.rate} CR/tick · Req Lvl ${sk.reqLevel}</p>
            ${done ? '<span class="muted">✓ Built</span>' : next ? `<button class="mini-btn accent" data-up-skylab="1">${t('upgrade')} (${sk.cost.toLocaleString()} CR)</button>` : '<span class="muted">Locked</span>'}
          </div>`;
        }).join('')}
      </div>
    `;
  } else if (activeTab === 'pilot') {
    const pet = s.pet;
    body.innerHTML = `
      <strong>🤖 ${t('petTab')}</strong>
      ${pet.owned ? `
        <div class="item-card">
          <strong>🤖 Kite · LVL ${pet.level}/15</strong>
          <p>HP: ${pet.hp}/${pet.maxHp} · Active Gear: ${pet.gear.toUpperCase()} · ${pet.respawnTimer > 0 ? `Respawning (${Math.ceil(pet.respawnTimer)}s)` : 'Online'}</p>
        </div>
        <div class="grid-cards">
          ${PET_GEARS.map((g) => `<div class="item-card">
            <strong>${isIt ? g.nameIt : g.nameEn}</strong>
            <p>${isIt ? g.descIt : g.descEn}</p>
            <button class="mini-btn ${pet.gear === g.id ? 'active' : 'accent'}" data-pet-gear="${g.id}">${pet.gear === g.id ? t('active') : t('activate')}</button>
          </div>`).join('')}
        </div>
      ` : `
        <div class="item-card">
          <strong>🤖 Kite Companion</strong>
          <p>3D AI companion with Auto-Looter, Guard Mode, and Kamikaze AOE (great for Brood Spire Broodlings!).</p>
          <button class="mini-btn accent" data-buy-pet="1">${t('buy')} (5,000 LUM)</button>
        </div>
      `}
      <div class="row-between">
        <strong>🧬 ${t('bioTab')}</strong>
        <span class="badge">💿 ${t('logDisks')}: ${s.logDisks}</span>
      </div>
      <div class="grid-cards">
        ${PILOT_SKILLS.map((sk) => {
          const lvl = s.skills[sk.id] || 0;
          return `<div class="item-card">
            <strong>${isIt ? sk.nameIt : sk.nameEn}</strong>
            <p>Lv. ${lvl} / ${sk.max}</p>
            <button class="mini-btn accent" data-up-skill="${sk.id}">${lvl >= sk.max ? 'MAX' : `${t('upgrade')} (${sk.costDisks} Cores)`}</button>
          </div>`;
        }).join('')}
      </div>
      <strong>📜 ${t('quests')}</strong>
      <div class="grid-cards">
        ${QUESTS.map((q) => {
          const done = !!s.questsDone[q.id];
          const cur = q.type === 'kill' ? (s.questProgress.kill[q.target] || 0) : (s.questProgress[q.type] || 0);
          return `<div class="item-card">
            <strong>${isIt ? q.titleIt : q.titleEn}</strong>
            <p>${done ? '✓ Completed' : `${Math.min(cur, q.goal)} / ${q.goal}`}</p>
            <p>+${q.reward.credits} CR · +${q.reward.uridium} LUM · +${q.reward.xp} XP</p>
          </div>`;
        }).join('')}
      </div>
    `;
  } else if (activeTab === 'cbs') {
    const cbs = s.cbs;
    body.innerHTML = cbs.built ? `
      <div class="item-card">
        <strong>🏰 Clan Outpost (Sector C-4 · ${factionName(cbs.faction)})</strong>
        <p>Automatically fires at hostile pilots & aliens and repairs allied shields in C-4.</p>
      </div>
      <div class="grid-cards">
        ${Object.entries(cbs.modules).map(([mod, lvl]) => `<div class="item-card">
          <strong>${mod.toUpperCase()} Module · Lv.${lvl}/5</strong>
          <button class="mini-btn accent" data-up-cbs="${mod}">${lvl >= 5 ? 'MAX' : `${t('upgrade')} (${(35000 * lvl).toLocaleString()} CR)`}</button>
        </div>`).join('')}
      </div>
    ` : `
      <div class="item-card">
        <strong>🏰 Build Clan Outpost in Sector C-4</strong>
        <p>Install a permanent fortified 3D station with defensive laser turrets & shield repair modules.</p>
        <button class="mini-btn accent" data-build-cbs="1">${t('buy')} (100,000 CR)</button>
      </div>
    `;
  } else if (activeTab === 'events') {
    const gm = s.gateMaterializer;
    const selId = GALAXY_GATES[gm.selectedGate] ? gm.selectedGate : 'alpha';
    const selGate = GALAXY_GATES[selId];
    const curParts = gm.parts[selId] || 0;
    const readyCount = gm.built[selId] || 0;
    const pct = Math.min(100, Math.round((curParts / selGate.parts) * 100));

    body.innerHTML = `
      <div class="gate-machine">
        <img class="gate-banner-3d" src="./assets/ui/gate_machine_3d.png" alt="3D Crucible Forge Reactor">
        <div class="row-between">
          <strong style="color:#facc15">🎰 CRUCIBLE FORGE</strong>
          <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
            <span class="badge">⚡ Energy: ${s.extraEnergy}</span>
            <span class="badge" style="color:#c084fc">💎 Halcite: ${s.palladium || 0}</span>
            <span class="badge" style="color:#e879f9">Mult ×${gm.multiplier}</span>
          </div>
        </div>
        <div class="gate-selector">
          ${Object.values(GALAXY_GATES).map((g) => {
            const act = g.id === selId;
            const rdy = gm.built[g.id] || 0;
            const prt = gm.parts[g.id] || 0;
            return `<button class="mini-btn ${act ? 'active' : ''}" data-select-gate="${g.id}" style="border-color:${act ? g.color : ''}">
              ${gateShort(g)} (${prt}/${g.parts})${rdy > 0 ? ` · ✓${rdy}` : ''}
            </button>`;
          }).join('')}
        </div>
        <div class="row-between">
          <strong style="color:${selGate.color}">🌀 ${selGate.name} · ${curParts}/${selGate.parts} Parts</strong>
          <span class="badge">${readyCount > 0 ? `✓ ${readyCount} READY` : 'NOT BUILT YET'}</span>
        </div>
        <div class="progress-bar" style="margin-top:0"><div class="progress-fill" style="width:${pct}%"></div></div>
        <p class="muted">Scale ${selGate.scale}× · Reward: +${selGate.rewardUri.toLocaleString()} LUM · +${selGate.disks} Cores${selGate.unlockDesign ? ` · Unlocks ${itemName(selGate.unlockDesign)}!` : ''}${selGate.waveSet === 'kronos' ? ' · Final Boss: Kronos Leviathan!' : ''}</p>
        <div class="spin-actions">
          <button class="mini-btn accent" data-spin-gate="1">🎰 Spin ×1 (${s.extraEnergy > 0 ? '1⚡' : '100 LUM'})</button>
          <button class="mini-btn accent" data-spin-gate="10">🎰 Spin ×10</button>
          <button class="mini-btn accent" data-spin-gate="100">🎰 Spin ×100</button>
          <button class="mini-btn ${readyCount > 0 ? 'active' : ''}" data-enter-gate="${selId}" ${readyCount > 0 ? '' : 'disabled'}>
            ${readyCount > 0 ? `🌀 Enter ${gateShort(selGate)} (${readyCount})` : '🔒 Spin to Build'}
          </button>
          <button class="mini-btn" data-exchange-palladium="1" style="border-color:#c084fc;color:#e879f9">
            💎 Trade Halcite (${Math.floor((s.palladium || 0) / 15)}⚡)
          </button>
        </div>
        ${gm.lastSpins.length ? `<div class="spin-log">${gm.lastSpins.map((sp) => `<span class="spin-pill ${sp.kind}">${sp.label}</span>`).join('')}</div>` : '<p class="muted">Spin with Charge (from Supply Pods & Bosses) or 100 Lumen to assemble Crucibles!</p>'}
      </div>

      <div class="grid-cards">
        ${Object.values(GALAXY_GATES).map((g) => {
          const rdy = gm.built[g.id] || 0;
          const prt = gm.parts[g.id] || 0;
          return `<div class="item-card">
            <strong style="color:${g.color}">🌀 ${g.name}</strong>
            <p>Parts: ${prt}/${g.parts} · Built: ${rdy} · Scale ${g.scale}×</p>
            <p>+${g.rewardUri.toLocaleString()} LUM · +${g.disks} Cores${g.unlockDesign ? ` · ${itemName(g.unlockDesign)}` : ''}</p>
            <div class="row-between">
              <button class="mini-btn" data-select-gate="${g.id}">Select</button>
              <button class="mini-btn ${rdy > 0 ? 'accent' : ''}" data-enter-gate="${g.id}" ${rdy > 0 ? '' : 'disabled'}>${rdy > 0 ? 'Enter Gate' : 'Locked'}</button>
            </div>
          </div>`;
        }).join('')}
        <div class="item-card" style="border-color:rgba(250,204,21,0.45)">
          <strong style="color:#facc15">⚽ ${t('spaceball')}</strong>
          <p>${t('spaceballDesc')}</p>
          <button class="mini-btn accent" data-start-ev="spaceball">${t('startEvent')}</button>
        </div>
        <div class="item-card" style="border-color:rgba(250,204,21,0.45)">
          <strong style="color:#facc15">🏆 ${t('jackpotBattle')}</strong>
          <p>${t('jackpotDesc')}</p>
          <button class="mini-btn accent" data-start-ev="jackpot">${t('startEvent')}</button>
        </div>
      </div>
    `;
  } else if (activeTab === 'system') {
    body.innerHTML = `
      <div class="grid-cards">
        <div class="item-card">
          <strong>🎁 ${t('redeemCode')}</strong>
          <input id="redeemInputSys" class="code-input" type="text" placeholder="${t('codePlaceholder')}">
          <button class="mini-btn accent" data-redeem-src="redeemInputSys">${t('redeemBtn')}</button>
        </div>
        <div class="item-card">
          <strong>Save Management</strong>
          <button class="mini-btn accent" data-sys="export">${t('exportSave')}</button>
          <button class="mini-btn" data-sys="import">${t('importSave')}</button>
          <button class="mini-btn" data-sys="reset" style="color:#f87171">${t('resetSave')}</button>
        </div>
        <div class="item-card">
          <strong>Diagnostics</strong>
          <button class="mini-btn accent" data-sys="test">${t('runTests')}</button>
        </div>
      </div>
    `;
  }
}

function wireEvents() {
  window.addEventListener('resize', () => renderer.resize());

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
  el('btnStarMap').onclick = () => openModal('starmap');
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
  el('btnCommand').onclick = () => openModal('hangar');
  el('btnCloseModal').onclick = closeModal;

  el('modalTabs').addEventListener('click', (e) => {
    const btn = e.target.closest('.tab-btn');
    if (!btn) return;
    activeTab = btn.dataset.tab;
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
    renderModalTab();
  });

  el('modalBody').addEventListener('click', (e) => {
    const svgJump = e.target.closest('[data-jump-map]');
    if (svgJump && !svgJump.matches('button')) {
      if (engine.jumpToMap(svgJump.dataset.jumpMap)) {
        saveNow();
        closeModal();
      }
      return;
    }
    const btn = e.target.closest('button');
    if (!btn) return;
    if (btn.dataset.gps) {
      if (engine.setGpsDestination(btn.dataset.gps)) closeModal();
      return;
    }
    if (btn.dataset.mod) engine.toggleModule(btn.dataset.mod);
    if (btn.dataset.switchCfg) engine.switchConfig(Number(btn.dataset.switchCfg));
    if (btn.dataset.buyShip) engine.buyShip(btn.dataset.buyShip);
    if (btn.dataset.buyForm) engine.buyFormation(btn.dataset.buyForm);
    if (btn.dataset.buyDesign) engine.buyDroneDesign(btn.dataset.buyDesign);
    if (btn.dataset.buySkin) engine.buySkin(btn.dataset.buySkin);
    if (btn.dataset.buyPet) engine.buyPet();
    if (btn.dataset.petGear) engine.setPetGear(btn.dataset.petGear);
    if (btn.dataset.upSkill) engine.upgradeSkill(btn.dataset.upSkill);
    if (btn.dataset.buildCbs) engine.buildCbs();
    if (btn.dataset.upCbs) engine.upgradeCbsModule(btn.dataset.upCbs);
    if (btn.dataset.selectGate) {
      engine.state.gateMaterializer.selectedGate = btn.dataset.selectGate;
    }
    if (btn.dataset.spinGate) {
      engine.spinGateMachine(engine.state.gateMaterializer.selectedGate, Number(btn.dataset.spinGate), true);
      audio.handleEvents(engine.drainEvents());
    }
    if (btn.dataset.enterGate) {
      if (engine.enterBuiltGate(btn.dataset.enterGate)) {
        saveNow();
        closeModal();
        return;
      }
    }
    if (btn.dataset.startGate) {
      engine.startGalaxyGate(btn.dataset.startGate);
      closeModal();
      return;
    }
    if (btn.dataset.buyDrone) engine.buyDrone();
    if (btn.dataset.buyEq) { const [k, id] = btn.dataset.buyEq.split(':'); engine.buyEquipment(k, id); }
    if (btn.dataset.equip) { const [k, id] = btn.dataset.equip.split(':'); engine.equipSlot(k, id); }
    if (btn.dataset.unequip) { const [k, idx] = btn.dataset.unequip.split(':'); engine.unequipSlot(k, Number(idx)); }
    if (btn.dataset.buyAmmo) engine.buyAmmo(btn.dataset.buyAmmo);
    if (btn.dataset.buyRkt) engine.buyRocketPack(btn.dataset.buyRkt);
    if (btn.dataset.buyLrkt) engine.buyLauncherAmmo(btn.dataset.buyLrkt);
    if (btn.dataset.selLrkt) engine.selectLauncherAmmo(btn.dataset.selLrkt);
    if (btn.dataset.buyBoost) engine.buyBooster(btn.dataset.buyBoost);
    if (btn.dataset.bid) engine.placeAuctionBid(btn.dataset.bid);
    if (btn.dataset.jumpMap) { if (engine.jumpToMap(btn.dataset.jumpMap)) { closeModal(); return; } }
    if (btn.dataset.exchangeHalcite) engine.exchangeHalcite();
    if (btn.dataset.redeemSrc) {
      const inp = el(btn.dataset.redeemSrc);
      if (inp) {
        const res = engine.redeemCode(inp.value);
        if (!res.ok) engine.toast(res.reason === 'used' ? 'Code already redeemed' : 'Invalid code');
      }
    }
    if (btn.dataset.upStat) engine.upgradeStat(btn.dataset.upStat);
    if (btn.dataset.upSkylab) engine.upgradeSkylab();
    if (btn.dataset.startEv) {
      if (btn.dataset.startEv === 'gate') engine.startGalaxyGate();
      if (btn.dataset.startEv === 'jackpot') engine.startJackpot();
      if (btn.dataset.startEv === 'spaceball') engine.startCometBall();
      closeModal();
      return;
    }
    if (btn.dataset.sys === 'export') {
      navigator.clipboard?.writeText(engine.serialize() || '').catch(() => {});
      engine.toast('Save JSON copied');
    }
    if (btn.dataset.sys === 'import') {
      const txt = prompt('Paste Save JSON:');
      if (txt) { try { engine.loadSerialized(txt); saveNow(); } catch { alert('Invalid JSON'); } }
    }
    if (btn.dataset.sys === 'reset') {
      localStorage.removeItem(SAVE_KEY);
      location.reload();
    }
    if (btn.dataset.sys === 'test') {
      closeModal();
      showTestReport();
      return;
    }
    saveNow();
    renderModalTab();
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
    keys.add(e.code);
    if (!running || !engine.state) return;
    if ((e.code === 'ControlLeft' || e.code === 'ControlRight') && !e.repeat && !e.metaKey && !e.altKey) {
      engine.quickAttack();
    }
    if (e.code === 'Space') { e.preventDefault(); runAction('rocket'); }
    if (e.code === 'KeyB') runAction('volley');
    if (e.code === 'KeyQ') runAction('cloak');
    if (e.code === 'KeyX') runAction('emp');
    if (e.code === 'KeyG') runAction('mine');
    if (e.code === 'KeyE' || e.code === 'KeyJ') engine.tryJumpPortal();
    if (e.code === 'KeyR') runAction('repair');
    if (e.code === 'KeyT') runAction('ability');
    if (e.code === 'KeyU') { engine.toggleAutoRocket(); syncOptions(); }
    if (!e.repeat && !paused) {
      if (e.code === 'KeyO') runAction('orbit');
      if (e.code === 'KeyY') el('btnCombo').click();
      if (e.code === 'KeyN') runAction('squad');
      if (e.code === 'KeyL') runAction('home');
    }
    if (e.code === 'KeyC') engine.switchConfig(engine.state.activeConfig === 1 ? 2 : 1);
    if (e.code === 'KeyK') el('btnCine').click();
    if (e.code === 'KeyV') el('btnForm').click();
    if (e.code === 'KeyM') paused ? closeModal() : openModal('starmap');
    if (e.code === 'KeyH') paused ? closeModal() : openModal('hangar');
    if (e.code === 'KeyF') engine.state.autoFire = !engine.state.autoFire;
    if (e.code === 'Digit1') engine.selectAmmo('lcb10');
    if (e.code === 'Digit2') engine.selectAmmo('mcb25');
    if (e.code === 'Digit3') engine.selectAmmo('mcb50');
    if (e.code === 'Digit4') engine.selectAmmo('ucb100');
    if (e.code === 'Digit5') engine.selectAmmo('sab50');
    if (e.code === 'Digit6') engine.selectAmmo('rsb75');
    if (e.code === 'Digit7') runAction('shield');
    if (e.code === 'Digit8') runAction('nova');
    if (e.code === 'Digit9') runAction('emp');
    if (e.code === 'Digit0') runAction('mine');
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
  } else if (running && paused && engine.state && activeTab === 'hangar') {
    renderer.renderTurntable(engine.state, now / 1000);
  }
}

async function boot() {
  paintIcons();
  wireEvents();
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
