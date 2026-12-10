import './style.css';
import { SkirmishAI } from './ai/SkirmishAI';
import { AudioManager } from './audio/AudioManager';
import { SIM_DT } from './data/gameData';
import { SimulationEngine } from './engine/SimulationEngine';
import { StorageManager } from './persistence/StorageManager';
import { SceneRenderer } from './render/SceneRenderer';
import { HUDManager } from './ui/HUDManager';
import { MinimapCanvas } from './ui/MinimapCanvas';
import { TouchController } from './ui/TouchController';
import { GraphicsQuality } from './types/rts';

/**
 * Main Bootstrapper for Chronicles of Empires PWA:
 * - Decoupled fixed-timestep Simulation (20 Hz) + interpolated Three.js Renderer (60 FPS)
 * - Auto-saves skirmish state every 20s to IndexedDB for instant offline resume
 * - Dispatches simulation events to AudioManager, Haptics, VfxPool, Minimap pings, and HUD
 */
class EmpiresApp {
  private readonly sim: SimulationEngine;
  private readonly ai: SkirmishAI;
  private readonly storage: StorageManager;
  private readonly audio: AudioManager;
  private readonly renderer: SceneRenderer;
  private readonly minimap: MinimapCanvas;
  private readonly touch: TouchController;
  private readonly hud: HUDManager;

  private settings;
  private paused = false;
  private accumulator = 0;
  private lastFrameMs = performance.now();
  private fpsSmoothed = 60;
  private minimapTimer = 0;
  private autosaveTimer = 0;

  constructor() {
    this.storage = new StorageManager();
    this.settings = this.storage.loadSettings();

    this.audio = new AudioManager();
    this.audio.soundEnabled = this.settings.soundEnabled;
    this.audio.hapticsEnabled = this.settings.hapticsEnabled;

    this.sim = new SimulationEngine();
    this.ai = new SkirmishAI();
    this.sim.startNewSkirmish();

    const webglMount = document.getElementById('webgl-mount')!;
    const hpCanvas = document.getElementById('hp-canvas') as HTMLCanvasElement;
    const popupLayer = document.getElementById('popup-layer')!;
    const canvasStage = document.getElementById('canvas-stage')!;
    const marqueeBox = document.getElementById('marquee-box')!;
    const minimapCanvas = document.getElementById('minimap-canvas') as HTMLCanvasElement;

    this.renderer = new SceneRenderer(webglMount, hpCanvas, popupLayer, this.sim, this.settings.quality);

    this.minimap = new MinimapCanvas(minimapCanvas, (wx, wz) => {
      this.renderer.focusCameraOn(wx, wz);
    });
    this.minimap.bakeTerrain(this.sim);

    this.touch = new TouchController(canvasStage, marqueeBox, this.sim, this.renderer, {
      onSelectionChanged: () => this.hud.refreshSelectionPanel(true),
      onUserInteract: () => this.audio.unlock()
    });

    this.hud = new HUDManager(this.sim, this.renderer, this.touch, {
      onTogglePause: () => {
        this.paused = !this.paused;
        this.hud.syncSettingsModal(this.settings, this.paused);
      },
      onChangeQuality: (q: GraphicsQuality) => {
        this.settings.quality = q;
        this.storage.saveSettings(this.settings);
        this.renderer.applyQuality(q);
        this.hud.syncSettingsModal(this.settings, this.paused);
      },
      onToggleSound: () => {
        this.settings.soundEnabled = !this.settings.soundEnabled;
        this.audio.soundEnabled = this.settings.soundEnabled;
        this.storage.saveSettings(this.settings);
        this.hud.syncSettingsModal(this.settings, this.paused);
      },
      onToggleHaptics: () => {
        this.settings.hapticsEnabled = !this.settings.hapticsEnabled;
        this.audio.hapticsEnabled = this.settings.hapticsEnabled;
        this.storage.saveSettings(this.settings);
        this.hud.syncSettingsModal(this.settings, this.paused);
      },
      onSaveNow: () => {
        void this.storage.saveGame(this.sim.serialize()).then(() => {
          this.hud.showResumeOption(true);
          this.hud.showAlert('Skirmish saved offline!', 'info');
        });
      },
      onNewMatch: () => this.startFreshMatch(),
      onResumeSaved: () => void this.resumeSavedMatch(),
      onSurrender: () => {
        this.paused = false;
        this.hud.syncSettingsModal(this.settings, false);
        this.sim.surrender(0);
      }
    });

    this.focusOnPlayerTownCenter();
    this.hud.syncSettingsModal(this.settings, false);

    // Check if an offline saved skirmish exists in IndexedDB
    void this.storage.loadSavedGame().then((saved) => {
      if (saved && saved.version === 1) {
        this.hud.showResumeOption(true);
      }
    });

    window.addEventListener('resize', () => {
      this.renderer.resize(window.innerWidth, window.innerHeight);
    });

    // Save automatically when mobile tab goes to background
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden' && !this.sim.matchOver && this.sim.simTime > 5) {
        void this.storage.saveGame(this.sim.serialize());
      }
    });

    requestAnimationFrame(this.loop);
  }

  private focusOnPlayerTownCenter(): void {
    const tc = this.sim.buildings.find((b) => b.team === 0 && b.type === 'town_center' && b.hp > 0);
    if (tc) {
      this.renderer.focusCameraOn(tc.x, tc.z);
      this.touch.selectBuilding(tc.id);
    }
  }

  private startFreshMatch(): void {
    this.paused = false;
    this.sim.startNewSkirmish();
    this.ai.reset();
    this.renderer.vfx.clear();
    this.renderer.terrain.rebuild(this.sim.map);
    this.minimap.bakeTerrain(this.sim);
    this.touch.cancelBuildMode();
    this.hud.hideMatchSummary();
    this.hud.syncSettingsModal(this.settings, false);
    this.focusOnPlayerTownCenter();
    this.hud.showAlert('New Skirmish Started — Build your Empire!', 'gold');
  }

  private async resumeSavedMatch(): Promise<void> {
    const saved = await this.storage.loadSavedGame();
    if (!saved) return;
    this.paused = false;
    this.sim.deserialize(saved);
    this.ai.reset();
    this.renderer.vfx.clear();
    this.renderer.terrain.rebuild(this.sim.map);
    this.minimap.bakeTerrain(this.sim);
    this.touch.cancelBuildMode();
    this.hud.hideMatchSummary();
    this.hud.syncSettingsModal(this.settings, false);
    this.focusOnPlayerTownCenter();
    this.hud.showAlert('Resumed Saved Skirmish!', 'info');
  }

  private processSimEvents(): void {
    const events = this.sim.consumeEvents();
    for (const ev of events) {
      switch (ev.type) {
        case 'sfx':
          this.audio.play(ev.sound);
          break;
        case 'haptic':
          this.audio.vibrate(ev.pattern);
          break;
        case 'vfx_ring':
          this.renderer.vfx.spawnCommandRing(ev.kind, ev.x, this.sim.getTerrainHeight(ev.x, ev.z), ev.z);
          break;
        case 'vfx_burst':
          this.renderer.vfx.spawnBurst(ev.kind, ev.x, this.sim.getTerrainHeight(ev.x, ev.z), ev.z);
          break;
        case 'floating_text':
          this.renderer.vfx.spawnFloatingText(ev.text, ev.color, ev.x, this.sim.getTerrainHeight(ev.x, ev.z), ev.z);
          break;
        case 'attack_ping':
          this.minimap.addAttackPing(ev.x, ev.z);
          break;
        case 'alert':
          this.hud.showAlert(ev.message, ev.tone);
          break;
        case 'age_up':
          this.hud.refreshSelectionPanel(true);
          break;
        case 'match_end': {
          const score = this.sim.computeScore(0);
          const career = this.storage.recordMatchResult(ev.winner === 0, score, this.sim.players[0].stats.feudalTime);
          void this.storage.clearSavedGame();
          this.hud.showResumeOption(false);
          this.hud.showMatchSummary(ev.winner, ev.reason, career);
          break;
        }
      }
    }
  }

  private readonly loop = (nowMs: number): void => {
    requestAnimationFrame(this.loop);

    const frameDt = Math.min(0.08, Math.max(0.001, (nowMs - this.lastFrameMs) / 1000));
    this.lastFrameMs = nowMs;
    this.fpsSmoothed = this.fpsSmoothed * 0.92 + (1 / frameDt) * 0.08;

    this.touch.updateKeyboardPan(frameDt);

    if (!this.paused && !this.sim.matchOver) {
      this.accumulator += frameDt;
      let steps = 0;
      while (this.accumulator >= SIM_DT && steps < 4) {
        this.sim.step(SIM_DT);
        this.ai.update(this.sim, SIM_DT);
        this.accumulator -= SIM_DT;
        steps++;
      }
      this.touch.pruneDeadSelections();
      this.processSimEvents();

      // Periodic offline auto-save every 20 seconds
      this.autosaveTimer += frameDt;
      if (this.autosaveTimer >= 20) {
        this.autosaveTimer = 0;
        void this.storage.saveGame(this.sim.serialize());
        this.hud.showResumeOption(true);
      }
    }

    const alpha = Math.max(0, Math.min(1, this.accumulator / SIM_DT));

    // Render 60 FPS Three.js scene with smooth transform interpolation
    this.renderer.render(this.sim, alpha, frameDt, this.touch.state.unitIds, this.touch.state.buildingId);

    // Update 2D Minimap at ~15 Hz to keep mobile main thread ultra-light
    this.minimapTimer += frameDt;
    if (this.minimapTimer >= 0.066) {
      this.minimap.render(this.sim, this.renderer, this.minimapTimer);
      this.minimapTimer = 0;
    }

    // Update HUD counters & contextual command bar
    this.hud.update(this.fpsSmoothed);
  };
}

new EmpiresApp();
