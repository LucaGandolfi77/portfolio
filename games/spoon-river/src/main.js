/* Spoon River: Voices on the Hill — Main Game Controller & PWA Entry */
import { registerSW } from '../../_kit/pwa.js';
import { DISTRICT_BY_ID, MONUMENT_BY_ID } from './data/anthology.js';
import { VILLAGER_BY_ID } from './data/villagers.js';
import { createAudio } from './audio/sound.js';
import { resolveQuality } from './render/atmosphere.js';
import { createCemeteryScene } from './render/scene.js';
import { createDialogue } from './ui/dialogue.js';
import { benchName, benchNote as benchNoteText, clueText, districtName, i18n, pick, t, threadTitle } from './ui/i18n.js';
import { createInput } from './ui/input.js';
import { createJournal } from './ui/journal.js';
import { createPhotoMode } from './ui/photo.js';
import { createReader } from './ui/reader.js';
import { createSettings, TIME_ICONS, TIME_MODES } from './ui/settings.js';
import { createWhispers } from './ui/whispers.js';
import { formatHour } from './world/clock.js';
import { createState } from './world/state.js';

registerSW('./sw.js');

const canvas = document.getElementById('view');
const titleOverlay = document.getElementById('title-screen');
const startBtn = document.getElementById('start-btn');
const hud = document.getElementById('hud');
const countEl = document.getElementById('hud-count');
const districtHudEl = document.getElementById('hud-district');
const guideBanner = document.getElementById('guide-banner');
const guideLabel = document.getElementById('guide-label');
const guideClearBtn = document.getElementById('guide-clear');

// Pilgrimage Mission HUD Clue Card
const missionCard = document.getElementById('mission-hud');
const missionToggleBtn = document.getElementById('mission-hud-toggle');
const missionBody = document.getElementById('mission-hud-body');
const missionStepEl = document.getElementById('mission-hud-step');
const missionTargetEl = document.getElementById('mission-hud-target');
const missionCluesEl = document.getElementById('mission-hud-clues');
const missionHintBtn = document.getElementById('mission-hud-hint');
const missionOpenBtn = document.getElementById('mission-hud-open');

// Proximity Prompt & Seated Bench Bar
const promptBtn = document.getElementById('prompt');
const promptIcon = document.getElementById('prompt-icon');
const promptName = document.getElementById('prompt-name');
const promptSub = document.getElementById('prompt-sub');
const benchBar = document.getElementById('bench-bar');
const benchTitle = document.getElementById('bench-title');
const benchNote = document.getElementById('bench-note');
const benchReadBtn = document.getElementById('bench-read-book');
const benchStandBtn = document.getElementById('bench-stand');

const toastEl = document.getElementById('toast');
const bookBtn = document.getElementById('btn-book');
const mapBtn = document.getElementById('btn-map');
const atmoBtn = document.getElementById('btn-atmo');
const photoBtn = document.getElementById('btn-photo');
const settingsBtn = document.getElementById('btn-settings');
const benchViewBtn = document.getElementById('bench-view');
const candlesEl = document.getElementById('hud-candles');
const loadingEl = document.getElementById('loading');

const state = createState();
const audio = createAudio(state);

let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.hidden = false;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.remove('show');
    setTimeout(() => { toastEl.hidden = true; }, 350);
  }, 4000);
}

let sceneCtrl = null;
let inputCtrl = null;
let nearInteract = null;
let missionCollapsed = false;
let districtId = 'gate';
let restingOn = null;
let clockShown = '';

function syncMissionHud() {
  const target = state.missionTarget;
  if (state.missionComplete || !target) {
    missionStepEl.textContent = t('hud.stepDone', { total: state.totalCount, total2: state.totalCount });
    missionTargetEl.textContent = t('hud.allRead');
    missionCluesEl.innerHTML = `<li>${t('hud.allReadTip')}</li>`;
    missionHintBtn.hidden = true;
    return;
  }
  missionStepEl.textContent = t('hud.step', { n: target.index, total: state.totalCount });
  missionTargetEl.textContent = target.name;
  missionCluesEl.innerHTML = target.clues.slice(0, state.missionHintLevel + 1).map((_, i) => `<li>${clueText(target, i)}</li>`).join('');
  missionHintBtn.hidden = state.missionHintLevel >= 2;
  missionHintBtn.textContent = t(state.missionHintLevel === 0 ? 'hud.moreClues' : 'hud.whisperClue');
}

/** The time button shows the preset, or the running clock in the living hours. */
function syncClock() {
  const label = state.atmosphere === 'cycle' ? formatHour(state.hour) : t(`time.${state.atmosphere}`);
  const text = `${TIME_ICONS[state.atmosphere]} ${label}`;
  if (text === clockShown) return;
  clockShown = text;
  atmoBtn.textContent = text;
}

function syncHud() {
  countEl.textContent = t('hud.unlocked', { n: state.readCount, total: state.totalCount });
  const lights = state.vigil().total;
  candlesEl.hidden = lights === 0;
  candlesEl.textContent = t('hud.candles', { n: lights });
  districtHudEl.textContent = districtName(DISTRICT_BY_ID[districtId]);
  syncClock();
  if (state.atmosphere !== 'cycle') document.body.dataset.atmo = state.atmosphere;
  document.body.dataset.tier = resolveQuality(state.quality);

  const guided = MONUMENT_BY_ID[state.guidedId];
  guideBanner.hidden = !guided;
  if (guided) guideLabel.textContent = t('hud.guide', { n: guided.index, name: guided.name });
  syncMissionHud();
  updatePrompt(nearInteract);
}

/** True while a panel, a conversation or the title covers the hill. */
function isBusy() {
  return !titleOverlay.hidden || reader.isOpen || journal.isOpen || settings.isOpen || dialogue.isOpen;
}

function syncModalBlock() {
  inputCtrl?.setBlocked(isBusy());
}

function openMonument(id) {
  const m = MONUMENT_BY_ID[id];
  if (!m) return;
  audio.unlock();
  const prevOthers = state.vigil().others.length;
  const prevCompleted = new Set(state.completedThreads().map(t => t.id));
  const { isNew, missionAdvanced, missionComplete } = state.markRead(id);
  audio.playOpenTomb(isNew || missionAdvanced);
  sceneCtrl?.startReading(id);
  reader.open(id, { missionAdvanced });
  syncModalBlock();

  if (missionComplete && missionAdvanced) {
    setTimeout(() => {
      audio.playThreadComplete();
      showToast(t('toast.complete', { total: state.totalCount }));
    }, 650);
  } else if (missionAdvanced) {
    const next = state.missionTarget;
    setTimeout(() => {
      audio.playThreadComplete();
      if (next) showToast(t('toast.step', { n: m.index, next: next.index, name: next.name }));
    }, 650);
  } else if (isNew) {
    const newlyCompleted = state.completedThreads().filter(t => !prevCompleted.has(t.id));
    if (newlyCompleted.length) {
      setTimeout(() => {
        audio.playThreadComplete();
        showToast(t('toast.thread', { name: threadTitle(newlyCompleted[0]) }));
      }, 650);
    } else {
      showToast(state.vigil().others.length > prevOthers ? t('toast.others') : t('toast.page', { n: m.index, name: m.name }));
    }
  }
}

const reader = createReader(state, {
  onClose() {
    sceneCtrl?.stopReading();
    syncModalBlock();
  },
  onCandle(id) {
    const placed = state.toggleCandle(id);
    if (placed) {
      audio.playCandle();
      sceneCtrl?.playBow();
      showToast(t('toast.candle', { name: MONUMENT_BY_ID[id]?.name || t('toast.soul') }));
    }
    return placed;
  },
  onGuide(id) {
    state.setGuided(id);
    const m = MONUMENT_BY_ID[id];
    if (m) showToast(t('toast.follow', { name: m.name }));
  },
  onSpeak(monument, onEnd) {
    audio.speakPoem(monument, onEnd);
  },
  onStopSpeak() {
    audio.stopSpeaking();
  },
  onOpenBook(pageIndex) {
    journal.open('book', pageIndex);
    syncModalBlock();
  },
});

const journal = createJournal(state, {
  getPlayerPose: () => sceneCtrl?.getPlayerPose(),
  onGuide(id) {
    state.setGuided(id);
    const m = MONUMENT_BY_ID[id];
    if (m) showToast(t('toast.follow', { name: m.name }));
  },
  onTeleport(id) {
    sceneCtrl?.teleportNear(id);
    showToast(t('toast.walked', { name: MONUMENT_BY_ID[id]?.name }));
  },
  onSpeak(monument, onEnd) {
    audio.speakPoem(monument, onEnd);
  },
  onStopSpeak() {
    audio.stopSpeaking();
  },
  onClose() {
    syncModalBlock();
  },
});

const settings = createSettings(state, {
  onQuality(mode) {
    const tier = t(`quality.${resolveQuality(mode)}`);
    showToast(t(mode === 'auto' ? 'quality.setAuto' : 'quality.set', { tier }));
  },
  onClose: () => syncModalBlock(),
});

const dialogue = createDialogue(state, {
  getAmbience: () => sceneCtrl?.getAmbience(),
  onClose() {
    sceneCtrl?.stopTalking();
    syncModalBlock();
    updatePrompt(nearInteract);
  },
});

function talkTo(id) {
  audio.unlock();
  sceneCtrl?.startTalking(id);
  promptBtn.hidden = true;
  dialogue.open(id);
  syncModalBlock();
}

const photo = createPhotoMode(canvas, {
  getScene: () => sceneCtrl,
  onToast: showToast,
  onToggle(on) {
    if (!on) updatePrompt(nearInteract);
  },
});

const whispers = createWhispers(state, audio);

function interact(inter) {
  if (!inter) return;
  if (inter.kind === 'bench') sceneCtrl?.sitOnBench(inter.data.id);
  else if (inter.kind === 'villager') talkTo(inter.data.id);
  else openMonument(inter.data.id);
}

function togglePanel(open) {
  audio.unlock();
  if (photo.active) photo.toggle(false);
  if (journal.isOpen) { journal.close(); return; }
  reader.close();
  settings.close();
  dialogue.close();
  open();
  syncModalBlock();
}

function updatePrompt(inter) {
  nearInteract = inter;
  if (!inter || isBusy() || photo.active || sceneCtrl?.isSitting) {
    promptBtn.hidden = true;
    return;
  }
  if (inter.kind === 'bench') {
    const b = inter.data;
    promptIcon.textContent = '🪑';
    promptName.textContent = benchName(b);
    promptSub.textContent = t('prompt.sit');
    promptBtn.classList.add('bench-prompt');
    promptBtn.hidden = false;
    return;
  }
  if (inter.kind === 'villager') {
    const v = VILLAGER_BY_ID[inter.data.id];
    promptIcon.textContent = v.icon;
    promptName.textContent = pick(v.name);
    promptSub.textContent = t('prompt.talk', { role: pick(v.role) });
    promptBtn.classList.add('bench-prompt');
    promptBtn.hidden = false;
    return;
  }
  const m = inter.data;
  const read = state.isRead(m.id);
  const isNext = state.missionTarget?.id === m.id;
  promptIcon.textContent = isNext ? '🧭' : '🕯';
  promptName.textContent = `#${m.index} ${m.name}`;
  promptSub.textContent = t(isNext ? 'prompt.target' : (read ? 'prompt.again' : 'prompt.sealed'));
  promptBtn.classList.remove('bench-prompt');
  promptBtn.hidden = false;
}

function updateBenchBar(bench) {
  restingOn = bench;
  if (!bench) {
    benchBar.hidden = true;
    return;
  }
  benchTitle.textContent = t('bench.resting', { name: benchName(bench) });
  benchNote.textContent = benchNoteText(bench);
  benchBar.hidden = false;
  promptBtn.hidden = true;
}

promptBtn.addEventListener('click', () => {
  interact(nearInteract);
});

benchViewBtn.addEventListener('click', () => {
  showBenchView(sceneCtrl?.nextBenchView() || 0);
});
function showBenchView(view) {
  if (restingOn) benchNote.textContent = view ? t(`bench.view${view}`) : benchNoteText(restingOn);
}

benchReadBtn.addEventListener('click', () => {
  audio.unlock();
  journal.open('book');
  syncModalBlock();
});

benchStandBtn.addEventListener('click', () => {
  sceneCtrl?.standUp();
});

missionToggleBtn.addEventListener('click', () => {
  missionCollapsed = !missionCollapsed;
  missionBody.hidden = missionCollapsed;
  missionToggleBtn.textContent = missionCollapsed ? '▸' : '▾';
  missionToggleBtn.setAttribute('aria-expanded', String(!missionCollapsed));
});

missionHintBtn.addEventListener('click', () => {
  state.revealNextHint();
});

missionOpenBtn.addEventListener('click', () => {
  audio.unlock();
  reader.close();
  journal.open('mission');
  syncModalBlock();
});

bookBtn.addEventListener('click', () => togglePanel(() => journal.open('book')));
mapBtn.addEventListener('click', () => togglePanel(() => journal.open('map')));
settingsBtn.addEventListener('click', () => togglePanel(() => settings.open()));
photoBtn.addEventListener('click', () => {
  audio.unlock();
  promptBtn.hidden = true;
  photo.toggle(true);
});

atmoBtn.addEventListener('click', () => {
  audio.unlock();
  state.setAtmosphere(TIME_MODES[(TIME_MODES.indexOf(state.atmosphere) + 1) % TIME_MODES.length]);
});

guideClearBtn.addEventListener('click', () => state.setGuided(null));

// Narrow phone screens: keep the clue card folded so the hill stays visible
if (window.matchMedia('(max-width: 720px)').matches) {
  missionCollapsed = true;
  missionBody.hidden = true;
  missionToggleBtn.textContent = '▸';
  missionToggleBtn.setAttribute('aria-expanded', 'false');
}

function syncStartButton() {
  startBtn.textContent = !sceneCtrl ? t('title.preparing')
    : state.readCount > 0 ? t('title.back', { n: state.readCount, total: state.totalCount }) : t('title.enter');
}

/** Everything written in the interface follows the language. */
function syncLanguage() {
  document.documentElement.lang = i18n.getLang();
  i18n.apply();
  for (const el of document.querySelectorAll('[data-i18n-label]')) el.setAttribute('aria-label', t(el.dataset.i18nLabel));
  for (const el of document.querySelectorAll('[data-i18n-title]')) el.title = t(el.dataset.i18nTitle);
  document.getElementById('book-search').placeholder = t('journal.search');
  for (const b of document.querySelectorAll('[data-lang]')) b.setAttribute('aria-pressed', String(b.dataset.lang === i18n.getLang()));
  syncStartButton();
  syncHud();
  if (restingOn) updateBenchBar(restingOn);
}
for (const b of document.querySelectorAll('[data-lang]')) b.addEventListener('click', () => i18n.setLang(b.dataset.lang));
i18n.onChange(syncLanguage);
state.subscribe(syncHud);
syncLanguage();

startBtn.addEventListener('click', () => {
  audio.unlock();
  state.markStarted();
  titleOverlay.hidden = true;
  hud.hidden = false;
  syncModalBlock();
  if (state.readCount === 0) {
    showToast(t('toast.begin'));
  }
});

// Boot expanded 3D Blender scene & animation loop
(async function boot() {
  try {
    sceneCtrl = await createCemeteryScene(canvas, state, {
      onNearInteractable: inter => updatePrompt(inter),
      onArriveMonument: id => openMonument(id),
      onArriveVillager: id => talkTo(id),
      onSitChange: bench => updateBenchBar(bench),
      onBenchView: view => showBenchView(view),
      onPhase: key => { document.body.dataset.atmo = key; },
      onBell: strokes => audio.bell(strokes),
      onDistrictChange: distId => {
        districtId = distId;
        districtHudEl.textContent = districtName(DISTRICT_BY_ID[distId]);
      },
      onFootstep: surface => audio.playFootstep(surface),
    });

    inputCtrl = createInput(canvas, {
      onOrbit: (dx, dy) => sceneCtrl.orbit(dx, dy),
      onZoom: delta => sceneCtrl.zoom(delta),
      onTap: (x, y) => {
        audio.unlock();
        sceneCtrl.handleTap(x, y);
      },
      onInteract: () => {
        if (sceneCtrl.isSitting) {
          sceneCtrl.standUp();
          return;
        }
        if (!photo.active) interact(nearInteract);
      },
      onToggleMap: () => {
        if (titleOverlay.hidden) togglePanel(() => journal.open('map'));
      },
      onEscape: () => {
        if (photo.active) photo.toggle(false);
        else if (dialogue.isOpen) dialogue.close();
        else if (settings.isOpen) settings.close();
        else if (reader.isOpen) reader.close();
        else if (journal.isOpen) journal.close();
        else if (sceneCtrl.isSitting) sceneCtrl.standUp();
      },
    });

    // Keyboard shortcut 'B' or 'J' for opening the Spoon River Book Journal
    window.addEventListener('keydown', e => {
      if (!titleOverlay.hidden || e.ctrlKey || e.metaKey || e.altKey) return;
      if (document.activeElement?.tagName === 'INPUT') return;
      if (e.key === 'b' || e.key === 'B' || e.key === 'j' || e.key === 'J') {
        e.preventDefault();
        togglePanel(() => journal.open('book'));
      } else if ((e.key === 'p' || e.key === 'P') && !isBusy()) {
        e.preventDefault();
        promptBtn.hidden = true;
        photo.toggle();
      }
    });

    syncModalBlock();
    syncHud();
    // QA hook: ?debug exposes render stats (draw calls, tier) for testing only
    if (new URLSearchParams(location.search).has('debug')) window.__spoonRiver = sceneCtrl;
    if (loadingEl) loadingEl.hidden = true;
    startBtn.disabled = false;
    syncStartButton();

    if (state.atmosphere === 'cycle') document.body.dataset.atmo = sceneCtrl.getAmbience().phase;
    let last = performance.now();
    let slow = 0;
    function frame(now) {
      const dt = (now - last) / 1000;
      last = now;
      const move = inputCtrl.getMoveVector();
      sceneCtrl.update(dt, move);
      if (nearInteract && promptBtn.hidden && !isBusy() && !photo.active && !sceneCtrl.isSitting) updatePrompt(nearInteract);
      slow += dt;
      if (slow > 0.2) {
        const amb = sceneCtrl.getAmbience();
        audio.ambience(amb);
        whispers.update(slow, isBusy() || photo.active ? null : amb);
        if (state.atmosphere === 'cycle') syncClock();
        slow = 0;
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  } catch (err) {
    console.error('Failed to initialize Spoon River scene:', err);
    if (loadingEl) loadingEl.textContent = t('title.failed');
  }
})();
