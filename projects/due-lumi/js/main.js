/* I DUE LUMI — Main loop, stato di gioco, salvataggio, titolo */
const GAME = {
  phase: 'title',
  time: 0,
  stageState: 'title',
  stageMode: 'still',
  restoring: false,
  ready: false,
  titleStage: null,
  lastSavedAt: 0
};

let dirtyTimer = 0;

function buildSnapshot(){
  return {
    room: curRoom ? curRoom.id : 'hubA',
    flags: STATE.flags,
    inventory: STATE.inventory,
    memories: STATE.memories,
    player: {
      x: PLAYER.x,
      y: PLAYER.y,
      char: PLAYER.char,
      life: PLAYER.life,
      maxLife: PLAYER.maxLife,
      noxia: PLAYER.noxia,
      maxNoxia: PLAYER.maxNoxia
    }
  };
}

function saveGame(){
  if (GAME.phase === 'title' || GAME.restoring || !curRoom) return false;
  const ok = LumiSave.save(buildSnapshot());
  if (ok) GAME.lastSavedAt = Date.now();
  return ok;
}

function markDirty(immediate){
  if (GAME.phase === 'title' || GAME.restoring || !curRoom) return;
  clearTimeout(dirtyTimer);
  if (immediate){
    dirtyTimer = 0;
    saveGame();
    return;
  }
  dirtyTimer = setTimeout(() => {
    dirtyTimer = 0;
    saveGame();
  }, 220);
}

function syncTitleActions(){
  const save = typeof LumiSave !== 'undefined' ? LumiSave.load() : null;
  const start = document.getElementById('titleStart');
  const startLabel = document.getElementById('titleStartLabel');
  const newBtn = document.getElementById('titleNew');
  const info = document.getElementById('titleSaveInfo');
  if (!start || !startLabel) return;
  if (save){
    startLabel.textContent = t('continueJourney');
    start.dataset.mode = 'continue';
    if (newBtn) newBtn.hidden = false;
    if (info){
      const room = ROOMS[save.room] || ROOMS.hubA;
      info.textContent = t('titleSavedAt', { zone: zoneName(room.zone), n: save.memories.length });
    }
  } else {
    startLabel.textContent = t('startJourney');
    start.dataset.mode = 'new';
    if (newBtn) newBtn.hidden = true;
    if (info) info.textContent = '';
  }
}

function setStageState(state){
  GAME.stageState = state;
  const label = document.getElementById('stageStateLabel');
  if (label){
    const key = typeof stageStateKey === 'function' ? stageStateKey(state) : 'exploring';
    label.textContent = typeof t === 'function' ? t(key) : key;
    label.dataset.state = state;
  }
  if (GAME.titleStage){
    let visual = 'explore';
    if (state === 'title') visual = 'title';
    else if (state === 'battle') visual = 'battle';
    else if (state === 'story' && typeof STORY !== 'undefined' && STORY && STORY.id === 'finale') visual = 'finale';
    try { GAME.titleStage.setState(visual); } catch (e) {}
  }
}

function showGameScreen(){
  const title = document.getElementById('titleScreen');
  const game = document.getElementById('gameShell');
  if (title) title.hidden = true;
  if (game) game.hidden = false;
  document.body.classList.add('is-playing');
  if (GAME.titleStage) GAME.titleStage.setActive(false);
  if (typeof resizeCanvas === 'function') resizeCanvas();
  requestAnimationFrame(() => { if (typeof resizeCanvas === 'function') resizeCanvas(); });
}

function showTitleScreen(){
  const title = document.getElementById('titleScreen');
  const game = document.getElementById('gameShell');
  if (title) title.hidden = false;
  if (game) game.hidden = true;
  document.body.classList.remove('is-playing', 'menu-open', 'dialogue-open');
  if (GAME.titleStage){
    GAME.titleStage.setState('title');
    GAME.titleStage.setActive(true);
  }
}

function resetToTitleState(){
  if (typeof BATTLE !== 'undefined') BATTLE = null;
  STORY = null;
  if (typeof TEXTUI !== 'undefined' && TEXTUI.visible) hideText();
  if (typeof closeMenu === 'function' && menuOpen) closeMenu();
}

function startNewGame(){
  clearTimeout(dirtyTimer);
  dirtyTimer = 0;
  if (typeof closeMenu === 'function' && typeof menuOpen !== 'undefined' && menuOpen) closeMenu();
  if (typeof LumiSave !== 'undefined') LumiSave.clear();
  if (typeof hideText === 'function' && TEXTUI.visible) hideText();
  if (typeof BATTLE !== 'undefined') BATTLE = null;
  STORY = null;
  GAME.restoring = false;
  GAME.phase = 'story';
  if (typeof ensureAudio === 'function') ensureAudio();
  if (typeof resetGameData === 'function') resetGameData();
  if (typeof clearPendingInput === 'function') clearPendingInput();
  showGameScreen();
  setStageState('story');
  startStory('intro');
  if (typeof syncHud === 'function') syncHud();
  if (typeof syncTitleActions === 'function') syncTitleActions();
  document.documentElement.dataset.started = '1';
  return true;
}

function continueGame(save){
  if (!save) save = typeof LumiSave !== 'undefined' ? LumiSave.load() : null;
  if (!save) return false;
  clearTimeout(dirtyTimer);
  dirtyTimer = 0;
  if (typeof closeMenu === 'function' && menuOpen) closeMenu();
  if (typeof hideText === 'function' && TEXTUI.visible) hideText();
  if (typeof ensureAudio === 'function') ensureAudio();
  GAME.restoring = true;
  if (typeof BATTLE !== 'undefined') BATTLE = null;
  STORY = null;
  if (typeof resetGameData === 'function') resetGameData();
  STATE.flags = Object.assign({}, save.flags);
  delete STATE.flags.justPicked;
  STATE.inventory = save.inventory.slice();
  STATE.memories = save.memories.slice();
  STATE.memories.sort((a, b) => a - b);
  PLAYER.x = save.player.x;
  PLAYER.y = save.player.y;
  PLAYER.char = save.player.char;
  PLAYER.life = save.player.life;
  PLAYER.maxLife = save.player.maxLife;
  PLAYER.noxia = save.player.noxia;
  PLAYER.maxNoxia = save.player.maxNoxia;
  PLAYER.moving = false;
  PLAYER.animFrame = 0;
  PLAYER.animTimer = 0;
  PLAYER.interactT = 0;
  GAME.phase = 'overworld';
  showGameScreen();
  const roomId = ROOMS[save.room] ? save.room : 'hubA';
  enterRoom(roomId, save.player.x, save.player.y);
  GAME.restoring = false;
  if (roomId === 'finale' && !STATE.flags.finaleSeen){
    startStory('finale');
    GAME.phase = 'story';
    setStageState('story');
  } else {
    setStageState('explore');
  }
  if (typeof clearPendingInput === 'function') clearPendingInput();
  if (typeof syncHud === 'function') syncHud();
  if (typeof syncTitleActions === 'function') syncTitleActions();
  return true;
}

function backToTitle(){
  clearTimeout(dirtyTimer);
  dirtyTimer = 0;
  if (GAME.phase !== 'title') saveGame();
  if (typeof hideText === 'function' && TEXTUI.visible) hideText();
  if (typeof BATTLE !== 'undefined') BATTLE = null;
  STORY = null;
  if (typeof stopAmb === 'function') stopAmb();
  GAME.phase = 'title';
  showTitleScreen();
  setStageState('title');
  syncTitleActions();
  if (typeof clearPendingInput === 'function') clearPendingInput();
  return true;
}

function initTitleStage(){
  import('./stage.js').then(({ createTitleStage }) => {
    if (GAME.titleStage) return;
    const stage = createTitleStage({
      stageEl: document.getElementById('titleStage'),
      artEl: document.getElementById('titleArt'),
      imgEl: document.getElementById('titleModel'),
      hintEl: document.getElementById('titleHint'),
      onMode: mode => {
        GAME.stageMode = mode;
        document.documentElement.dataset.stageMode = mode;
      }
    });
    GAME.titleStage = stage;
    stage.setState('title');
    stage.setActive(GAME.phase === 'title');
    window.dispatchEvent(new CustomEvent('lumi:stage-ready'));
  }).catch(() => {
    document.documentElement.dataset.stageMode = 'error';
  });
}

function getDebugState(){
  return {
    phase: GAME.phase,
    stageState: GAME.stageState,
    stageMode: GAME.stageMode || (document.getElementById('titleStage') ? document.getElementById('titleStage').dataset.engine : 'still'),
    room: curRoom ? curRoom.id : null,
    zone: curRoom ? curRoom.zone : null,
    chapter: curRoom ? zoneChapter(curRoom.zone) : 0,
    player: PLAYER ? {
      x: Math.round(PLAYER.x * 10) / 10,
      y: Math.round(PLAYER.y * 10) / 10,
      char: PLAYER.char,
      life: PLAYER.life,
      maxLife: PLAYER.maxLife,
      noxia: PLAYER.noxia,
      maxNoxia: PLAYER.maxNoxia
    } : null,
    flags: Object.assign({}, STATE.flags),
    inventory: STATE.inventory.slice(),
    memories: STATE.memories.slice(),
    battle: BATTLE ? { enemy: BATTLE.enemy, eLife: BATTLE.eLife, eMaxLife: BATTLE.eMaxLife, phase: BATTLE.phase } : null,
    story: STORY ? { id: STORY.id, step: STORY.step } : null,
    dialogue: {
      visible: TEXTUI.visible,
      lineIdx: TEXTUI.lineIdx,
      text: document.getElementById('dlgtxt') ? document.getElementById('dlgtxt').textContent : ''
    },
    menuOpen: menuOpen,
    menuTab: menuTab,
    hasSave: !!(typeof LumiSave !== 'undefined' && LumiSave.load()),
    lang: typeof getLumiLang === 'function' ? getLumiLang() : 'it',
    muted: typeof isMuted === 'function' ? isMuted() : false,
    audioAmb: typeof currentAmb === 'function' ? currentAmb() : null
  };
}

const STEP_MS = 1000 / 60;
let lastFrameTime = 0;
let stepAccumulator = 0;

function tickGame(){
  if (GAME.phase === 'story'){
    updateStory();
  } else if (GAME.phase === 'overworld'){
    if (BATTLE) updateBattle();
    else updateOverworld();
  }
  GAME.time++;
}

function drawScene(){
  CTX.clearRect(0, 0, W, H);
  clearText();
  if (GAME.phase === 'story' || (typeof STORY !== 'undefined' && STORY)){
    drawStory();
  } else if (typeof BATTLE !== 'undefined' && BATTLE){
    drawBattle();
  } else if (GAME.phase === 'overworld'){
    drawOverworld();
  }
}

function gameLoop(timestamp){
  requestAnimationFrame(gameLoop);
  updateInput();

  if (GAME.phase === 'title'){
    lastFrameTime = 0;
    stepAccumulator = 0;
    return;
  }

  const now = typeof timestamp === 'number' ? timestamp : performance.now();
  if (!lastFrameTime) lastFrameTime = now;
  let dt = now - lastFrameTime;
  lastFrameTime = now;
  if (!Number.isFinite(dt) || dt < 0) dt = 0;
  if (dt > 120) dt = 120;

  if (menuOpen){
    stepAccumulator = 0;
    drawScene();
    return;
  }

  stepAccumulator += dt;
  let ticks = 0;
  while (stepAccumulator >= STEP_MS && ticks < 6){
    stepAccumulator -= STEP_MS;
    ticks++;
    tickGame();
    if (GAME.phase === 'title' || menuOpen) break;
  }
  if (stepAccumulator > STEP_MS * 3) stepAccumulator = 0;
  drawScene();
}

function initLumi(){
  if (typeof preRender === 'function') preRender();
  if (typeof initUI === 'function') initUI();
  if (typeof initTouch === 'function') initTouch();

  const initialLang = (window.ProjectShell && typeof ProjectShell.getLang === 'function' && ProjectShell.getLang()) ||
    document.documentElement.lang || 'it';
  if (typeof setLumiLang === 'function') setLumiLang(initialLang);
  document.documentElement.lang = typeof getLumiLang === 'function' ? getLumiLang() : initialLang;

  window.addEventListener('project:langchange', event => {
    const lang = event && event.detail ? event.detail.lang : '';
    if (lang && typeof setLumiLang === 'function') setLumiLang(lang);
  });

  const titleStart = document.getElementById('titleStart');
  if (titleStart) titleStart.addEventListener('click', () => {
    if (typeof ensureAudio === 'function') ensureAudio();
    if (titleStart.dataset.mode === 'continue' && LumiSave.load()) continueGame();
    else startNewGame();
  });
  const titleNew = document.getElementById('titleNew');
  if (titleNew) titleNew.addEventListener('click', () => {
    if (typeof ensureAudio === 'function') ensureAudio();
    startNewGame();
  });

  window.addEventListener('pagehide', () => {
    if (GAME.phase !== 'title') saveGame();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && GAME.phase !== 'title') saveGame();
  });

  showTitleScreen();
  setStageState('title');
  syncTitleActions();
  if (typeof syncHud === 'function') syncHud();
  initTitleStage();

  GAME.ready = true;
  window.__dueLumi = {
    get ready(){ return GAME.ready; },
    getState: getDebugState,
    save: saveGame,
    startNewGame: () => { if (typeof ensureAudio === 'function') ensureAudio(); return startNewGame(); },
    continueGame: () => continueGame(),
    backToTitle: backToTitle,
    openMenu: openMenu,
    closeMenu: closeMenu,
    useItem: useItem,
    teleport: (roomId, x, y) => {
      if (GAME.phase === 'title' || !ROOMS[roomId]) return false;
      enterRoom(roomId, x, y);
      return true;
    }
  };
  window.dispatchEvent(new Event('lumi:ready'));
  requestAnimationFrame(gameLoop);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initLumi);
else initLumi();
