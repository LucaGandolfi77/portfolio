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
import { GameModeId, MapId, PilotScoreEntry } from '../types/game';
import { HudController } from '../ui/HudController';
import { CaptureZones } from '../world/CaptureZones';
import { RepairRings } from '../world/RepairRings';
import { SoloRingCourse } from '../world/SoloRingCourse';
import { WorldMap } from '../world/WorldMap';

const MATCH_DURATION_SEC = 240;

export class GameEngine {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;

  private readonly store = new ProgressionStore();
  private readonly audio = new AudioEngine();
  private readonly modelFactory = new AircraftModelFactory();
  private readonly pools = new ObjectPools();

  private map!: WorldMap;
  private repairRings!: RepairRings;
  private captureZones: CaptureZones | null = null;
  private soloCourse: SoloRingCourse | null = null;
  private weapons!: WeaponSystem;
  private botAI!: BotAI;
  private hud!: HudController;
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
      alpha: false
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
    this.camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.8, 48000);

    const hemi = new THREE.HemisphereLight(0xbbe8ff, 0x7c5338, 0.98);
    const sun = new THREE.DirectionalLight(0xfff4dc, 1.38);
    sun.position.set(950, 780, -1050);
    this.scene.add(hemi, sun);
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
      },
      onRosterConfigChange: () => {
        this.regeneratePreviewRoster();
      },
      onRerollRivals: () => {
        this.regeneratePreviewRoster();
      }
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

    this.bindUiEvents();
    window.addEventListener('resize', () => this.handleResize());
    // iOS Safari dynamic address bar & orientation resize sync
    window.visualViewport?.addEventListener('resize', () => this.handleResize());
    window.addEventListener('orientationchange', () => {
      window.setTimeout(() => this.handleResize(), 220);
    });
  }

  private loadWorldMap(mapId: MapId): void {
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

    this.map = new WorldMap(mapId);
    this.scene.fog = new THREE.FogExp2(this.map.meta.fogColor, this.map.meta.fogDensity);
    this.scene.add(this.map.group);

    this.repairRings = new RepairRings(this.map);
    this.scene.add(this.repairRings.group);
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
      this.regeneratePreviewRoster();
      this.startMatch();
    });

    document.getElementById('btn-return-hangar')?.addEventListener('click', () => {
      this.state = 'menu';
      this.regeneratePreviewRoster();
      this.hud.showMenu();
    });

    document.getElementById('btn-hud-menu')?.addEventListener('click', () => {
      this.state = 'menu';
      this.hud.showMenu();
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
      upgrades: save.upgrades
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
    this.activeMode = save.selectedMode;
    this.weapons.ffaMode = this.activeMode === 'ace_duel';

    if (this.map.meta.id !== save.selectedMap) {
      this.loadWorldMap(save.selectedMap);
      this.weapons.setMap(this.map);
      this.botAI.setWorld(this.map, this.repairRings);
    }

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
    this.matchTimeLeft = this.activeMode === 'survival' || this.activeMode === 'solo_run' ? 999 : MATCH_DURATION_SEC;

    this.setupSquadrons(this.previewRoster);
    this.state = 'playing';
    this.hud.showHud();

    const modeTitle: Record<GameModeId, string> = {
      tdm: `TEAM DEATHMATCH — ${this.map.meta.name}`,
      air_superiority: `AIR SUPERIORITY — CAPTURE ZONES A / B / C`,
      survival: `ACE SURVIVAL WAVE 1 — ${this.previewRoster.enemies.length} HOSTILES`,
      ace_duel: `ACE FURBALL (FREE-FOR-ALL) — FIRST TO 12 KILLS`,
      solo_run: `SOLO RING RUN — FLY THROUGH ALL ${this.soloCourse?.rings.length ?? 0} CHECKPOINTS!`
    };
    this.hud.showToast(modeTitle[this.activeMode], 'good', 2.8);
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

    if (this.player.lockedTarget === ev.victim) this.cyclePlayerTarget();

    if (this.activeMode === 'tdm') {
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
        this.spawnSurvivalWave(this.survivalWave);
      }
    }
  }

  private finishSoloRun(): void {
    if (this.state !== 'playing') return;
    this.state = 'ended';
    this.audio.updateContinuous(0.016, false, 0, false, 0, null);
    this.audio.playRepairChime();

    const ringsCount = this.soloCourse?.rings.length ?? 0;
    const res = this.store.recordSoloRun(this.map.meta.id, this.soloElapsed, ringsCount);

    const mins = Math.floor(this.soloElapsed / 60);
    const secs = (this.soloElapsed % 60).toFixed(1).padStart(4, '0');
    const bestM = Math.floor(res.bestTime / 60);
    const bestS = (res.bestTime % 60).toFixed(1).padStart(4, '0');

    const summary = `${this.map.meta.name} • TIME ${mins}:${secs} ${res.isNewBest ? '★ NEW RECORD!' : `(BEST ${bestM}:${bestS})`}`;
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
      earnedCredits: res.earnedCredits,
      earnedXp: res.earnedXp
    });
  }

  private finishMatch(): void {
    if (this.state !== 'playing') return;
    this.state = 'ended';
    this.audio.updateContinuous(0.016, false, 0, false, 0, null);

    let won = false;
    if (this.activeMode === 'ace_duel') {
      const topKills = Math.max(...this.fighters.map((f) => f.kills));
      won = this.player.kills >= topKills && this.player.kills > 0;
    } else if (this.activeMode === 'survival') {
      won = this.survivalWave >= 3;
    } else {
      won = this.blueScore >= this.redScore;
    }

    const rewards = this.store.recordMatchResult(
      won,
      this.player.kills,
      this.player.assists,
      this.player.damageDealt,
      this.activeMode === 'survival' ? this.survivalWave : 0
    );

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

    const scoreSummary =
      this.activeMode === 'survival'
        ? `REACHED WAVE ${this.survivalWave} • ${this.player.kills} KILLS`
        : this.activeMode === 'ace_duel'
          ? `FURBALL KILLS: ${this.player.kills} • RANK #${
              [...this.fighters].sort((a, b) => b.kills - a.kills).findIndex((f) => f.isPlayer) + 1
            }`
          : `BLUE ${Math.floor(this.blueScore)} — ${Math.floor(this.redScore)} RED`;

    this.hud.showEndScreen(won, scoreSummary, scoreboard, rewards);
  }

  private loop(nowMs: number): void {
    requestAnimationFrame((t) => this.loop(t));

    const dt = Math.min(0.05, Math.max(0.001, (nowMs - this.lastFrameMs) / 1000));
    this.lastFrameMs = nowMs;
    this.elapsed += dt;

    this.repairRings.update(dt, this.elapsed);

    if (this.state === 'playing') {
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

    const autoLevel = this.store.get().autoLevel;
    const ffa = this.activeMode === 'ace_duel';
    const zones = this.captureZones ? this.captureZones.zones : [];
    this.terrainMaskToastCooldown = Math.max(0, this.terrainMaskToastCooldown - dt);

    if (this.captureZones) {
      const { blueTick, redTick } = this.captureZones.update(dt, this.elapsed, this.fighters);
      this.blueScore += blueTick;
      this.redScore += redTick;
      if (this.blueScore >= 1000 || this.redScore >= 1000) {
        this.finishMatch();
        return;
      }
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
        cities: this.map.meta.cities
      }
    );
  }

  private updateCamera(dt: number): void {
    const targetFov = this.player.afterburnerActive ? 78 : this.player.airbrakeActive ? 58 : 64;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, dt * 6));
      this.camera.updateProjectionMatrix();
    }

    this.player.getForward(this.tmpForward);
    this.player.getUp(this.tmpUp);

    // Slightly pull camera back for giant Dirigible / Space Shuttle silhouettes
    const sizePad =
      this.player.spec.id === 'zeppelin_dirigible' ? 11.0 : this.player.spec.id === 'space_shuttle' ? 5.0 : 0;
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
