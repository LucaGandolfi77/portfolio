/** ui.js — interfaccia di Orlog (localizzata EN/IT). */

import { MODES, FACES, FAVORS, TALENTS, RELICS, BOSSES, bossArtId } from './config.js';
import { canBuyTalent } from './progression.js';
import { t, tx } from './i18n.js';
import { favorFlavor } from './dialogue.js';

const $ = (id) => document.getElementById(id);
const faceIcon = (face) => (FACES.find((item) => item.id === face) || {}).icon || '🎲';
const modeName = (mode) => tx(`modes.${mode.id}.name`, mode.name);
const modeDesc = (mode) => tx(`modes.${mode.id}.desc`, mode.desc);
const favorName = (favor) => tx(`favors.${favor.id}.name`, favor.name);
const favorDesc = (favor) => tx(`favors.${favor.id}.desc`, favor.desc);
const relicName = (relic) => tx(`relics.${relic.id}.name`, relic.name);
const relicDesc = (relic) => tx(`relics.${relic.id}.desc`, relic.desc);
const talentName = (talent) => tx(`talentsList.${talent.id}.name`, talent.name);
const talentDesc = (talent) => tx(`talentsList.${talent.id}.desc`, talent.desc);
const bossTitle = (boss) => tx(`bosses.${boss.id}.title`, '');
const bossName = (boss) => tx(`bosses.${boss.id}.name`, boss.name);

export function toast(message, ms = 2200) {
  const node = $('toast');
  if (!node) return;
  node.textContent = message;
  node.classList.add('show');
  clearTimeout(node._timer);
  node._timer = setTimeout(() => node.classList.remove('show'), ms);
}

export function showScreen(name) {
  ['start', 'game', 'gameover'].forEach((screen) => {
    $(screen + 'Screen').classList.toggle('active', screen === name);
  });
}

let overlayReturnFocus = null;

export function showOverlay(id, visible) {
  const node = $(id);
  if (!node) return;
  const wasHidden = node.classList.contains('hidden');
  node.classList.toggle('hidden', !visible);
  node.setAttribute('aria-hidden', visible ? 'false' : 'true');
  if (visible && wasHidden) {
    overlayReturnFocus = document.activeElement;
    const focusable = node.querySelector('button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])');
    if (focusable) setTimeout(() => { try { focusable.focus({ preventScroll: true }); } catch (e) { /* noop */ } }, 20);
  } else if (!visible && !wasHidden) {
    if (overlayReturnFocus && typeof overlayReturnFocus.focus === 'function') {
      try { overlayReturnFocus.focus({ preventScroll: true }); } catch (e) { /* noop */ }
    }
    overlayReturnFocus = null;
  }
}

export function showDialogue(text, ms = 4200) {
  const node = $('bossDialogue');
  if (!node) return;
  if (!text) { node.classList.remove('show'); return; }
  node.textContent = text;
  node.classList.add('show');
  clearTimeout(node._timer);
  node._timer = setTimeout(() => node.classList.remove('show'), ms);
}

export function renderModes(active, onSelect) {
  const holder = $('modeRow');
  holder.innerHTML = MODES.map((mode) => `<button class="mode-card glass-card ${mode.id === active ? 'on' : ''}" data-mode="${mode.id}" aria-pressed="${mode.id === active}">
    <span class="emoji">${mode.emoji}</span>${modeName(mode)}<small>${modeDesc(mode)}</small></button>`).join('');
  holder.querySelectorAll('[data-mode]').forEach((button) => button.addEventListener('click', () => onSelect(button.dataset.mode)));
}

export function renderDice(id, dice, locked, clickable, onToggle) {
  const holder = $(id);
  holder.innerHTML = dice.map((face, index) => {
    const faceDef = FACES.find((item) => item.id === face);
    const label = faceDef ? tx('faces.' + faceDef.id, faceDef.name) : 'die';
    return `<button class="dice ${locked && locked[index] ? 'locked' : ''}" data-die="${index}" ${clickable ? '' : 'disabled'} title="${label}" aria-label="${label}${locked && locked[index] ? ' · ' + t('game.locked') : ''}">${faceIcon(face)}</button>`;
  }).join('');
  if (clickable) holder.querySelectorAll('[data-die]').forEach((button) => button.addEventListener('click', () => onToggle(Number(button.dataset.die))));
}

export function rollAnimation(id) {
  const holder = $(id);
  if (!holder) return;
  holder.querySelectorAll('.dice').forEach((die) => {
    die.classList.add('rolling');
    setTimeout(() => die.classList.remove('rolling'), 320);
  });
}

export function hitAnimation(id, sides) {
  const holder = $(id);
  if (!holder) return;
  holder.querySelectorAll('.dice').forEach((die) => {
    const face = die.title;
    if ((sides === 'player' && (face === 'melee' || face === 'ranged')) || (sides === 'enemy' && face === 'steal')) {
      die.classList.add('hit');
      setTimeout(() => die.classList.remove('hit'), 320);
    }
  });
}

export function updateHUD(match, name = 'Challenger') {
  const player = match.player, enemy = match.enemy;
  $('roundBadge').textContent = match.rounds === Infinity ? t('game.wave', { n: match.round }) : t('game.round', { n: match.round });
  $('phaseBadge').textContent = t(`phases.${match.phase}`) || match.phase.toUpperCase();
  $('comboBadge').textContent = '×' + (match.combo || 1);
  $('enemyName').textContent = name;
  $('enemyHpVal').textContent = String(enemy.hp);
  $('playerHpVal').textContent = String(player.hp);
  $('enemyTokens').textContent = String(enemy.tokens);
  $('playerTokens').textContent = String(player.tokens);
  $('enemyHpBar').style.width = Math.max(0, (enemy.hp / match.maxHp) * 100) + '%';
  $('playerHpBar').style.width = Math.max(0, (player.hp / match.maxHp) * 100) + '%';
  $('favorTokens').textContent = String(player.tokens);
  $('relicRow').innerHTML = player.relics.map((id) => {
    const relic = RELICS.find((item) => item.id === id);
    return relic ? `<span class="relic">${relic.emoji} ${relicName(relic)}</span>` : '';
  }).join('');
}

export function renderFavors(match, onChoose) {
  const holder = $('favorGrid');
  const cost = (favor) => match.mutators.includes('free') ? 1 : (match.player.relics.includes('runes') ? Math.max(1, favor.cost - 1) : favor.cost);
  holder.innerHTML = FAVORS.map((favor) => {
    const price = cost(favor);
    return `<button class="favor-btn" data-favor="${favor.id}" ${match.player.tokens < price ? 'disabled' : ''} title="${favorName(favor)} — ${favorDesc(favor)}" aria-label="${favorName(favor)}: ${favorDesc(favor)} · ${price} ⌘">
      ${favor.icon} <b>${favorName(favor)}</b> · ${price}⌘<br><small>${favorDesc(favor)}</small></button>`;
  }).join('');
  holder.querySelectorAll('[data-favor]').forEach((button) => button.addEventListener('click', () => onChoose(button.dataset.favor)));
}

export function renderLog(events, sideNames = {}) {
  const holder = $('resLog');
  const actorName = (side) => side === 'player' ? t('log.player') : (sideNames.enemy || t('game.enemy'));
  const suffix = (side) => side === 'player' ? 'Player' : 'Enemy';
  const entries = [];
  for (const event of events) {
    const actor = actorName(event.side);
    const key = (base) => `log.${base}${suffix(event.side)}`;
    if (event.type === 'favor') {
      const favor = FAVORS.find((item) => item.id === event.id || item.name === event.name);
      const name = favor ? favorName(favor) : event.name;
      entries.push({ type: 'favor', text: t(key('favor'), { actor, favor: name }) });
      const flavor = favor ? favorFlavor(favor.id) : '';
      if (flavor) entries.push({ type: 'flavor', text: flavor });
    }
    if (event.type === 'damage') entries.push({ type: 'damage', text: t(key('damage'), { actor, amount: event.amount }) });
    if (event.type === 'heal') entries.push({ type: 'heal', text: t(key('heal'), { actor, amount: event.amount }) });
    if (event.type === 'steal') entries.push({ type: 'steal', text: t(key('steal'), { actor, amount: event.amount }) });
    if (event.type === 'gain') entries.push({ type: 'gain', text: t(key('gain'), { actor, amount: event.amount }) });
    if (event.type === 'block') entries.push({ type: 'block', text: t(key('block'), { actor, kind: event.kind === 'ranged' ? t('game.ranged') : t('game.melee') }) });
    if (event.type === 'swapHp') entries.push({ type: 'swapHp', text: t('log.swapHp') });
    if (event.type === 'cancel') entries.push({ type: 'cancel', text: t('log.cancel') });
    if (event.type === 'end') entries.push({ type: 'end', text: event.winner === 'player' ? t('log.endWin') : t('log.endLose') });
  }
  holder.innerHTML = entries.map((entry) => `<div class="entry ${entry.type}">${entry.text}</div>`).join('');
  holder.classList.remove('hidden');
}

export function renderLore() {
  $('loreList').innerHTML = BOSSES.map((boss) => `<div class="lore-card" data-boss="${boss.id}">
    <img class="lore-portrait" src="./models/portraits/${bossArtId(boss.id)}.png" alt="${bossName(boss)}" loading="lazy" />
    <span class="lore-main"><b>${bossName(boss)}</b>${bossTitle(boss) ? ` <small class="lore-title">${bossTitle(boss)}</small>` : ''}
    <small>${tx(`bosses.${boss.id}.lore`, boss.lore)}</small></span>
  </div>`).join('');
}

export function renderTalents(progress, handlers) {
  const holder = $('talentList');
  const stars = Object.values(progress.stars || {}).reduce((sum, value) => sum + value, 0);
  holder.innerHTML = `<div><b>${t('talents.stars', { n: stars })}</b> · ${t('talents.xp', { n: progress.xp || 0 })}<small>${t('talents.intro')}</small></div>` +
    TALENTS.map((talent) => {
      const owned = (progress.talents || []).includes(talent.id);
      const available = canBuyTalent(progress, talent.id);
      return `<div class="${owned ? 'owned' : available ? '' : 'locked'}" data-talent="${talent.id}" role="button" tabindex="0" aria-label="${talentName(talent)} · ${talent.cost}★ — ${talentDesc(talent)}${owned ? ' ✓' : ''}">${talent.emoji} <b>${talentName(talent)}</b> · ${talent.cost}★<small>${talentDesc(talent)}${owned ? t('talents.owned') : ''}</small></div>`;
    }).join('') +
    `<div><b>${t('talents.relicTitle')}</b></div>` +
    RELICS.map((relic) => {
      const equipped = (progress.relics || []).includes(relic.id);
      return `<div class="${equipped ? 'owned' : ''} ${stars < RELICS.indexOf(relic) * 3 ? 'locked' : ''}" data-relic="${relic.id}" role="button" tabindex="0" aria-label="${relicName(relic)} — ${relicDesc(relic)}${equipped ? ' ✓' : ''}">${relic.emoji} <b>${relicName(relic)}</b><small>${relicDesc(relic)}${equipped ? t('talents.equipped') : ''}</small></div>`;
    }).join('');
  const activate = (node, handler) => {
    node.addEventListener('click', handler);
    node.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); handler(); }
    });
  };
  holder.querySelectorAll('[data-talent]').forEach((node) => activate(node, () => handlers.onTalent(node.dataset.talent)));
  holder.querySelectorAll('[data-relic]').forEach((node) => activate(node, () => handlers.onRelic(node.dataset.relic)));
}
