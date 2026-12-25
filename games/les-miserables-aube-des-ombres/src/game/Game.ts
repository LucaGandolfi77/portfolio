import * as THREE from 'three';
import { ASPECTS } from '../data/aspects';
import { CHAPTERS, CHAPTER_MAP, CHAPTER_IDS } from '../data/chapters';
import { CUTSCENES, PROLOGUE_ID } from '../data/cutscenes';
import { BOSSES, DEMON_VARIANTS } from '../data/demons';
import { HEROES } from '../data/heroes';
import { LETTER_MAP } from '../data/letters';
import type {
  AspectId,
  ChapterDef,
  ChapterId,
  CutsceneDef,
  CutsceneSlide,
  DamageNumber,
  DemonVariantId,
  HeroId,
  HudSnapshot,
  HubSpotId,
  Localized,
  UpgradeId,
} from '../data/types';
import { getLang, loc, t } from '../i18n';
import { SoundEngine } from '../audio/SoundEngine';
import { InputManager } from '../input/InputManager';
import { DioramaCamera } from '../renderer/DioramaCamera';
import { BurstParticles } from '../renderer/Particles';
import { buildChapterStage, type StageVisual } from '../renderer/stages';
import { createCivilianModel, createLetterPickup } from '../renderer/models';
import { HeroEntity } from '../entities/HeroEntity';
import { DemonEntity } from '../entities/DemonEntity';
import { ProjectileSystem } from '../entities/ProjectileSystem';
import { HubWorld } from '../world/HubWorld';
import { GameState } from './GameState';
import { aubeGain, heroDamage } from './combat';
import { resolveEnding, type EndingDef } from './endings';

type Mode = 'title' | 'hub' | 'chapter' | 'cutscene' | 'ending';
type WaveState = 'idle' | 'spawning' | 'fighting' | 'cleared' | 'waiting-boss' | 'waiting-end' | 'boss' | 'done';

interface CivilianPickup {
  id: string;
  name: Localized;
  group: THREE.Group;
  halo: THREE.Mesh;
}

interface LetterPickup {
  id: string;
  group: THREE.Group;
  halo: THREE.Mesh;
}

interface ActiveCutscene {
  def: CutsceneDef;
  index: number;
  time: number;
  timer: number;
  onComplete: () => void;
  canSkip: boolean;
}

interface RingEffect {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxRadius: number;
}

const CIVILIAN_SPOTS: Array<[number, number]> = [
  [-4.9, -4.4],
  [4.9, -4.4],
  [-1.6, 7.4],
];
const LETTER_SPOTS: Array<[number, number]> = [
  [-7.6, 2.4],
  [7.6, -3.2],
];
const DEFAULT_CAM: [number, number, number] = [0, 12.5, 16.5];
const DEFAULT_LOOK: [number, number, number] = [0, 1.3, -2.2];

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /swiftshader|llvmpipe|software|basic render/i.test(name);
  } catch {
    return false;
  }
}

function enableShadows(root: THREE.Object3D): void {
  root.traverse((node) => {
    if (node instanceof THREE.Mesh) node.castShadow = true;
  });
}

function disposeObject(root: THREE.Object3D): void {
  root.traverse((node) => {
    if (node instanceof THREE.Mesh || node instanceof THREE.Points || node instanceof THREE.Line) {
      node.geometry?.dispose();
      const materials = Array.isArray(node.material) ? node.material : [node.material];
      for (const material of materials) {
        if (!material) continue;
        const m = material as THREE.MeshStandardMaterial;
        if (m.map) m.map.dispose();
        if (m.emissiveMap) m.emissiveMap.dispose();
        m.dispose();
      }
    }
  });
}

/** Orchestratore del gioco: diorami, ondate, cutscene, hub, audio e stato. */
export class Game {
  readonly state = new GameState();
  readonly audio = new SoundEngine();
  readonly input: InputManager;
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly cameraCtrl: DioramaCamera;
  readonly heroes: HeroEntity[] = [];

  onHudUpdate: ((snap: HudSnapshot) => void) | null = null;
  onBanner: ((text: string, tone?: 'info' | 'boss' | 'hope' | 'hurt') => void) | null = null;
  onDamageNumber: ((ev: DamageNumber) => void) | null = null;
  onOpenSpot: ((spot: HubSpotId) => void) | null = null;

  mode: Mode = 'title';
  paused = false;

  private readonly sceneHost: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly worldGroup = new THREE.Group();
  private readonly entityGroup = new THREE.Group();
  private readonly burstGroup = new THREE.Group();
  private readonly projectiles = new ProjectileSystem();
  private readonly bursts = new BurstParticles();
  private readonly ringEffects: RingEffect[] = [];
  private readonly reducedMotion: boolean;
  private readonly lowPerf: boolean;
  private width = 1280;
  private height = 720;

  private time = 0;
  private rafId = 0;
  private lastTime = 0;
  private hudAccumulator = 0;

  private stage: StageVisual | null = null;
  private hub: HubWorld | null = null;
  private chapter: ChapterDef | null = null;
  private hubAvatar: HeroEntity | null = null;
  private nearSpot: HubSpotId | null = null;

  private demons: DemonEntity[] = [];
  private civilians: CivilianPickup[] = [];
  private letters: LetterPickup[] = [];
  private nextUid = 1;
  private chapterAube = 0;
  private waveIndex = -1;
  private waveState: WaveState = 'idle';
  private waveDelay = 0;
  private spawnQueue: DemonVariantId[] = [];
  private spawnTimer = 0;
  private bossEntity: DemonEntity | null = null;
  private lowHpWarned = false;

  private cutscene: ActiveCutscene | null = null;
  private ending: EndingDef | null = null;

  private readonly onResize = (): void => this.resize();
  private readonly tempVec = new THREE.Vector3();
  private readonly mouseWorld = new THREE.Vector3();

  constructor(host: HTMLElement) {
    this.sceneHost = host;
    this.reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
    this.lowPerf = coarse || detectSoftwareGl();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.lowPerf,
      powerPreference: this.lowPerf ? 'default' : 'high-performance',
    });
    this.renderer.setPixelRatio(this.lowPerf ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.lowPerf;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.canvas = this.renderer.domElement;
    this.canvas.setAttribute('aria-label', "Les Misérables — L'Aube des Ombres");
    host.appendChild(this.canvas);
    this.cameraCtrl = new DioramaCamera(1);
    this.scene.add(this.worldGroup, this.entityGroup, this.burstGroup, this.bursts.group, this.projectiles.group);
    this.input = new InputManager(this.canvas);
    this.audio.setAudio(this.state.data.settings.music, this.state.data.settings.sfx);
    this.resize();
    window.addEventListener('resize', this.onResize);
    window.addEventListener('orientationchange', this.onResize);
    this.enterTitle();
  }

  get selectedChapterId(): ChapterId {
    return this.chapter?.id ?? this.state.data.currentChapter;
  }

  private resize(): void {
    this.width = this.sceneHost.clientWidth || window.innerWidth || 1280;
    this.height = this.sceneHost.clientHeight || window.innerHeight || 720;
    this.renderer.setSize(this.width, this.height, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.cameraCtrl.resize(this.width, this.height);
  }

  private clearEntities(): void {
    for (const hero of this.heroes) this.entityGroup.remove(hero.model.group);
    this.heroes.length = 0;
    for (const demon of this.demons) this.entityGroup.remove(demon.model.group);
    this.demons = [];
    for (const civ of this.civilians) this.entityGroup.remove(civ.group);
    this.civilians = [];
    for (const letter of this.letters) this.entityGroup.remove(letter.group);
    this.letters = [];
    for (const child of [...this.entityGroup.children]) this.entityGroup.remove(child);
    disposeObject(this.entityGroup);
    this.hubAvatar = null;
    this.bossEntity = null;
    this.projectiles.clear();
    for (const fx of this.ringEffects) {
      this.burstGroup.remove(fx.mesh);
      fx.mesh.geometry.dispose();
      (fx.mesh.material as THREE.Material).dispose();
    }
    this.ringEffects.length = 0;
  }

  private clearWorld(): void {
    this.stage?.dispose();
    this.hub?.dispose();
    this.stage = null;
    this.hub = null;
    for (const child of [...this.worldGroup.children]) this.worldGroup.remove(child);
    disposeObject(this.worldGroup);
  }

  /* ------------------------------------------------------------ title & hub */

  private enterTitle(): void {
    this.clearEntities();
    this.clearWorld();
    this.cutscene = null;
    this.chapter = null;
    this.ending = null;
    this.mode = 'title';
    this.paused = false;
    this.hub = new HubWorld(this.state, this.lowPerf);
    this.worldGroup.add(this.hub.group);
    this.audio.setMusic('title');
    this.input.resetTransient();
    this.cameraCtrl.snapTo(new THREE.Vector3(0, 0, 0));
    this.emitHud();
  }

  returnToTitle(): void {
    this.enterTitle();
  }

  newGame(): void {
    this.state.resetStory();
    this.clearEntities();
    this.clearWorld();
    this.chapter = null;
    this.hub = new HubWorld(this.state, this.lowPerf);
    this.worldGroup.add(this.hub.group);
    this.audio.setMusic('dark');
    const def = CUTSCENES[PROLOGUE_ID];
    this.playCutscene(def, () => {
      this.enterHub();
    });
  }

  continueGame(): void {
    this.enterHub();
  }

  enterHub(): void {
    this.clearEntities();
    this.clearWorld();
    this.cutscene = null;
    this.chapter = null;
    this.ending = null;
    this.mode = 'hub';
    this.paused = false;
    this.chapterAube = 0;
    this.waveState = 'idle';
    this.demons = [];
    const heroDef = HEROES[this.state.data.selectedHeroP1] ?? HEROES.valjean;
    this.hubAvatar = new HeroEntity(0, heroDef, this.state, new THREE.Vector3(0, 0, 2.6));
    enableShadows(this.hubAvatar.model.group);
    this.entityGroup.add(this.hubAvatar.model.group);
    this.hub = new HubWorld(this.state, this.lowPerf);
    this.worldGroup.add(this.hub.group);
    this.nearSpot = null;
    this.audio.setMusic('hub');
    this.input.resetTransient();
    this.cameraCtrl.snapTo(this.hubAvatar.position);
    this.emitHud();
  }

  refreshHub(): void {
    if (!this.hub) return;
    this.hub.refreshRescued(this.state);
    if (this.hubAvatar) {
      const heroDef = HEROES[this.state.data.selectedHeroP1] ?? HEROES.valjean;
      if (this.hubAvatar.def.id !== heroDef.id) {
        this.entityGroup.remove(this.hubAvatar.model.group);
        disposeObject(this.hubAvatar.model.group);
        this.hubAvatar = new HeroEntity(0, heroDef, this.state, new THREE.Vector3(0, 0, 2.6));
        this.entityGroup.add(this.hubAvatar.model.group);
      }
    }
  }

  openHubSpot(id: HubSpotId): void {
    this.onOpenSpot?.(id);
  }

  /* ------------------------------------------------------------ chapters */

  startChapter(id: ChapterId): boolean {
    if (!this.state.isChapterUnlocked(id)) {
      this.onBanner?.(t('lockedToast'), 'hurt');
      return false;
    }
    const chapter = CHAPTER_MAP[id];
    if (!chapter) return false;
    this.clearEntities();
    this.clearWorld();
    this.cutscene = null;
    this.ending = null;
    this.chapter = chapter;
    this.state.data.currentChapter = id;
    this.state.save();
    this.stage = buildChapterStage(chapter, this.lowPerf);
    this.worldGroup.add(this.stage.group);
    this.mode = 'chapter';
    this.paused = false;
    this.chapterAube = 0;
    this.waveIndex = -1;
    this.waveState = 'idle';
    this.waveDelay = 1;
    this.spawnQueue = [];
    this.spawnTimer = 0;
    this.bossEntity = null;
    this.lowHpWarned = false;
    this.demons = [];
    this.civilians = [];
    this.letters = [];
    this.hudAccumulator = 0;

    // Eroi: P1 e, se attivo, P2.
    const p1 = HEROES[this.state.data.selectedHeroP1] ?? HEROES.valjean;
    const hero1 = new HeroEntity(0, p1, this.state, new THREE.Vector3(-1.1, 0, 2.9));
    enableShadows(hero1.model.group);
    this.heroes.push(hero1);
    this.entityGroup.add(hero1.model.group);
    if (this.state.data.coOp) {
      const p2 = HEROES[this.state.data.selectedHeroP2] ?? HEROES.cosette;
      const hero2 = new HeroEntity(1, p2, this.state, new THREE.Vector3(1.1, 0, 2.9));
      enableShadows(hero2.model.group);
      this.heroes.push(hero2);
      this.entityGroup.add(hero2.model.group);
    }
    if (this.heroes[0]) this.cameraCtrl.snapTo(this.heroes[0].position);

    this.spawnPickups(chapter);
    this.audio.setMusic(chapter.mood);
    const intro = CUTSCENES[chapter.introCutscene];
    this.playCutscene(intro, () => {
      this.mode = 'chapter';
      this.beginWaves();
    });
    return true;
  }

  restartChapter(): void {
    if (this.chapter) this.startChapter(this.chapter.id);
  }

  backToHubFromChapter(): void {
    this.enterHub();
  }

  private spawnPickups(chapter: ChapterDef): void {
    chapter.civilians.forEach((civ, index) => {
      if (this.state.data.rescued.includes(civ.id)) return;
      const spot = CIVILIAN_SPOTS[index] ?? [0, 0];
      const model = createCivilianModel(index);
      model.group.position.set(spot[0], 0, spot[1]);
      model.group.rotation.y = Math.atan2(spot[0], spot[1] + 2);
      this.entityGroup.add(model.group);
      this.civilians.push({ id: civ.id, name: civ.name, group: model.group, halo: model.halo });
    });
    chapter.letters.forEach((id, index) => {
      if (this.state.data.letters.includes(id)) return;
      const spot = LETTER_SPOTS[index] ?? [0, 0];
      const group = createLetterPickup();
      group.position.set(spot[0], 0, spot[1]);
      this.entityGroup.add(group);
      this.letters.push({ id, group, halo: group.userData.halo as THREE.Mesh });
    });
  }

  private beginWaves(): void {
    if (!this.chapter) return;
    this.mode = 'chapter';
    this.audio.setMusic(this.chapter.mood);
    this.waveIndex = -1;
    this.waveState = 'idle';
    this.waveDelay = 0.9;
    this.emitHud();
  }

  private startNextWave(): void {
    if (!this.chapter) return;
    this.waveIndex += 1;
    const wave = this.chapter.waves[this.waveIndex];
    if (!wave) {
      this.waveState = 'waiting-boss';
      this.triggerBossCutscene();
      return;
    }
    this.spawnQueue = [];
    const groups = wave.spawns.map((spawn) => ({ variant: spawn.variant, left: spawn.count }));
    // Interleaving deterministico fra i gruppi: prima i più numerosi.
    while (groups.some((g) => g.left > 0)) {
      for (const group of groups) {
        if (group.left > 0) {
          this.spawnQueue.push(group.variant);
          group.left -= 1;
        }
      }
    }
    this.waveState = 'spawning';
    this.spawnTimer = 0.15;
    this.audio.playCutscene('fire');
    this.onBanner?.(t('bannerWave', { n: this.waveIndex + 1 }), 'info');
    this.emitHud();
  }

  private triggerBossCutscene(): void {
    if (!this.chapter) return;
    const chapter = this.chapter;
    const def = CUTSCENES[chapter.bossCutscene];
    this.playCutscene(def, () => {
      this.mode = 'chapter';
      this.spawnBoss(chapter);
    });
  }

  private spawnBoss(chapter: ChapterDef): void {
    const def = BOSSES[chapter.boss];
    const demon = new DemonEntity({
      uid: this.nextUid++,
      position: new THREE.Vector3(0, 0, -2.4),
      boss: def,
      summonVariants: chapter.waves[chapter.waves.length - 1]?.spawns.map((s) => s.variant).slice(0, 2) ?? ['ombre'],
    });
    enableShadows(demon.model.group);
    this.demons.push(demon);
    this.bossEntity = demon;
    this.entityGroup.add(demon.model.group);
    this.waveState = 'boss';
    this.audio.setMusic('boss');
    this.audio.playBossRoar();
    this.shake(0.45, 0.4);
    this.onBanner?.(`${loc(def.name)} — ${loc(def.title)}`, 'boss');
    this.emitHud();
  }

  private spawnDemon(variantId: DemonVariantId, position?: THREE.Vector3): DemonEntity | null {
    if (this.demons.filter((d) => d.state !== 'dying' && d.state !== 'dead').length >= 14) return null;
    const variant = DEMON_VARIANTS[variantId];
    if (!variant) return null;
    let pos = position;
    if (!pos) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 7.2 + Math.random() * 1.7;
      pos = new THREE.Vector3(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
    }
    const hpScale = 1 + 0.07 * ((this.chapter?.number ?? 1) - 1);
    const demon = new DemonEntity({
      uid: this.nextUid++,
      position: pos,
      variant,
      hpScale,
      summonVariants: ['ombre', 'corbeau'],
    });
    enableShadows(demon.model.group);
    this.demons.push(demon);
    this.entityGroup.add(demon.model.group);
    this.bursts.burst(new THREE.Vector3(pos.x, 0.6, pos.z), variant.color, 8, 3.4, 0.12, 0.5, 1.2);
    return demon;
  }

  spawnMinions(pool: DemonVariantId[], count: number, center: THREE.Vector3): void {
    for (let i = 0; i < count; i += 1) {
      const angle = (i / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.6;
      const pos = new THREE.Vector3(
        Math.max(-8.2, Math.min(8.2, center.x + Math.cos(angle) * 2.8)),
        0,
        Math.max(-7.2, Math.min(8.2, center.z + Math.sin(angle) * 2.8)),
      );
      const id = pool[Math.floor(Math.random() * pool.length)] ?? 'ombre';
      this.spawnDemon(id, pos);
    }
  }

  /* ------------------------------------------------------------ update loop */

  startLoop(): void {
    if (this.rafId) return;
    this.lastTime = performance.now();
    const loop = (now: number): void => {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;
      this.update(dt);
      this.renderer.render(this.scene, this.cameraCtrl.camera);
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  setPaused(value: boolean): void {
    this.paused = value;
    if (value) this.input.resetTransient();
    this.emitHud();
  }

  private update(dt: number): void {
    this.time += dt;
    if (!this.paused) {
      if (this.mode === 'title') this.updateTitle(dt);
      else if (this.mode === 'hub') this.updateHub(dt);
      else if (this.mode === 'chapter') this.updateChapter(dt);
      else if (this.mode === 'cutscene') this.updateCutscene(dt);
      else if (this.mode === 'ending') this.updateEnding(dt);
    }
    this.bursts.update(dt);
    this.updateRingEffects(dt);
    this.hudAccumulator += dt;
    if (this.hudAccumulator >= 0.08) {
      this.hudAccumulator = 0;
      this.emitHud();
    }
    this.input.endFrame();
  }

  private updateTitle(dt: number): void {
    this.hub?.update(dt, this.time);
    this.cameraCtrl.updateCinematic(dt, [Math.sin(this.time * 0.12) * 3.6, 8.6, 15], [0, 1.5, -1.2], this.time, !this.reducedMotion);
  }

  private updateEnding(dt: number): void {
    this.hub?.update(dt, this.time);
    this.cameraCtrl.updateCinematic(dt, [Math.sin(this.time * 0.08) * 3, 8.8, 15], [0, 1.4, -1], this.time, !this.reducedMotion);
  }

  private updateHub(dt: number): void {
    if (!this.hub || !this.hubAvatar) return;
    this.hub.update(dt, this.time);
    const avatar = this.hubAvatar;
    const input = this.input.pollPlayer(0, avatar.position, null);
    let mx = input.moveX;
    let mz = input.moveZ;
    const len = Math.hypot(mx, mz);
    if (len > 1) {
      mx /= len;
      mz /= len;
    }
    const moving = Math.hypot(mx, mz) > 0.08;
    if (moving) {
      const speed = 5.6;
      avatar.position.x += mx * speed * dt;
      avatar.position.z += mz * speed * dt;
      avatar.facing = { x: mx, z: mz };
      const dist = Math.hypot(avatar.position.x, avatar.position.z);
      const maxR = this.hub.boundsRadius;
      if (dist > maxR) {
        avatar.position.x = (avatar.position.x / dist) * maxR;
        avatar.position.z = (avatar.position.z / dist) * maxR;
      }
      avatar.model.group.rotation.y = Math.atan2(mx, mz);
    }
    avatar.model.group.position.copy(avatar.position);
    avatar.model.update(dt, moving, this.time);

    const near = this.hub.nearestSpot(avatar.position);
    const spotId = near?.def.id ?? null;
    this.nearSpot = spotId;
    this.hub.setHighlight(spotId);
    if (input.interactJustPressed && spotId) this.openHubSpot(spotId);

    this.cameraCtrl.update(dt, [avatar.position]);
  }

  private updateCutscene(dt: number): void {
    if (!this.cutscene) return;
    this.cutscene.time += dt;
    this.hub?.update(dt, this.time);
    this.stage?.update(dt, this.time);
    for (const hero of this.heroes) hero.model.update(dt, false, this.time);
    const slide = this.cutscene.def.slides[this.cutscene.index];
    if (!slide) return;
    const pos = slide.cameraPos ?? DEFAULT_CAM;
    const look = slide.cameraLook ?? DEFAULT_LOOK;
    this.cameraCtrl.updateCinematic(dt, pos, look, this.cutscene.time, !this.reducedMotion);
    if (!slide.choice) {
      this.cutscene.timer -= dt;
      if (this.cutscene.timer <= 0) this.advanceCutscene();
    }
  }

  private updateChapter(dt: number): void {
    if (!this.chapter || !this.stage) return;
    this.stage.update(dt, this.time);

    const mouseWorld = this.mouseWorld;
    const hasMouseWorld =
      this.input.mouseClient.moved &&
      this.cameraCtrl.screenToGround(this.input.mouseClient.x, this.input.mouseClient.y, this.width, this.height, mouseWorld);

    for (const hero of this.heroes) {
      const pInput = this.input.pollPlayer(hero.index, hero.position, hero.index === 0 && hasMouseWorld ? mouseWorld : null);
      hero.update(dt, pInput, this, this.time);
    }
    this.updateDemons(dt);
    this.projectiles.update(dt, this.stage.sources, (projectile) => {
      this.onBanner?.(`${loc(ASPECTS[projectile.aspect].name)} ✦`, 'hope');
      this.audio.playWeak();
    });
    this.collideProjectiles();
    this.updatePickups(dt);
    this.updateWaves(dt);

    const focus = this.heroes.filter((hero) => hero.alive).map((hero) => hero.position);
    if (focus.length === 0) {
      const any = this.heroes[0];
      if (any) focus.push(any.position);
    }
    this.cameraCtrl.update(dt, focus);
  }

  private updateDemons(dt: number): void {
    for (const demon of this.demons) demon.update(dt, this.time, this);
    // Separazione morbida fra demoni.
    for (let i = 0; i < this.demons.length; i += 1) {
      const a = this.demons[i];
      if (!a.isTargetable) continue;
      for (let j = i + 1; j < this.demons.length; j += 1) {
        const b = this.demons[j];
        if (!b.isTargetable) continue;
        const dx = b.position.x - a.position.x;
        const dz = b.position.z - a.position.z;
        const dist = Math.hypot(dx, dz) || 0.01;
        const min = (a.radius + b.radius) * 0.82;
        if (dist < min) {
          const push = ((min - dist) / dist) * 0.5;
          a.position.x -= dx * push;
          a.position.z -= dz * push;
          b.position.x += dx * push;
          b.position.z += dz * push;
        }
      }
    }
    for (let i = this.demons.length - 1; i >= 0; i -= 1) {
      const demon = this.demons[i];
      if (!demon.dead) continue;
      if (demon === this.bossEntity) this.bossEntity = null;
      this.entityGroup.remove(demon.model.group);
      demon.dispose();
      this.demons.splice(i, 1);
    }
  }

  private collideProjectiles(): void {
    for (let i = this.projectiles.player.length - 1; i >= 0; i -= 1) {
      const shot = this.projectiles.player[i];
      let removed = false;
      for (const demon of this.demons) {
        if (!demon.isTargetable || shot.hit.has(demon.uid)) continue;
        const dist = Math.hypot(shot.pos.x - demon.position.x, shot.pos.z - demon.position.z);
        if (dist <= shot.radius + demon.radius) {
          shot.hit.add(demon.uid);
          demon.takeDamage(shot.damage, shot.aspect, this, shot.pos);
          if (shot.pierce > 0) shot.pierce -= 1;
          else {
            this.projectiles.removePlayerAt(i);
            removed = true;
          }
          break;
        }
      }
      if (removed) continue;
    }
    for (let i = this.projectiles.enemy.length - 1; i >= 0; i -= 1) {
      const shot = this.projectiles.enemy[i];
      let hit = false;
      for (const hero of this.heroes) {
        if (!hero.alive) continue;
        const dist = Math.hypot(shot.pos.x - hero.position.x, shot.pos.z - hero.position.z);
        if (dist <= shot.radius + 0.55) {
          this.damageHero(hero, shot.damage, shot.pos.x, shot.pos.z);
          hit = true;
          break;
        }
      }
      if (hit) this.projectiles.removeEnemyAt(i);
    }
  }

  private updatePickups(dt: number): void {
    for (const civ of this.civilians) {
      civ.halo.scale.setScalar(1 + Math.sin(this.time * 2.2 + civ.group.position.x) * 0.08);
      civ.group.position.y = Math.sin(this.time * 1.6 + civ.group.position.z) * 0.025;
    }
    for (let i = this.letters.length - 1; i >= 0; i -= 1) {
      const letter = this.letters[i];
      letter.group.position.y = 0.08 + Math.sin(this.time * 2 + letter.group.position.x) * 0.1;
      letter.group.rotation.y += dt * 0.9;
      let taken = false;
      for (const hero of this.heroes) {
        if (!hero.alive) continue;
        if (Math.hypot(hero.position.x - letter.group.position.x, hero.position.z - letter.group.position.z) < 1.35) {
          taken = true;
          break;
        }
      }
      if (taken) {
        const id = letter.id;
        const def = LETTER_MAP[id];
        this.entityGroup.remove(letter.group);
        disposeObject(letter.group);
        this.letters.splice(i, 1);
        if (this.state.collectLetter(id)) {
          this.audio.playLetter();
          this.bursts.burst(new THREE.Vector3(letter.group.position.x, 1, letter.group.position.z), 0xf2c879, 14, 4, 0.1, 0.7, 2);
          this.onBanner?.(t('bannerLetter', { title: def ? loc(def.title) : id }), 'hope');
        }
      }
    }
  }

  private updateWaves(dt: number): void {
    if (!this.chapter) return;
    if (this.waveState === 'idle') {
      this.waveDelay -= dt;
      if (this.waveDelay <= 0) this.startNextWave();
      return;
    }
    if (this.waveState === 'spawning') {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0 && this.spawnQueue.length > 0) {
        this.spawnTimer = 0.32;
        const active = this.demons.filter((d) => d.state !== 'dying' && d.state !== 'dead').length;
        if (active < 10) {
          const next = this.spawnQueue.shift();
          if (next) this.spawnDemon(next);
        }
      }
      if (this.spawnQueue.length === 0) this.waveState = 'fighting';
      return;
    }
    if (this.waveState === 'fighting') {
      const alive = this.demons.some((d) => d.state !== 'dying' && d.state !== 'dead');
      if (!alive) {
        this.waveState = 'cleared';
        this.waveDelay = 0.9;
        const base = CHAPTERS.indexOf(this.chapter) >= 0 ? 6 + this.waveIndex * 2 : 6;
        this.addAube(base);
        this.audio.playRescue();
        this.onBanner?.(t('bannerWaveCleared'), 'hope');
        if (this.waveState === 'cleared') this.waveState = 'cleared';
      }
      return;
    }
    if (this.waveState === 'cleared') {
      this.waveDelay -= dt;
      if (this.waveDelay <= 0) {
        if (this.waveIndex + 1 < this.chapter.waves.length) {
          this.waveState = 'idle';
          this.waveDelay = 0.55;
        } else {
          this.waveState = 'waiting-boss';
          this.triggerBossCutscene();
        }
      }
      return;
    }
    if (this.waveState === 'done') {
      this.waveDelay -= dt;
      if (this.waveDelay <= 0) {
        this.waveState = 'waiting-end';
        this.finishChapterFlow(this.chapter);
      }
      return;
    }
    // waiting-boss / waiting-end / boss: gestiti dalle cutscene o dal boss.
  }

  private addAube(base: number): void {
    const gained = aubeGain(base, this.state.data.upgrades.aube);
    this.chapterAube += gained;
    this.emitHud();
  }

  /* ------------------------------------------------------------ combat */

  heroMelee(hero: HeroEntity): void {
    if (!this.stage) return;
    this.audio.playAttack();
    let hits = 0;
    const dmg = heroDamage(hero.def.damage, this.state.data.upgrades.force);
    for (const demon of this.demons) {
      if (!demon.isTargetable) continue;
      const dx = demon.position.x - hero.position.x;
      const dz = demon.position.z - hero.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > hero.def.range + demon.radius) continue;
      const dot = (dx / (dist || 1)) * hero.facing.x + (dz / (dist || 1)) * hero.facing.z;
      if (dot < 0.12 && dist > 1.1) continue;
      demon.takeDamage(dmg, hero.aspect, this, demon.position);
      hits += 1;
    }
    const fx = hero.position.x + hero.facing.x * 1.5;
    const fz = hero.position.z + hero.facing.z * 1.5;
    this.bursts.burst(new THREE.Vector3(fx, 1.1, fz), hero.aspectColor, hits > 0 ? 9 : 4, 4.5, 0.12, 0.32, 1.1);
    if (hits > 0) this.shake(0.12, 0.14);
  }

  heroShoot(hero: HeroEntity): void {
    this.audio.playShoot();
    const dmg = heroDamage(hero.def.damage, this.state.data.upgrades.force);
    const count = hero.def.projectileCount || 1;
    const baseAngle = Math.atan2(hero.facing.x, hero.facing.z);
    for (let i = 0; i < count; i += 1) {
      const offset = count === 1 ? 0 : (i - (count - 1) / 2) * 0.22;
      const angle = baseAngle + offset;
      this.projectiles.spawnPlayer(
        hero.position,
        Math.sin(angle),
        Math.cos(angle),
        {
          damage: dmg,
          aspect: hero.aspect,
          speed: hero.def.projectileSpeed,
          pierce: hero.def.id === 'cosette' ? 1 : 0,
          owner: hero.index,
        },
      );
    }
    this.bursts.burst(new THREE.Vector3(hero.position.x, 1.1, hero.position.z), hero.aspectColor, 3, 2, 0.08, 0.2, 0.4);
  }

  heroPulse(hero: HeroEntity): void {
    this.audio.playPulse();
    const dmg = heroDamage(hero.def.damage, this.state.data.upgrades.force);
    for (const demon of this.demons) {
      if (!demon.isTargetable) continue;
      const dx = demon.position.x - hero.position.x;
      const dz = demon.position.z - hero.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > hero.def.range + demon.radius) continue;
      demon.takeDamage(dmg, hero.aspect, this, demon.position);
      const push = 0.65;
      demon.position.x += (dx / (dist || 1)) * push;
      demon.position.z += (dz / (dist || 1)) * push;
    }
    this.spawnRing(hero.position, hero.def.range, hero.aspectColor, 0.28);
    this.bursts.burst(new THREE.Vector3(hero.position.x, 1.0, hero.position.z), hero.aspectColor, 10, 5, 0.1, 0.35, 0.8);
  }

  heroSpecial(hero: HeroEntity): void {
    this.audio.playSpecial();
    const dmg = heroDamage(hero.def.damage * 1.35, this.state.data.upgrades.force);
    const radius = 4.8;
    for (const demon of this.demons) {
      if (!demon.isTargetable) continue;
      const dx = demon.position.x - hero.position.x;
      const dz = demon.position.z - hero.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > radius + demon.radius) continue;
      demon.takeDamage(dmg, hero.aspect, this, demon.position);
      const push = 1.3;
      demon.position.x += (dx / (dist || 1)) * push;
      demon.position.z += (dz / (dist || 1)) * push;
    }
    for (let i = this.projectiles.enemy.length - 1; i >= 0; i -= 1) {
      const shot = this.projectiles.enemy[i];
      if (Math.hypot(shot.pos.x - hero.position.x, shot.pos.z - hero.position.z) < radius) {
        this.projectiles.removeEnemyAt(i);
      }
    }
    hero.heal(20);
    this.spawnRing(hero.position, radius, hero.aspectColor, 0.5);
    this.bursts.burst(new THREE.Vector3(hero.position.x, 1.0, hero.position.z), hero.aspectColor, 26, 7, 0.16, 0.75, 2.4);
    this.shake(0.24, 0.25);
  }

  private spawnRing(position: THREE.Vector3, maxRadius: number, color: number, life: number): void {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.82, 1, 36),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.75,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(position.x, 0.08, position.z);
    mesh.scale.setScalar(0.3);
    this.burstGroup.add(mesh);
    this.ringEffects.push({ mesh, life, maxLife: life, maxRadius });
  }

  private updateRingEffects(dt: number): void {
    for (let i = this.ringEffects.length - 1; i >= 0; i -= 1) {
      const fx = this.ringEffects[i];
      fx.life -= dt;
      const ratio = 1 - Math.max(0, fx.life) / fx.maxLife;
      fx.mesh.scale.setScalar(0.3 + ratio * fx.maxRadius);
      (fx.mesh.material as THREE.MeshBasicMaterial).opacity = 0.75 * (1 - ratio);
      if (fx.life <= 0) {
        this.burstGroup.remove(fx.mesh);
        fx.mesh.geometry.dispose();
        (fx.mesh.material as THREE.Material).dispose();
        this.ringEffects.splice(i, 1);
      }
    }
  }

  tryInteract(hero: HeroEntity): void {
    let bestIndex = -1;
    let bestDist = 2.2;
    for (let i = 0; i < this.civilians.length; i += 1) {
      const civ = this.civilians[i];
      const dist = Math.hypot(civ.group.position.x - hero.position.x, civ.group.position.z - hero.position.z);
      if (dist < bestDist) {
        bestDist = dist;
        bestIndex = i;
      }
    }
    if (bestIndex < 0) return;
    const civ = this.civilians[bestIndex];
    this.civilians.splice(bestIndex, 1);
    const pos = civ.group.position.clone();
    this.entityGroup.remove(civ.group);
    disposeObject(civ.group);
    if (this.state.rescueCivilian(civ.id)) {
      this.addAube(12);
      this.state.data.eclats += 5;
      this.state.save();
      for (const h of this.heroes) h.heal(22);
      this.audio.playRescue();
      this.bursts.burst(new THREE.Vector3(pos.x, 1, pos.z), 0xffd67d, 18, 5, 0.13, 0.7, 2.2);
      this.onBanner?.(t('bannerRescue', { name: loc(civ.name) }), 'hope');
    }
  }

  nearestHero(position: THREE.Vector3): HeroEntity | null {
    let best: HeroEntity | null = null;
    let bestDist = Infinity;
    for (const hero of this.heroes) {
      if (!hero.alive) continue;
      const dist = Math.hypot(hero.position.x - position.x, hero.position.z - position.z);
      if (dist < bestDist) {
        bestDist = dist;
        best = hero;
      }
    }
    return best ?? this.heroes[0] ?? null;
  }

  damageHero(hero: HeroEntity, amount: number, fromX: number, fromZ: number): void {
    if (!hero.alive) return;
    hero.takeDamage(amount, fromX, fromZ, this);
  }

  onHeroDash(hero: HeroEntity): void {
    this.audio.playDash();
    this.bursts.burst(new THREE.Vector3(hero.position.x, 0.5, hero.position.z), hero.aspectColor, 5, 2.5, 0.08, 0.25, 0.8);
  }

  onHeroHurt(hero: HeroEntity, amount: number): void {
    this.audio.playHurt();
    this.shake(0.22, 0.2);
    this.pushDamageNumber(new THREE.Vector3(hero.position.x, 1.8, hero.position.z), `-${amount}`, 'hurt');
    if (hero.hp / hero.maxHp < 0.3 && !this.lowHpWarned) {
      this.lowHpWarned = true;
      this.onBanner?.(t('bannerLowHp'), 'hurt');
    }
    this.emitHud();
  }

  onHeroDown(hero: HeroEntity): void {
    this.state.registerDeath();
    this.audio.playHurt();
    this.shake(0.35, 0.3);
    this.bursts.burst(new THREE.Vector3(hero.position.x, 1, hero.position.z), 0xff8fa3, 14, 4, 0.12, 0.6, 1.2);
    this.onBanner?.(t('hudRevive'), 'hurt');
    this.emitHud();
  }

  onHeroRevive(hero: HeroEntity): void {
    this.audio.playRescue();
    this.bursts.burst(new THREE.Vector3(hero.position.x, 1, hero.position.z), 0xffe2a0, 20, 5, 0.13, 0.7, 2.2);
    this.onBanner?.(t('bannerRevived'), 'hope');
    this.lowHpWarned = false;
    this.emitHud();
  }

  onAspectChanged(_hero: HeroEntity): void {
    this.audio.playSelect();
  }

  onDemonHit(
    demon: DemonEntity,
    result: { amount: number; weak: boolean; brokeSigil: boolean; resisted: boolean },
    aspect: AspectId,
    hitPos: THREE.Vector3,
  ): void {
    const color = ASPECTS[aspect].color;
    this.bursts.burst(new THREE.Vector3(hitPos.x, 1.15, hitPos.z), color, result.weak ? 10 : 5, result.weak ? 5 : 3, 0.11, 0.45, 1.4);
    if (result.brokeSigil) {
      this.audio.playSigilBreak();
      this.pushDamageNumber(new THREE.Vector3(hitPos.x, 2.3, hitPos.z), `SIGILLO −${result.amount}`, 'weak');
      this.shake(0.22, 0.18);
    } else if (result.weak) {
      this.audio.playWeak();
      this.pushDamageNumber(new THREE.Vector3(hitPos.x, 2.1, hitPos.z), `${result.amount}!`, 'weak');
    } else if (result.resisted) {
      this.audio.playHit();
      this.pushDamageNumber(new THREE.Vector3(hitPos.x, 2.0, hitPos.z), `${result.amount}`, 'normal');
    } else {
      this.audio.playHit();
      this.pushDamageNumber(new THREE.Vector3(hitPos.x, 2.0, hitPos.z), `${result.amount}`, 'normal');
    }
    void demon;
  }

  onDemonKilled(demon: DemonEntity): void {
    this.state.registerDefeat(1);
    this.state.data.eclats += 2;
    const color = demon.isBoss ? 0xffd67d : ASPECTS[demon.weakness].color;
    this.bursts.burst(new THREE.Vector3(demon.position.x, 1.1, demon.position.z), color, demon.isBoss ? 46 : 16, demon.isBoss ? 8 : 4.6, demon.isBoss ? 0.2 : 0.12, demon.isBoss ? 1.1 : 0.65, 2.4);
    this.audio.playDemonDie();
    if (demon.isBoss) {
      this.audio.playVictory();
      this.shake(0.6, 0.5);
      this.waveState = 'done';
      this.waveDelay = 1.5;
      this.addAube(20);
      this.projectiles.clear();
      this.onBanner?.(t('bannerChapterComplete'), 'hope');
    } else {
      this.shake(0.1, 0.12);
    }
    this.emitHud();
  }

  onBossPhase(demon: DemonEntity, phase: number): void {
    if (!demon.boss) return;
    this.audio.playBossRoar();
    this.shake(0.5, 0.4);
    this.bursts.burst(new THREE.Vector3(demon.position.x, 1.6, demon.position.z), ASPECTS[demon.weakness].color, 28, 6, 0.16, 0.8, 2.5);
    this.onBanner?.(
      `${loc(demon.boss.name)} · ${t('hudBossWeak', { aspect: loc(ASPECTS[demon.weakness].name) })}`,
      'boss',
    );
    void phase;
    this.emitHud();
  }

  spawnEnemyShot(origin: THREE.Vector3, dx: number, dz: number, damage: number, speed: number, color: number): void {
    this.projectiles.spawnEnemy(origin, dx, dz, damage, speed, color);
  }

  shake(intensity: number, duration: number): void {
    if (!this.state.data.settings.screenShake || this.reducedMotion) return;
    this.cameraCtrl.triggerShake(intensity, duration);
  }

  burstAt(position: THREE.Vector3, color: number, count: number, speed: number): void {
    this.bursts.burst(new THREE.Vector3(position.x, 0.9, position.z), color, count, speed, 0.12, 0.55, 1.8);
  }

  cameraQuaternion(): THREE.Quaternion {
    return this.cameraCtrl.camera.quaternion;
  }

  private pushDamageNumber(worldPos: THREE.Vector3, text: string, kind: DamageNumber['kind']): void {
    if (!this.state.data.settings.damageNumbers && kind === 'normal') return;
    this.tempVec.copy(worldPos).project(this.cameraCtrl.camera);
    const x = (this.tempVec.x * 0.5 + 0.5) * this.width;
    const y = (-this.tempVec.y * 0.5 + 0.5) * this.height;
    this.onDamageNumber?.({ x, y, text, kind });
  }

  /* ------------------------------------------------------------ cutscenes */

  playCutscene(def: CutsceneDef, onComplete: () => void, canSkip = true): void {
    this.mode = 'cutscene';
    this.paused = false;
    this.cutscene = {
      def,
      index: 0,
      time: 0,
      timer: (def.slides[0]?.durationMs ?? 6500) / 1000,
      onComplete,
      canSkip,
    };
    if (!this.state.hasSeenCutscene(def.id)) this.state.markCutscene(def.id);
    const first = def.slides[0];
    this.audio.setMusic('off');
    this.audio.playCutscene(first?.mood ?? 'dark');
    this.input.resetTransient();
    this.emitHud();
  }

  advanceCutscene(): void {
    if (!this.cutscene) return;
    const current = this.cutscene.def.slides[this.cutscene.index];
    if (!current) return;
    if (current.choice) return;
    this.nextCutsceneSlide();
  }

  private nextCutsceneSlide(): void {
    if (!this.cutscene) return;
    const nextIndex = this.cutscene.index + 1;
    if (nextIndex >= this.cutscene.def.slides.length) {
      this.finishCutscene();
    } else {
      this.cutscene.index = nextIndex;
      this.cutscene.time = 0;
      this.cutscene.timer = (this.cutscene.def.slides[nextIndex]?.durationMs ?? 6500) / 1000;
      this.audio.playCutscene(this.cutscene.def.slides[nextIndex]?.mood ?? 'dark');
      this.emitHud();
    }
  }

  skipCutscene(): void {
    if (!this.cutscene || !this.cutscene.canSkip) return;
    this.finishCutscene();
  }

  chooseCutsceneChoice(optionId: string): void {
    if (!this.cutscene) return;
    const slide = this.cutscene.def.slides[this.cutscene.index];
    const choice = slide?.choice;
    if (!choice) return;
    const option = choice.options.find((entry) => entry.id === optionId);
    if (!option) return;
    if (choice.id === 'javert') this.state.setMercyJavert(Boolean(option.mercy));
    this.audio.playSelect();
    this.nextCutsceneSlide();
  }

  private finishCutscene(): void {
    const active = this.cutscene;
    this.cutscene = null;
    if (!active) return;
    active.onComplete();
    this.emitHud();
  }

  replayCutscene(id: string, resume: 'hub' | 'title'): void {
    let def: CutsceneDef | null = null;
    if (id === 'ending') {
      const ending = this.resolveCurrentEnding();
      def = {
        id: 'ending',
        group: { it: 'Finale', en: 'Ending' },
        title: ending.title,
        slides: ending.slides,
      };
    } else {
      def = CUTSCENES[id] ?? null;
    }
    if (!def) return;
    this.hub = this.hub ?? new HubWorld(this.state);
    if (!this.worldGroup.children.includes(this.hub.group)) this.worldGroup.add(this.hub.group);
    const slides = def.slides.filter((slide) => !slide.choice);
    const replayDef: CutsceneDef = { ...def, slides };
    this.playCutscene(replayDef, () => {
      if (resume === 'title') {
        this.mode = 'title';
        this.audio.setMusic('title');
        this.emitHud();
      } else {
        this.enterHub();
      }
    });
  }

  /* ------------------------------------------------------------ chapter end & ending */

  private finishChapterFlow(chapter: ChapterDef): void {
    const outro = CUTSCENES[chapter.outroCutscene];
    this.playCutscene(outro, () => {
      const completed = this.completeChapter(chapter);
      if (chapter.id === CHAPTER_IDS[CHAPTER_IDS.length - 1]) {
        this.startEndingFlow();
      } else {
        this.enterHub();
        const lines = [t('chapterCompleteTitle')];
        if (completed.unlockedHero) lines.push(t('bannerHeroUnlocked', { name: loc(HEROES[completed.unlockedHero].name) }));
        const next = completed.next ? CHAPTER_MAP[completed.next] : null;
        if (next) lines.push(t('bannerChapterUnlocked', { chapter: loc(next.title) }));
        this.onBanner?.(lines.join(' · '), 'hope');
        this.emitHud();
      }
    });
  }

  private completeChapter(chapter: ChapterDef): { next: ChapterId | null; unlockedHero: HeroId | null; eclats: number } {
    const bonus = Math.floor(this.chapterAube / 4);
    const eclats = chapter.reward.eclats + bonus;
    const result = this.state.completeChapter(chapter.id, this.chapterAube, eclats);
    this.onBanner?.(t('chapterCompleteStats', { aube: this.chapterAube, eclats }), 'hope');
    this.emitHud();
    return { ...result, eclats };
  }

  resolveCurrentEnding(): EndingDef {
    return resolveEnding({
      aubeTotal: this.state.totalAube(),
      mercyJavert: this.state.data.mercyJavert,
      letters: this.state.data.letters.length,
    });
  }

  private startEndingFlow(): void {
    const ending = this.resolveCurrentEnding();
    this.ending = ending;
    const slides: CutsceneSlide[] = ending.slides;
    const def: CutsceneDef = {
      id: 'ending',
      group: { it: 'Finale', en: 'Ending' },
      title: ending.title,
      slides,
    };
    this.state.markCutscene('ending');
    this.playCutscene(def, () => {
      this.state.registerEnding(ending.id);
      this.mode = 'ending';
      this.clearEntities();
      this.clearWorld();
      this.hub = new HubWorld(this.state, this.lowPerf);
      this.worldGroup.add(this.hub.group);
      this.audio.setMusic('ending');
      this.audio.playEnding();
      this.emitHud();
    });
  }

  /* ------------------------------------------------------------ settings & shop */

  toggleCoOp(): boolean {
    const value = this.state.toggleCoOp();
    if (this.mode === 'hub' && this.hubAvatar) {
      this.refreshHub();
    }
    this.emitHud();
    return value;
  }

  buyUpgrade(id: UpgradeId): boolean {
    const bought = this.state.buyUpgrade(id);
    if (bought) {
      this.audio.playRescue();
      this.refreshHub();
      this.emitHud();
    } else {
      this.audio.playDeny();
    }
    return bought;
  }

  selectHero(slot: 1 | 2, heroId: HeroId): boolean {
    const ok = this.state.selectHero(slot, heroId);
    if (ok) {
      this.audio.playSelect();
      this.refreshHub();
      this.emitHud();
    } else {
      this.audio.playDeny();
    }
    return ok;
  }

  applySettings(): void {
    this.audio.setAudio(this.state.data.settings.music, this.state.data.settings.sfx);
    this.emitHud();
  }

  setSetting(key: keyof GameState['data']['settings'], value: boolean): void {
    this.state.setSetting(key, value);
    this.applySettings();
  }

  markTutorialSeen(): void {
    this.state.markTutorialSeen();
  }

  resetAll(): void {
    this.state.resetAll();
    this.audio.setAudio(this.state.data.settings.music, this.state.data.settings.sfx);
    this.enterTitle();
  }

  /* ------------------------------------------------------------ HUD snapshot */

  private currentPrompt(): string | null {
    if (this.mode === 'hub') {
      if (!this.nearSpot) return null;
      const spot = this.hub?.nearestSpot(this.hubAvatar?.position ?? new THREE.Vector3())?.def;
      if (!spot) return null;
      return `${t('hubPrompt')} · ${loc(spot.name)}`;
    }
    if (this.mode !== 'chapter') return null;
    let best: CivilianPickup | null = null;
    let bestDist = 2.2;
    for (const civ of this.civilians) {
      for (const hero of this.heroes) {
        const dist = Math.hypot(civ.group.position.x - hero.position.x, civ.group.position.z - hero.position.z);
        if (dist < bestDist) {
          bestDist = dist;
          best = civ;
        }
      }
    }
    if (best) return t('hudRescue', { name: loc(best.name) });
    return null;
  }

  private cutsceneSnapshot(): HudSnapshot['cutscene'] {
    if (!this.cutscene) return null;
    const def = this.cutscene.def;
    const slide = def.slides[this.cutscene.index];
    if (!slide) return null;
    const lang = getLang();
    return {
      id: def.id,
      title: loc(def.title, lang),
      index: this.cutscene.index + 1,
      total: def.slides.length,
      speaker: slide.speaker ? loc(slide.speaker, lang) : null,
      text: loc(slide.text, lang),
      slideTitle: slide.title ? loc(slide.title, lang) : null,
      mood: slide.mood ?? 'dark',
      choice: slide.choice
        ? {
            prompt: loc(slide.choice.prompt, lang),
            options: slide.choice.options.map((option) => ({ id: option.id, label: loc(option.label, lang) })),
          }
        : null,
      canSkip: this.cutscene.canSkip,
    };
  }

  private endingSnapshot(): HudSnapshot['ending'] {
    if (!this.ending || this.mode !== 'ending') return null;
    const lang = getLang();
    return {
      id: this.ending.id,
      title: loc(this.ending.title, lang),
      subtitle: loc(this.ending.subtitle, lang),
      body: loc(this.ending.body, lang),
      epilogue: this.ending.epilogue.map((line) => loc(line, lang)),
      stats: [
        { label: t('endingStatsAube'), value: String(this.state.totalAube()) },
        { label: t('endingStatsLetters'), value: `${this.state.data.letters.length}/10` },
        { label: t('endingStatsDemons'), value: String(this.state.data.enemiesDefeated) },
        { label: t('endingStatsBosses'), value: `${this.state.data.bossesDefeated.length}/5` },
        { label: t('endingStatsRescued'), value: String(this.state.data.rescued.length) },
      ],
    };
  }

  private playerSnapshots(): HudSnapshot['players'] {
    const list = this.mode === 'hub' && this.hubAvatar ? [this.hubAvatar] : this.heroes;
    return list.map((hero) => ({
      index: hero.index,
      heroId: hero.def.id,
      name: loc(hero.def.name),
      hp: hero.hp,
      maxHp: hero.maxHp,
      aspect: hero.aspect,
      cooldown: hero.attackCooldown,
      specialCooldown: hero.specialCooldown,
      dashCooldown: hero.dashCooldown,
      downTimer: hero.downTimer,
    }));
  }

  emitHud(): void {
    if (!this.onHudUpdate) return;
    const lang = getLang();
    const chapter = this.chapter;
    const boss = this.bossEntity && this.bossEntity.isTargetable
      ? {
          name: loc(this.bossEntity.boss!.name, lang),
          title: loc(this.bossEntity.boss!.title, lang),
          hp: this.bossEntity.hp,
          maxHp: this.bossEntity.maxHp,
          weakness: this.bossEntity.weakness,
        }
      : null;
    const snap: HudSnapshot = {
      mode: this.mode,
      lang,
      coOp: this.state.data.coOp,
      chapterId: chapter?.id ?? null,
      chapterNumber: chapter?.number ?? 0,
      chapterTitle:
        this.mode === 'hub' || this.mode === 'title' ? t('hubTitle') : chapter ? loc(chapter.title, lang) : '',
      objective: this.mode === 'hub' ? t('hubSubtitle') : chapter ? loc(chapter.objective, lang) : '',
      wave: this.waveIndex + 1,
      waveTotal: chapter?.waves.length ?? 0,
      enemiesLeft: this.demons.filter((d) => d.state !== 'dying' && d.state !== 'dead').length + this.spawnQueue.length,
      aube: this.chapterAube,
      chapterAube: this.chapterAube,
      eclats: this.state.data.eclats,
      prompt: this.currentPrompt(),
      paused: this.paused,
      players: this.playerSnapshots(),
      boss,
      cutscene: this.cutsceneSnapshot(),
      ending: this.endingSnapshot(),
    };
    this.onHudUpdate(snap);
  }

  /** Stato sintetico per i test E2E (nessun effetto collaterale). */
  debugSnapshot(): {
    mode: Mode;
    paused: boolean;
    chapterId: ChapterId | null;
    cutsceneId: string | null;
    cutsceneIndex: number;
    waveIndex: number;
    waveState: WaveState;
    enemies: number;
    playerX: number;
    playerZ: number;
    hp: number;
    aspect: string;
    projectiles: number;
    aube: number;
    enemyHpTotal: number;
    defeated: number;
    hubSpots: number;
  } {
    const hero = this.mode === 'hub' ? this.hubAvatar : this.heroes[0];
    return {
      mode: this.mode,
      paused: this.paused,
      chapterId: this.chapter?.id ?? null,
      cutsceneId: this.cutscene?.def.id ?? null,
      cutsceneIndex: this.cutscene?.index ?? 0,
      waveIndex: this.waveIndex,
      waveState: this.waveState,
      enemies: this.demons.length,
      playerX: hero?.position.x ?? 0,
      playerZ: hero?.position.z ?? 0,
      hp: hero?.hp ?? 0,
      aspect: hero?.aspect ?? 'flamme',
      projectiles: this.projectiles.player.length,
      aube: this.chapterAube,
      enemyHpTotal: this.demons.reduce((sum, demon) => sum + demon.hp, 0),
      defeated: this.state.data.enemiesDefeated,
      hubSpots: this.hub?.nearestSpot(new THREE.Vector3(999, 0, 999)) ? 1 : 0,
    };
  }

  /** Permette ai test e alle scorciatoie QA di saltare la cutscene corrente. */
  debugSkipCutscene(): void {
    this.skipCutscene();
  }

  /** Avanza la simulazione di N secondi senza attendere i frame (solo test/QA). */
  debugAdvance(seconds: number): void {
    let left = Math.min(60, Math.max(0, seconds));
    while (left > 0) {
      const step = Math.min(0.05, left);
      this.update(step);
      left -= step;
    }
    this.emitHud();
  }

  /** Completa istantaneamente l'ondata corrente (solo per test end-to-end). */
  debugClearWave(): void {
    if (this.mode !== 'chapter') return;
    for (const demon of [...this.demons]) {
      if (demon.isTargetable) demon.takeDamage(999999, demon.weakness, this, demon.position);
    }
    this.spawnQueue = [];
  }

  dispose(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('orientationchange', this.onResize);
    this.clearEntities();
    this.clearWorld();
    this.projectiles.dispose();
    this.bursts.dispose();
    this.input.dispose();
    this.audio.dispose();
    this.renderer.dispose();
  }
}
