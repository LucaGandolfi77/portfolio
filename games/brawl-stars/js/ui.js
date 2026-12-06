/* DOM lobby, HUD and result screens. */
import { ROSTER, byId } from './roster.js';
import { t, getLang, setLang } from './strings.js';

const $ = (id) => document.getElementById(id);
const fmtTime = (s) => {
  const n = Math.max(0, Math.ceil(s));
  return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
};
const pct = (v, max) => `${Math.max(6, Math.min(100, (v / max) * 100))}%`;

export function initUI(callbacks = {}) {
  const state = { brawler: 'rocco', mode: 'gemgrab', lang: getLang(), lastKill: 0 };
  const rosterEl = $('roster');
  const modeEl = $('mode-row');
  const playBtn = $('play-btn');
  const langBtn = $('lang-btn');

  function applyLang() {
    document.documentElement.lang = state.lang;
    $('choose-label').textContent = t('choose');
    $('lobby-subtitle').textContent = t('subtitle');
    $('play-btn').querySelector('span').textContent = t('play');
    $('play-mode').textContent = t(state.mode);
    $('controls-hint').textContent = matchMedia('(pointer: coarse)').matches ? t('controlsTouch') : t('controlsDesktop');
    $('mode-label').textContent = t(state.mode).toUpperCase();
    langBtn.textContent = state.lang === 'it' ? 'EN' : 'IT';
    document.querySelectorAll('.mode-card').forEach((b) => {
      const key = b.dataset.mode;
      b.querySelector('b').textContent = t(key);
      b.querySelector('small').textContent = t(key + 'Desc');
    });
    paintDetail();
  }

  function paintRoster() {
    rosterEl.textContent = '';
    for (const b of ROSTER) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'brawler-card' + (b.id === state.brawler ? ' active' : '');
      btn.setAttribute('role', 'option');
      btn.setAttribute('aria-selected', String(b.id === state.brawler));
      btn.innerHTML = `<span class="role-dot" style="color:${b.color};background:${b.color}"></span>
        <img src="${b.icon}" alt="${b.name}" loading="lazy">
        <b>${b.name}</b><small>${b.role}</small>`;
      btn.addEventListener('click', () => {
        state.brawler = b.id;
        paintRoster();
        paintDetail();
        if (callbacks.onSelect) callbacks.onSelect(b.id);
      });
      rosterEl.append(btn);
    }
  }

  function paintDetail() {
    const b = byId(state.brawler);
    $('detail-portrait').src = b.icon;
    $('detail-portrait').alt = b.name;
    $('detail-role').textContent = b.role;
    $('detail-name').textContent = b.name;
    $('detail-desc').textContent = b.desc;
    $('stat-hp').style.width = pct(b.hp, 6000);
    $('stat-speed').style.width = pct(b.speed, 4.1);
    $('stat-range').style.width = pct(b.attack.range, 10);
    const rows = [
      ['⚔', 'attack', b.attack.label, b.attack.hint],
      ['★', 'super', b.super.label, b.super.hint],
      ['⚙', 'gadget', b.gadget.label, b.gadget.hint],
      ['✦', 'star', b.star.label, b.star.hint]
    ];
    $('ability-list').innerHTML = rows.map(([ico, key, label, hint]) => `
      <div class="ability"><div class="ico">${ico}</div><div><em>${t(key)}</em><b>${label}</b><span>${hint}</span></div></div>
    `).join('');
  }

  function selectMode(mode) {
    state.mode = mode;
    document.querySelectorAll('.mode-card').forEach((b) => b.classList.toggle('active', b.dataset.mode === mode));
    $('play-mode').textContent = t(mode);
  }

  document.querySelectorAll('.mode-card').forEach((b) => b.addEventListener('click', () => selectMode(b.dataset.mode)));
  playBtn.addEventListener('click', () => callbacks.onPlay?.({ brawler: state.brawler, mode: state.mode }));
  langBtn.addEventListener('click', () => {
    state.lang = setLang(state.lang === 'it' ? 'en' : 'it');
    applyLang();
    paintRoster();
  });
  $('pause-btn')?.addEventListener('click', () => callbacks.onPause?.());
  $('resume-btn')?.addEventListener('click', () => callbacks.onResume?.());
  $('pause-menu-btn')?.addEventListener('click', () => callbacks.onMenu?.());
  $('retry-btn')?.addEventListener('click', () => callbacks.onRetry?.());
  $('menu-btn')?.addEventListener('click', () => callbacks.onMenu?.());

  function showLobby() {
    $('lobby').classList.remove('hidden');
    $('hud').classList.add('hidden');
    $('result').classList.add('hidden');
    $('pause').classList.add('hidden');
  }
  function showHud() {
    $('lobby').classList.add('hidden');
    $('hud').classList.remove('hidden');
    $('result').classList.add('hidden');
    $('pause').classList.add('hidden');
  }
  function showPause() { $('pause').classList.remove('hidden'); }
  function hidePause() { $('pause').classList.add('hidden'); }
  function showResult(game, result) {
    $('hud').classList.add('hidden');
    $('result').classList.remove('hidden');
    const title = result === 'win' ? t('victory') : result === 'lose' ? t('defeat') : t('draw');
    $('result-title').textContent = title;
    $('result-title').className = result === 'win' ? 'win' : result === 'lose' ? 'lose' : '';
    $('result-mode').textContent = t(game.mode);
    $('result-subtitle').textContent = result === 'win' ? t('winSub') : result === 'lose' ? t('loseSub') : t('drawSub');
    $('result-kills').textContent = game.stats.kills;
    $('result-damage').textContent = game.stats.damage;
    $('result-gems').textContent = game.mode === 'showdown' ? game.stats.cubes : game.stats.gems;
    $('result-gems').nextElementSibling.textContent = game.mode === 'showdown' ? t('cubes') : t('gems');
  }
  function toast(text) {
    const el = $('toast');
    if (!el) return;
    el.textContent = text;
    el.classList.remove('hidden');
    clearTimeout(el._timer);
    el._timer = setTimeout(() => el.classList.add('hidden'), 1800);
  }
  function addKillfeed(text) {
    const el = $('killfeed');
    if (!el) return;
    const row = document.createElement('div');
    row.innerHTML = text;
    el.prepend(row);
    while (el.children.length > 4) el.lastChild.remove();
    setTimeout(() => row.remove(), 4500);
  }

  function updateHud(game) {
    if (!game || !game.player) return;
    const p = game.player;
    const b = byId(p.brawler);
    $('blue-score').textContent = game.mode === 'showdown' ? game.actors.filter((a) => a.alive && a.team === 0 && !a.dummy).length : game.score.blue;
    $('red-score').textContent = game.mode === 'showdown' ? game.actors.filter((a) => a.alive && a.team !== 0 && !a.dummy).length : game.score.red;
    $('blue-label').textContent = game.mode === 'showdown' ? t('alive').toUpperCase() : t('blue').toUpperCase();
    $('red-label').textContent = game.mode === 'showdown' ? t('alive').toUpperCase() : t('red').toUpperCase();
    $('mode-label').textContent = t(game.mode).toUpperCase();
    $('timer').textContent = game.mode === 'training' ? '∞' : fmtTime(game.remaining);
    $('player-name').textContent = b.name;
    $('hp-fill').style.width = pct(p.hp, p.maxHp);
    $('hp-text').textContent = `${Math.max(0, Math.ceil(p.hp))}`;
    const ammo = document.querySelectorAll('#ammo i');
    ammo.forEach((el, i) => el.classList.toggle('on', i < p.ammo));
    const sc = Math.round(p.superCharge);
    $('super-fill').style.width = `${sc}%`;
    $('super-count').textContent = sc >= 100 ? 'READY' : `${sc}%`;
    $('super-btn').classList.toggle('ready', sc >= 100);
    $('super-label').textContent = sc >= 100 ? 'SUPER PRONTO' : 'SUPER';
    $('gadget-count').textContent = p.gadgetCharges;
    $('gadget-btn').disabled = p.gadgetCharges <= 0;
    const respawn = $('respawn');
    if (!p.alive && game.mode !== 'showdown') {
      respawn.classList.remove('hidden');
      $('respawn-label').textContent = t('respawn');
      $('respawn-time').textContent = Math.max(0, Math.ceil(p.respawnTimer));
    } else if (!p.alive && game.mode === 'showdown') {
      respawn.classList.remove('hidden');
      $('respawn-label').textContent = t('eliminated');
      $('respawn-time').textContent = '';
    } else {
      respawn.classList.add('hidden');
    }
    const cd = $('countdown-banner');
    if (game.mode === 'gemgrab' && game.gemCountdown > 0) {
      cd.classList.remove('hidden');
      cd.textContent = `${t('countdown')} ${Math.ceil(15 - game.gemCountdown)}s`;
    } else cd.classList.add('hidden');
  }

  paintRoster();
  applyLang();
  selectMode(state.mode);
  return { state, showLobby, showHud, showPause, hidePause, showResult, toast, addKillfeed, updateHud, selectMode };
}
