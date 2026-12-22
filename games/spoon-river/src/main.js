/* Spoon River: Voices on the Hill — Main Game Controller & PWA Entry */
import { registerSW } from '../../_kit/pwa.js';
import { DISTRICT_BY_ID, MONUMENT_BY_ID } from './data/anthology.js';
import { createAudio } from './audio/sound.js';
import { resolveQuality } from './render/atmosphere.js';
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
const soundBtn = document.getElementById('btn-sound');
const qualityBtn = document.getElementById('btn-quality');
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

const ATMO_CYCLE = ['dusk', 'night', 'dawn'];
const ATMO_LABELS = { dusk: '🌆 Dusk', night: '🌙 Night', dawn: '🌅 Dawn' };
const QUALITY_CYCLE = ['auto', 'high', 'medium', 'low'];
const QUALITY_LABELS = { auto: 'Auto', high: 'High', medium: 'Medium', low: 'Low' };

let sceneCtrl = null;
let inputCtrl = null;
let nearInteract = null;
let missionCollapsed = false;

function syncMissionHud() {
  const target = state.missionTarget;
  if (state.missionComplete || !target) {
    missionStepEl.textContent = `Pilgrimage Complete · ${state.totalCount}/${state.totalCount}`;
    missionTargetEl.textContent = 'Every poem read in order!';
    missionCluesEl.innerHTML = '<li>Rest on any stone bench and open the Book to reread the whole Anthology.</li>';
    missionHintBtn.hidden = true;
    return;
  }
  missionStepEl.textContent = `Pilgrimage · #${target.index} of ${state.totalCount}`;
  missionTargetEl.textContent = target.name;
  const clues = target.clues.slice(0, state.missionHintLevel + 1);
  missionCluesEl.innerHTML = clues.map(c => `<li>${c}</li>`).join('');
  missionHintBtn.hidden = state.missionHintLevel >= 2;
  missionHintBtn.textContent = state.missionHintLevel === 0 ? '+ More Clues' : '+ Poetic Whisper';
}

function syncHud() {
  countEl.textContent = `${state.readCount} / ${state.totalCount} Book Unlocked`;
  atmoBtn.textContent = ATMO_LABELS[state.atmosphere] || '🌆 Dusk';
  soundBtn.textContent = state.sound ? '🔊 Sound' : '🔇 Muted';
  soundBtn.setAttribute('aria-pressed', String(state.sound));
  const tierNote = state.quality === 'auto' ? ` (${QUALITY_LABELS[resolveQuality('auto')]})` : '';
  qualityBtn.textContent = `✦ ${QUALITY_LABELS[state.quality] || 'Auto'}`;
  qualityBtn.title = `Graphics quality: ${QUALITY_LABELS[state.quality]}${tierNote}. Click to change.`;
  document.body.dataset.atmo = state.atmosphere;
  document.body.dataset.tier = resolveQuality(state.quality);

  if (state.guidedId && MONUMENT_BY_ID[state.guidedId]) {
    guideBanner.hidden = false;
    guideLabel.textContent = `Spirit motes guiding to #${MONUMENT_BY_ID[state.guidedId].index} ${MONUMENT_BY_ID[state.guidedId].name}`;
  } else {
    guideBanner.hidden = true;
  }
  syncMissionHud();
  updatePrompt(nearInteract);
}

function syncModalBlock() {
  const blocked = !titleOverlay.hidden || reader.isOpen || journal.isOpen;
  inputCtrl?.setBlocked(blocked);
}

function openMonument(id) {
  const m = MONUMENT_BY_ID[id];
  if (!m) return;
  audio.unlock();
  const prevCompleted = new Set(state.completedThreads().map(t => t.id));
  const { isNew, missionAdvanced, missionComplete } = state.markRead(id);
  audio.playOpenTomb(isNew || missionAdvanced);
  sceneCtrl?.startReading(id);
  reader.open(id, { missionAdvanced });
  syncModalBlock();

  if (missionComplete && missionAdvanced) {
    setTimeout(() => {
      audio.playThreadComplete();
      showToast(`Pilgrimage complete! All ${state.totalCount} poems read in order.`);
    }, 650);
  } else if (missionAdvanced) {
    const next = state.missionTarget;
    setTimeout(() => {
      audio.playThreadComplete();
      if (next) showToast(`Pilgrimage #${m.index} complete! Next clue: #${next.index} ${next.name}.`);
    }, 650);
  } else if (isNew) {
    const newlyCompleted = state.completedThreads().filter(t => !prevCompleted.has(t.id));
    if (newlyCompleted.length) {
      setTimeout(() => {
        audio.playThreadComplete();
        showToast(`Story thread uncovered: ${newlyCompleted[0].title}`);
      }, 650);
    } else {
      showToast(`Page #${m.index} (${m.name}) unlocked in the Book!`);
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
    if (m) showToast(`Follow the golden spirit motes to ${m.name}.`);
  },
  onTeleport(id) {
    sceneCtrl?.teleportNear(id);
    showToast(`Walked to ${MONUMENT_BY_ID[id]?.name}.`);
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

function updatePrompt(inter) {
  nearInteract = inter;
  if (!inter || !titleOverlay.hidden || reader.isOpen || journal.isOpen || sceneCtrl?.isSitting) {
    promptBtn.hidden = true;
    return;
  }
  if (inter.kind === 'bench') {
    const b = inter.data;
    promptIcon.textContent = '🪑';
    promptName.textContent = b.name;
    promptSub.textContent = 'Sit & Rest on Bench [E]';
    promptBtn.classList.add('bench-prompt');
    promptBtn.hidden = false;
    return;
  }
  const m = inter.data;
  const read = state.isRead(m.id);
  const isNext = state.missionTarget?.id === m.id;
  promptIcon.textContent = isNext ? '🧭' : '🕯';
  promptName.textContent = `#${m.index} ${m.name}`;
  promptSub.textContent = isNext
    ? 'Pilgrimage Target · Read Epitaph [E]'
    : (read ? 'Unlocked in Book · Read again [E]' : 'Sealed Page · Read Epitaph [E]');
  promptBtn.classList.remove('bench-prompt');
  promptBtn.hidden = false;
}

function updateBenchBar(bench) {
  if (!bench) {
    benchBar.hidden = true;
    return;
  }
  benchTitle.textContent = `Resting on ${bench.name}`;
  benchNote.textContent = bench.viewNote;
  benchBar.hidden = false;
  promptBtn.hidden = true;
}

promptBtn.addEventListener('click', () => {
  if (!nearInteract) return;
  if (nearInteract.kind === 'bench') sceneCtrl?.sitOnBench(nearInteract.data.id);
  else openMonument(nearInteract.data.id);
});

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

bookBtn.addEventListener('click', () => {
  audio.unlock();
  if (journal.isOpen) journal.close();
  else {
    reader.close();
    journal.open('book');
    syncModalBlock();
  }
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

qualityBtn.addEventListener('click', () => {
  const idx = QUALITY_CYCLE.indexOf(state.quality);
  const next = QUALITY_CYCLE[(idx + 1) % QUALITY_CYCLE.length];
  state.setQuality(next);
  setTimeout(() => {
    const tier = resolveQuality('auto');
    showToast(next === 'auto'
      ? `Graphics: Auto (${QUALITY_LABELS[tier] || 'adaptive'}), resolution adapts to keep motion smooth.`
      : `Graphics: ${QUALITY_LABELS[next]}.`);
  }, 0);
});

guideClearBtn.addEventListener('click', () => state.setGuided(null));

// Narrow phone screens: keep the clue card folded so the hill stays visible
if (window.matchMedia('(max-width: 720px)').matches) {
  missionCollapsed = true;
  missionBody.hidden = true;
  missionToggleBtn.textContent = '▸';
  missionToggleBtn.setAttribute('aria-expanded', 'false');
}

state.subscribe(syncHud);
syncHud();

startBtn.addEventListener('click', () => {
  audio.unlock();
  state.markStarted();
  titleOverlay.hidden = true;
  hud.hidden = false;
  syncModalBlock();
  if (state.readCount === 0) {
    showToast('Begin your Pilgrimage at the Oak Hill Iron Arch (#1 The Hill).');
  }
});

// Boot expanded 3D Blender scene & animation loop
(async function boot() {
  try {
    sceneCtrl = await createCemeteryScene(canvas, state, {
      onNearInteractable: inter => updatePrompt(inter),
      onArriveMonument: id => openMonument(id),
      onSitChange: bench => updateBenchBar(bench),
      onDistrictChange: distId => {
        const d = DISTRICT_BY_ID[distId];
        if (d) districtHudEl.textContent = d.name;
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
        if (!nearInteract) return;
        if (nearInteract.kind === 'bench') sceneCtrl.sitOnBench(nearInteract.data.id);
        else openMonument(nearInteract.data.id);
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
        else if (sceneCtrl.isSitting) sceneCtrl.standUp();
      },
    });

    // Keyboard shortcut 'B' or 'J' for opening the Spoon River Book Journal
    window.addEventListener('keydown', e => {
      if (!titleOverlay.hidden || e.ctrlKey || e.metaKey || e.altKey) return;
      if (document.activeElement?.tagName === 'INPUT') return;
      if (e.key === 'b' || e.key === 'B' || e.key === 'j' || e.key === 'J') {
        e.preventDefault();
        if (journal.isOpen) journal.close();
        else {
          reader.close();
          journal.open('book');
          syncModalBlock();
        }
      }
    });

    syncModalBlock();
    syncHud();
    // QA hook: ?debug exposes render stats (draw calls, tier) for testing only
    if (new URLSearchParams(location.search).has('debug')) window.__spoonRiver = sceneCtrl;
    if (loadingEl) loadingEl.hidden = true;
    startBtn.disabled = false;
    startBtn.textContent = state.readCount > 0
      ? `Return to the Hill (${state.readCount}/${state.totalCount})`
      : 'Enter Oak Hill Cemetery';

    let last = performance.now();
    function frame(now) {
      const dt = (now - last) / 1000;
      last = now;
      const move = inputCtrl.getMoveVector();
      sceneCtrl.update(dt, move);
      if (nearInteract && !reader.isOpen && !journal.isOpen && titleOverlay.hidden && !sceneCtrl.isSitting) {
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
