/* Spoon River: Voices on the Hill — Main Game Controller & PWA Entry */
import { registerSW } from '../../_kit/pwa.js';
import { DISTRICT_BY_ID, MONUMENT_BY_ID, THREADS } from './data/anthology.js';
import { createAudio } from './audio/sound.js';
import { createCemeteryScene } from './render/scene.js';
import { createInput } from './ui/input.js';
import { createJournal } from './ui/journal.js';
import { createReader } from './ui/reader.js';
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
const promptBtn = document.getElementById('prompt');
const promptName = document.getElementById('prompt-name');
const promptSub = document.getElementById('prompt-sub');
const toastEl = document.getElementById('toast');
const mapBtn = document.getElementById('btn-map');
const atmoBtn = document.getElementById('btn-atmo');
const soundBtn = document.getElementById('btn-sound');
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
  }, 3600);
}

const ATMO_CYCLE = ['dusk', 'night', 'dawn'];
const ATMO_LABELS = { dusk: '🌆 Dusk', night: '🌙 Night', dawn: '🌅 Dawn' };

function syncHud() {
  countEl.textContent = `${state.readCount} / ${state.totalCount} Voices`;
  atmoBtn.textContent = ATMO_LABELS[state.atmosphere] || '🌆 Dusk';
  soundBtn.textContent = state.sound ? '🔊 Sound' : '🔇 Muted';
  soundBtn.setAttribute('aria-pressed', String(state.sound));

  if (state.guidedId && MONUMENT_BY_ID[state.guidedId]) {
    guideBanner.hidden = false;
    guideLabel.textContent = `Lantern guiding to ${MONUMENT_BY_ID[state.guidedId].name}`;
  } else {
    guideBanner.hidden = true;
  }
}
state.subscribe(syncHud);
state.subscribe(() => updatePrompt(nearMonument));
syncHud();

let sceneCtrl = null;
let inputCtrl = null;
let nearMonument = null;

function syncModalBlock() {
  const blocked = !titleOverlay.hidden || reader.isOpen || journal.isOpen;
  inputCtrl?.setBlocked(blocked);
}

function openMonument(id) {
  const m = MONUMENT_BY_ID[id];
  if (!m) return;
  audio.unlock();
  const prevCompleted = new Set(state.completedThreads().map(t => t.id));
  const isNew = state.markRead(id);
  audio.playOpenTomb(isNew);
  sceneCtrl?.startReading(id);
  reader.open(id);
  syncModalBlock();

  if (isNew) {
    const newlyCompleted = state.completedThreads().filter(t => !prevCompleted.has(t.id));
    if (newlyCompleted.length) {
      setTimeout(() => {
        audio.playThreadComplete();
        showToast(`Thread uncovered: ${newlyCompleted[0].title}`);
      }, 650);
    } else if (state.readCount === state.totalCount) {
      setTimeout(() => {
        audio.playThreadComplete();
        showToast('All 23 voices on Oak Hill have been heard.');
      }, 700);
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
      showToast(`Candle & wildflowers left for ${MONUMENT_BY_ID[id]?.name || 'this soul'}.`);
    }
    return placed;
  },
  onGuide(id) {
    state.setGuided(id);
    const m = MONUMENT_BY_ID[id];
    if (m) showToast(`Follow the golden spirit motes to ${m.name}.`);
  },
  onSpeak(monument, onEnd) {
    audio.speakPoem(monument, onEnd);
  },
  onStopSpeak() {
    audio.stopSpeaking();
  },
});

const journal = createJournal(state, {
  getPlayerPose: () => sceneCtrl?.getPlayerPose(),
  onGuide(id) {
    state.setGuided(id);
    const m = MONUMENT_BY_ID[id];
    if (m) showToast(`Follow the golden spirit motes to ${m.name}.`);
  },
  onTeleport(id) {
    sceneCtrl?.teleportNear(id);
    showToast(`Walked to ${MONUMENT_BY_ID[id]?.name}.`);
  },
  onReadPoem(id) {
    openMonument(id);
  },
  onClose() {
    syncModalBlock();
  },
});

function updatePrompt(m) {
  nearMonument = m;
  if (!m || !titleOverlay.hidden || reader.isOpen || journal.isOpen) {
    promptBtn.hidden = true;
    return;
  }
  const read = state.isRead(m.id);
  const dist = DISTRICT_BY_ID[m.district];
  promptName.textContent = m.name;
  promptSub.textContent = read ? `${m.epithet} · Read again [E]` : `Unread epitaph · Read [E]`;
  if (dist) districtHudEl.textContent = dist.name;
  promptBtn.hidden = false;
}

promptBtn.addEventListener('click', () => {
  if (nearMonument) openMonument(nearMonument.id);
});

mapBtn.addEventListener('click', () => {
  audio.unlock();
  if (journal.isOpen) journal.close();
  else {
    reader.close();
    journal.open('map');
    syncModalBlock();
  }
});

atmoBtn.addEventListener('click', () => {
  audio.unlock();
  const idx = ATMO_CYCLE.indexOf(state.atmosphere);
  state.setAtmosphere(ATMO_CYCLE[(idx + 1) % ATMO_CYCLE.length]);
});

soundBtn.addEventListener('click', () => {
  audio.unlock();
  state.setSound(!state.sound);
});

guideClearBtn.addEventListener('click', () => state.setGuided(null));

startBtn.addEventListener('click', () => {
  audio.unlock();
  state.markStarted();
  titleOverlay.hidden = true;
  hud.hidden = false;
  syncModalBlock();
  if (state.readCount === 0) {
    state.setGuided('the-hill');
    showToast('Approach the Oak Hill Cemetery arch to read "The Hill".');
  }
});

// Boot 3D Blender scene & animation loop
(async function boot() {
  try {
    sceneCtrl = await createCemeteryScene(canvas, state, {
      onNearMonument: m => updatePrompt(m),
      onArriveMonument: id => openMonument(id),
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
        if (nearMonument) openMonument(nearMonument.id);
      },
      onToggleMap: () => {
        if (!titleOverlay.hidden) return;
        if (journal.isOpen) journal.close();
        else {
          reader.close();
          journal.open('map');
          syncModalBlock();
        }
      },
      onEscape: () => {
        if (reader.isOpen) reader.close();
        else if (journal.isOpen) journal.close();
      },
    });

    syncModalBlock();
    if (loadingEl) loadingEl.hidden = true;
    startBtn.disabled = false;
    startBtn.textContent = state.readCount > 0 ? `Return to the Hill (${state.readCount}/${state.totalCount})` : 'Enter Oak Hill Cemetery';

    let last = performance.now();
    function frame(now) {
      const dt = (now - last) / 1000;
      last = now;
      const move = inputCtrl.getMoveVector();
      sceneCtrl.update(dt, move);
      if (nearMonument && !reader.isOpen && !journal.isOpen && titleOverlay.hidden) {
        promptBtn.hidden = false;
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  } catch (err) {
    console.error('Failed to initialize Spoon River scene:', err);
    if (loadingEl) loadingEl.textContent = 'WebGL or 3D assets could not be initialized.';
  }
})();
