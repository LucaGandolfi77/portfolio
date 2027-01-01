import './styles.css';
import { AlpineAudioEngine } from './audio/soundEngine';
import { DailyConfig, dailyConfig, localDateKey } from './engine/daily';
import { RiderPhysics } from './engine/physics';
import { loadSaveData, persistSaveData, recordDailyResult, recordRunResults, resetSaveData } from './engine/storage';
import { CHUNK_LENGTH, MountainTerrain } from './engine/terrain';
import { TrickEngine } from './engine/tricks';
import { applyStaticTranslations, setLanguage, t } from './i18n';
import type { ShareCardPayload } from './shareCard';
import { ShareCard } from './shareCard';
import { AssetManager } from './render/assetManager';
import { ChunkStreamer } from './render/chunkStreamer';
import { ParticlePool } from './render/particlePool';
import { SceneManager } from './render/sceneManager';
import { SnowTrailSystem } from './render/trailRibbon';
import { HudController } from './ui/hudController';
import { InputController } from './ui/inputController';
import { MountainMapController } from './ui/mapController';
import { TutorialController } from './ui/tutorialController';
import { CuratedLineId, GameMode, LightingPreset, RIDER_SKINS } from './types';

type AppPhase = 'menu' | 'playing' | 'paused' | 'finished';

const LIGHTING_ORDER: LightingPreset[] = ['noon', 'sunset', 'night'];

async function bootstrap(): Promise<void> {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  const save = loadSaveData();
  setLanguage(save.language);

  // PWA manifest shortcuts (?mode=slopestyle|endless|daily) preselect a mode.
  const shortcutMode = new URLSearchParams(window.location.search).get('mode');
  if (shortcutMode === 'slopestyle' || shortcutMode === 'endless' || shortcutMode === 'daily') {
    save.selectedMode = shortcutMode;
    persistSaveData(save);
  }

  const terrain = new MountainTerrain();
  const tricks = new TrickEngine();
  const audio = new AlpineAudioEngine();
  audio.setMuted(save.muted);

  const sceneMgr = new SceneManager(canvas, terrain, save.graphics);
  sceneMgr.setLighting(save.lighting);
  sceneMgr.setGraphicsPreset(save.graphics);

  const assets = new AssetManager(sceneMgr.drawnTier, sceneMgr.renderer.capabilities.getMaxAnisotropy());
  await Promise.all([assets.loadAll(sceneMgr.snowMaterial), sceneMgr.loadEnvironment(assets)]);

  const chunks = new ChunkStreamer(terrain, assets, sceneMgr.snowMaterial);
  chunks.setGraphicsPreset(sceneMgr.drawnTier);
  sceneMgr.scene.add(chunks.root);

  const riderRig = assets.createRider();
  riderRig.setGear(save.selectedGear);
  const initialSkin = RIDER_SKINS.find((s) => s.id === save.selectedSkin) ?? RIDER_SKINS[0]!;
  riderRig.applySkin(initialSkin);
  sceneMgr.scene.add(riderRig.root);

  const trail = new SnowTrailSystem();
  trail.setGear(save.selectedGear);
  sceneMgr.scene.add(trail.group);

  const particles = new ParticlePool();
  sceneMgr.scene.add(particles.mesh);

  /** One entry point for a light preset: scene, park glow, tracks and powder agree. */
  const applyLighting = (preset: LightingPreset): void => {
    sceneMgr.setLighting(preset);
    chunks.setLightingPreset(preset);
    const light = sceneMgr.lighting;
    trail.setLight(light.sunDir, light.trailLit, light.trailShade);
    particles.setLight(light.sprayColor);
  };
  applyLighting(save.lighting);

  const mapCtrl = new MountainMapController(terrain);

  let phase: AppPhase = 'menu';
  let runRecorded = false;
  let activeDaily: DailyConfig | null = null;
  let lastSharePayload: ShareCardPayload | null = null;
  let currentLineId: CuratedLineId | null = null;
  let prevTime = performance.now();
  let menuOrbitAngle = 0;

  const dailyFor = (): DailyConfig => dailyConfig(localDateKey());
  const seedForMode = (mode: GameMode): number => (mode === 'daily' ? dailyFor().seed : 0);

  const physics = new RiderPhysics(terrain, tricks, {
    onOlliePop: (power, isKicker) => {
      audio.playOlliePop(power, isKicker);
      trail.breakTrail();
      particles.emitLandingBurst(physics.pos.x, physics.pos.y, physics.pos.z, isKicker ? 0.7 : 0.35);
    },
    onLandStomp: (impactSpeed, banked) => {
      audio.playStompLanding(banked);
      const power = Math.min(1.2, impactSpeed / 16 + (banked > 0 ? 0.35 : 0));
      particles.emitLandingBurst(physics.pos.x, physics.pos.y, physics.pos.z, power);
      sceneMgr.triggerCameraPunch(banked > 0 ? 0.28 : 0.14);
    },
    onWipeout: () => {
      audio.playWipeout();
      trail.breakTrail();
      particles.emitLandingBurst(physics.pos.x, physics.pos.y, physics.pos.z, 1.35);
      sceneMgr.triggerCameraPunch(0.55);
    },
    onRailEnter: () => {
      audio.playRailClank();
      trail.breakTrail();
    },
    onRailExit: () => {
      trail.breakTrail();
    },
    onSpinWhoosh: (intensity) => {
      audio.playSpinWhoosh(intensity);
    },
    onBoostActivate: () => {
      audio.playBoost();
      sceneMgr.triggerCameraPunch(0.2);
    },
    onRunFinish: () => {
      phase = 'finished';
      const snap = physics.getSnapshot();
      /* Slopestyle and Daily only record when the finish line is reached;
       * Endless banks on pause / exit. Medals stay Slopestyle-only. */
      if (physics.mode === 'daily' && activeDaily) {
        const outcome = recordDailyResult(
          save,
          activeDaily.dateKey,
          tricks.bankedScore,
          tricks.bestCombo
        );
        runRecorded = true;
        lastSharePayload = {
          mode: 'daily',
          medal: 'NONE',
          score: tricks.bankedScore,
          bestCombo: tricks.bestCombo,
          topSpeedKmh: tricks.topSpeedKmh,
          distance: snap.distanceTraveled,
          gear: save.selectedGear,
          dateKey: activeDaily.dateKey,
          dailyNewBest: outcome.isNewBest,
          dailyStreak: outcome.streak,
          lighting: activeDaily.lighting,
          newlyUnlocked: outcome.newlyUnlocked
        };
        hud.syncMenuWithSave(save, dailyFor());
        hud.showRunComplete(
          tricks.bankedScore,
          tricks.bestCombo,
          tricks.topSpeedKmh,
          snap.distanceTraveled,
          'NONE',
          outcome.newlyUnlocked,
          {
            dateKey: activeDaily.dateKey,
            lighting: activeDaily.lighting,
            isNewBest: outcome.isNewBest,
            streak: outcome.streak
          }
        );
        return;
      }
      const { newlyUnlocked, medal } = recordRunResults(
        save,
        tricks.bankedScore,
        tricks.bestCombo,
        'slopestyle'
      );
      runRecorded = true;
      lastSharePayload = {
        mode: 'slopestyle',
        medal,
        score: tricks.bankedScore,
        bestCombo: tricks.bestCombo,
        topSpeedKmh: tricks.topSpeedKmh,
        distance: snap.distanceTraveled,
        gear: save.selectedGear,
        dateKey: localDateKey(),
        lighting: save.lighting,
        newlyUnlocked
      };
      hud.syncMenuWithSave(save, dailyFor());
      hud.showRunComplete(
        tricks.bankedScore,
        tricks.bestCombo,
        tricks.topSpeedKmh,
        snap.distanceTraveled,
        medal,
        newlyUnlocked
      );
    }
  });

  const startNewRun = (): void => {
    audio.unlock();
    runRecorded = false;
    lastSharePayload = null;
    const mode = save.selectedMode;
    activeDaily = mode === 'daily' ? dailyFor() : null;
    const seed = activeDaily?.seed ?? 0;
    tricks.resetRun();
    physics.reset(mode, save.selectedGear);
    chunks.reset(mode, physics.pos.z, seed);
    trail.setGear(save.selectedGear);
    particles.clear();
    riderRig.setGear(save.selectedGear);
    // Daily Descent locks the lighting theme of the day for the whole run.
    const runLighting = activeDaily ? activeDaily.lighting : save.lighting;
    applyLighting(runLighting);
    hud.updateLightingIcon(runLighting);
    currentLineId = null;
    const snap = physics.getSnapshot();
    riderRig.updatePose(snap, 1);
    sceneMgr.snapCameraToRider(snap);
    phase = 'playing';
    hud.showGameplay(mode);
  };

  const tutorial = new TutorialController();

  const requestStartRun = (): void => {
    audio.unlock();
    if (!save.tutorialSeen) {
      tutorial.open({
        firstRun: true,
        onDone: () => {
          save.tutorialSeen = true;
          persistSaveData(save);
          startNewRun();
        }
      });
      return;
    }
    startNewRun();
  };

  const pauseRun = (): void => {
    if (phase !== 'playing') return;
    phase = 'paused';
    const snap = physics.getSnapshot();
    if (physics.mode === 'endless' && tricks.bankedScore > 0) {
      recordRunResults(save, tricks.bankedScore, tricks.bestCombo, 'endless');
    }
    hud.showPause(tricks.bankedScore, tricks.bestCombo, tricks.topSpeedKmh, snap.distanceTraveled);
  };

  const resumeRun = (): void => {
    if (phase !== 'paused') return;
    phase = 'playing';
    hud.showGameplay(physics.mode);
  };

  const resetMenuPreview = (): void => {
    const mode = save.selectedMode;
    activeDaily = null;
    currentLineId = null;
    physics.reset(mode, save.selectedGear);
    chunks.reset(mode, physics.pos.z, seedForMode(mode));
    trail.setGear(save.selectedGear);
    particles.clear();
    riderRig.setGear(save.selectedGear);
    const snap = physics.getSnapshot();
    riderRig.updatePose(snap, 1);
    sceneMgr.snapCameraToRider(snap);
  };

  const returnToMenu = (): void => {
    if (!runRecorded && physics.mode === 'endless' && tricks.bankedScore > 0) {
      recordRunResults(save, tricks.bankedScore, tricks.bestCombo, 'endless');
    }
    runRecorded = false;
    lastSharePayload = null;
    phase = 'menu';
    menuOrbitAngle = 0;
    // Restore the player's own lighting and a clean summit preview.
    applyLighting(save.lighting);
    hud.updateLightingIcon(save.lighting);
    resetMenuPreview();
    hud.syncMenuWithSave(save, dailyFor());
    hud.showMenu();
  };

  const openMap = (): void => {
    const mode = phase === 'menu' ? save.selectedMode : physics.mode;
    const daily =
      mode === 'daily' ? (phase === 'menu' ? dailyFor() : (activeDaily ?? dailyFor())) : null;
    const riderDistance =
      phase === 'paused' || phase === 'finished' ? physics.getSnapshot().distanceTraveled : undefined;
    mapCtrl.open({ mode, seed: daily?.seed ?? 0, daily, riderDistance });
  };

  const hud = new HudController({
    onStartRun: requestStartRun,
    onRetryRun: startNewRun,
    onResume: resumeRun,
    onPause: pauseRun,
    onReturnToMenu: returnToMenu,
    onOpenHelp: () => {
      tutorial.open({ firstRun: false, onDone: () => {} });
    },
    onOpenMap: openMap,
    onShareResult: () => {
      if (!lastSharePayload) return;
      const payload = lastSharePayload;
      hud.setShareBusy(true);
      void ShareCard.exportResult(payload)
        .then((outcome) => {
          hud.markShareDone(outcome);
        })
        .catch(() => {
          hud.markShareDone('cancelled');
          hud.announce(t('share.failed'));
        });
    },
    onResetProgress: () => {
      resetSaveData(save);
      sceneMgr.setGraphicsPreset(save.graphics);
      void assets.textures.setTier(sceneMgr.drawnTier);
      chunks.setGraphicsPreset(sceneMgr.drawnTier);
      applyLighting(save.lighting);
      audio.setMuted(save.muted);
      trail.setGear(save.selectedGear);
      const skin = RIDER_SKINS.find((s) => s.id === save.selectedSkin) ?? RIDER_SKINS[0]!;
      riderRig.applySkin(skin);
      resetMenuPreview();
      hud.updateAudioIcon(save.muted);
      hud.updateLightingIcon(save.lighting);
      hud.syncMenuWithSave(save, dailyFor());
    },
    onModeChange: (mode) => {
      save.selectedMode = mode;
      persistSaveData(save);
      if (phase === 'menu') {
        resetMenuPreview();
        hud.syncMenuWithSave(save, dailyFor());
      }
    },
    onGearChange: (gear) => {
      save.selectedGear = gear;
      riderRig.setGear(gear);
      trail.setGear(gear);
      persistSaveData(save);
    },
    onLightingChange: (preset) => {
      save.lighting = preset;
      applyLighting(preset);
      hud.updateLightingIcon(preset);
      persistSaveData(save);
    },
    onCycleLighting: () => {
      const idx = (LIGHTING_ORDER.indexOf(save.lighting) + 1) % LIGHTING_ORDER.length;
      const next = LIGHTING_ORDER[idx]!;
      save.lighting = next;
      applyLighting(next);
      hud.updateLightingIcon(next);
      persistSaveData(save);
    },
    onGraphicsChange: (preset) => {
      save.graphics = preset;
      sceneMgr.setGraphicsPreset(preset);
      void assets.textures.setTier(sceneMgr.drawnTier);
      chunks.setGraphicsPreset(sceneMgr.drawnTier);
      chunks.reset(save.selectedMode, physics.pos.z, seedForMode(save.selectedMode));
      persistSaveData(save);
    },
    onSkinChange: (skinId) => {
      save.selectedSkin = skinId;
      const skin = RIDER_SKINS.find((s) => s.id === skinId);
      if (skin) riderRig.applySkin(skin);
      persistSaveData(save);
    },
    onToggleCamera: () => {
      sceneMgr.toggleCameraMode();
    },
    onToggleAudio: () => {
      audio.unlock();
      save.muted = !save.muted;
      audio.setMuted(save.muted);
      hud.updateAudioIcon(save.muted);
      persistSaveData(save);
    },
    onLanguageChange: (language) => {
      if (save.language === language) return;
      save.language = language;
      setLanguage(language);
      persistSaveData(save);
      applyStaticTranslations();
      hud.syncMenuWithSave(save, dailyFor());
      hud.updateAudioIcon(save.muted);
      hud.updateLightingIcon(phase === 'menu' ? save.lighting : physics.mode === 'daily' && activeDaily ? activeDaily.lighting : save.lighting);
      tutorial.refresh();
      mapCtrl.refresh();
      if (currentLineId) hud.setLineHint(currentLineId);
    }
  });

  tricks.onPopup = (ev) => hud.spawnPopup(ev);
  tricks.onComboChime = (mult) => audio.playComboChime(mult);

  const input = new InputController();
  input.onFirstGesture = () => audio.unlock();
  input.onPauseKey = () => {
    // Modals (tutorial, map) own Escape/keyboard until dismissed
    if (tutorial.isOpen() || mapCtrl.isOpen()) return;
    if (phase === 'playing') pauseRun();
    else if (phase === 'paused') resumeRun();
  };

  // Coming back to a backgrounded tab should never cost a run: auto-pause.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && phase === 'playing') pauseRun();
  });

  // Initialize scenic lodge preview
  resetMenuPreview();

  applyStaticTranslations();
  hud.updateAudioIcon(save.muted);
  hud.updateLightingIcon(save.lighting);
  hud.syncMenuWithSave(save, dailyFor());

  // Small inspection hook for automated browser tests and debugging.
  // Registered before the menu becomes visible so the hook is always ready
  // as soon as the menu overlay appears.
  (window as unknown as { __alpineShred: unknown }).__alpineShred = {
    sceneMgr,
    chunks,
    physics,
    tricks,
    save,
    terrain,
    map: mapCtrl,
    dailyToday: () => dailyFor(),
    getActiveDaily: () => activeDaily,
    getPhase: () => phase,
    start: () => startNewRun(),
    pause: () => pauseRun(),
    resume: () => resumeRun(),
    menu: () => returnToMenu()
  };

  hud.showMenu();

  const frame = (now: number): void => {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
    prevTime = now;

    // Paused / finished overlays cover the scene: skip simulation and drawing
    // to save battery until the rider drops back in or returns to the lodge.
    if (phase === 'paused' || phase === 'finished') return;

    if (phase === 'playing') {
      const inp = input.sample();
      chunks.update(physics.pos.z);
      const nearby = chunks.getNearbyFeatures(physics.pos.z);
      physics.update(dt, inp, nearby);

      const snap = physics.getSnapshot();
      riderRig.updatePose(snap, dt);

      // Snow carving tracks & velocity-driven powder spray / rail sparks
      if (snap.state === 'grounded') {
        trail.recordSample(snap.x, snap.y, snap.z, snap.heading, snap.edgeIntensity);
        if (snap.edgeIntensity > 0.25 || snap.boosting) {
          particles.emitCarveSpray(
            snap.x,
            snap.y,
            snap.z,
            snap.heading,
            snap.carveLean,
            snap.edgeIntensity,
            snap.boosting
          );
        }
      } else if (snap.state === 'grinding') {
        particles.emitRailSparks(snap.x, snap.y, snap.z, snap.vx, snap.vz);
      }

      particles.update(dt);
      sceneMgr.update(snap, dt);
      audio.updateContinuous(snap, true);

      const currentChunk = Math.max(0, Math.floor(-physics.pos.z / CHUNK_LENGTH));
      let lineId: CuratedLineId = 'open-piste';
      for (let i = 0; i < nearby.length; i++) {
        if (nearby[i]!.index === currentChunk) {
          lineId = nearby[i]!.lineId;
          break;
        }
      }
      currentLineId = lineId;
      hud.update(snap, physics.mode, tricks.bankedScore, tricks.getComboReadout(), dt, lineId);
    } else if (phase === 'menu') {
      // Gentle cinematic showcase pan around the rider at the summit drop-in
      menuOrbitAngle += dt * 0.26;
      const snap = physics.getSnapshot();
      riderRig.updatePose(snap, dt);
      sceneMgr.camera.position.set(
        snap.x + Math.sin(menuOrbitAngle) * 7.2,
        snap.y + 3.2,
        snap.z + Math.cos(menuOrbitAngle) * 7.2
      );
      sceneMgr.camera.lookAt(snap.x, snap.y + 1.0, snap.z - 2.0);
      audio.updateContinuous(snap, false);
    }

    particles.setViewport(sceneMgr.renderer.domElement.height);
    sceneMgr.render(dt);
  };

  requestAnimationFrame(frame);
}

void bootstrap();
