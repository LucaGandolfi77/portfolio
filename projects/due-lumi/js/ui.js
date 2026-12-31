/* I DUE LUMI — UI: HUD, diario, menu pausa/inventario/impostazioni, toast */
let menuOpen = false;
let menuTab = 'pause';
let confirmAction = null;
let lastFocus = null;
let toastTimer = 0;
let lastHudKey = '';
let lastMemoryKey = null;
let lastStatsKey = '';
let uiBound = false;

function escapeHtml(value){
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function toast(message, ms){
  const el = document.getElementById('toast');
  if (!el || !message) return;
  el.textContent = String(message);
  el.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-visible'), ms || 2200);
}

function stageStateKey(state){
  switch (state){
    case 'battle': return 'inBattle';
    case 'dialogue': return 'inDialogue';
    case 'story': return 'inStory';
    case 'pause': return 'pause';
    case 'explore': return 'exploring';
    default: return 'title';
  }
}

function objectiveText(){
  if (STATE.flags.finaleSeen) return t('objectiveComplete');
  if (!STATE.flags.dlg_bambina) return t('objectiveFindTito');
  return t('objectiveMemories');
}

function updateAudioButton(){
  const btn = document.getElementById('audioBtn');
  if (!btn) return;
  const off = typeof isMuted === 'function' ? isMuted() : false;
  btn.classList.toggle('is-muted', off);
  btn.setAttribute('aria-pressed', off ? 'true' : 'false');
  btn.title = t(off ? 'audioOff' : 'audioOn');
  btn.setAttribute('aria-label', t('audio') + ': ' + t(off ? 'audioOff' : 'audioOn'));
}

function resetHudCache(){
  lastHudKey = '';
  lastMemoryKey = null;
  lastStatsKey = '';
}

function syncHud(){
  if (typeof PLAYER === 'undefined' || typeof STATE === 'undefined') return;
  const life = Math.max(0, Math.min(PLAYER.maxLife, Number(PLAYER.life) || 0));
  const noxia = Math.max(0, Math.min(PLAYER.maxNoxia, Number(PLAYER.noxia) || 0));
  const lfill = document.getElementById('lfill');
  const nfill = document.getElementById('nfill');
  const ltxt = document.getElementById('ltxt');
  const ntxt = document.getElementById('ntxt');
  if (lfill) lfill.style.width = (life / PLAYER.maxLife * 100) + '%';
  if (nfill) nfill.style.width = (noxia / PLAYER.maxNoxia * 100) + '%';
  if (ltxt) ltxt.textContent = life + '/' + PLAYER.maxLife;
  if (ntxt) ntxt.textContent = noxia + '/' + PLAYER.maxNoxia;

  const zoneId = typeof curRoom !== 'undefined' && curRoom ? curRoom.zone : null;
  const zoneNameText = zoneId ? zoneName(zoneId) : '';
  const chapter = zoneId ? zoneChapter(zoneId) : 1;
  const zoneEl = document.getElementById('zoneName');
  if (zoneEl && zoneEl.textContent !== zoneNameText) zoneEl.textContent = zoneNameText;
  const chapterEl = document.getElementById('chapterChip');
  if (chapterEl){
    const chapterText = t('chapter') + ' ' + chapter;
    if (chapterEl.textContent !== chapterText) chapterEl.textContent = chapterText;
  }

  const state = typeof GAME !== 'undefined' ? GAME.stageState : 'title';
  const stageEl = document.getElementById('stageStateLabel');
  if (stageEl){
    const label = t(stageStateKey(state));
    if (stageEl.textContent !== label) stageEl.textContent = label;
    stageEl.dataset.state = state;
  }

  const memoryCount = document.getElementById('memoryCount');
  if (memoryCount) memoryCount.textContent = STATE.memories.length + '/12';

  const grid = document.getElementById('memoryGrid');
  if (grid){
    const memKey = STATE.memories.slice().sort((a, b) => a - b).join(',');
    if (memKey !== lastMemoryKey){
      lastMemoryKey = memKey;
      let html = '';
      for (let i = 1; i <= 12; i++){
        const found = STATE.memories.indexOf(i) >= 0;
        const label = t(found ? 'memoryFoundLabel' : 'memoryLockedLabel', { n: i });
        html += '<span class="lumi-memory' + (found ? ' is-found' : '') + '" role="img" aria-label="' +
          escapeHtml(label) + '" title="' + escapeHtml(label) + '"><span class="lumi-memory__num">' + i + '</span></span>';
      }
      grid.innerHTML = html;
    }
  }

  const stats = document.getElementById('statsBlock');
  if (stats){
    const statsKey = [life, PLAYER.maxLife, noxia, PLAYER.maxNoxia, STATE.memories.length, STATE.inventory.length, zoneId || '', objectiveText()].join('|');
    if (statsKey !== lastStatsKey){
      lastStatsKey = statsKey;
      stats.innerHTML =
        '<p class="lumi-stats__objective"><b>' + escapeHtml(t('objectiveTitle')) + '</b> ' + escapeHtml(objectiveText()) + '</p>' +
        '<div class="lumi-stats-grid">' +
          '<span class="lumi-stat"><span class="lumi-stat__label">' + escapeHtml(t('light')) + '</span><b class="lumi-stat__value">' + life + '/' + PLAYER.maxLife + '</b></span>' +
          '<span class="lumi-stat"><span class="lumi-stat__label">' + escapeHtml(t('noxia')) + '</span><b class="lumi-stat__value">' + noxia + '/' + PLAYER.maxNoxia + '</b></span>' +
          '<span class="lumi-stat"><span class="lumi-stat__label">' + escapeHtml(t('memories')) + '</span><b class="lumi-stat__value">' + STATE.memories.length + '/12</b></span>' +
        '</div>';
    }
  }

  updateAudioButton();

  if (typeof menuOpen !== 'undefined' && menuOpen){
    const hudKey = [life, PLAYER.maxLife, noxia, PLAYER.maxNoxia, STATE.memories.length, STATE.inventory.length, zoneId || '', state, zoneNameText].join('|');
    if (hudKey !== lastHudKey) lastHudKey = hudKey;
  }
}

function controlListHtml(){
  return '<ul class="lumi-controls">' +
    '<li><kbd>↑↓←→</kbd><span>' + escapeHtml(t('legendMove')) + '</span></li>' +
    '<li><kbd>Z</kbd><span>' + escapeHtml(t('legendConfirm')) + '</span></li>' +
    '<li><kbd>X</kbd><span>' + escapeHtml(t('legendCancel')) + '</span></li>' +
    '<li><kbd>Enter</kbd><span>' + escapeHtml(t('legendPause')) + '</span></li>' +
  '</ul>' +
  '<p class="lumi-controls__touch">' + escapeHtml(t('legendTouch')) + '</p>';
}

function inventoryHtml(){
  if (!STATE.inventory.length){
    return '<p class="lumi-empty">' + escapeHtml(t('emptyBag')) + '</p>';
  }
  return '<ul class="lumi-inv">' + STATE.inventory.map(id => {
    return '<li class="lumi-inv__item">' +
      '<span class="lumi-inv__icon" aria-hidden="true">✦</span>' +
      '<div class="lumi-inv__body">' +
        '<strong class="lumi-inv__name">' + escapeHtml(itemName(id)) + '</strong>' +
        '<p class="lumi-inv__desc">' + escapeHtml(itemDesc(id)) + '</p>' +
      '</div>' +
      '<button type="button" class="lumi-btn lumi-btn--soft lumi-btn--compact" data-action="use" data-use="' + escapeHtml(id) + '">' + escapeHtml(t('use')) + '</button>' +
    '</li>';
  }).join('') + '</ul>';
}

function menuBodyHtml(){
  if (confirmAction === 'new'){
    return '<div class="lumi-confirm">' +
      '<h3 class="lumi-confirm__title">' + escapeHtml(t('confirmNewTitle')) + '</h3>' +
      '<p class="lumi-confirm__text">' + escapeHtml(t('confirmNewText')) + '</p>' +
      '<div class="lumi-confirm__actions">' +
        '<button type="button" class="lumi-btn lumi-btn--primary" data-action="confirm-new">' + escapeHtml(t('confirmNew')) + '</button>' +
        '<button type="button" class="lumi-btn lumi-btn--soft" data-action="cancel-confirm">' + escapeHtml(t('cancel')) + '</button>' +
      '</div>' +
    '</div>';
  }
  if (menuTab === 'inventory'){
    return '<section class="lumi-menu__section">' +
        '<h3 class="lumi-menu__label">' + escapeHtml(t('inventory')) + ' <span class="lumi-chip">' + STATE.inventory.length + '</span></h3>' +
        inventoryHtml() +
      '</section>' +
      '<section class="lumi-menu__section">' +
        '<h3 class="lumi-menu__label">' + escapeHtml(t('stats')) + '</h3>' +
        '<div class="lumi-stats-grid">' +
          '<span class="lumi-stat"><span class="lumi-stat__label">' + escapeHtml(t('light')) + '</span><b class="lumi-stat__value">' + PLAYER.life + '/' + PLAYER.maxLife + '</b></span>' +
          '<span class="lumi-stat"><span class="lumi-stat__label">' + escapeHtml(t('noxia')) + '</span><b class="lumi-stat__value">' + PLAYER.noxia + '/' + PLAYER.maxNoxia + '</b></span>' +
          '<span class="lumi-stat"><span class="lumi-stat__label">' + escapeHtml(t('memories')) + '</span><b class="lumi-stat__value">' + STATE.memories.length + '/12</b></span>' +
        '</div>' +
      '</section>';
  }
  if (menuTab === 'settings'){
    const muted = typeof isMuted === 'function' ? isMuted() : false;
    const lang = typeof getLumiLang === 'function' ? getLumiLang() : 'it';
    return '<section class="lumi-menu__section">' +
        '<h3 class="lumi-menu__label">' + escapeHtml(t('audio')) + '</h3>' +
        '<button type="button" class="lumi-toggle' + (muted ? ' is-off' : '') + '" data-action="mute" aria-pressed="' + (muted ? 'true' : 'false') + '">' +
          '<span class="lumi-toggle__dot" aria-hidden="true"></span><span>' + escapeHtml(t(muted ? 'audioOff' : 'audioOn')) + '</span>' +
        '</button>' +
      '</section>' +
      '<section class="lumi-menu__section">' +
        '<h3 class="lumi-menu__label">' + escapeHtml(t('language')) + '</h3>' +
        '<div class="lumi-lang">' +
          '<button type="button" class="lumi-lang__btn' + (lang === 'it' ? ' is-active' : '') + '" data-action="lang" data-lang="it" aria-pressed="' + (lang === 'it' ? 'true' : 'false') + '">Italiano</button>' +
          '<button type="button" class="lumi-lang__btn' + (lang === 'en' ? ' is-active' : '') + '" data-action="lang" data-lang="en" aria-pressed="' + (lang === 'en' ? 'true' : 'false') + '">English</button>' +
        '</div>' +
      '</section>' +
      '<section class="lumi-menu__section">' +
        '<h3 class="lumi-menu__label">' + escapeHtml(t('controls')) + '</h3>' +
        controlListHtml() +
      '</section>' +
      '<div class="lumi-menu__actions">' +
        '<button type="button" class="lumi-btn lumi-btn--ghost" data-action="new">' + escapeHtml(t('newJourney')) + '</button>' +
        '<button type="button" class="lumi-btn lumi-btn--ghost" data-action="title">' + escapeHtml(t('backToTitle')) + '</button>' +
      '</div>';
  }
  return '<section class="lumi-menu__section">' +
      '<h3 class="lumi-menu__label">' + escapeHtml(t('objectiveTitle')) + '</h3>' +
      '<p class="lumi-objective">' + escapeHtml(objectiveText()) + '</p>' +
    '</section>' +
    '<div class="lumi-menu__actions">' +
      '<button type="button" class="lumi-btn lumi-btn--primary" data-action="resume">' + escapeHtml(t('resume')) + '</button>' +
      '<button type="button" class="lumi-btn lumi-btn--soft" data-action="tab" data-tab="inventory">' + escapeHtml(t('inventory')) + '</button>' +
      '<button type="button" class="lumi-btn lumi-btn--ghost" data-action="new">' + escapeHtml(t('newJourney')) + '</button>' +
      '<button type="button" class="lumi-btn lumi-btn--ghost" data-action="title">' + escapeHtml(t('backToTitle')) + '</button>' +
    '</div>' +
    '<section class="lumi-menu__section">' +
      '<h3 class="lumi-menu__label">' + escapeHtml(t('controls')) + '</h3>' +
      controlListHtml() +
    '</section>';
}

function updateMenu(){
  if (!menuOpen) return;
  const inner = document.getElementById('menuinner');
  if (!inner) return;
  const active = document.activeElement;
  const focusKey = active && active.dataset ? JSON.stringify([active.dataset.action || '', active.dataset.tab || '', active.dataset.use || '']) : '';
  const tabs = [
    ['pause', t('tabPause')],
    ['inventory', t('tabInventory')],
    ['settings', t('tabSettings')]
  ];
  let html = '<div class="lumi-menu__head">' +
    '<div><p class="lumi-kicker lumi-kicker--small">' + escapeHtml(t('title')) + '</p>' +
    '<h2 id="menuTitle" class="lumi-menu__title">' + escapeHtml(t('gameMenu')) + '</h2></div>' +
    '<button type="button" class="lumi-iconbtn lumi-menu__close" data-action="close" aria-label="' + escapeHtml(t('close')) + '">✕</button>' +
  '</div>';
  if (!confirmAction){
    html += '<div class="lumi-menu__tabs" role="tablist" aria-label="' + escapeHtml(t('gameMenu')) + '">';
    tabs.forEach(([id, label]) => {
      const on = menuTab === id;
      html += '<button type="button" class="lumi-tab' + (on ? ' is-active' : '') + '" role="tab" aria-selected="' + (on ? 'true' : 'false') + '" data-action="tab" data-tab="' + id + '">' + escapeHtml(label) + '</button>';
    });
    html += '</div>';
  }
  html += '<div class="lumi-menu__body">' + menuBodyHtml() + '</div>' +
    '<p class="lumi-menu__meta">' + escapeHtml(t('menuMeta')) + '</p>';
  inner.innerHTML = html;
  if (focusKey){
    const target = [...inner.querySelectorAll('[data-action]')].find(el => JSON.stringify([el.dataset.action || '', el.dataset.tab || '', el.dataset.use || '']) === focusKey);
    if (target) target.focus({ preventScroll: true });
  }
}

function restoreStageAfterMenu(){
  if (typeof GAME === 'undefined' || GAME.phase === 'title') return;
  if (typeof TEXTUI !== 'undefined' && TEXTUI.visible) setStageState('dialogue');
  else if (typeof BATTLE !== 'undefined' && BATTLE) setStageState('battle');
  else if (GAME.phase === 'story') setStageState('story');
  else setStageState('explore');
}

function openMenu(tab){
  if (typeof GAME !== 'undefined' && GAME.phase === 'title') return;
  menuOpen = true;
  menuTab = ['pause', 'inventory', 'settings'].indexOf(tab) >= 0 ? tab : 'pause';
  confirmAction = null;
  lastFocus = document.activeElement;
  const menuEl = document.getElementById('menu');
  if (!menuEl) return;
  menuEl.hidden = false;
  document.body.classList.add('menu-open');
  updateMenu();
  if (typeof releaseAllInputs === 'function') releaseAllInputs();
  if (typeof setStageState === 'function') setStageState('pause');
  if (typeof sfx === 'function') sfx('open');
  requestAnimationFrame(() => {
    const first = menuEl.querySelector('.lumi-tab.is-active') || menuEl.querySelector('button');
    if (first) first.focus({ preventScroll: true });
  });
}

function closeMenu(){
  if (!menuOpen) return;
  menuOpen = false;
  confirmAction = null;
  const menuEl = document.getElementById('menu');
  if (menuEl) menuEl.hidden = true;
  document.body.classList.remove('menu-open');
  if (typeof clearPendingInput === 'function') clearPendingInput();
  restoreStageAfterMenu();
  if (lastFocus && typeof lastFocus.focus === 'function' && document.contains(lastFocus)){
    try { lastFocus.focus({ preventScroll: true }); } catch (e) {}
  }
  lastFocus = null;
}

function toggleMenu(){
  if (menuOpen) closeMenu();
  else openMenu('pause');
}

function handleMenuAction(action, el){
  if (action === 'close' || action === 'resume'){ closeMenu(); return; }
  if (action === 'tab'){ menuTab = el.dataset.tab || 'pause'; confirmAction = null; updateMenu(); return; }
  if (action === 'use'){
    if (typeof useItem === 'function') useItem(el.dataset.use);
    updateMenu();
    return;
  }
  if (action === 'mute'){
    if (typeof toggleMute === 'function') toggleMute();
    updateMenu();
    return;
  }
  if (action === 'lang'){
    const lang = el.dataset.lang === 'en' ? 'en' : 'it';
    if (window.ProjectShell && typeof ProjectShell.setLang === 'function') ProjectShell.setLang(lang);
    else if (typeof setLumiLang === 'function') setLumiLang(lang);
    return;
  }
  if (action === 'new'){ confirmAction = 'new'; updateMenu(); return; }
  if (action === 'cancel-confirm'){ confirmAction = null; updateMenu(); return; }
  if (action === 'confirm-new'){
    confirmAction = null;
    closeMenu();
    if (typeof startNewGame === 'function') startNewGame();
    return;
  }
  if (action === 'title'){
    closeMenu();
    if (typeof backToTitle === 'function') backToTitle();
    return;
  }
}

function initUI(){
  if (uiBound) return;
  uiBound = true;

  const menuEl = document.getElementById('menu');
  if (menuEl){
    menuEl.addEventListener('click', e => {
      if (e.target === menuEl){ closeMenu(); return; }
      const actionEl = e.target.closest('[data-action]');
      if (actionEl){
        e.preventDefault();
        handleMenuAction(actionEl.dataset.action, actionEl);
        return;
      }
      const tabEl = e.target.closest('[data-tab]');
      if (tabEl){
        menuTab = tabEl.dataset.tab || 'pause';
        confirmAction = null;
        updateMenu();
      }
    });
  }

  document.addEventListener('keydown', e => {
    if (!menuOpen) return;
    if (e.code === 'Escape' || e.code === 'KeyX'){
      e.preventDefault();
      e.stopPropagation();
      if (confirmAction){ confirmAction = null; updateMenu(); }
      else closeMenu();
      return;
    }
    if (e.code === 'Tab' && menuEl){
      const focusables = [...menuEl.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])')]
        .filter(el => el.offsetParent !== null);
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && (document.activeElement === first || !menuEl.contains(document.activeElement))){
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (document.activeElement === last || !menuEl.contains(document.activeElement))){
        e.preventDefault();
        first.focus();
      }
    }
  });

  const inventoryBtn = document.getElementById('inventoryBtn');
  if (inventoryBtn) inventoryBtn.addEventListener('click', () => openMenu('inventory'));
  const pauseBtn = document.getElementById('pauseBtn');
  if (pauseBtn) pauseBtn.addEventListener('click', () => openMenu('pause'));
  const audioBtn = document.getElementById('audioBtn');
  if (audioBtn) audioBtn.addEventListener('click', () => {
    const off = typeof toggleMute === 'function' ? toggleMute() : false;
    if (!off && typeof sfx === 'function') sfx('pick');
    toast(t(off ? 'audioOff' : 'audioOn'));
  });

  updateAudioButton();
}

function syncLumiUI(){
  if (typeof LumiI18n !== 'undefined' && LumiI18n.applyStatic) LumiI18n.applyStatic(document);
  if (typeof syncTitleActions === 'function') syncTitleActions();
  resetHudCache();
  syncHud();
  if (menuOpen) updateMenu();
}
