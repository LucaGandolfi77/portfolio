/* Arena Royale 2 — menu, HUD, minimap, mission tracker and overlays */

import * as THREE from 'three';
import { G } from './state.js';
import {
  MAP_HALF, WEAPONS, STORM_WAIT, DIFFICULTIES, DIFFICULTY_IDS, SKINS, SKIN_IDS, botCountFor
} from './config.js';
import { profile, stats, getSound, getLang, setDifficulty, setSkin, setActiveMission, todayKey } from './store.js';
import { t, applyLanguage } from './i18n.js';
import { toast, stopConfetti } from './effects.js';
import {
  MISSIONS, MISSION_BY_ID, missionProgress, firstIncompleteMission, completedMissionCount,
  dailyTemplate, normalizeDaily, xpProgress
} from './missions.js';
import { SECRETS, secretCount } from './secrets.js';

const ids = [
  'hud', 'hpWrap', 'hpFill', 'hpVal', 'shieldWrap', 'shieldFill', 'shieldVal', 'killsVal', 'aliveVal',
  'streakBox', 'streakVal', 'fpsBox', 'missionTracker', 'missionIcon', 'missionTitle', 'missionObj',
  'missionFill', 'missionCount', 'dailyMini', 'stormBox', 'stormVal', 'stormTimerRing', 'stormArrow',
  'bossBox', 'bossName', 'bossHpFill', 'bossShieldFill', 'bossIcon', 'bossHp', 'buffs', 'minimap',
  'weaponBox', 'weaponImg', 'weaponRar', 'weaponName', 'weaponAmmo', 'ammoPips', 'slotsRow', 'slot0', 'slot1',
  'switchBtn', 'actionPad', 'dashBtn', 'dashCd', 'grenadeBtn', 'grenadeCount', 'medkitBtn', 'medkitCount',
  'pauseBtn', 'dropAlert', 'botBars', 'pickupBar', 'pickupFill', 'pickupLabel', 'killFeed', 'damageDir',
  'vignette', 'flashOverlay', 'damageNumbers', 'toast', 'toastText', 'confettiCanvas', 'startOverlay',
  'levelBadge', 'xpFill', 'xpText', 'diffRow', 'diffMeta', 'skinRow', 'skinMeta', 'activeMissionMini',
  'records', 'status', 'startBtn', 'dailyCard', 'missionsList', 'secretsGrid', 'missionsBadge', 'secretsBadge',
  'tabPlay', 'tabMissions', 'tabSecrets', 'panelPlay', 'panelMissions', 'panelSecrets',
  'soundBtn', 'soundBtn2', 'langBtn', 'pausedOverlay', 'pauseMission', 'resumeBtn', 'quitBtn',
  'endOverlay', 'endIcon', 'endTitle', 'endInfo', 'endKills', 'endStats', 'endXp', 'endXpFill', 'endXpText',
  'endMission', 'endRecords', 'restartBtn', 'endMenuBtn', 'portraitOverlay'
];

export const el = {};
let minimapCtx = null;
let currentTab = 'play';
const cache = {};

const escapeHtml = (value) => String(value)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const loc = (obj) => (obj && (obj[getLang()] || obj.en)) || '';
const cap = (s) => s[0].toUpperCase() + s.slice(1);

function setText(key, node, value) {
  if (!node) return;
  if (cache[key] !== value) { node.textContent = value; cache[key] = value; }
}
function setWidth(key, node, pct) {
  if (!node) return;
  const v = Math.max(0, Math.min(100, Math.round(pct * 10) / 10));
  if (cache[key] !== v) { node.style.width = v + '%'; cache[key] = v; }
}
function setClass(key, node, cls, on) {
  if (!node) return;
  const k = key + ':' + cls;
  if (cache[k] !== on) { node.classList.toggle(cls, on); cache[k] = on; }
}
function setHtml(key, node, html) {
  if (!node) return;
  if (cache[key] !== html) { node.innerHTML = html; cache[key] = html; }
}
function resetCache() { for (const k of Object.keys(cache)) delete cache[k]; }

/* ------------------------------------------------------------------ init */

export function initUI() {
  for (const id of ids) el[id] = document.getElementById(id);
  const map = el.minimap;
  if (map) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    map.width = Math.round(110 * dpr);
    map.height = Math.round(110 * dpr);
    minimapCtx = map.getContext('2d');
    minimapCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  buildMenuControls();
  el.tabPlay?.addEventListener('click', () => setMenuTab('play'));
  el.tabMissions?.addEventListener('click', () => setMenuTab('missions'));
  el.tabSecrets?.addEventListener('click', () => setMenuTab('secrets'));
  el.missionsList?.addEventListener('click', (event) => {
    const btn = event.target && event.target.closest ? event.target.closest('[data-mission]') : null;
    if (!btn || btn.disabled) return;
    setActiveMission(btn.dataset.mission);
    refreshMenu();
  });
  el.activeMissionMini?.addEventListener('click', () => setMenuTab('missions'));
  applyLanguage();
  applySoundUI();
  refreshMenu();
}

export function setMenuTab(tab) {
  currentTab = ['play', 'missions', 'secrets'].includes(tab) ? tab : 'play';
  for (const name of ['play', 'missions', 'secrets']) {
    const active = name === currentTab;
    const btn = el['tab' + cap(name)];
    const panel = el['panel' + cap(name)];
    if (btn) {
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    }
    panel?.classList.toggle('hidden', !active);
  }
}
export function getMenuTab() { return currentTab; }

function buildMenuControls() {
  if (el.diffRow) {
    el.diffRow.innerHTML = '';
    for (const id of DIFFICULTY_IDS) {
      const diff = DIFFICULTIES[id];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'diff-btn';
      btn.dataset.diff = id;
      btn.innerHTML =
        `<span class="d-ico">${diff.icon}</span>` +
        `<span class="d-name" data-diff-name></span>` +
        `<span class="d-desc" data-diff-desc></span>` +
        `<span class="d-meta"><span class="d-chip">👥 <span data-diff-bots></span></span>` +
        `<span class="d-chip xp">✦ ×${diff.xpMul}</span>` +
        (diff.boss ? '<span class="d-chip boss">👑</span>' : '') +
        `</span>`;
      btn.addEventListener('click', () => {
        setDifficulty(id);
        refreshMenu();
      });
      el.diffRow.appendChild(btn);
    }
  }
  if (el.skinRow) {
    el.skinRow.innerHTML = '';
    for (const id of SKIN_IDS) {
      const skin = SKINS[id];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'skin-swatch';
      btn.dataset.skin = id;
      btn.innerHTML =
        `<span class="sw" style="--main:${skin.main};--accent:${skin.accent};--dark:${skin.dark}"></span>` +
        `<span class="sk-name"></span><span class="lock"></span>`;
      btn.addEventListener('click', () => {
        if (profile.skins.includes(id)) {
          setSkin(id);
          refreshMenu();
        } else {
          showToast(t('skinLocked'), 1700);
        }
      });
      el.skinRow.appendChild(btn);
    }
  }
}

/* ------------------------------------------------------------------ menu render */

export function refreshMenu() {
  renderDifficulty();
  renderSkins();
  updateRecordsUI();
  renderMissions();
  renderSecrets();
  updateMissionTracker();
}

function renderDifficulty() {
  if (!el.diffRow) return;
  for (const btn of el.diffRow.querySelectorAll('.diff-btn')) {
    const id = btn.dataset.diff;
    const diff = DIFFICULTIES[id];
    if (!diff) continue;
    btn.classList.toggle('active', profile.difficulty === id);
    btn.setAttribute('aria-pressed', profile.difficulty === id ? 'true' : 'false');
    const name = btn.querySelector('[data-diff-name]');
    const desc = btn.querySelector('[data-diff-desc]');
    const bots = btn.querySelector('[data-diff-bots]');
    if (name) name.textContent = t(diff.labelKey);
    if (desc) desc.textContent = t(diff.descKey);
    if (bots) bots.textContent = String(botCountFor(diff));
    const bossChip = btn.querySelector('.d-chip.boss');
    if (bossChip) bossChip.title = t('bossIncluded');
  }
  const diff = DIFFICULTIES[profile.difficulty] || DIFFICULTIES.normal;
  setText('diffMeta', el.diffMeta, `${botCountFor(diff)} ${t('bots')}${diff.boss ? ' · 👑 ' + t('boss') : ''}`);
}

function renderSkins() {
  if (!el.skinRow) return;
  for (const btn of el.skinRow.querySelectorAll('.skin-swatch')) {
    const id = btn.dataset.skin;
    const skin = SKINS[id];
    if (!skin) continue;
    const unlocked = profile.skins.includes(id);
    btn.classList.toggle('active', profile.skin === id);
    btn.classList.toggle('locked', !unlocked);
    btn.setAttribute('aria-pressed', profile.skin === id ? 'true' : 'false');
    btn.title = unlocked ? t(skin.key) : t('skinLocked');
    const name = btn.querySelector('.sk-name');
    const lock = btn.querySelector('.lock');
    if (name) name.textContent = t(skin.key);
    if (lock) lock.textContent = unlocked ? (profile.skin === id ? '✓' : '') : '🔒';
  }
  const current = SKINS[profile.skin] || SKINS.standard;
  setText('skinMeta', el.skinMeta, t(current.key));
}

function renderMissions() {
  if (el.missionsList) {
    const rows = MISSIONS.map((mission) => {
      const p = missionProgress(mission, profile.missions);
      const objective = p.objectives[0];
      const active = profile.activeMission === mission.id;
      const actLabel = p.done
        ? '✓ ' + t('completed')
        : active ? '📌 ' + t('tracked') : t('track');
      return `<div class="mission-card${p.done ? ' done' : ''}${active ? ' active' : ''}">
        <span class="m-ico">${mission.icon}</span>
        <div class="m-body">
          <div class="m-title">${escapeHtml(loc(mission.title))}<span class="m-xp">+${mission.xp} XP</span></div>
          <div class="m-desc">${escapeHtml(loc(mission.desc))}</div>
          <div class="m-obj"><span>${escapeHtml(loc(objective.label))} ${objective.count}/${objective.target}</span>${mission.skin ? `<span title="${escapeHtml(t(SKINS[mission.skin].key))}">👕</span>` : ''}</div>
          <div class="m-bar"><div style="width:${Math.round(p.ratio * 100)}%"></div></div>
          <button class="m-act" type="button" data-mission="${mission.id}"${p.done ? ' disabled' : ''}>${actLabel}</button>
        </div>
      </div>`;
    });
    el.missionsList.innerHTML = rows.join('');
  }
  setText('missionsBadge', el.missionsBadge, `${completedMissionCount(profile.missions)}/${MISSIONS.length}`);
  renderDaily();
  renderActiveMini();
}

function renderDaily() {
  if (!el.dailyCard) return;
  const daily = normalizeDaily(profile.daily, todayKey());
  const tpl = dailyTemplate(daily.missionId);
  const ratio = Math.min(1, daily.count / tpl.target);
  el.dailyCard.className = 'daily-card' + (daily.done ? ' done' : '');
  el.dailyCard.innerHTML = `<span class="dc-ico">${tpl.icon}</span>
    <div class="dc-body">
      <div class="dc-title">${escapeHtml(t('dailyChallenge'))} · ${escapeHtml(loc(tpl.title))}</div>
      <div class="dc-desc">${escapeHtml(loc(tpl.desc))}</div>
      <div class="m-bar"><div style="width:${Math.round(ratio * 100)}%"></div></div>
    </div>
    <div class="dc-side">${daily.done ? '✓ ' + esc(t('dailyDone')) : daily.count + '/' + tpl.target}
      <small>+${tpl.xp} XP · ${esc(t('dailyResets'))}</small>
    </div>`;
}
function esc(s) { return escapeHtml(s); }

function renderActiveMini() {
  if (!el.activeMissionMini) return;
  const mission = MISSION_BY_ID[firstIncompleteMission(profile.missions, profile.activeMission)] || MISSIONS[0];
  const p = missionProgress(mission, profile.missions);
  const o = p.objectives[0];
  el.activeMissionMini.innerHTML = `<span class="mm-ico">${mission.icon}</span>
    <div class="mm-body">
      <div class="mm-title">${escapeHtml(loc(mission.title))}</div>
      <div class="mm-obj">${escapeHtml(loc(o.label))}</div>
    </div>
    <span class="mm-count">${o.count}/${o.target}</span>`;
}

function renderSecrets() {
  if (!el.secretsGrid) return;
  el.secretsGrid.innerHTML = SECRETS.map((secret) => {
    const found = profile.secrets.includes(secret.id);
    return `<div class="secret-card${found ? ' found' : ''}">
      <div class="s-ico">${found ? secret.icon : '🔒'}</div>
      <div class="s-name">${found ? escapeHtml(t(secret.key)) : '???'}</div>
      <div class="s-hint">${escapeHtml(t(secret.hintKey))}</div>
    </div>`;
  }).join('');
  setText('secretsBadge', el.secretsBadge, `${secretCount(profile)}/${SECRETS.length}`);
}

export function showToast(message, ms = 1800) {
  const translated = t(message);
  toast(translated === message ? message : translated, ms);
}

export function applySoundUI() {
  const icon = getSound() ? '🔊' : '🔇';
  if (el.soundBtn) el.soundBtn.textContent = icon;
  if (el.soundBtn2) el.soundBtn2.textContent = icon;
}

export function applyLangUI() {
  applyLanguage();
  if (el.langBtn) el.langBtn.textContent = getLang() === 'it' ? '🇮🇹 IT' : '🇬🇧 EN';
  refreshMenu();
  refreshPauseInfo();
}

export function updateRecordsUI() {
  const xp = xpProgress(profile.xp);
  if (el.levelBadge) el.levelBadge.textContent = `${t('levelShort')} ${xp.level}`;
  if (el.xpFill) el.xpFill.style.width = Math.round(xp.ratio * 100) + '%';
  if (el.xpText) el.xpText.textContent = `${profile.xp} XP`;
  if (el.records) {
    el.records.innerHTML =
      `🏆 ${t('records')}: <b>${stats.wins}</b> ${t('wins')} · 💀 <b>${stats.kills}</b> ${t('totalKills')} · ` +
      `🥇 ${t('bestPlace')}: <b>N°${stats.bestPlace}</b> · ⚡ max <b>${stats.maxStreak}</b>`;
  }
  if (el.diffMeta) renderDifficulty();
}

export function updateStreakUI() {
  if (!el.streakBox) return;
  if (el.streakVal) el.streakVal.textContent = G.streak;
  el.streakBox.classList.toggle('hidden', G.streak < 2);
}

/* ------------------------------------------------------------------ end / pause */

function accuracy() {
  return G.matchShots > 0 ? Math.round((G.matchHits / G.matchShots) * 100) : 0;
}

export function showEnd({ won, place, abandoned = false }) {
  const total = (G.bots ? G.bots.length : 0) + 1;
  if (el.endIcon) el.endIcon.textContent = abandoned ? '🚪' : won ? '🏆' : '💀';
  if (el.endTitle) {
    el.endTitle.textContent = abandoned
      ? '🚪 ' + t('abandoned')
      : won ? '🏆 ' + t('victory') : '💀 ' + t('gameover');
  }
  if (el.endInfo) {
    el.endInfo.textContent = won ? t('survivor') : `${t('position')}: ${place}/${total}`;
  }
  if (el.endKills) el.endKills.textContent = `${t('eliminations')}: ${G.kills}`;
  if (el.endStats) {
    el.endStats.textContent = `${t('shots')}: ${G.matchShots} · ${t('accuracy')}: ${accuracy()}% · ${t('streak')}: ${G.streak}`;
  }
  const res = G.lastResult;
  if (el.endXp) el.endXp.textContent = '+' + (res ? res.xp : 0) + ' XP';
  const xp = xpProgress(profile.xp);
  if (el.endXpFill) el.endXpFill.style.width = Math.round(xp.ratio * 100) + '%';
  if (el.endXpText) {
    const leveled = res && res.result && res.result.leveled;
    el.endXpText.textContent = leveled
      ? `⬆ ${t('newLevel')} · ${t('levelShort')} ${xp.level}`
      : xp.next == null ? `${t('levelShort')} ${xp.level} · ${t('maxLevel')}` : `${t('levelShort')} ${xp.level} · ${xp.needed} ${t('toNext')}`;
  }
  if (el.endMission) {
    const parts = [];
    for (const m of G.matchCompleted || []) {
      parts.push(`${m.icon} ${loc(m.title)} +${Math.round((m.xp || 0) * ((G.diff && G.diff.xpMul) || 1))} XP`);
    }
    if (G.matchDailyDone) parts.push(`📅 ${t('dailyDone')} ✓`);
    if (parts.length) {
      el.endMission.classList.remove('hidden');
      el.endMission.innerHTML = `🎯 ${t('missionDone')}:<br>${parts.map(escapeHtml).join('<br>')}`;
    } else {
      el.endMission.classList.add('hidden');
    }
  }
  if (el.endRecords) {
    el.endRecords.innerHTML = `🏆 ${t('records')}: <b>${stats.wins}</b> ${t('wins')} · 💀 <b>${stats.kills}</b> ${t('totalKills')} · ` +
      `🥇 ${t('bestPlace')}: <b>N°${stats.bestPlace}</b>`;
  }
  if (!won) stopConfetti();
  el.endOverlay?.classList.remove('hidden');
}

export function refreshPauseInfo() {
  if (!el.pauseMission) return;
  const mission = MISSION_BY_ID[firstIncompleteMission(profile.missions, profile.activeMission)] || MISSIONS[0];
  const p = missionProgress(mission, profile.missions);
  const o = p.objectives[0];
  el.pauseMission.textContent = `🎯 ${loc(mission.title)} · ${loc(o.label)} ${o.count}/${o.target}`;
}

/* ------------------------------------------------------------------ HUD */

export function updateMissionTracker() {
  const mission = MISSION_BY_ID[firstIncompleteMission(profile.missions, profile.activeMission)] || MISSIONS[0];
  const p = missionProgress(mission, profile.missions);
  const o = p.objectives[0];
  setText('mIcon', el.missionIcon, mission.icon);
  setText('mTitle', el.missionTitle, loc(mission.title));
  setText('mCount', el.missionCount, p.objectives.map(x => `${x.count}/${x.target}`).join(' '));
  setText('mObj', el.missionObj, loc(o.label));
  setWidth('mFill', el.missionFill, p.ratio * 100);
  setClass('mTracker', el.missionTracker, 'done', p.done);
  const daily = normalizeDaily(profile.daily, todayKey());
  const tpl = dailyTemplate(daily.missionId);
  const html = `📅 ${escapeHtml(loc(tpl.title))}: <b>${daily.done ? '✓' : daily.count + '/' + tpl.target}</b>`;
  setHtml('dailyMini', el.dailyMini, html);
  setClass('dailyMiniShow', el.dailyMini, 'show', true);
}

export function updateHud() {
  const p = G.player;
  if (!p) return;
  const hp = Math.max(0, Math.round(p.hp));
  setWidth('hp', el.hpFill, hp);
  setClass('hpCrit', el.hpFill, 'critical', hp < 35);
  setText('hpVal', el.hpVal, String(hp));
  const shield = Math.max(0, Math.round(p.shield || 0));
  const hasShield = p.maxShield > 0 || shield > 0;
  setClass('shWrap', el.shieldWrap, 'active', shield > 0);
  setWidth('shield', el.shieldFill, p.maxShield ? (shield / p.maxShield) * 100 : 0);
  setText('shieldVal', el.shieldVal, hasShield ? `🛡 ${shield}` : '');
  setText('kills', el.killsVal, String(G.kills));
  setText('alive', el.aliveVal, String(G.bots.filter(b => b.alive).length + 1));

  updateMissionTracker();

  const w = WEAPONS[p.weapon] || WEAPONS.fists;
  setText('wName', el.weaponName, w.name);
  const imgSrc = `art/weapons/${p.weapon}.webp`;
  if (el.weaponImg && cache.wImg !== imgSrc) { el.weaponImg.src = imgSrc; cache.wImg = imgSrc; }
  setText('wRar', el.weaponRar,
    p.weapon === 'fists'
      ? (p.gunWeapon ? '👊 ' + t('fists') : t('common'))
      : p.gunLeg ? t('legend') : t('common'));
  if (el.weaponAmmo) {
    if (p.weapon === 'fists' || !p.gunWeapon) {
      setText('wAmmo', el.weaponAmmo, '∞');
      setClass('wAmmoLow', el.weaponAmmo, 'low', false);
    } else {
      const max = WEAPONS[p.gunWeapon].ammo;
      setText('wAmmo', el.weaponAmmo, Math.max(0, Math.round(p.ammo)) + '/' + max);
      setClass('wAmmoLow', el.weaponAmmo, 'low', p.ammo <= max * 0.2);
    }
  }
  setClass('wLegend', el.weaponBox, 'legend', !!p.gunLeg);
  setClass('wLegendMode', el.weaponBox, 'legend-mode', G.legendT > 0);

  if (el.ammoPips) {
    let pipsHtml = '';
    if (p.weapon !== 'fists' && p.gunWeapon) {
      const max = WEAPONS[p.gunWeapon].ammo;
      const ratio = Math.max(0, Math.min(1, p.ammo / max));
      const filled = Math.round(ratio * 10);
      pipsHtml = Array.from({ length: 10 }, (_, i) => `<i class="${i < filled ? 'on' : ''}"></i>`).join('');
    }
    setHtml('pips', el.ammoPips, pipsHtml);
  }

  // Two weapon slots.
  const hasAnyGun = !!(p.weaponSlots && p.weaponSlots.some(Boolean));
  for (let i = 0; i < 2; i++) {
    const node = el['slot' + i];
    if (!node) continue;
    const slot = p.weaponSlots && p.weaponSlots[i];
    const active = !!slot && p.activeSlot === i && !p.meleeMode;
    const nameEl = node.querySelector('.slot-name');
    const name = slot ? WEAPONS[slot.key].name + (slot.leg ? ' ★' : '') : '—';
    setText('slotName' + i, nameEl, name);
    setClass('slotActive' + i, node, 'active', active);
    setClass('slotEmpty' + i, node, 'empty', !slot);
    setClass('slotLeg' + i, node, 'leg', !!(slot && slot.leg));
  }

  if (el.switchBtn) {
    setClass('switchHidden', el.switchBtn, 'hidden', !hasAnyGun && !p.gunWeapon);
    if (hasAnyGun || p.gunWeapon) {
      let target = null;
      if (p.meleeMode) target = p.weaponSlots && p.weaponSlots[p.activeSlot];
      if (!target && p.weaponSlots) target = p.weaponSlots.find(Boolean);
      setText('switchLabel', el.switchBtn,
        p.meleeMode && target ? '🔫 ' + WEAPONS[target.key].name : '👊 ' + t('fists'));
    }
  }

  // Action buttons.
  setText('medkits', el.medkitCount, String(p.medkits || 0));
  setClass('medkitOff', el.medkitBtn, 'off', !(p.medkits > 0) || p.hp >= p.maxHp);
  setText('grenades', el.grenadeCount, String(p.grenades || 0));
  setClass('grenadeOff', el.grenadeBtn, 'off', !(p.grenades > 0));
  if (el.dashCd) {
    const ready = p.dashCd <= 0;
    setText('dashCd', el.dashCd, ready ? '✓' : p.dashCd.toFixed(1));
    setClass('dashCool', el.dashBtn, 'cooling', !ready);
    setClass('dashOff', el.dashBtn, 'off', !ready);
    setClass('dashReady', el.dashBtn, 'ready', ready);
  }

  // Storm.
  const storm = G.storm;
  let stormText;
  if (storm.state === 'wait') stormText = `${t('stormIn')} ${Math.max(0, Math.ceil(storm.timer))}s`;
  else if (storm.state === 'shrink') stormText = t('stormComing');
  else if (storm.state === 'end') stormText = t('stormFinal');
  else stormText = '';
  setText('stormVal', el.stormVal, stormText);
  if (el.stormTimerRing) {
    const ratio = storm.state === 'wait' ? 1 - storm.timer / STORM_WAIT : 0;
    const pct = Math.round(ratio * 100) + '%';
    if (cache.stormRing !== pct) { el.stormTimerRing.style.setProperty('--p', pct); cache.stormRing = pct; }
  }
  setClass('stormWarn', el.stormBox, 'warn', storm.state === 'shrink');

  // Boss bar.
  const boss = G.bots.find(b => b.alive && b.boss);
  setClass('bossShow', el.bossBox, 'hidden', !boss);
  if (boss) {
    setText('bossIcon', el.bossIcon, boss.icon || '👑');
    setText('bossName', el.bossName, t(boss.nameKey || 'enemyCaptain'));
    setWidth('bossHp', el.bossHpFill, (boss.hp / Math.max(1, boss.maxHp)) * 100);
    setWidth('bossShield', el.bossShieldFill, boss.maxShield ? (boss.shield / boss.maxShield) * 100 : 0);
    setText('bossHp', el.bossHp, `${Math.ceil(boss.hp)}${boss.maxShield ? ' + ' + Math.ceil(Math.max(0, boss.shield)) : ''}`);
  }

  // Buff chips.
  const chips = [];
  if (p.speedT > 0) chips.push(`<span class="buff-chip speed">⚡ ${Math.ceil(p.speedT)}s</span>`);
  if (p.damageT > 0) chips.push(`<span class="buff-chip dmg">🔥 ${Math.ceil(p.damageT)}s</span>`);
  if (G.legendT > 0) chips.push(`<span class="buff-chip legend">👑 ${Math.ceil(G.legendT)}s</span>`);
  if (p.burnT > 0) chips.push(`<span class="buff-chip burn">♨️ ${Math.ceil(p.burnT)}s</span>`);
  if (p.slowT > 0) chips.push(`<span class="buff-chip burn">❄️ ${Math.ceil(p.slowT)}s</span>`);
  setHtml('buffs', el.buffs, chips.join(''));

  setClass('dropShow', el.dropAlert, 'hidden', !G.dropActive);
  setClass('vignette', el.vignette, 'active', hp < 35);
  setClass('hudLegend', el.hud, 'legend', G.legendT > 0);
}

export function updateBotBars() {
  if (!el.botBars) return;
  const used = new Set();
  for (const b of G.bots) {
    if (!b.alive || !G.camera) continue;
    const v = b.pos.clone().add(new THREE.Vector3(0, b.boss ? 2.7 : 2.1, 0)).project(G.camera);
    if (v.z > 1) continue;
    const x = ((v.x + 1) / 2) * window.innerWidth;
    const y = ((-v.y + 1) / 2) * window.innerHeight;
    if (x < -20 || x > window.innerWidth + 20 || y < -20 || y > window.innerHeight + 20) continue;
    let bar = b.barEl;
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'botbar' + (b.boss ? ' boss' : '');
      bar.appendChild(document.createElement('div'));
      el.botBars.appendChild(bar);
      b.barEl = bar;
    }
    used.add(b);
    bar.style.left = x + 'px';
    bar.style.top = y + 'px';
    const ratio = Math.max(0, Math.min(1, b.hp / Math.max(1, b.maxHp)));
    bar.firstChild.style.width = Math.round(ratio * 100) + '%';
  }
  for (const b of G.bots) {
    if (b.barEl && !used.has(b) && b.barEl.parentNode) {
      b.barEl.parentNode.removeChild(b.barEl);
      b.barEl = null;
    }
  }
}

export function drawMinimap() {
  if (!minimapCtx || !G.player) return;
  const ctx = minimapCtx;
  const S = 110;
  const scale = S / (MAP_HALF * 2.3);
  ctx.clearRect(0, 0, S, S);
  const cx = S / 2, cy = S / 2;
  ctx.fillStyle = 'rgba(18,26,46,.72)';
  ctx.fillRect(0, 0, S, S);
  ctx.strokeStyle = 'rgba(255,255,255,.16)';
  ctx.strokeRect(0.5, 0.5, S - 1, S - 1);

  ctx.strokeStyle = '#ff6b5e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx + G.storm.cx * scale, cy + G.storm.cz * scale, Math.max(0.5, G.storm.r * scale), 0, Math.PI * 2);
  ctx.stroke();
  if (G.storm.state === 'wait') {
    ctx.strokeStyle = 'rgba(127,212,255,.85)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx + G.storm.cx * scale, cy + G.storm.cz * scale, Math.max(0.5, G.storm.targetR * scale), 0, Math.PI * 2);
    ctx.stroke();
  }

  // Supply drop marker.
  for (const it of G.loot) {
    if (!it.supply) continue;
    ctx.fillStyle = '#ff9a3a';
    ctx.fillRect(cx + it.pos.x * scale - 2.2, cy + it.pos.z * scale - 2.2, 4.4, 4.4);
  }

  for (const b of G.bots) {
    if (!b.alive) continue;
    const color = '#' + ((b.arch && b.arch.color) || 0xff6b5e).toString(16).padStart(6, '0');
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx + b.pos.x * scale, cy + b.pos.z * scale, b.boss ? 4 : 2.3, 0, Math.PI * 2);
    ctx.fill();
    if (b.boss) {
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  }
  const px = cx + G.player.pos.x * scale, py = cy + G.player.pos.z * scale;
  ctx.fillStyle = '#5ee0ff';
  ctx.beginPath();
  ctx.arc(px, py, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.85)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(px + G.aimDir.x * 7, py + G.aimDir.z * 7);
  ctx.stroke();
}

export function updateFps() {
  if (!el.fpsBox) return;
  el.fpsBox.textContent = `${Math.round(G.fpsAvg)} ${t('fps')} · ${G.curDpr.toFixed(2)}x`;
}

export function resetHud() {
  resetCache();
  if (el.killFeed) el.killFeed.innerHTML = '';
  el.pickupBar?.classList.add('hidden');
  el.dropAlert?.classList.add('hidden');
  el.streakBox?.classList.add('hidden');
  el.vignette?.classList.remove('active');
  el.hpFill?.classList.remove('critical');
  el.endOverlay?.classList.add('hidden');
  el.pausedOverlay?.classList.add('hidden');
  el.bossBox?.classList.add('hidden');
  el.buffs && (el.buffs.innerHTML = '');
  el.hud?.classList.remove('legend');
  el.missionTracker?.classList.remove('done');
  el.dailyMini?.classList.remove('show');
  for (const b of G.bots) {
    if (b.barEl && b.barEl.parentNode) b.barEl.parentNode.removeChild(b.barEl);
    b.barEl = null;
  }
  if (el.botBars) el.botBars.innerHTML = '';
  if (el.damageNumbers) el.damageNumbers.innerHTML = '';
}
