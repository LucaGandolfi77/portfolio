import * as THREE from 'three';
import { AIRCRAFT_CATALOG } from '../aircraft/AircraftCatalog';
import { AircraftModelFactory } from '../aircraft/AircraftModel';
import { DamageEvent, Fighter } from '../aircraft/Fighter';
import { BotAI } from '../ai/BotAI';
import { GeneratedRoster, generateMatchRoster } from '../ai/RivalGenerator';
import { AudioEngine } from '../audio/AudioEngine';
import { ObjectPools } from '../combat/ObjectPools';
import { WeaponSystem } from '../combat/WeaponSystem';
import { TouchControls } from '../input/TouchControls';
import { ProgressionStore } from '../storage/ProgressionStore';
import { AIDifficulty, GameModeId, MapId, MapSizeId, PilotScoreEntry, WeatherId } from '../types/game';
import { HudController } from '../ui/HudController';
import { TacFighterMarker, TacticalMap, TacticalMapData } from '../ui/TacticalMap';
import { CaptureZones } from '../world/CaptureZones';
import { GroundDefense } from '../world/GroundDefense';
import { RepairRings } from '../world/RepairRings';
import { SoloRingCourse } from '../world/SoloRingCourse';
import { WeatherSystem, getWeatherPreset } from '../world/Weather';
import { WorldMap } from '../world/WorldMap';
import {
  CampaignMission,
  DailySortieConfig,
  getCampaignMission,
  getDailySortie,
  getNextMission,
  isMissionUnlocked
} from './Campaign';

const MATCH_DURATION_SEC = 240;
const ARCADE_DURATION_SEC = 90;
const CAMERA_SIZE_PAD: Record<string, number> = {
  zeppelin_dirigible: 11.0,
  atlas_hk4: 11.0,
  kraken_ds9: 17.0,
  space_shuttle: 5.0,
  nyx_sr7: 5.0,
  tempest_h2: 5.0,
  valkyrie_mk2: 4.0,
  nova_r1: 3.5,
  helios_vx9: 2.6,
  orion_c7: 2.0
};

export class GameEngine {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly sunLight: THREE.DirectionalLight;
  private weather!: WeatherSystem;
  private groundDefense: GroundDefense | null = null;

  private readonly store = new ProgressionStore();
  private readonly audio = new AudioEngine();
  private readonly modelFactory = new AircraftModelFactory();
  private readonly pools = new ObjectPools();

  private map!: WorldMap;
  private mapSize: MapSizeId = 'standard';
  private repairRings!: RepairRings;
  private captureZones: CaptureZones | null = null;
  private soloCourse: SoloRingCourse | null = null;
  private weapons!: WeaponSystem;
  private botAI!: BotAI;
  private hud!: HudController;
  private tacticalMap!: TacticalMap;
  private controls!: TouchControls;

  private fighters: Fighter[] = [];
  private player!: Fighter;
  private previewRoster!: GeneratedRoster;

  private state: 'menu' | 'playing' | 'ended' = 'menu';
  private activeMode: GameModeId = 'tdm';
  private blueScore = 0;
  private redScore = 0;
  private matchTimeLeft = MATCH_DURATION_SEC;
  private soloElapsed = 0;
  private survivalWave = 1;
  private survivalLives = 3;

  private campaignMission: CampaignMission | null = null;
  private campaignObjectiveMet = false;
  private campaignKills = 0;
  private campaignSamKills = 0;
  private retryCampaignId: string | null = null;
  private dailyConfig: DailySortieConfig | null = null;
  private arcadeActive = false;
  private arcadeScore = 0;
  private arcadeCombo = 1;
  private arcadeComboTimer = 0;
  private arcadeTargetTimer = 0;
  private arcadeMissileTimer = 0;

  private photoMode = false;
  private photoYaw = 0.72;
  private photoPitch = 0.42;
  private photoDistance = 95;
  private photoDragging = false;
  private photoLastX = 0;
  private photoLastY = 0;

  private landingCooldown = 0;
  private landingPromptCooldown = 0;
  private runwayRecoveryTimer = 0;
  private samLockToastCooldown = 0;

  private elapsed = 0;
  private lastFrameMs = 0;
  private camShake = 0;
  private terrainMaskToastCooldown = 0;

  private readonly camPosTarget = new THREE.Vector3();
  private readonly camLookTarget = new THREE.Vector3();
  private readonly camCurrentLook = new THREE.Vector3();
  private readonly tmpForward = new THREE.Vector3();
  private readonly tmpUp = new THREE.Vector3();
  private readonly tmpLead = new THREE.Vector3();
  private readonly tmpSpawn = new THREE.Vector3();
  private readonly tmpOrigin = new THREE.Vector3(0, 240, 0);

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
      preserveDrawingBuffer: true
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = false;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    // Graceful WebGL context recovery on iPhone / iOS Safari background resume
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.handleResize();
    });

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 1.0, 250000);

    this.hemiLight = new THREE.HemisphereLight(0xbbe8ff, 0x7c5338, 0.98);
    this.sunLight = new THREE.DirectionalLight(0xfff4dc, 1.38);
    this.sunLight.position.set(950, 780, -1050);
    this.scene.add(this.hemiLight, this.sunLight);
    this.scene.add(this.pools.group);

    this.loadWorldMap(this.store.get().selectedMap);

    this.weapons = new WeaponSystem(this.pools, this.map, {
      onDamage: (ev) => this.handleDamageEvent(ev),
      onCannonFire: (shooter) => {
        if (shooter.isPlayer) {
          this.audio.playCannonShot();
          this.camShake = Math.min(0.4, this.camShake + 0.055);
        }
      },
      onMissileLaunch: (shooter) => {
        if (shooter.isPlayer) {
          this.audio.playMissileLaunch();
          this.camShake = Math.min(0.9, this.camShake + 0.25);
        }
      },
      onFlareDeploy: (shooter) => {
        if (shooter.isPlayer) {
          this.audio.playFlarePop();
          this.hud.showToast('FLARES DEPLOYED', 'info', 1.1);
        }
      },
      onExplosion: (pos, isBig) => {
        const dist = this.player ? this.player.position.distanceTo(pos) : 500;
        this.audio.playExplosion(dist);
        if (dist < 260) {
          this.camShake = Math.min(1.4, this.camShake + (isBig ? 0.65 : 0.3));
        }
      }
    });

    this.botAI = new BotAI(this.map, this.repairRings, this.weapons);

    this.hud = new HudController(this.store, {
      onMapChange: (mapId) => {
        this.loadWorldMap(mapId);
        this.weapons.setMap(this.map);
        this.botAI.setWorld(this.map, this.repairRings);
        this.setupGroundDefense();
        this.applyWeather(this.store.get().selectedWeather);
      },
      onWeatherChange: (weatherId) => {
        this.store.setSelectedWeather(weatherId);
        this.applyWeather(weatherId);
      },
      onMapSizeChange: (sizeId) => {
        const mapId = this.map.meta.id;
        this.store.setSelectedMapSize(sizeId);
        this.loadWorldMap(mapId, sizeId);
        this.weapons.setMap(this.map);
        this.botAI.setWorld(this.map, this.repairRings);
        this.setupGroundDefense();
        this.applyWeather(this.store.get().selectedWeather);
      },
      onRosterConfigChange: () => {
        this.regeneratePreviewRoster();
      },
      onRerollRivals: () => {
        this.regeneratePreviewRoster();
      },
      onStartDaily: () => this.startDailySortie(),
      onStartCampaignMission: (id) => this.startCampaignMission(id),
      onStartArcade: () => this.startArcadeMode()
    });

    this.controls = new TouchControls({
      onFirstInteraction: () => this.audio.unlock(),
      onCycleTarget: () => this.cyclePlayerTarget(),
      onAfterburnerStart: () => {
        if (this.state === 'playing' && this.player?.alive) {
          this.audio.vibrate(20);
        }
      }
    });

    this.weather = new WeatherSystem(this.scene, this.hemiLight, this.sunLight);
    this.weather.setCycleEnabled(this.store.get().dayNightCycle, true);
    this.tacticalMap = new TacticalMap(() => this.closeTacticalMap());
    this.setupGroundDefense();
    this.applyWeather(this.store.get().selectedWeather);
    this.bindPhotoControls();

    this.bindUiEvents();
    window.addEventListener('resize', () => this.handleResize());
    // iOS Safari dynamic address bar & orientation resize sync
    window.visualViewport?.addEventListener('resize', () => this.handleResize());
    window.addEventListener('orientationchange', () => {
      window.setTimeout(() => this.handleResize(), 220);
    });
  }

  private setupGroundDefense(): void {
    if (this.groundDefense) {
      this.scene.remove(this.groundDefense.group);
      this.groundDefense = null;
    }
    this.groundDefense = new GroundDefense(this.map, {
      onLaunch: (site, target) => {
        if (!this.weapons.fireSam(site, target)) return;
        if (target.isPlayer) {
          this.hud.showToast(`SAM LAUNCH — ${site.name}`, 'warn', 1.7);
          this.audio.playMissileLaunch();
        }
      },
      onLock: (site, target) => {
        if (target.isPlayer && this.samLockToastCooldown <= 0) {
          this.samLockToastCooldown = 4;
          this.hud.showToast(`SAM RADAR LOCK — ${site.name}`, 'warn', 1.4);
        }
      },
      onDestroyed: (site) => {
        this.pools.spawnExplosion(site.position, 2.2);
        this.audio.playExplosion(this.player ? this.player.position.distanceTo(site.position) : 400);
        this.hud.showToast('SAM SITE DESTROYED', 'good', 1.6);
        if (this.campaignMission?.objective === 'sam') {
          this.campaignSamKills += 1;
          if (this.campaignSamKills >= this.campaignMission.target) {
            this.campaignObjectiveMet = true;
          }
        }
      }
    });
    this.scene.add(this.groundDefense.group);
    this.weapons.setGroundDefense(this.groundDefense);
  }

  private applyWeather(id: WeatherId): void {
    if (!this.weather || !this.map) return;
    const preset = getWeatherPreset(id);
    this.weather.apply(preset.id, this.map);
    if (this.weapons) this.weapons.setWeatherLockMultiplier(this.weather.lockMultiplier);
    this.groundDefense?.setRadarMultiplier(this.weather.radarMultiplier);
  }

  private bindPhotoControls(): void {
    const canvas = this.canvas;
    canvas.addEventListener('pointerdown', (e) => {
      if (!this.photoMode) return;
      this.photoDragging = true;
      this.photoLastX = e.clientX;
      this.photoLastY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!this.photoMode || !this.photoDragging) return;
      const dx = e.clientX - this.photoLastX;
      const dy = e.clientY - this.photoLastY;
      this.photoLastX = e.clientX;
      this.photoLastY = e.clientY;
      this.photoYaw -= dx * 0.0045;
      this.photoPitch = THREE.MathUtils.clamp(this.photoPitch + dy * 0.0035, -0.18, 1.22);
    });
    const release = (e: PointerEvent) => {
      if (!this.photoMode) return;
      this.photoDragging = false;
      if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
    };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener(
      'wheel',
      (e) => {
        if (!this.photoMode) return;
        e.preventDefault();
        this.photoDistance = THREE.MathUtils.clamp(this.photoDistance + e.deltaY * 0.08, 32, 420);
      },
      { passive: false }
    );
  }

  private setArcadeUi(active: boolean): void {
    document.body.classList.toggle('arcade-mode', active);
    if (this.weapons) this.weapons.arcadeAssist = active;
  }

  private buildArcadeRoster(): GeneratedRoster {
    const enemies = generateMatchRoster('ace_duel', 4, 'mixed', 1)
      .enemies.slice(0, 4)
      .map((slot, index) => {
        const difficulty: AIDifficulty = index === 0 ? 'regular' : 'rookie';
        return {
          ...slot,
          id: `arcade_${index}`,
          difficulty,
          isBoss: false
        };
      });
    return { allies: [], enemies };
  }

  private startArcadeMode(): void {
    this.audio.unlock();
    this.requestLandscapeFullscreen();
    this.arcadeActive = true;
    this.campaignMission = null;
    this.dailyConfig = null;
    this.retryCampaignId = null;
    this.previewRoster = this.buildArcadeRoster();
    this.startMatch();
  }

  private startDailySortie(): void {
    const config = getDailySortie();
    this.arcadeActive = false;
    this.setArcadeUi(false);
    this.dailyConfig = config;
    this.campaignMission = null;
    this.retryCampaignId = null;
    this.store.setSelectedMap(config.mapId);
    this.store.setSelectedMode(config.mode);
    this.store.setSelectedWeather(config.weather);
    this.regeneratePreviewRoster();
    this.startMatch();
  }

  private startCampaignMission(id: string): void {
    const mission = getCampaignMission(id);
    if (!mission) return;
    if (!isMissionUnlocked(mission, this.store.get().campaign)) {
      this.hud.showToast('COMPLETE THE PREVIOUS MISSION FIRST', 'warn', 1.8);
      return;
    }
    this.campaignMission = mission;
    this.dailyConfig = null;
    this.retryCampaignId = null;
    this.arcadeActive = false;
    this.setArcadeUi(false);
    this.store.setSelectedMap(mission.mapId);
    this.store.setSelectedMode(mission.mode);
    this.store.setSelectedWeather(mission.weather);
    if (mission.requiredAircraft) this.store.setSelectedAircraft(mission.requiredAircraft);
    if (mission.requiredLoadout) this.store.setSelectedLoadout(mission.requiredLoadout);
    this.regeneratePreviewRoster();
    this.startMatch();
  }

  private loadWorldMap(mapId: MapId, sizeId: MapSizeId = this.store.get().selectedMapSize): void {
    if (this.groundDefense) {
      this.scene.remove(this.groundDefense.group);
      this.groundDefense = null;
      if (this.weapons) this.weapons.setGroundDefense(null);
    }
    if (this.map) this.scene.remove(this.map.group);
    if (this.repairRings) this.scene.remove(this.repairRings.group);
    if (this.captureZones) {
      this.scene.remove(this.captureZones.group);
      this.captureZones = null;
    }
    if (this.soloCourse) {
      this.scene.remove(this.soloCourse.group);
      this.soloCourse = null;
    }

    this.mapSize = sizeId;
    this.map = new WorldMap(mapId, sizeId);
    this.scene.fog = new THREE.FogExp2(this.map.meta.fogColor, this.map.meta.fogDensity);
    this.scene.add(this.map.group);

    const cameraFar = Math.max(250000, this.map.mapHalfSize * 7);
    const cameraNear = Math.max(1, this.map.mapHalfSize / 25000);
    if (this.camera.far !== cameraFar || this.camera.near !== cameraNear) {
      this.camera.near = cameraNear;
      this.camera.far = cameraFar;
      this.camera.updateProjectionMatrix();
    }

    this.repairRings = new RepairRings(this.map);
    this.scene.add(this.repairRings.group);
    if (this.weather) this.applyWeather(this.store.get().selectedWeather);
  }

  private regeneratePreviewRoster(): void {
    const save = this.store.get();
    this.previewRoster = generateMatchRoster(save.selectedMode, save.squadSize, save.eraFilter, 1);
    this.hud.renderRivalRoster(this.previewRoster, save.selectedMode);
  }

  public async boot(): Promise<void> {
    const { loaded, total } = await this.modelFactory.initAll();
    const badge = document.getElementById('asset-mode-badge');
    if (badge) {
      badge.textContent =
        loaded > 0
          ? `BLENDER 3D FLEET READY (${loaded}/${total} CRAFT • 15 LANDMARKS)`
          : 'PROCEDURAL FALLBACK MODE';
    }

    const save = this.store.get();
    this.audio.setMuted(save.muted);
    this.controls.setInvertPitch(save.invertPitch);

    this.regeneratePreviewRoster();
    this.hud.showMenu();
    this.handleResize();

    const params = new URLSearchParams(window.location.search);
    if (params.get('mode') === 'arcade' || window.location.hash === '#arcade') {
      this.startArcadeMode();
    }

    this.lastFrameMs = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  private bindUiEvents(): void {
    document.getElementById('btn-start-match')?.addEventListener('click', () => {
      this.audio.unlock();
      this.requestLandscapeFullscreen();
      this.startMatch();
    });

    document.getElementById('btn-play-again')?.addEventListener('click', () => {
      this.audio.unlock();
      if (this.arcadeActive) {
        this.startArcadeMode();
        return;
      }
      if (this.retryCampaignId) {
        const id = this.retryCampaignId;
        this.retryCampaignId = null;
        this.startCampaignMission(id);
        return;
      }
      this.regeneratePreviewRoster();
      this.startMatch();
    });

    document.getElementById('btn-return-hangar')?.addEventListener('click', () => {
      this.returnToHangar();
    });

    document.getElementById('btn-hud-menu')?.addEventListener('click', () => {
      this.returnToHangar();
    });

    const bindTap = (id: string, action: () => void) => {
      const el = document.getElementById(id);
      el?.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        action();
      });
    };
    bindTap('btn-gear', () => this.toggleGear());
    bindTap('btn-ecm', () => this.activateEcm());
    document.getElementById('btn-photo')?.addEventListener('click', () => this.togglePhotoMode());
    document.getElementById('btn-photo-exit')?.addEventListener('click', () => this.exitPhotoMode());
    document.getElementById('btn-photo-shot')?.addEventListener('click', () => this.savePhoto());
    document.getElementById('btn-tacmap')?.addEventListener('click', () => this.toggleTacticalMap());
    document.getElementById('tacmap-overlay')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) this.closeTacticalMap();
    });

    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      if (e.code === 'Escape' && this.tacticalMap?.isOpen) {
        this.closeTacticalMap();
      } else if (e.code === 'KeyG') this.toggleGear();
      else if (e.code === 'KeyJ') this.activateEcm();
      else if (e.code === 'KeyP') this.togglePhotoMode();
      else if (e.code === 'KeyM') this.toggleTacticalMap();
      else if (e.code === 'KeyN' && this.state === 'playing' && !this.arcadeActive) this.toggleDayNightCycle();
    });

    // iOS Portrait Orientation Lock dismiss escape hatch
    document.getElementById('btn-dismiss-rotate')?.addEventListener('click', () => {
      document.body.classList.add('allow-portrait');
      this.handleResize();
    });

    document.getElementById('opt-autolevel')?.addEventListener('change', (e) => {
      this.store.setOption('autoLevel', (e.target as HTMLInputElement).checked);
    });
    document.getElementById('opt-invert')?.addEventListener('change', (e) => {
      const checked = (e.target as HTMLInputElement).checked;
      this.store.setOption('invertPitch', checked);
      this.controls.setInvertPitch(checked);
    });
    document.getElementById('opt-mute')?.addEventListener('change', (e) => {
      const checked = (e.target as HTMLInputElement).checked;
      this.store.setOption('muted', checked);
      this.audio.setMuted(checked);
    });
    document.getElementById('opt-daynight')?.addEventListener('change', (e) => {
      const checked = (e.target as HTMLInputElement).checked;
      this.store.setOption('dayNightCycle', checked);
      this.weather.setCycleEnabled(checked, true);
      this.hud.showToast(`DAY/NIGHT CYCLE ${checked ? 'ON' : 'OFF'}`, 'info', 1.5);
    });
  }

  private toggleDayNightCycle(): void {
    const next = !this.store.get().dayNightCycle;
    this.store.setOption('dayNightCycle', next);
    this.weather.setCycleEnabled(next);
    const opt = document.getElementById('opt-daynight') as HTMLInputElement | null;
    if (opt) opt.checked = next;
    this.hud.showToast(`DAY/NIGHT CYCLE ${next ? 'ON' : 'OFF'}`, 'info', 1.4);
  }

  private toggleTacticalMap(): void {
    if (this.tacticalMap?.isOpen) {
      this.closeTacticalMap();
      return;
    }
    if (this.state !== 'playing' || this.photoMode || !this.player) return;
    this.tacticalMap.open(this.buildTacticalMapData());
  }

  private closeTacticalMap(): void {
    if (!this.tacticalMap?.isOpen) return;
    this.tacticalMap.close();
    this.lastFrameMs = performance.now();
  }

  private buildTacticalMapData(): TacticalMapData {
    const meta = this.map.meta;
    const player = this.player;
    let dirX = 0;
    let dirZ = -1;
    if (player) {
      player.getForward(this.tmpForward);
      dirX = this.tmpForward.x;
      dirZ = this.tmpForward.z;
    }
    const fighters: TacFighterMarker[] = this.fighters.map((f) => ({
      id: f.id,
      x: f.position.x,
      z: f.position.z,
      team: f.team,
      isPlayer: f.isPlayer,
      alive: f.alive,
      isBoss: f.isBoss,
      callsign: f.callsign,
      aircraft: f.spec.shortName
    }));
    const target =
      player?.lockedTarget && player.lockedTarget.alive
        ? {
            x: player.lockedTarget.position.x,
            z: player.lockedTarget.position.z,
            callsign: player.lockedTarget.callsign
          }
        : null;

    let scoreLine = '';
    if (this.arcadeActive) {
      scoreLine = `SCORE ${this.arcadeScore} • COMBO x${this.arcadeCombo}`;
    } else if (this.activeMode === 'solo_run') {
      scoreLine = `RINGS ${this.soloCourse?.activeIndex ?? 0}/${this.soloCourse?.rings.length ?? 0}`;
    } else if (this.activeMode === 'survival') {
      scoreLine = `WAVE ${this.survivalWave} • LIVES ${this.survivalLives}`;
    } else if (this.activeMode === 'ace_duel') {
      scoreLine = `FURBALL • ${player?.kills ?? 0} KILLS`;
    } else {
      scoreLine = `BLUE ${Math.floor(this.blueScore)} — ${Math.floor(this.redScore)} RED`;
    }

    const activeSolo = this.soloCourse?.getActiveRing() ?? null;
    return {
      mapId: meta.id,
      mapTitle: meta.name,
      mapHalfSize: this.map.mapHalfSize,
      mode: this.activeMode,
      scoreLine,
      clockLabel: this.weather.getClockLabel(),
      cycleEnabled: this.weather.isCycleEnabled,
      weatherName: this.weather.current.name,
      player: player
        ? {
            x: player.position.x,
            z: player.position.z,
            dirX,
            dirZ,
            callsign: player.callsign,
            aircraft: player.spec.shortName,
            hp: player.hp,
            maxHp: player.maxHp,
            altitude: player.position.y,
            speedKts: player.speed * 1.944
          }
        : null,
      fighters,
      target,
      cities: meta.cities,
      landmarks: meta.landmarks,
      airbases: meta.airbases,
      samSites:
        this.groundDefense?.sites.map((site) => ({
          x: site.position.x,
          z: site.position.z,
          active: !site.destroyed,
          name: site.name
        })) ?? [],
      zones:
        this.captureZones?.zones.map((zone) => ({
          id: zone.id,
          label: zone.label,
          x: zone.position.x,
          z: zone.position.z,
          owner: zone.owner
        })) ?? [],
      repairRings: this.repairRings.rings.map((ring) => ({
        x: ring.position.x,
        z: ring.position.z,
        active: ring.active
      })),
      soloRings:
        this.soloCourse?.rings.map((ring) => ({
          x: ring.position.x,
          z: ring.position.z,
          label: ring.label,
          index: ring.index,
          passed: ring.passed,
          active: ring === activeSolo
        })) ?? []
    };
  }

  private requestLandscapeFullscreen(): void {
    try {
      const docEl = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> };
      if (!document.fullscreenElement) {
        if (typeof docEl.requestFullscreen === 'function') {
          void docEl.requestFullscreen().catch(() => {});
        } else if (typeof docEl.webkitRequestFullscreen === 'function') {
          void docEl.webkitRequestFullscreen();
        }
      }
      const orient = screen.orientation as unknown as { lock?: (mode: string) => Promise<void> };
      if (orient && typeof orient.lock === 'function') {
        void orient.lock('landscape').catch(() => {});
      }
    } catch {
      // iOS Safari does not support fullscreen/orientation lock — safely ignored
    }
  }

  private returnToHangar(): void {
    if (this.tacticalMap?.isOpen) this.tacticalMap.close();
    if (this.photoMode) this.exitPhotoMode();
    this.state = 'menu';
    this.campaignMission = null;
    this.dailyConfig = null;
    this.retryCampaignId = null;
    this.arcadeActive = false;
    this.setArcadeUi(false);
    if (!this.groundDefense) this.setupGroundDefense();
    this.applyWeather(this.store.get().selectedWeather);
    this.regeneratePreviewRoster();
    this.hud.showMenu();
  }

  private toggleGear(): void {
    if (this.state !== 'playing' || !this.player?.alive) return;
    const down = this.player.toggleGear();
    this.hud.showToast(down ? 'LANDING GEAR DOWN' : 'LANDING GEAR UP', 'info', 1.2);
    document.getElementById('btn-gear')?.classList.toggle('active', down);
    this.audio.vibrate(14);
  }

  private activateEcm(): void {
    if (this.state !== 'playing' || !this.player?.alive) return;
    if (this.player.activateEcm()) {
      this.hud.showToast('ECM JAMMING — 5s', 'good', 1.6);
      this.audio.vibrate([18, 20, 18]);
    } else {
      this.hud.showToast(`ECM RECHARGING ${Math.ceil(this.player.ecmCooldown)}s`, 'warn', 1.2);
    }
  }

  private togglePhotoMode(): void {
    if (this.photoMode) this.exitPhotoMode();
    else this.enterPhotoMode();
  }

  private enterPhotoMode(): void {
    if (this.state !== 'playing' || !this.player?.alive) return;
    this.photoMode = true;
    this.photoDistance = Math.max(34, this.player.spec.hitboxRadius * 20);
    document.getElementById('hud-root')?.classList.add('hidden');
    document.getElementById('photo-overlay')?.classList.remove('hidden');
    const status = document.getElementById('photo-status');
    if (status) status.textContent = 'DRAG TO ORBIT • WHEEL / PINCH TO ZOOM';
  }

  private exitPhotoMode(): void {
    if (!this.photoMode) return;
    this.photoMode = false;
    this.photoDragging = false;
    document.getElementById('photo-overlay')?.classList.add('hidden');
    document.getElementById('hud-root')?.classList.remove('hidden');
  }

  private savePhoto(): void {
    this.renderer.render(this.scene, this.camera);
    const status = document.getElementById('photo-status');
    this.canvas.toBlob((blob) => {
      if (!blob) {
        if (status) status.textContent = 'PHOTO FAILED — TRY AGAIN';
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `aerostrike-${this.map.meta.id}-${Date.now()}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      if (status) status.textContent = 'PHOTO SAVED TO DOWNLOADS';
    }, 'image/png');
  }

  private updatePhotoCamera(): void {
    const target = this.camLookTarget.copy(this.player.position);
    target.y += 18;
    const cosPitch = Math.cos(this.photoPitch);
    this.camera.position.set(
      target.x + Math.sin(this.photoYaw) * cosPitch * this.photoDistance,
      target.y + Math.sin(this.photoPitch) * this.photoDistance,
      target.z + Math.cos(this.photoYaw) * cosPitch * this.photoDistance
    );
    const ground = this.map.getTerrainHeight(this.camera.position.x, this.camera.position.z) + 6;
    if (this.camera.position.y < ground) this.camera.position.y = ground;
    this.camera.lookAt(target);
  }

  private clearFighters(): void {
    for (const f of this.fighters) {
      this.scene.remove(f.rig.root);
    }
    this.fighters = [];
  }

  private setupSquadrons(roster: GeneratedRoster): void {
    this.clearFighters();

    const save = this.store.get();
    const playerSpec = AIRCRAFT_CATALOG[save.selectedAircraft];
    const playerRig = this.modelFactory.createRig(playerSpec.id, 'blue', true);
    this.scene.add(playerRig.root);

    this.player = new Fighter({
      id: 'player_0',
      callsign: 'VIPER-1 (YOU)',
      team: 'blue',
      isPlayer: true,
      spec: playerSpec,
      rig: playerRig,
      upgrades: save.upgrades,
      loadout: this.arcadeActive ? 'balanced' : save.selectedLoadout
    });
    this.respawnFighter(this.player, 0, roster.allies.length + 1);
    this.fighters.push(this.player);

    roster.allies.forEach((slot, idx) => {
      const spec = AIRCRAFT_CATALOG[slot.aircraftId];
      const rig = this.modelFactory.createRig(slot.aircraftId, 'blue', false);
      this.scene.add(rig.root);
      const bot = new Fighter({
        id: slot.id,
        callsign: slot.callsign,
        team: 'blue',
        isPlayer: false,
        spec,
        rig,
        difficulty: slot.difficulty,
        archetype: slot.archetype
      });
      this.respawnFighter(bot, idx + 1, roster.allies.length + 1);
      this.fighters.push(bot);
    });

    roster.enemies.forEach((slot, idx) => {
      const spec = AIRCRAFT_CATALOG[slot.aircraftId];
      const rig = this.modelFactory.createRig(slot.aircraftId, 'red', false, slot.isBoss);
      this.scene.add(rig.root);
      const bot = new Fighter({
        id: slot.id,
        callsign: slot.callsign,
        team: 'red',
        isPlayer: false,
        spec,
        rig,
        difficulty: slot.difficulty,
        archetype: slot.archetype,
        isBoss: slot.isBoss
      });
      this.respawnFighter(bot, idx, roster.enemies.length);
      this.fighters.push(bot);
    });

    this.cyclePlayerTarget();
    this.camCurrentLook.copy(this.player.position);
  }

  private spawnSurvivalWave(wave: number): void {
    const save = this.store.get();
    const keep: Fighter[] = [];
    for (const f of this.fighters) {
      if (f.team === 'blue') keep.push(f);
      else this.scene.remove(f.rig.root);
    }
    this.fighters = keep;

    const waveRoster = generateMatchRoster('survival', save.squadSize, save.eraFilter, wave);
    waveRoster.enemies.forEach((slot, idx) => {
      const spec = AIRCRAFT_CATALOG[slot.aircraftId];
      const rig = this.modelFactory.createRig(slot.aircraftId, 'red', false, slot.isBoss);
      this.scene.add(rig.root);
      const bot = new Fighter({
        id: slot.id,
        callsign: slot.callsign,
        team: 'red',
        isPlayer: false,
        spec,
        rig,
        difficulty: slot.difficulty,
        archetype: slot.archetype,
        isBoss: slot.isBoss
      });
      this.respawnFighter(bot, idx, waveRoster.enemies.length);
      this.fighters.push(bot);
    });

    this.player.applyRepairRing();
    this.cyclePlayerTarget();
    this.hud.showToast(`WAVE ${wave} INBOUND — ${waveRoster.enemies.length} HOSTILES`, 'warn', 2.4);
  }

  private respawnFighter(fighter: Fighter, slotIndex = 0, totalSlots = 4): void {
    // In Solo Ring Run, spawn facing cleanly toward the current active ring!
    if (this.activeMode === 'solo_run' && this.soloCourse && fighter.isPlayer) {
      const active = this.soloCourse.getActiveRing();
      if (active) {
        const prev = this.soloCourse.rings[Math.max(0, this.soloCourse.activeIndex - 1)];
        const dir = new THREE.Vector3();
        if (this.soloCourse.activeIndex === 0 && this.soloCourse.rings.length > 1) {
          dir.subVectors(active.position, this.soloCourse.rings[1].position).setY(0).normalize();
        } else if (prev && prev !== active) {
          dir.subVectors(prev.position, active.position).setY(0).normalize();
        } else {
          dir.set(0, 0, 1);
        }
        const sx = active.position.x + dir.x * 580;
        const sz = active.position.z + dir.z * 580;
        const groundY = Math.max(0, this.map.getTerrainHeight(sx, sz));
        this.tmpSpawn.set(sx, Math.max(active.position.y + 25, groundY + 145), sz);
        fighter.spawn(this.tmpSpawn, active.position);
        return;
      }
    }

    if (this.activeMode === 'ace_duel') {
      const angle = (slotIndex / Math.max(1, totalSlots)) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      const radius = Math.min(1850, this.map.mapHalfSize * 0.42);
      const sx = Math.cos(angle) * radius;
      const sz = Math.sin(angle) * radius;
      const groundY = Math.max(0, this.map.getTerrainHeight(sx, sz));
      this.tmpSpawn.set(sx, Math.max(240, groundY + 145), sz);
      fighter.spawn(this.tmpSpawn, this.tmpOrigin);
      return;
    }

    const base = fighter.team === 'blue' ? this.map.meta.blueSpawn : this.map.meta.redSpawn;
    const spread = (slotIndex - (totalSlots - 1) * 0.5) * 145;
    const sx = THREE.MathUtils.clamp(base.x + spread + (Math.random() - 0.5) * 45, -this.map.mapHalfSize + 360, this.map.mapHalfSize - 360);
    const sz = THREE.MathUtils.clamp(base.z + (Math.random() - 0.5) * 120, -this.map.mapHalfSize + 360, this.map.mapHalfSize - 360);
    const groundY = Math.max(0, this.map.getTerrainHeight(sx, sz));
    this.tmpSpawn.set(sx, Math.max(240, groundY + 145), sz);
    fighter.spawn(this.tmpSpawn, this.tmpOrigin);
  }

  public startMatch(): void {
    const save = this.store.get();
    const arcade = this.arcadeActive;
    const mission = arcade ? null : this.campaignMission;
    const daily = arcade ? null : this.dailyConfig;
    const targetMap = arcade ? 'italy' : mission?.mapId ?? daily?.mapId ?? save.selectedMap;
    const targetSize = arcade ? 'standard' : save.selectedMapSize;
    const weatherId = arcade ? 'clear' : mission?.weather ?? daily?.weather ?? save.selectedWeather;
    this.activeMode = arcade ? 'arcade' : mission?.mode ?? daily?.mode ?? save.selectedMode;
    this.weapons.ffaMode = this.activeMode === 'ace_duel';

    if (this.map.meta.id !== targetMap || this.mapSize !== targetSize) {
      this.loadWorldMap(targetMap, targetSize);
      this.weapons.setMap(this.map);
      this.botAI.setWorld(this.map, this.repairRings);
      if (!arcade) this.setupGroundDefense();
    }
    if (arcade && this.groundDefense) {
      this.scene.remove(this.groundDefense.group);
      this.groundDefense = null;
      this.weapons.setGroundDefense(null);
    }
    this.setArcadeUi(arcade);
    this.applyWeather(weatherId);
    this.weather.startSortie();
    if (this.tacticalMap?.isOpen) this.tacticalMap.close();

    if (this.captureZones) {
      this.scene.remove(this.captureZones.group);
      this.captureZones = null;
    }
    if (this.soloCourse) {
      this.scene.remove(this.soloCourse.group);
      this.soloCourse = null;
    }

    if (this.activeMode === 'air_superiority') {
      this.captureZones = new CaptureZones(this.map);
      this.scene.add(this.captureZones.group);
    } else if (this.activeMode === 'solo_run') {
      this.soloCourse = new SoloRingCourse(this.map);
      this.scene.add(this.soloCourse.group);
    }

    this.pools.clearAll();
    this.blueScore = 0;
    this.redScore = 0;
    this.soloElapsed = 0;
    this.survivalWave = 1;
    this.survivalLives = 3;
    this.campaignKills = 0;
    this.campaignSamKills = 0;
    this.campaignObjectiveMet = false;
    this.arcadeScore = 0;
    this.arcadeCombo = 1;
    this.arcadeComboTimer = 0;
    this.arcadeTargetTimer = 0;
    this.arcadeMissileTimer = 0;
    this.landingCooldown = 0;
    this.runwayRecoveryTimer = 0;
    this.matchTimeLeft = arcade
      ? ARCADE_DURATION_SEC
      : mission?.timeLimit ??
        (this.activeMode === 'survival' || this.activeMode === 'solo_run' ? 999 : MATCH_DURATION_SEC);

    this.setupSquadrons(this.previewRoster);
    this.state = 'playing';
    this.hud.showHud();

    const modeTitle: Record<GameModeId, string> = {
      tdm: `TEAM DEATHMATCH — ${this.map.meta.name}`,
      air_superiority: `AIR SUPERIORITY — CAPTURE ZONES A / B / C`,
      survival: `ACE SURVIVAL WAVE 1 — ${this.previewRoster.enemies.length} HOSTILES`,
      ace_duel: `ACE FURBALL (FREE-FOR-ALL) — FIRST TO 12 KILLS`,
      solo_run: `SOLO RING RUN — FLY THROUGH ALL ${this.soloCourse?.rings.length ?? 0} CHECKPOINTS!`,
      arcade: `ARCADE BLITZ — ${ARCADE_DURATION_SEC} SECOND SCORE ATTACK`
    };
    const title = arcade
      ? modeTitle.arcade
      : mission
        ? `GRAND TOUR ${mission.index + 1}/16 — ${mission.title}`
        : daily
          ? daily.title
          : modeTitle[this.activeMode];
    this.hud.showToast(title, 'good', 2.8);
  }

  private getTdmScoreLimit(): number {
    const size = this.store.get().squadSize;
    return size === 4 ? 15 : size === 6 ? 22 : 30;
  }

  private cyclePlayerTarget(): void {
    if (!this.player) return;
    const ffa = this.activeMode === 'ace_duel';
    const hostiles = this.fighters.filter((f) => f.alive && this.player.isHostileTo(f, ffa));
    if (hostiles.length === 0) {
      this.player.lockedTarget = null;
      return;
    }
    const curIdx = hostiles.indexOf(this.player.lockedTarget as Fighter);
    if (curIdx === -1) {
      hostiles.sort(
        (a, b) =>
          a.position.distanceToSquared(this.player.position) -
          b.position.distanceToSquared(this.player.position)
      );
      this.player.lockedTarget = hostiles[0];
    } else {
      this.player.lockedTarget = hostiles[(curIdx + 1) % hostiles.length];
    }
    this.player.lockProgress = 0;
  }

  private autoTargetNearest(): void {
    if (!this.player?.alive) return;
    let best: Fighter | null = null;
    let bestDist = Infinity;
    for (const fighter of this.fighters) {
      if (!fighter.alive || !this.player.isHostileTo(fighter, false)) continue;
      const dist = fighter.position.distanceToSquared(this.player.position);
      if (dist < bestDist) {
        bestDist = dist;
        best = fighter;
      }
    }
    if (best && this.player.lockedTarget !== best) {
      this.player.lockedTarget = best;
      this.player.lockProgress = 0;
    }
  }

  private handleDamageEvent(ev: DamageEvent): void {
    if (ev.victim.isPlayer && ev.amount > 0) {
      this.camShake = Math.min(1.6, this.camShake + 0.55);
      this.audio.vibrate([45, 25, 65]);
    }
    if (ev.attacker?.isPlayer && ev.amount > 0) {
      this.audio.playHitMarker(ev.killed);
    }

    if (!ev.killed) return;
    const ffa = this.activeMode === 'ace_duel';

    if (ev.attacker && ev.attacker.isHostileTo(ev.victim, ffa)) {
      ev.attacker.kills += 1;
      for (const damagerId of ev.victim.recentDamagers.keys()) {
        if (damagerId === ev.attacker.id) continue;
        const assister = this.fighters.find((f) => f.id === damagerId);
        if (assister && !ffa && assister.team === ev.attacker.team) assister.assists += 1;
      }

      if (this.activeMode === 'tdm' || this.activeMode === 'survival') {
        if (ev.attacker.team === 'blue') this.blueScore += 1;
        else this.redScore += 1;
      } else if (this.activeMode === 'air_superiority') {
        if (ev.attacker.team === 'blue') this.blueScore += 15;
        else this.redScore += 15;
      }

      if (this.arcadeActive) {
        if (ev.attacker.isPlayer) {
          this.arcadeScore += 100 * this.arcadeCombo;
          this.arcadeCombo = Math.min(5, this.arcadeCombo + 1);
          this.arcadeComboTimer = 4;
        }
        ev.victim.respawnTimer = 1.1 + Math.random() * 0.7;
      }

      if (this.campaignMission?.objective === 'kills' && ev.attacker.isPlayer) {
        this.campaignKills += 1;
        if (this.campaignKills >= this.campaignMission.target) {
          this.campaignObjectiveMet = true;
          this.finishMatch();
          return;
        }
      }

      const weapTag = ev.weapon === 'missile' ? 'MSL' : 'GUN';
      this.hud.pushKillFeed(
        `${ev.attacker.callsign} [${weapTag}] ${ev.victim.callsign} (${ev.victim.spec.shortName})`,
        ev.attacker.team === 'blue' || ev.attacker.isPlayer
      );
      if (ev.attacker.isPlayer) {
        this.hud.showToast(`SPLASH ONE! ${ev.victim.callsign} [${ev.victim.difficulty.toUpperCase()}]`, 'good', 1.8);
      }
    } else {
      if (this.activeMode === 'tdm') {
        if (ev.victim.team === 'blue') this.redScore += 1;
        else this.blueScore += 1;
      }
      this.hud.pushKillFeed(`${ev.victim.callsign} [TERRAIN CRASH]`, ev.victim.team === 'red');
    }

    if (this.arcadeActive && ev.victim.isPlayer) {
      this.arcadeCombo = 1;
      this.arcadeComboTimer = 0;
      ev.victim.respawnTimer = 1.2;
      this.hud.showToast('RESPAWN IN 1s — KEEP FLYING!', 'warn', 1.2);
    }

    if (this.player.lockedTarget === ev.victim) this.cyclePlayerTarget();

    if (this.activeMode === 'tdm' && !this.campaignMission) {
      const limit = this.getTdmScoreLimit();
      if (this.blueScore >= limit || this.redScore >= limit) this.finishMatch();
    } else if (this.activeMode === 'ace_duel') {
      if (ev.attacker && ev.attacker.kills >= 12) this.finishMatch();
    } else if (this.activeMode === 'survival') {
      if (ev.victim.isPlayer) {
        this.survivalLives -= 1;
        if (this.survivalLives <= 0) {
          this.finishMatch();
          return;
        }
      }
      const aliveEnemies = this.fighters.filter((f) => f.team === 'red' && f.alive).length;
      if (aliveEnemies === 0) {
        this.survivalWave += 1;
        if (this.campaignMission?.objective === 'wave' && this.survivalWave >= this.campaignMission.target) {
          this.campaignObjectiveMet = true;
          this.finishMatch();
          return;
        }
        this.spawnSurvivalWave(this.survivalWave);
      }
    }
  }

  private finishSoloRun(): void {
    if (this.state !== 'playing') return;
    this.state = 'ended';
    this.audio.updateContinuous(0.016, false, 0, false, 0, null);
    this.audio.playRepairChime();

    const mission = this.campaignMission;
    const daily = this.dailyConfig;
    const ringsCount = this.soloCourse?.rings.length ?? 0;
    const res = this.store.recordSoloRun(this.map.meta.id, this.soloElapsed, ringsCount);

    let bonusCredits = 0;
    let bonusXp = 0;
    let campaignLine = '';
    if (mission) {
      const completion = this.store.completeCampaignMission(
        mission.id,
        Math.round(ringsCount * 100 + this.soloElapsed),
        mission.rewardCredits,
        mission.rewardXp
      );
      bonusCredits += completion.rewardCredits;
      bonusXp += completion.rewardXp;
      campaignLine = ` • MISSION COMPLETE — ${mission.title}`;
      this.retryCampaignId = mission.special ? null : getNextMission(this.store.get().campaign)?.id ?? null;
      this.campaignMission = null;
    } else if (daily) {
      const score = Math.round(ringsCount * 100 + this.soloElapsed);
      const dailyRes = this.store.recordDailyResult(daily.dateKey, score, true, 220, 220);
      bonusCredits += dailyRes.rewardCredits;
      bonusXp += dailyRes.rewardXp;
      campaignLine = ` • DAILY SCORE ${score}${dailyRes.isNewBest ? ' ★ NEW BEST' : ''}`;
      this.dailyConfig = null;
    }

    const mins = Math.floor(this.soloElapsed / 60);
    const secs = (this.soloElapsed % 60).toFixed(1).padStart(4, '0');
    const bestM = Math.floor(res.bestTime / 60);
    const bestS = (res.bestTime % 60).toFixed(1).padStart(4, '0');

    const summary = `${this.map.meta.name} • TIME ${mins}:${secs} ${
      res.isNewBest ? '★ NEW RECORD!' : `(BEST ${bestM}:${bestS})`
    }${campaignLine}`;
    const entry: PilotScoreEntry = {
      id: this.player.id,
      callsign: this.player.callsign,
      team: 'blue',
      isPlayer: true,
      aircraftName: this.player.spec.shortName,
      difficulty: 'player',
      archetype: 'pilot',
      kills: ringsCount,
      assists: 0,
      deaths: this.player.deaths,
      damage: Math.round(this.player.speed * 1.944)
    };
    this.hud.showEndScreen(true, summary, [entry], {
      earnedCredits: res.earnedCredits + bonusCredits,
      earnedXp: res.earnedXp + bonusXp
    });
  }

  private finishMatch(): void {
    if (this.state !== 'playing') return;
    this.state = 'ended';
    this.audio.updateContinuous(0.016, false, 0, false, 0, null);

    const mission = this.campaignMission;
    const daily = this.dailyConfig;
    let won = false;
    if (this.activeMode === 'ace_duel') {
      const topKills = Math.max(...this.fighters.map((f) => f.kills));
      won = this.player.kills >= topKills && this.player.kills > 0;
    } else if (this.activeMode === 'survival') {
      won = this.survivalWave >= 3;
    } else if (this.activeMode === 'arcade') {
      won = true;
    } else {
      won = this.blueScore >= this.redScore;
    }
    if (mission && this.campaignObjectiveMet) won = true;

    const rewards = this.store.recordMatchResult(
      won,
      this.player.kills,
      this.player.assists,
      this.player.damageDealt,
      this.activeMode === 'survival' ? this.survivalWave : 0
    );

    let campaignLine = '';
    if (this.arcadeActive) {
      const arcadeResult = this.store.recordArcadeScore(this.arcadeScore);
      campaignLine = ` • ARCADE SCORE ${this.arcadeScore}${
        arcadeResult.isNewBest ? ' ★ NEW BEST' : ` (BEST ${arcadeResult.best})`
      }`;
    } else if (mission) {
      if (won && this.campaignObjectiveMet) {
        const completion = this.store.completeCampaignMission(
          mission.id,
          Math.round(this.blueScore + this.player.kills * 100 + this.survivalWave * 50),
          mission.rewardCredits,
          mission.rewardXp
        );
        rewards.earnedCredits += completion.rewardCredits;
        rewards.earnedXp += completion.rewardXp;
        campaignLine = ` • MISSION COMPLETE — ${mission.title}`;
        this.retryCampaignId = mission.special ? null : getNextMission(this.store.get().campaign)?.id ?? null;
      } else {
        campaignLine = ` • MISSION FAILED — ${mission.title}`;
        this.retryCampaignId = mission.id;
      }
      this.campaignMission = null;
    } else if (daily) {
      const score = Math.round(this.blueScore + this.player.kills * 100 + this.survivalWave * 50);
      const dailyRes = this.store.recordDailyResult(daily.dateKey, score, won, 220, 220);
      rewards.earnedCredits += dailyRes.rewardCredits;
      rewards.earnedXp += dailyRes.rewardXp;
      campaignLine = ` • DAILY SCORE ${score}${dailyRes.isNewBest ? ' ★ NEW BEST' : ''} • STREAK ${dailyRes.streak}`;
      this.dailyConfig = null;
    }

    const scoreboard: PilotScoreEntry[] = this.fighters.map((f) => ({
      id: f.id,
      callsign: f.callsign,
      team: f.team,
      isPlayer: f.isPlayer,
      aircraftName: f.spec.shortName,
      difficulty: f.isPlayer ? 'player' : f.difficulty,
      archetype: f.isPlayer ? 'pilot' : f.archetype,
      kills: f.kills,
      assists: f.assists,
      deaths: f.deaths,
      damage: f.damageDealt
    }));

    const baseSummary =
      this.activeMode === 'arcade'
        ? `ARCADE BLITZ • ${this.player.kills} KILLS`
        : mission?.objective === 'sam'
          ? `SAM SITES DESTROYED ${this.campaignSamKills}/${mission.target}`
          : this.activeMode === 'survival'
            ? `REACHED WAVE ${this.survivalWave} • ${this.player.kills} KILLS`
            : this.activeMode === 'ace_duel'
              ? `FURBALL KILLS: ${this.player.kills} • RANK #${
                  [...this.fighters].sort((a, b) => b.kills - a.kills).findIndex((f) => f.isPlayer) + 1
                }`
              : `BLUE ${Math.floor(this.blueScore)} — ${Math.floor(this.redScore)} RED`;

    this.hud.showEndScreen(won, `${baseSummary}${campaignLine}`, scoreboard, rewards);
  }

  private loop(nowMs: number): void {
    requestAnimationFrame((t) => this.loop(t));

    const dt = Math.min(0.05, Math.max(0.001, (nowMs - this.lastFrameMs) / 1000));
    this.lastFrameMs = nowMs;

    // Tactical map pauses the sortie and refreshes only its 2D overlay.
    if (this.tacticalMap?.isOpen) {
      this.tacticalMap.update(this.buildTacticalMapData());
      return;
    }

    this.elapsed += dt;

    this.repairRings.update(dt, this.elapsed);
    this.weather.update(dt, this.player?.position ?? this.tmpOrigin);

    if (this.photoMode) {
      this.updatePhotoCamera();
    } else if (this.state === 'playing') {
      this.updateMatch(dt);
    } else {
      const angle = this.elapsed * 0.08;
      const dist = this.map.mapHalfSize * 0.58;
      const orbitAlt = Math.max(520, this.map.mapHalfSize * 0.24);
      this.camera.position.set(Math.cos(angle) * dist, orbitAlt, Math.sin(angle) * dist);
      this.camera.lookAt(0, 120, 0);
      this.audio.updateContinuous(dt, false, 0, false, 0, null);
    }

    this.renderer.render(this.scene, this.camera);
  }

  private updateMatch(dt: number): void {
    if (this.activeMode === 'solo_run') {
      this.soloElapsed += dt;
      if (this.soloCourse) {
        this.soloCourse.update(this.elapsed);
        if (this.player.alive) {
          const { passedRing, finishedCourse } = this.soloCourse.checkPass(this.player.position);
          if (passedRing) {
            this.audio.playRepairChime();
            this.player.afterburnerFuel = Math.min(100, this.player.afterburnerFuel + 42);
            this.player.hp = this.player.maxHp;
            const total = this.soloCourse.rings.length;
            this.hud.showToast(`RING ${passedRing.index + 1}/${total} • ${passedRing.label} (+BOOST)`, 'good', 2.0);
            if (finishedCourse) {
              this.finishSoloRun();
              return;
            }
          }
        }
      }
    } else if (this.activeMode !== 'survival') {
      this.matchTimeLeft -= dt;
      if (this.matchTimeLeft <= 0) {
        this.matchTimeLeft = 0;
        this.finishMatch();
        return;
      }
    }

    const autoLevel = this.arcadeActive ? true : this.store.get().autoLevel;
    const ffa = this.activeMode === 'ace_duel';
    const zones = this.captureZones ? this.captureZones.zones : [];
    this.terrainMaskToastCooldown = Math.max(0, this.terrainMaskToastCooldown - dt);
    this.samLockToastCooldown = Math.max(0, this.samLockToastCooldown - dt);
    this.landingCooldown = Math.max(0, this.landingCooldown - dt);
    this.landingPromptCooldown = Math.max(0, this.landingPromptCooldown - dt);

    if (this.arcadeActive) {
      this.arcadeComboTimer = Math.max(0, this.arcadeComboTimer - dt);
      if (this.arcadeComboTimer <= 0) this.arcadeCombo = 1;
      this.arcadeTargetTimer -= dt;
      if (this.player?.alive && this.arcadeTargetTimer <= 0) {
        this.arcadeTargetTimer = 0.65;
        this.autoTargetNearest();
      }
      if (this.player?.alive) {
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + dt * 3.5);
        this.arcadeMissileTimer += dt;
        if (this.arcadeMissileTimer >= 4) {
          this.arcadeMissileTimer = 0;
          if (this.player.missiles < this.player.maxMissiles) this.player.missiles += 1;
          if (this.player.flares < this.player.maxFlares) this.player.flares += 1;
        }
      }
    }

    if (this.captureZones) {
      const { blueTick, redTick } = this.captureZones.update(dt, this.elapsed, this.fighters);
      this.blueScore += blueTick;
      this.redScore += redTick;
      if (this.blueScore >= 1000 || this.redScore >= 1000) {
        this.finishMatch();
        return;
      }
    }
    if (
      this.campaignMission?.objective === 'score' &&
      this.blueScore >= this.campaignMission.target
    ) {
      this.campaignObjectiveMet = true;
      this.finishMatch();
      return;
    }
    if (
      this.campaignMission?.objective === 'kills' &&
      this.campaignKills >= this.campaignMission.target
    ) {
      this.campaignObjectiveMet = true;
      this.finishMatch();
      return;
    }
    if (
      this.campaignMission?.objective === 'sam' &&
      this.campaignSamKills >= this.campaignMission.target
    ) {
      this.campaignObjectiveMet = true;
      this.finishMatch();
      return;
    }

    for (let i = 0; i < this.fighters.length; i++) {
      const f = this.fighters[i];
      if (!f.alive) {
        if (this.activeMode === 'survival' && f.team === 'red') continue;
        f.respawnTimer -= dt;
        if (f.respawnTimer <= 0) {
          this.respawnFighter(f, i, this.fighters.length);
        }
        continue;
      }

      const input = f.isPlayer
        ? this.controls.sampleInput()
        : this.botAI.computeInput(f, this.fighters, zones, ffa, dt, this.elapsed);

      const { crashed } = f.update(dt, this.elapsed, input, this.map, f.isPlayer ? autoLevel : false);
      if (crashed) {
        this.pools.spawnExplosion(f.position, 1.45);
        this.audio.playExplosion(this.player.position.distanceTo(f.position));
        const ev = f.applyDamage(999, null, 'terrain');
        this.handleDamageEvent(ev);
        continue;
      }

      if (f.isPlayer && this.activeMode !== 'solo_run' && (!f.lockedTarget || !f.lockedTarget.alive)) {
        this.cyclePlayerTarget();
      }

      this.weapons.updateLockOn(f, dt);
      if (input.fireCannon) this.weapons.tryFireCannon(f);
      if (input.fireMissile) this.weapons.tryFireMissile(f);
      if (input.deployFlare) this.weapons.tryDeployFlares(f);

      const consumedRing = this.repairRings.tryConsume(f.position);
      if (consumedRing) {
        f.applyRepairRing();
        if (f.isPlayer) {
          this.audio.playRepairChime();
          this.hud.showToast('REPAIR & REARM COMPLETE', 'good', 1.8);
        }
      }

      if (f.isPlayer && f.isTerrainMaskedFromEnemy) {
        f.isTerrainMaskedFromEnemy = false;
        if (this.terrainMaskToastCooldown <= 0) {
          this.terrainMaskToastCooldown = 2.5;
          this.hud.showToast('TERRAIN MASKED — MISSILE LOCK BROKEN', 'good', 1.6);
        }
      }
    }

    this.groundDefense?.update(dt, this.fighters, this.elapsed);
    if (!this.arcadeActive) this.updateRunwayRecovery(dt);

    this.weapons.emitContrails(this.fighters);
    this.weapons.updateProjectiles(dt, this.fighters);
    this.pools.syncInstancedMatrices(dt);

    this.updateCamera(dt);

    const incomingMissile = this.player.alive ? this.weapons.getIncomingMissile(this.player) : null;
    const incomingDist = incomingMissile ? incomingMissile.position.distanceTo(this.player.position) : null;
    this.audio.updateContinuous(
      dt,
      this.player.alive,
      this.player.throttle,
      this.player.afterburnerActive,
      this.player.lockProgress,
      incomingDist,
      this.player.spec.propulsion
    );

    let leadPt: THREE.Vector3 | null = null;
    if (this.player.alive && this.player.lockedTarget && this.player.lockedTarget.alive) {
      leadPt = this.weapons.computeLeadPoint(this.player, this.player.lockedTarget, this.tmpLead);
    }

    const aliveHostiles = this.fighters.filter((f) => f.team === 'red' && f.alive).length;
    const topLeaderKills = Math.max(...this.fighters.map((f) => f.kills));

    this.hud.update(
      dt,
      this.camera,
      this.player,
      this.fighters,
      this.repairRings.rings,
      zones,
      this.soloCourse?.rings ?? [],
      this.soloCourse?.getActiveRing() ?? null,
      this.map.meta.landmarks,
      this.pools.missiles,
      incomingMissile,
      leadPt,
      {
        mode: this.activeMode,
        blueScore: Math.floor(this.blueScore),
        redScore: Math.floor(this.redScore),
        matchTimeLeft: this.matchTimeLeft,
        soloElapsed: this.soloElapsed,
        soloBestTime: this.store.get().bestSoloTimes[this.map.meta.id] ?? null,
        soloPassed: this.soloCourse?.activeIndex ?? 0,
        soloTotal: this.soloCourse?.rings.length ?? 0,
        survivalWave: this.survivalWave,
        survivalLives: this.survivalLives,
        aliveHostiles,
        ffaLeaderKills: topLeaderKills,
        mapHalfSize: this.map.mapHalfSize,
        cities: this.map.meta.cities,
        gearDown: this.player.gearDown,
        ecmActive: this.player.ecmActive,
        ecmCooldown: this.player.ecmCooldown,
        samWarning: this.groundDefense?.getWarning(this.player) ?? null,
        samSites:
          this.groundDefense?.sites.map((site) => ({
            x: site.position.x,
            z: site.position.z,
            active: !site.destroyed
          })) ?? [],
        campaignLabel: this.campaignMission
          ? `TOUR ${this.campaignMission.index + 1}/16`
          : this.dailyConfig
            ? 'DAILY'
            : this.arcadeActive
              ? 'ARCADE'
              : null,
        arcadeScore: this.arcadeScore,
        arcadeCombo: this.arcadeCombo,
        arcadeBest: this.store.get().bestArcadeScore
      }
    );
  }

  private updateRunwayRecovery(dt: number): void {
    if (!this.player?.alive) return;

    if (this.runwayRecoveryTimer > 0) {
      this.runwayRecoveryTimer = Math.max(0, this.runwayRecoveryTimer - dt);
      const recoveryGround = this.map.getTerrainHeight(this.player.position.x, this.player.position.z);
      if (
        this.player.gearDown &&
        this.player.position.y - recoveryGround > 70 &&
        this.player.speed > 120
      ) {
        this.player.gearDown = false;
        this.runwayRecoveryTimer = 0;
        this.hud.showToast('AIRBORNE — GEAR UP', 'good', 1.3);
      }
    }

    if (this.landingCooldown > 0) return;
    let nearest: { name: string; x: number; z: number; yaw: number } | null = null;
    let bestDist = Infinity;
    for (const ab of this.map.meta.airbases) {
      const dist = Math.hypot(ab.x - this.player.position.x, ab.z - this.player.position.z);
      if (dist < bestDist) {
        bestDist = dist;
        nearest = ab;
      }
    }
    if (!nearest || bestDist > 620) return;

    const dx = this.player.position.x - nearest.x;
    const dz = this.player.position.z - nearest.z;
    const sin = Math.sin(nearest.yaw);
    const cos = Math.cos(nearest.yaw);
    const along = dx * sin + dz * cos;
    const lateral = dx * cos - dz * sin;
    const ground = this.map.getTerrainHeight(this.player.position.x, this.player.position.z);
    const low = this.player.position.y - ground < 46;
    const slow = this.player.speed < 98;
    const aligned = Math.abs(lateral) < 95 && Math.abs(along) < 360;

    if (this.player.gearDown && low && slow && aligned) {
      this.player.resetForRunwayRecovery();
      this.store.recordLanding();
      this.landingCooldown = 14;
      this.runwayRecoveryTimer = 6;
      this.hud.showToast(`RUNWAY RECOVERY — ${nearest.name} • REFUELED & REARMED`, 'good', 2.4);
      this.audio.playRepairChime();
    } else if (this.player.gearDown && low && aligned && this.landingPromptCooldown <= 0) {
      this.landingPromptCooldown = 4;
      this.hud.showToast('LANDING CHECK — SLOW TO 190 KTS ON THE RUNWAY', 'info', 1.8);
    }
  }

  private updateCamera(dt: number): void {
    const targetFov = this.player.afterburnerActive ? 78 : this.player.airbrakeActive ? 58 : 64;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, dt * 6));
      this.camera.updateProjectionMatrix();
    }

    this.player.getForward(this.tmpForward);
    this.player.getUp(this.tmpUp);

    // Slightly pull camera back for giant Dirigible / Space Shuttle / capital-ship silhouettes
    const sizePad = CAMERA_SIZE_PAD[this.player.spec.id] ?? 0;
    const chaseDist = (this.player.afterburnerActive ? 25.5 : 22.5) + sizePad;
    this.camPosTarget
      .copy(this.player.position)
      .addScaledVector(this.tmpForward, -chaseDist)
      .addScaledVector(this.tmpUp, 6.2 + sizePad * 0.25);

    const camGround = this.map.getTerrainHeight(this.camPosTarget.x, this.camPosTarget.z) + 5.5;
    if (this.camPosTarget.y < camGround) this.camPosTarget.y = camGround;

    this.camera.position.lerp(this.camPosTarget, Math.min(1, dt * 9.5));

    if (this.player.lastInput.targetTrackCam && this.activeMode === 'solo_run' && this.soloCourse?.getActiveRing()) {
      this.camLookTarget.lerpVectors(this.player.position, this.soloCourse.getActiveRing()!.position, 0.72);
    } else if (this.player.lastInput.targetTrackCam && this.player.lockedTarget && this.player.lockedTarget.alive) {
      this.camLookTarget.lerpVectors(this.player.position, this.player.lockedTarget.position, 0.72);
    } else {
      this.camLookTarget.copy(this.player.position).addScaledVector(this.tmpForward, 85);
    }

    this.camCurrentLook.lerp(this.camLookTarget, Math.min(1, dt * 11));

    if (this.camShake > 0.005) {
      const s = this.camShake * 0.42;
      this.camera.position.x += (Math.random() - 0.5) * s;
      this.camera.position.y += (Math.random() - 0.5) * s;
      this.camShake = Math.max(0, this.camShake - dt * 3.8);
    }

    this.camera.up.lerp(this.tmpUp, Math.min(1, dt * 5)).normalize();
    this.camera.lookAt(this.camCurrentLook);
  }

  private handleResize(): void {
    const w = window.visualViewport?.width ?? window.innerWidth;
    const h = window.visualViewport?.height ?? window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(w, h, false);
  }
}
