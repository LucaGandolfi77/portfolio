import * as THREE from 'three';
import { AircraftModelFactory } from '../aircraft/AircraftModel';
import { DamageEvent, Fighter } from '../aircraft/Fighter';
import { BotAI } from '../ai/BotAI';
import { AudioEngine } from '../audio/AudioEngine';
import { ObjectPools } from '../combat/ObjectPools';
import { WeaponSystem } from '../combat/WeaponSystem';
import { TouchControls } from '../input/TouchControls';
import { ProgressionStore } from '../storage/ProgressionStore';
import { PilotScoreEntry, Team } from '../types/game';
import { HudController } from '../ui/HudController';
import { CanyonMap } from '../world/CanyonMap';
import { RepairRings } from '../world/RepairRings';

const MATCH_DURATION_SEC = 240; // 4:00 minutes
const SCORE_LIMIT = 15;         // First team to 15 kills

export class GameEngine {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;

  private readonly store = new ProgressionStore();
  private readonly audio = new AudioEngine();
  private readonly modelFactory = new AircraftModelFactory();
  private readonly map = new CanyonMap();
  private readonly repairRings: RepairRings;
  private readonly pools = new ObjectPools();
  private readonly weapons: WeaponSystem;
  private readonly botAI: BotAI;
  private readonly hud: HudController;
  private readonly controls: TouchControls;

  private fighters: Fighter[] = [];
  private player!: Fighter;

  private state: 'menu' | 'playing' | 'ended' = 'menu';
  private blueScore = 0;
  private redScore = 0;
  private matchTimeLeft = MATCH_DURATION_SEC;

  private elapsed = 0;
  private lastFrameMs = 0;
  private camShake = 0;
  private terrainMaskToastCooldown = 0;

  // Reusable scratch vectors for camera & HUD projections (zero GC per frame)
  private readonly camPosTarget = new THREE.Vector3();
  private readonly camLookTarget = new THREE.Vector3();
  private readonly camCurrentLook = new THREE.Vector3();
  private readonly tmpForward = new THREE.Vector3();
  private readonly tmpUp = new THREE.Vector3();
  private readonly tmpLead = new THREE.Vector3();
  private readonly tmpSpawn = new THREE.Vector3();
  private readonly tmpOrigin = new THREE.Vector3(0, 180, 0);

  constructor(private readonly canvas: HTMLCanvasElement) {
    // 60 FPS Mobile WebGL Renderer Configuration
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = false; // Mandatory for stable 60 FPS on mid-range mobile
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x88c2df, 0.00028);

    this.camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.8, 5000);

    // High-visibility daylight canyon lighting (zero shadow-map cost)
    const hemi = new THREE.HemisphereLight(0xbbe8ff, 0x7c5338, 0.95);
    const sun = new THREE.DirectionalLight(0xfff4dc, 1.35);
    sun.position.set(600, 520, -680);
    this.scene.add(hemi, sun);

    this.scene.add(this.map.group);
    this.repairRings = new RepairRings(this.map);
    this.scene.add(this.repairRings.group);
    this.scene.add(this.pools.group);

    this.hud = new HudController(this.store);

    this.weapons = new WeaponSystem(this.pools, this.map, {
      onDamage: (ev) => this.handleDamageEvent(ev),
      onCannonFire: (shooter) => {
        if (shooter.isPlayer) {
          this.audio.playCannonShot();
          this.camShake = Math.min(0.4, this.camShake + 0.06);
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
  }

  public async boot(): Promise<void> {
    const mode = await this.modelFactory.init('./models/fighter.glb');
    const badge = document.getElementById('asset-mode-badge');
    if (badge) {
      badge.textContent = mode === 'glb' ? 'ASSET: BLENDER GLB' : 'ASSET: PROCEDURAL JET (GLB FALLBACK)';
    }

    const save = this.store.get();
    this.audio.setMuted(save.muted);
    this.controls.setInvertPitch(save.invertPitch);

    // Spawn preview fighters for cinematic menu orbit
    this.setupSquadrons();
    this.hud.showMenu();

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
      this.startMatch();
    });

    document.getElementById('btn-return-hangar')?.addEventListener('click', () => {
      this.state = 'menu';
      this.hud.showMenu();
    });

    document.getElementById('btn-hud-menu')?.addEventListener('click', () => {
      this.state = 'menu';
      this.hud.showMenu();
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
      if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
        void document.documentElement.requestFullscreen().catch(() => {});
      }
      const orient = screen.orientation as unknown as { lock?: (mode: string) => Promise<void> };
      if (orient && typeof orient.lock === 'function') {
        void orient.lock('landscape').catch(() => {});
      }
    } catch {
      // Ignore on unsupported browsers
    }
  }

  private setupSquadrons(): void {
    // Clean old fighter rigs from scene
    for (const f of this.fighters) {
      this.scene.remove(f.rig.root);
    }
    this.fighters = [];

    const blueCallsigns = ['VIPER-1 (YOU)', 'FALCON-2', 'RAPTOR-3', 'SPECTRE-4'];
    const redCallsigns = ['BANDIT-1', 'COBRA-2', 'HYDRA-3', 'WRAITH-4'];

    const upgrades = this.store.get().upgrades;

    // 4 Blue Fighters
    blueCallsigns.forEach((name, idx) => {
      const isPlayer = idx === 0;
      const rig = this.modelFactory.createRig('blue', isPlayer);
      this.scene.add(rig.root);
      const fighter = new Fighter(`blue_${idx}`, name, 'blue', isPlayer, rig, isPlayer ? upgrades : undefined);
      this.respawnFighter(fighter, idx);
      this.fighters.push(fighter);
      if (isPlayer) this.player = fighter;
    });

    // 4 Red Fighters
    redCallsigns.forEach((name, idx) => {
      const rig = this.modelFactory.createRig('red', false);
      this.scene.add(rig.root);
      const fighter = new Fighter(`red_${idx}`, name, 'red', false, rig);
      this.respawnFighter(fighter, idx);
      this.fighters.push(fighter);
    });

    this.cyclePlayerTarget();
    this.camCurrentLook.copy(this.player.position);
  }

  private respawnFighter(fighter: Fighter, slotIndex = 0): void {
    const isBlue = fighter.team === 'blue';
    const spreadX = (slotIndex - 1.5) * 145 + (Math.random() - 0.5) * 60;
    const zBase = isBlue ? 980 : -980;
    const zPos = zBase + (Math.random() - 0.5) * 110;
    const groundY = Math.max(0, this.map.getTerrainHeight(spreadX, zPos));
    const yPos = Math.max(200, groundY + 110);

    this.tmpSpawn.set(spreadX, yPos, zPos);
    fighter.spawn(this.tmpSpawn, this.tmpOrigin);
  }

  public startMatch(): void {
    this.pools.clearAll();
    this.blueScore = 0;
    this.redScore = 0;
    this.matchTimeLeft = MATCH_DURATION_SEC;
    this.setupSquadrons();
    this.state = 'playing';
    this.hud.showHud();
    this.hud.showToast('ENGAGE HOSTILES — FIRST TO 15 KILLS', 'info', 2.4);
  }

  private cyclePlayerTarget(): void {
    if (!this.player) return;
    const hostiles = this.fighters.filter((f) => f.alive && f.team === 'red');
    if (hostiles.length === 0) {
      this.player.lockedTarget = null;
      return;
    }
    const curIdx = hostiles.indexOf(this.player.lockedTarget as Fighter);
    if (curIdx === -1) {
      // Pick nearest enemy first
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

    // Award Kill & Assists
    if (ev.attacker && ev.attacker.team !== ev.victim.team) {
      ev.attacker.kills += 1;
      for (const damagerId of ev.victim.recentDamagers.keys()) {
        if (damagerId === ev.attacker.id) continue;
        const assister = this.fighters.find((f) => f.id === damagerId);
        if (assister && assister.team === ev.attacker.team) {
          assister.assists += 1;
        }
      }
      if (ev.attacker.team === 'blue') this.blueScore += 1;
      else this.redScore += 1;

      const weapTag = ev.weapon === 'missile' ? 'MSL' : 'GUN';
      this.hud.pushKillFeed(`${ev.attacker.callsign} [${weapTag}] ${ev.victim.callsign}`, ev.attacker.team === 'blue');
      if (ev.attacker.isPlayer) {
        this.hud.showToast(`SPLASH ONE! +${ev.victim.callsign}`, 'good', 1.8);
      }
    } else {
      // Terrain crash awards point to opposing team
      if (ev.victim.team === 'blue') this.redScore += 1;
      else this.blueScore += 1;
      this.hud.pushKillFeed(`${ev.victim.callsign} [TERRAIN CRASH]`, ev.victim.team === 'red');
    }

    // Re-select target if player's locked enemy was destroyed
    if (this.player.lockedTarget === ev.victim) {
      this.cyclePlayerTarget();
    }

    // Check score limit victory
    if (this.blueScore >= SCORE_LIMIT || this.redScore >= SCORE_LIMIT) {
      this.finishMatch();
    }
  }

  private finishMatch(): void {
    if (this.state !== 'playing') return;
    this.state = 'ended';
    this.audio.updateContinuous(0.016, false, 0, false, 0, null);

    const won = this.blueScore >= this.redScore;
    const rewards = this.store.recordMatchResult(
      won,
      this.player.kills,
      this.player.assists,
      this.player.damageDealt
    );

    const scoreboard: PilotScoreEntry[] = this.fighters.map((f) => ({
      id: f.id,
      callsign: f.callsign,
      team: f.team,
      isPlayer: f.isPlayer,
      kills: f.kills,
      assists: f.assists,
      deaths: f.deaths,
      damage: f.damageDealt
    }));

    this.hud.showEndScreen(won, this.blueScore, this.redScore, scoreboard, rewards);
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
      // Scenic cinematic orbit over the canyon during Menu / Post-Match
      const angle = this.elapsed * 0.12;
      this.camera.position.set(Math.cos(angle) * 680, 290, Math.sin(angle) * 680);
      this.camera.lookAt(0, 120, 0);
      this.audio.updateContinuous(dt, false, 0, false, 0, null);
    }

    this.renderer.render(this.scene, this.camera);
  }

  private updateMatch(dt: number): void {
    this.matchTimeLeft -= dt;
    if (this.matchTimeLeft <= 0) {
      this.matchTimeLeft = 0;
      this.finishMatch();
      return;
    }

    const autoLevel = this.store.get().autoLevel;
    this.terrainMaskToastCooldown = Math.max(0, this.terrainMaskToastCooldown - dt);

    // 1. Update all 8 fighters (Player + 7 AI Bots)
    for (let i = 0; i < this.fighters.length; i++) {
      const f = this.fighters[i];
      if (!f.alive) {
        f.respawnTimer -= dt;
        if (f.respawnTimer <= 0) {
          this.respawnFighter(f, i % 4);
        }
        continue;
      }

      const input = f.isPlayer
        ? this.controls.sampleInput()
        : this.botAI.computeInput(f, this.fighters, dt, this.elapsed);

      const { crashed } = f.update(dt, this.elapsed, input, this.map, f.isPlayer ? autoLevel : false);
      if (crashed) {
        this.pools.spawnExplosion(f.position, 1.45);
        this.audio.playExplosion(this.player.position.distanceTo(f.position));
        const ev = f.applyDamage(999, null, 'terrain');
        this.handleDamageEvent(ev);
        continue;
      }

      // Auto-select nearest enemy for player if current target died
      if (f.isPlayer && (!f.lockedTarget || !f.lockedTarget.alive)) {
        this.cyclePlayerTarget();
      }

      // Weapons & Countermeasures
      this.weapons.updateLockOn(f, dt);
      if (input.fireCannon) this.weapons.tryFireCannon(f);
      if (input.fireMissile) this.weapons.tryFireMissile(f);
      if (input.deployFlare) this.weapons.tryDeployFlares(f);

      // Repair & Rearm Ring check
      const consumedRing = this.repairRings.tryConsume(f.position);
      if (consumedRing) {
        f.applyRepairRing();
        if (f.isPlayer) {
          this.audio.playRepairChime();
          this.hud.showToast('REPAIR & REARM COMPLETE', 'good', 1.8);
        }
      }

      // Notify player when canyon Terrain Masking successfully broke an incoming enemy missile!
      if (f.isPlayer && f.isTerrainMaskedFromEnemy) {
        f.isTerrainMaskedFromEnemy = false;
        if (this.terrainMaskToastCooldown <= 0) {
          this.terrainMaskToastCooldown = 2.5;
          this.hud.showToast('TERRAIN MASKED — MISSILE LOCK BROKEN', 'good', 1.6);
        }
      }
    }

    // 2. Update pooled projectiles, contrails, and instanced buffers
    this.weapons.emitContrails(this.fighters);
    this.weapons.updateProjectiles(dt, this.fighters);
    this.pools.syncInstancedMatrices(dt);

    // 3. Update Chase Camera (dynamic FOV on afterburner + Target-Track Camera + shake)
    this.updateCamera(dt);

    // 4. Update procedural Audio (engine, IR seeker tone, proximity RWR alarm)
    const incomingMissile = this.player.alive ? this.weapons.getIncomingMissile(this.player) : null;
    const incomingDist = incomingMissile ? incomingMissile.position.distanceTo(this.player.position) : null;
    this.audio.updateContinuous(
      dt,
      this.player.alive,
      this.player.throttle,
      this.player.afterburnerActive,
      this.player.lockProgress,
      incomingDist
    );

    // 5. Update Avionics HUD & Heading-Up Radar
    let leadPt: THREE.Vector3 | null = null;
    if (this.player.alive && this.player.lockedTarget && this.player.lockedTarget.alive) {
      leadPt = this.weapons.computeLeadPoint(this.player, this.player.lockedTarget, this.tmpLead);
    }

    this.hud.update(
      dt,
      this.camera,
      this.player,
      this.fighters,
      this.repairRings.rings,
      this.pools.missiles,
      incomingMissile,
      leadPt,
      this.blueScore,
      this.redScore,
      this.matchTimeLeft
    );
  }

  private updateCamera(dt: number): void {
    // Dynamic Afterburner FOV widening (63° -> 78°)
    const targetFov = this.player.afterburnerActive ? 78 : this.player.airbrakeActive ? 58 : 64;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, dt * 6));
      this.camera.updateProjectionMatrix();
    }

    this.player.getForward(this.tmpForward);
    this.player.getUp(this.tmpUp);

    // Standard arcade chase camera positioned smoothly behind & slightly above jet
    const chaseDist = this.player.afterburnerActive ? 25.5 : 22.5;
    this.camPosTarget
      .copy(this.player.position)
      .addScaledVector(this.tmpForward, -chaseDist)
      .addScaledVector(this.tmpUp, 6.2);

    // Keep camera safely above canyon floor
    const camGround = this.map.getTerrainHeight(this.camPosTarget.x, this.camPosTarget.z) + 5.5;
    if (this.camPosTarget.y < camGround) this.camPosTarget.y = camGround;

    this.camera.position.lerp(this.camPosTarget, Math.min(1, dt * 9.5));

    // Target-Track Camera mode (hold Target button or 'V'): slews camera view toward locked enemy
    if (this.player.lastInput.targetTrackCam && this.player.lockedTarget && this.player.lockedTarget.alive) {
      this.camLookTarget.lerpVectors(this.player.position, this.player.lockedTarget.position, 0.72);
    } else {
      this.camLookTarget.copy(this.player.position).addScaledVector(this.tmpForward, 85);
    }

    this.camCurrentLook.lerp(this.camLookTarget, Math.min(1, dt * 11));

    // Subtle combat camera shake decay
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
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(w, h);
  }
}
