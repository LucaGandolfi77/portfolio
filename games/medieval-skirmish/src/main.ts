import './style.css';
import { registerSW } from 'virtual:pwa-register';

import { MAX_FRAME_DT, QUALITY_SETTINGS, SIM_DT } from './core/constants';
import { PLAYER } from './core/types';
import type { Command, Quality, Team } from './core/types';
import { SkirmishAI } from './ai/SkirmishAI';
import {
  clearGame,
  loadGame,
  loadSettings,
  saveGame,
  saveSettings,
} from './engine/Storage';
import { Simulation } from './engine/Simulation';
import { GameRenderer } from './render/GameRenderer';
import { AudioManager } from './ui/AudioManager';
import { Haptics } from './ui/Haptics';
import { HUD } from './ui/HUD';
import { TouchManager } from './ui/TouchManager';

interface Settings {
  quality: Quality;
  muted: boolean;
  haptics: boolean;
}

const storedSettings = loadSettings<Partial<Settings>>('settings', {});
const settings: Settings = {
  quality: storedSettings.quality ?? 'medium',
  muted: storedSettings.muted ?? false,
  haptics: storedSettings.haptics ?? true,
};

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
const uiRoot = document.getElementById('ui-root') as HTMLElement | null;
const loading = document.getElementById('loading') as HTMLElement | null;

if (!canvas || !uiRoot) throw new Error('Medieval Skirmish: missing #game-canvas or #ui-root');

// ?new=1 starts a clean skirmish even if the outgoing page autosaved on unload.
const params = new URLSearchParams(window.location.search);
const forceNew = params.has('new');
if (forceNew) {
  clearGame();
  params.delete('new');
  const query = params.toString();
  window.history.replaceState(null, '', `${window.location.pathname}${query ? `?${query}` : ''}`);
}
const saved = forceNew ? null : loadGame();
const sim = new Simulation(saved?.seed);
if (saved) {
  try {
    sim.restore(saved);
  } catch (err) {
    console.warn('Skipping incompatible autosave', err);
    clearGame();
  }
}

const renderer = new GameRenderer(canvas, sim, settings.quality);
const audio = new AudioManager();
const haptics = new Haptics();
haptics.setEnabled(settings.haptics);
audio.setMuted(settings.muted);
const hud = new HUD(uiRoot, sim, renderer, audio, haptics);
hud.setQuality(settings.quality);
const ai = new SkirmishAI();

// Frame the player's Town Center on load instead of the contested centre.
for (const building of sim.buildings()) {
  if (building.team === PLAYER && building.type === 'townCenter') {
    renderer.cameraRig.focus(building.x, building.z);
    break;
  }
}

let selected: number[] = [];
let lastSave = 0;
let orientationRequested = false;

/** Optional GLB upgrade: procedural meshes are already visible and playable. */
void renderer.loadAssets().catch(() => undefined);

function setSelection(ids: number[]): void {
  selected = ids;
  renderer.setSelection(ids);
  hud.setSelection(ids);
}

const touch = new TouchManager(canvas, renderer, sim, {
  onSelection: setSelection,
  onCommand: (command: Command) => {
    if (!sim.command(PLAYER, selected, command)) {
      audio.play('deny');
      return;
    }
    haptics.vibrate(command.type === 'place' ? 'build' : 'tap');

    // Context feedback: green chevron for movement, orange for attack-move,
    // red/green pulses on explicit targets.
    if (command.type === 'move' || command.type === 'attackMove') {
      let cx = 0;
      let cz = 0;
      let n = 0;
      for (const id of selected) {
        const e = sim.entity(id);
        if (e?.kind === 'unit') {
          cx += e.x;
          cz += e.z;
          n++;
        }
      }
      if (n > 0) {
        cx /= n;
        cz /= n;
        const angle = Math.atan2(command.x - cx, command.z - cz);
        renderer.showMoveMarker(command.x, command.z, angle, command.type === 'attackMove');
      }
    } else if ('targetId' in command) {
      const target = sim.entity(command.targetId);
      if (target) {
        const color =
          command.type === 'attack'
            ? 0xff5a4a
            : command.type === 'gather'
              ? 0x8be06a
              : 0x5fb8e0;
        renderer.pulseWorld(target.x, target.z, color, 1.4);
      }
    }
  },
  onToggleMarquee: (active: boolean) => {
    touch.setMarquee(active);
    hud.update(0);
  },
  onAttackMoveToggle: (active: boolean) => {
    touch.setAttackMove(active);
    hud.update(0);
  },
  onMinimapJump: (x: number, z: number) => renderer.cameraRig.focus(x, z),
  // HUD owns the idle-villager and select-military buttons; it emits its own
  // selection change, which TouchManager forwards back through onSelection.
  onIdleVillager: () => undefined,
  onSelectMilitary: () => undefined,
  onPause: () => hud.togglePause(),
  onToggleBuild: () => hud.update(0),
});

// --- Simulation -> presentation events -------------------------------------
// Audio is played once by HUD's single 'sfx' subscription. Here we only add
// haptics, which are device feedback rather than sound.
sim.on('sfx', ({ sfx }: { sfx: string; team?: Team }) => {
  if (sfx === 'alert') haptics.vibrate('alert');
  if (sfx === 'horn' || sfx === 'ageUp') haptics.vibrate('ageUp');
});
sim.on('gameOver', () => {
  haptics.vibrate('ageUp');
  clearGame();
});
sim.on('ageUp', ({ team, age }) => {
  if (team !== PLAYER) return;
  for (const building of sim.buildings()) {
    if (building.team === PLAYER && building.type === 'townCenter') {
      renderer.pulseWorld(building.x, building.z, 0xffd15a, 3 + age);
      break;
    }
  }
});
sim.on('ping', ({ x, z, team }: { x: number; z: number; team: Team }) => {
  renderer.pulseWorld(x, z, team === PLAYER ? 0xffc857 : 0xff5a4a);
});

// --- First-gesture audio + fullscreen orientation --------------------------
function onFirstGesture(): void {
  audio.resume();
  if (!orientationRequested && matchMedia('(display-mode: standalone)').matches) {
    orientationRequested = true;
    document.documentElement
      .requestFullscreen?.()
      .then(() => {
        const orientation = screen.orientation as ScreenOrientation & {
          lock?: (mode: string) => Promise<void>;
        };
        void orientation.lock?.('landscape').catch(() => undefined);
      })
      .catch(() => undefined);
  }
  window.removeEventListener('pointerdown', onFirstGesture);
}
window.addEventListener('pointerdown', onFirstGesture);

window.addEventListener('resize', () => renderer.resize());
document.addEventListener('visibilitychange', () => {
  if (document.hidden && !sim.gameOver) saveGame(sim.serialize());
});
window.addEventListener('beforeunload', () => {
  if (!sim.gameOver) saveGame(sim.serialize());
});

// --- Fixed-timestep simulation, interpolated 60 FPS rendering --------------
let last = performance.now();
let accumulator = 0;
let frames = 0;

function frame(now: number): void {
  requestAnimationFrame(frame);
  const dt = Math.min((now - last) / 1000, MAX_FRAME_DT);
  last = now;

  const running = !hud.isPaused && !sim.gameOver && !document.hidden;
  if (running) {
    accumulator += dt;
    let steps = 0;
    while (accumulator >= SIM_DT && steps < 5) {
      sim.step();
      ai.update(sim, SIM_DT);
      accumulator -= SIM_DT;
      steps++;
    }
  } else {
    accumulator = 0;
  }

  renderer.render(Math.min(accumulator / SIM_DT, 1), dt);
  hud.update(dt);

  if (running && now - lastSave > 10_000) {
    saveGame(sim.serialize());
    lastSave = now;
  }
  if (++frames === 2 && loading) loading.classList.add('hidden');
}
requestAnimationFrame(frame);

registerSW({
  immediate: true,
  onOfflineReady() {
    console.info('Medieval Skirmish is ready for offline play.');
  },
});

// Expose a tiny debug surface for mobile profiling via chrome://inspect.
(window as unknown as Record<string, unknown>).__skirmish = {
  sim,
  renderer,
  hud,
  audio,
  haptics,
  touch,
  quality: QUALITY_SETTINGS[settings.quality],
  setQuality(q: Quality) {
    settings.quality = q;
    renderer.setQuality(q);
    hud.setQuality(q);
    saveSettings('settings', settings);
  },
  reset() {
    location.href = `${location.pathname}?new=1`;
  },
};
