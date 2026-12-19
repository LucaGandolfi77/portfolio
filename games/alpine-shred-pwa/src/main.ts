import './styles.css';
import { AlpineAudioEngine } from './audio/soundEngine';
import { RiderPhysics } from './engine/physics';
import { loadSaveData, persistSaveData, recordRunResults, resetSaveData } from './engine/storage';
import { MountainTerrain } from './engine/terrain';
import { TrickEngine } from './engine/tricks';
import { AssetManager } from './render/assetManager';
import { ChunkStreamer } from './render/chunkStreamer';
import { ParticlePool } from './render/particlePool';
import { SceneManager } from './render/sceneManager';
import { SnowTrailSystem } from './render/trailRibbon';
import { HudController } from './ui/hudController';
import { InputController } from './ui/inputController';
import { TutorialController } from './ui/tutorialController';
import { LightingPreset, RIDER_SKINS } from './types';

type AppPhase = 'menu' | 'playing' | 'paused' | 'finished';

const LIGHTING_ORDER: LightingPreset[] = ['noon', 'sunset', 'night'];

async function bootstrap(): Promise<void> {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  const save = loadSaveData();

  const terrain = new MountainTerrain();
  const tricks = new TrickEngine();
  const audio = new AlpineAudioEngine();
  audio.setMuted(save.muted);

  const sceneMgr = new SceneManager(canvas, terrain);
  sceneMgr.setLighting(save.lighting);
  sceneMgr.setGraphicsPreset(save.graphics);

  const assets = new AssetManager();
  await assets.loadAll();

  const chunks = new ChunkStreamer(terrain, assets, sceneMgr.snowMaterial);
  chunks.setGraphicsPreset(save.graphics);
  chunks.setLightingPreset(save.lighting);
  sceneMgr.scene.add(chunks.root);

  const riderRig = assets.createRiderRig();
  riderRig.setGear(save.selectedGear);
  const initialSkin = RIDER_SKINS.find((s) => s.id === save.selectedSkin) ?? RIDER_SKINS[0]!;
  riderRig.applySkin(initialSkin);
  sceneMgr.scene.add(riderRig.root);

  const trail = new SnowTrailSystem();
  trail.setGear(save.selectedGear);
  sceneMgr.scene.add(trail.group);

  const particles = new ParticlePool();
  sceneMgr.scene.add(particles.mesh);

  let phase: AppPhase = 'menu';
  let runRecorded = false;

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
      /* Slopestyle is the only mode with a finish line: only a completed run
       * counts for its record and medals. Endless banks on pause / exit. */
      const { newlyUnlocked, medal } = recordRunResults(
        save,
        tricks.bankedScore,
        tricks.bestCombo,
        'slopestyle'
      );
      runRecorded = true;
      hud.syncMenuWithSave(save);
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
    tricks.resetRun();
    physics.reset(save.selectedMode, save.selectedGear);
    chunks.reset(save.selectedMode, physics.pos.z);
    trail.setGear(save.selectedGear);
    particles.clear();
    riderRig.setGear(save.selectedGear);
    const snap = physics.getSnapshot();
    riderRig.updatePose(snap, 1);
    sceneMgr.snapCameraToRider(snap);
    phase = 'playing';
    hud.showGameplay(save.selectedMode);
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
    hud.showGameplay(save.selectedMode);
  };

  const returnToMenu = (): void => {
    if (!runRecorded && physics.mode === 'endless' && tricks.bankedScore > 0) {
      recordRunResults(save, tricks.bankedScore, tricks.bestCombo, 'endless');
    }
    runRecorded = false;
    phase = 'menu';
    hud.syncMenuWithSave(save);
    hud.showMenu();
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
    onResetProgress: () => {
      resetSaveData(save);
      sceneMgr.setLighting(save.lighting);
      sceneMgr.setGraphicsPreset(save.graphics);
      chunks.setGraphicsPreset(save.graphics);
      chunks.setLightingPreset(save.lighting);
      chunks.reset(save.selectedMode, physics.pos.z);
      audio.setMuted(save.muted);
      riderRig.setGear(save.selectedGear);
      trail.setGear(save.selectedGear);
      const skin = RIDER_SKINS.find((s) => s.id === save.selectedSkin) ?? RIDER_SKINS[0]!;
      riderRig.applySkin(skin);
      physics.reset(save.selectedMode, save.selectedGear);
      const snap = physics.getSnapshot();
      riderRig.updatePose(snap, 1);
      sceneMgr.snapCameraToRider(snap);
      hud.updateAudioIcon(save.muted);
      hud.updateLightingIcon(save.lighting);
      hud.syncMenuWithSave(save);
    },
    onModeChange: (mode) => {
      save.selectedMode = mode;
      persistSaveData(save);
    },
    onGearChange: (gear) => {
      save.selectedGear = gear;
      riderRig.setGear(gear);
      trail.setGear(gear);
      persistSaveData(save);
    },
    onLightingChange: (preset) => {
      save.lighting = preset;
      sceneMgr.setLighting(preset);
      chunks.setLightingPreset(preset);
      hud.updateLightingIcon(preset);
      persistSaveData(save);
    },
    onCycleLighting: () => {
      const idx = (LIGHTING_ORDER.indexOf(save.lighting) + 1) % LIGHTING_ORDER.length;
      const next = LIGHTING_ORDER[idx]!;
      save.lighting = next;
      sceneMgr.setLighting(next);
      chunks.setLightingPreset(next);
      hud.updateLightingIcon(next);
      persistSaveData(save);
    },
    onGraphicsChange: (preset) => {
      save.graphics = preset;
      sceneMgr.setGraphicsPreset(preset);
      chunks.setGraphicsPreset(preset);
      chunks.reset(save.selectedMode, physics.pos.z);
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
    }
  });

  tricks.onPopup = (ev) => hud.spawnPopup(ev);
  tricks.onComboChime = (mult) => audio.playComboChime(mult);

  const input = new InputController();
  input.onFirstGesture = () => audio.unlock();
  input.onPauseKey = () => {
    if (phase === 'playing') pauseRun();
    else if (phase === 'paused') resumeRun();
  };

  // Initialize scenic lodge preview
  physics.reset(save.selectedMode, save.selectedGear);
  chunks.reset(save.selectedMode, physics.pos.z);
  const startSnap = physics.getSnapshot();
  riderRig.updatePose(startSnap, 1);
  sceneMgr.snapCameraToRider(startSnap);

  hud.syncMenuWithSave(save);
  hud.showMenu();

  // Small inspection hook for automated browser tests and debugging.
  (window as unknown as { __alpineShred: unknown }).__alpineShred = {
    sceneMgr,
    chunks,
    physics,
    tricks,
    save,
    getPhase: () => phase,
    start: () => startNewRun(),
    pause: () => pauseRun(),
    resume: () => resumeRun(),
    menu: () => returnToMenu()
  };

  let prevTime = performance.now();
  let menuOrbitAngle = 0;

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
      hud.update(snap, save.selectedMode, tricks.bankedScore, tricks.getComboReadout(), dt);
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

    sceneMgr.render(dt);
  };

  requestAnimationFrame(frame);
}

void bootstrap();
