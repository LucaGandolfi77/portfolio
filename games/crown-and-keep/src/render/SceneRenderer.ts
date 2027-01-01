import {
  Color, DataTexture, DepthTexture, Frustum, LessEqualCompare, LinearFilter, Matrix4, OrthographicCamera, PerspectiveCamera, RGFormat, Scene, UnsignedByteType, UnsignedIntType, Vector3, WebGLRenderTarget, WebGLRenderer,
} from 'three';
import { UNIT_SCALE } from '../core/actions';
import { BUILDING_DEFS, GRID_SIZE, TICK_DT, TILE_SIZE, UNIT_RENDER_HEIGHT } from '../core/config';
import { WATER_LEVEL, groundHeight } from '../core/map';
import { CIVS, type CivId } from '../core/civs';
import { POWERS } from '../core/powers';
import { SITE_REACH } from '../core/sites';
import { Rng, clamp, lerp, shortestAngle } from '../core/math';
import type { Building, BuildingKind, GameEvent, Owner, Projectile, ResourceNode, Unit, UnitKind, Vec2 } from '../core/types';
import { OWNER_LIGHT } from '../core/types';
import type { World } from '../sim/World';
import { CameraRig } from './CameraRig';
import { Part, UnitAnimator } from './UnitAnimator';
import { Ground } from './gl/Ground';
import { Post } from './gl/Post';
import { PropBatch, type PropStyle } from './gl/PropBatch';
import { UnitBatch } from './gl/UnitBatch';
import { detailBytes, setDetail } from './gl/detail';
import { dress } from './gl/folk';
import { type Library, loadFolk } from './gl/library';
import { Bars, Mark, Marks, Particles } from './gl/overlays';
import { Precipitation, setLight } from './gl/Sky';
import { globals } from './gl/shading';

export type Quality = 'low' | 'medium' | 'high';
export type QualitySetting = Quality | 'auto';

export interface RenderSelection {
  units: Set<number>;
  buildings: Set<number>;
}

export interface GhostTile {
  kind: BuildingKind;
  tx: number;
  tz: number;
  valid: boolean;
}

interface Tier {
  dpr: number;
  shadow: number;
  /** Multiplies the on-screen size used to choose the level of detail. */
  detail: number;
  motes: number;
  /** Pixels on the side of a tile of the detail textures. */
  tile: number;
  /** Occlusion in the corners and bloom. */
  post: boolean;
}

const TIERS: Record<Quality, Tier> = {
  low: { dpr: 1.25, shadow: 0, detail: 0.6, motes: 0.4, tile: 0, post: false },
  medium: { dpr: 1.75, shadow: 1024, detail: 1, motes: 0.8, tile: 256, post: false },
  high: { dpr: 2.25, shadow: 2048, detail: 1.5, motes: 1, tile: 512, post: true },
};
const ORDER: Quality[] = ['low', 'medium', 'high'];

interface Decor {
  name: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  tile: number;
  /** 0 to 1: the lowest are left out first when there is much else to draw. */
  worth: number;
}

interface Critter {
  kind: 'deer' | 'sheep';
  x: number;
  z: number;
  homeX: number;
  homeZ: number;
  yaw: number;
  goalX: number;
  goalZ: number;
  wait: number;
  speed: number;
  travel: number;
  graze: boolean;
}

/** Where smoke leaves the houses (building space, metres). */
const CHIMNEYS: Record<string, [number, number, number]> = { towncenter: [1.75, 6.6, -1.5], house: [0.8, 3.7, -0.55], house2: [-0.75, 4.35, -0.75] };
/** Steam, smoke and sparks of the monuments: place, size and shade of grey. */
const PLUMES: Partial<Record<CivId, readonly [x: number, y: number, z: number, size: number, shade: number]>> = {
  salso: [0, 0.8, 2.05, 0.34, 0.95], nonne: [0, 3.1, 0, 0.42, 0.92], anolini: [0, 2.4, 0, 0.36, 0.95], dwarves: [2.15, 2.1, -1.9, 0.2, 0.35],
};
/** Colours of what the powers throw about; gold when not named. */
const SHADES: Partial<Record<CivId, readonly [number, number, number]>> = {
  elves: [0.75, 0.85, 1], dwarves: [0.75, 0.74, 0.7], orcs: [0.95, 0.35, 0.2], fungi: [0.62, 0.5, 0.78], salso: [0.92, 0.95, 0.97], cats: [0.7, 0.62, 0.95], geese: [0.96, 0.96, 0.93], nonne: [0.75, 0.32, 0.36],
  anolini: [1, 0.86, 0.45], danse: [0.7, 0.95, 0.8], parma: [1, 0.55, 0.55], snails: [0.8, 0.9, 0.55],
};
const LEAFY = new Set(['tree_pine', 'tree_pine2', 'tree_oak', 'tree_oak2', 'tree_birch', 'berry', 'grass', 'flowers', 'bush', 'fern', 'reeds', 'farm']);
const DECOR = new Set(['grass', 'flowers', 'bush', 'fern', 'mushrooms', 'reeds', 'pebbles', 'boulder', 'deadlog']);

function shadowDepth(size: number): DepthTexture {
  const depth = new DepthTexture(size, size, UnsignedIntType);
  depth.compareFunction = LessEqualCompare;
  depth.magFilter = depth.minFilter = LinearFilter;
  depth.needsUpdate = true;
  return depth;
}

/** Draws the world: instanced crowds and buildings, one sun with a shadow map, fog of war, marks and particles. */
/** Height of the portraits of peoples with long necks, ears, stalks or horns. */
const HEADROOM: Partial<Record<CivId, number>> = { geese: 1.2, elves: 1.2, vikings: 1.22, danse: 1.15, snails: 1.2, emus: 1.36 };

export class SceneRenderer {
  readonly cameraRig = new CameraRig();
  readonly renderer: WebGLRenderer;
  readonly particles = new Particles();
  showBars = true;
  /** Health bars on everybody, not only on the hurt and the chosen. */
  allBars = false;
  private world!: World;
  private readonly scene = new Scene();
  private readonly shadowScene = new Scene();
  private readonly shadowCamera = new OrthographicCamera(-1, 1, 1, -1, 1, 160);
  /** Units drawn in the last frame. */
  private crowd = 0;
  private thrift = 1;
  private shadowTarget: WebGLRenderTarget | null = null;
  private post: Post | null = null;
  /** Stands in for the shadow map when there is none: a shadow sampler must always have a depth texture. */
  private readonly noShadow = shadowDepth(1);
  private readonly ground = new Ground();
  private readonly marks = new Marks();
  private readonly bars = new Bars();
  private readonly rain = new Precipitation();
  /** Powers just used. */
  private casts: Array<{ x: number; z: number; at: number; reach: number; owner: Owner }> = [];
  private readonly animator: UnitAnimator;
  /** One for each kind, level of detail, Age and people; made when first needed. */
  private readonly unitBatches = new Map<string, UnitBatch>();
  private readonly propBatches: Record<string, PropBatch[]> = {};
  /** Simplest model of each kind, drawn only into the shadow map. */
  private readonly unitCasters = new Map<string, UnitBatch>();
  private readonly propCasters: Record<string, PropBatch> = {};
  private readonly ghosts: Record<string, PropBatch> = {};
  private batches: Array<UnitBatch | PropBatch>;
  private size = GRID_SIZE;
  private fogData = new Uint8Array(GRID_SIZE * GRID_SIZE * 2);
  private fogNow = new Float32Array(GRID_SIZE * GRID_SIZE * 2);
  private fogTexture = new DataTexture(this.fogData, GRID_SIZE, GRID_SIZE, RGFormat, UnsignedByteType);
  private readonly frustum = new Frustum();
  private readonly matrix = new Matrix4();
  /** In patches of eight tiles: on large lands most of them are out of the picture. */
  private decor = new Map<number, Decor[]>();
  private critters: Critter[] = [];
  private ghostTiles: GhostTile[] = [];
  private pings: Array<{ x: number; z: number; at: number; attack: boolean }> = [];
  /** Progress shown for each building: runs a little past 1 so that the scaffolding comes down. */
  private readonly raised = new Map<number, number>();
  private clock = 0;
  private wearClock = 9;
  private emitClock = 0;
  private quality: Quality = 'medium';
  private setting: QualitySetting = 'auto';
  private slow = 0;
  private fast = 0;
  private frame = 16;
  /** The browser has taken the graphics away for a moment. */
  lost = false;
  private readonly host: HTMLElement;
  private readonly observer: ResizeObserver;
  private readonly rng = new Rng(4711);

  constructor(
    host: HTMLElement,
    private readonly library: Library,
    setting: QualitySetting = 'auto',
  ) {
    this.host = host;
    this.renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance', alpha: false, stencil: false });
    this.renderer.autoClear = false;
    this.renderer.sortObjects = true;
    this.renderer.setClearColor(new Color(0x0b1210), 1);
    this.renderer.info.autoReset = false;
    const canvas = this.renderer.domElement;
    canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none';
    host.append(canvas);
    canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      this.lost = true;
      canvas.style.visibility = 'hidden';
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.lost = false;
      canvas.style.visibility = '';
      this.fogTexture.needsUpdate = true;
      // Whatever belonged to the old context is gone with it.
      this.shadowTarget = null;
      this.post = null;
      this.applyTier();
    });
    this.animator = new UnitAnimator(library.rigs);
    this.fogTexture.magFilter = this.fogTexture.minFilter = LinearFilter;
    globals.uFow.value = this.fogTexture;
    globals.uWorldSize.value = GRID_SIZE * TILE_SIZE;

    this.batches = [];
    this.addProps();
    this.scene.add(this.ground.group, this.marks.mesh, this.bars.mesh, this.particles.mesh, this.rain.mesh);
    this.ground.group.renderOrder = 1;
    this.setQuality(setting);
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(host);
    this.resize();
  }

  /** Batches for the models that do not have one yet: all of them at first, then the monuments as they are fetched. */
  private addProps(): void {
    for (const [name, model] of Object.entries(this.library.props)) {
      if (this.propBatches[name]) continue;
      const building = name in BUILDING_DEFS || name === 'house2' || name.startsWith('wall') || name.startsWith('monument') || name.startsWith('site');
      const style: PropStyle = building ? 'building' : name === 'arrow' ? 'free' : 'node';
      const leafy = LEAFY.has(name);
      const capacity = name.startsWith('tree') ? 128 : name.startsWith('monument') ? 2 : 16;
      this.propBatches[name] = model.lods.map((geometry) => new PropBatch(geometry, model.scale, style, { leafy, capacity, toned: building && !name.startsWith('monument') }));
      for (const batch of this.propBatches[name]!) this.scene.add(batch.mesh);
      this.batches.push(...this.propBatches[name]!);
      if (building) {
        const ghost = (this.ghosts[name] = new PropBatch(model.lods.at(-1)!, model.scale, style, { leafy, ghost: true }));
        this.scene.add(ghost.mesh);
        this.batches.push(ghost);
      }
      if (DECOR.has(name) || name === 'arrow') continue;
      const caster = (this.propCasters[name] = new PropBatch(model.lods.at(-1)!, model.scale, style === 'free' ? 'node' : style, { leafy, capacity }));
      this.shadowScene.add(caster.shadow);
      this.batches.push(caster);
    }
  }

  /** `lod` -1: the simplest model, drawn only into the shadow map. */
  private unitBatch(kind: string, lod: number, age: 1 | 2 | 3, civ: CivId): UnitBatch {
    const model = this.library.units[kind]!;
    const level = lod < 0 ? model.lods.length - 1 : Math.min(lod, model.lods.length - 1);
    const beast = kind === 'deer' || kind === 'sheep' || kind === 'ram';
    const key = beast ? `${kind}${level}` : `${kind}${level}.${kind === 'villager' ? 1 : age}.${civ}`;
    const store = lod < 0 ? this.unitCasters : this.unitBatches;
    let batch = store.get(key);
    if (!batch) {
      const geometry = beast ? model.lods[level]! : dress(this.library, kind as UnitKind, age, civ, level);
      batch = new UnitBatch(geometry, this.library.bones[model.rig]!, this.library.rigs[model.rig]!.rest, model.scale, level > 0, kind === 'villager' || kind === 'militia' ? 48 : 16, beast);
      if (lod < 0) this.shadowScene.add(batch.shadow);
      else this.scene.add(batch.mesh);
      batch.begin();
      store.set(key, batch);
      this.batches.push(batch);
    }
    return batch;
  }

  /** Colours and build of the two peoples in play. */
  private setPeoples(civs: readonly CivId[]): void {
    const colour = new Color();
    civs.forEach((id, owner) => {
      const { skin, hair, coats, build, tone } = CIVS[id];
      globals.uTone.value[owner]!.set(...tone);
      for (const [list, hex] of [[globals.uSkin.value, skin], [globals.uHair.value, hair]] as const) {
        colour.set(hex ?? 0xffffff);
        list[owner]!.set(colour.r, colour.g, colour.b, coats ? 2 : hex === undefined ? 0 : 1);
      }
      globals.uBuild.value[owner]!.set(build[0], build[1]);
    });
  }

  hasPeoples(civs: readonly CivId[]): boolean {
    return civs.every((civ) => this.propBatches[`monument_${civ}`]);
  }

  /** Fetches the models that the peoples of a match need. */
  async preparePeoples(civs: readonly CivId[], base = './'): Promise<void> {
    await Promise.all([...new Set(civs)].map((civ) => loadFolk(this.library, base, civ)));
    this.addProps();
  }

  // ───────────────────────── world and settings ─────────────────────────

  /** Fog of war and wear have one texel for each piece of land. */
  private resizeLand(size: number): void {
    this.cameraRig.land = size;
    if (size === this.size) return;
    this.size = size;
    this.fogTexture.dispose();
    this.fogData = new Uint8Array(size * size * 2);
    this.fogNow = new Float32Array(size * size * 2);
    this.fogTexture = new DataTexture(this.fogData, size, size, RGFormat, UnsignedByteType);
    this.fogTexture.magFilter = this.fogTexture.minFilter = LinearFilter;
    globals.uFow.value = this.fogTexture;
    globals.uWorldSize.value = size * TILE_SIZE;
  }

  setWorld(world: World): void {
    this.world = world;
    this.resizeLand(world.size);
    this.setPeoples(world.civs);
    setLight(world.weather);
    this.casts.length = 0;
    this.dropUnused();
    this.ground.setMap(world.map);
    this.cameraRig.ground = (x, z) => Math.max(WATER_LEVEL, this.ground.height(x, z));
    this.animator.reset();
    this.particles.clear();
    this.raised.clear();
    this.pings.length = 0;
    this.ghostTiles = [];
    world.levelled.length = 0;
    this.fogNow.fill(0);
    this.wearClock = 9;
    for (const building of world.buildings) this.raised.set(building.id, building.complete ? 1.1 : building.progress);
    this.scatter();
    this.updateFog(10);
  }

  /** Characters of peoples that are no longer in play. */
  private dropUnused(): void {
    for (const store of [this.unitBatches, this.unitCasters])
      for (const [key, batch] of store) {
        const civ = key.split('.')[2];
        if (!civ || this.world.civs.includes(civ as CivId)) continue;
        store.delete(key);
        batch.mesh.removeFromParent();
        batch.shadow.removeFromParent();
        batch.dispose();
        this.batches = this.batches.filter((other) => other !== batch);
      }
  }

  /** Tufts, stones and animals: the same for a given map, out of the way of what matters. */
  private scatter(): void {
    const { map } = this.world;
    const rng = new Rng(map.seed ^ 0x77aa11);
    this.decor.clear();
    this.critters = [];
    const add = (name: string, x: number, z: number, scale: number) => {
      const patch = Math.floor(z / 8) * 100 + Math.floor(x / 8);
      if (!this.decor.has(patch)) this.decor.set(patch, []);
      this.decor.get(patch)!.push({ name, x: x * TILE_SIZE, z: z * TILE_SIZE, y: groundHeight(map, x, z), yaw: rng.range(0, 6.28), scale, tile: Math.floor(z) * this.size + Math.floor(x), worth: rng.next() });
    };
    for (let z = 0; z < this.size; z++)
      for (let x = 0; x < this.size; x++) {
        const kind = map.terrain[z * this.size + x]!;
        const tile = map.tiles[z * this.size + x]!;
        if (kind === 3 || this.world.sites.some((site) => Math.abs(site.x - x - 0.5) < 1.2 && Math.abs(site.z - z - 0.5) < 1.2)) continue;
        let bank = false;
        let cliff = false;
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const near = map.terrain[(z + dz) * this.size + x + dx];
          if (near === 3) bank = true;
          if (near === 5) cliff = true;
        }
        if (bank && kind !== 4 && rng.chance(0.55)) add('reeds', x + rng.next(), z + rng.next(), rng.range(0.8, 1.2));
        if ((cliff || kind === 5) && rng.chance(0.18)) add(rng.chance(0.3) ? 'boulder' : 'pebbles', x + rng.next(), z + rng.next(), rng.range(0.5, 1));
        if (kind > 2) continue;
        const lush = kind === 1;
        const tufts = kind === 2 ? 0.12 : lush ? 0.75 : 0.4;
        if (rng.chance(tufts)) add('grass', x + rng.next(), z + rng.next(), rng.range(0.8, 1.35));
        if (rng.chance(lush ? 0.4 : 0.1)) add('grass', x + rng.next(), z + rng.next(), rng.range(0.7, 1.2));
        if (lush && rng.chance(0.12)) add('flowers', x + rng.next(), z + rng.next(), rng.range(0.8, 1.2));
        // Undergrowth gathers around the trees; the open meadow keeps its tufts in clumps.
        let trees = 0;
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (map.tiles[clamp(z + j, 0, this.size - 1) * this.size + clamp(x + i, 0, this.size - 1)] === 1) trees++;
        if (trees && kind !== 2) {
          if (rng.chance(0.10 + trees * 0.05)) add('fern', x + rng.next(), z + rng.next(), rng.range(0.8, 1.4));
          if (!tile && rng.chance(0.10)) add('bush', x + rng.next(), z + rng.next(), rng.range(0.7, 1.25));
          if (rng.chance(0.06)) add('mushrooms', x + rng.next(), z + rng.next(), rng.range(0.8, 1.3));
        } else if (kind !== 2 && !tile) {
          const clump = Math.sin(x * 0.71 + map.seed) * Math.sin(z * 0.63 + map.seed * 1.7);
          if (clump > 0.35) for (let i = 0; i < 3; i++) add(rng.chance(0.2) ? 'flowers' : 'grass', x + rng.next(), z + rng.next(), rng.range(0.9, 1.5));
          if (clump > 0.6 && rng.chance(0.14)) add('bush', x + rng.next(), z + rng.next(), rng.range(0.6, 1));
        }
        if (rng.chance(0.03)) add('pebbles', x + rng.next(), z + rng.next(), rng.range(0.6, 1.1));
        if (!tile && rng.chance(0.004)) add('deadlog', x + 0.5, z + 0.5, rng.range(0.8, 1.1));
      }
    for (let herd = 0; herd < 9 * (this.size / GRID_SIZE) ** 2; herd++) {
      const kind = herd % 3 === 0 ? 'deer' : 'sheep';
      const cx = rng.range(6, this.size - 6);
      const cz = rng.range(6, this.size - 6);
      for (let i = 0; i < (kind === 'deer' ? 2 : 4); i++) {
        const x = cx + rng.range(-2, 2);
        const z = cz + rng.range(-2, 2);
        if (!this.world.standable(x, z, 0.4) || map.terrain[Math.floor(z) * this.size + Math.floor(x)]! > 2) continue;
        this.critters.push({ kind, x, z, homeX: cx, homeZ: cz, yaw: rng.range(0, 6.28), goalX: x, goalZ: z, wait: rng.range(1, 9), speed: 0, travel: 0, graze: true });
      }
    }
  }

  setQuality(setting: QualitySetting): void {
    this.setting = setting;
    this.quality = setting === 'auto' ? (matchMedia('(pointer: coarse)').matches ? 'medium' : 'high') : setting;
    this.slow = this.fast = 0;
    this.applyTier();
  }

  get activeQuality(): Quality {
    return this.quality;
  }

  private applyTier(): void {
    const tier = TIERS[this.quality];
    const size = Math.min(tier.shadow, this.renderer.capabilities.maxTextureSize);
    this.particles.density = tier.motes;
    globals.uAir.value.w = this.quality === 'low' ? 0 : 1;
    void setDetail(tier.tile);
    if (!tier.post) {
      this.post?.dispose();
      this.post = null;
    } else this.post ??= new Post();
    if (this.shadowTarget && this.shadowTarget.width !== size) {
      this.shadowTarget.dispose();
      this.shadowTarget = null;
    }
    if (size && !this.shadowTarget) {
      const depth = shadowDepth(size);
      this.shadowTarget = new WebGLRenderTarget(size, size, { depthTexture: depth, generateMipmaps: false });
      globals.uShadowMap.value = depth;
    }
    if (!size) globals.uShadowMap.value = this.noShadow;
    globals.uShadow.value.set(size ? 1 : 0, size ? 1 / size : 0.001);
    this.resize();
  }

  /** Drops one step when frames are late for a while; climbs back only after a long smooth stretch. */
  private adapt(dt: number): void {
    if (this.setting !== 'auto' || dt > 0.2) return;
    this.frame = lerp(this.frame, dt * 1000, 0.05);
    const at = ORDER.indexOf(this.quality);
    this.slow = this.frame > 22 ? this.slow + dt : Math.max(0, this.slow - dt * 2);
    if (this.slow > 2.5 && at > 0) {
      this.quality = ORDER[at - 1]!;
      this.slow = 0;
      this.fast = -1;
      this.frame = 16;
      this.applyTier();
    }
  }

  resize(): void {
    const width = this.host.clientWidth || window.innerWidth;
    const height = this.host.clientHeight || window.innerHeight;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, TIERS[this.quality].dpr));
    this.renderer.setSize(width, height, false);
    this.cameraRig.setViewport(width, height);
    globals.uView.value.set(width, height);
  }

  // ───────────────────────── requests from the game ─────────────────────────

  showMoveMarker(x: number, z: number, attack = false): void {
    this.pings.push({ x, z, at: this.clock, attack });
    if (this.pings.length > 6) this.pings.shift();
  }

  setPlacement(tiles: GhostTile[]): void {
    this.ghostTiles = tiles;
  }

  hidePlacement(): void {
    this.ghostTiles = [];
  }

  /** Puffs, chips and sparks at the moment something is struck. */
  handleEvent(event: Extract<GameEvent, { type: 'fx' }>): void {
    const x = event.x * TILE_SIZE;
    const z = event.z * TILE_SIZE;
    const y = this.ground.height(x, z) + (event.h ?? 0.4);
    const floor = this.ground.height(x, z) + 0.04;
    const n = (count: number) => Math.max(1, Math.round(count * this.particles.density));
    const chips = (count: number, colors: number[], speed = 1.6, size = 0.075) => {
      for (let i = 0; i < n(count); i++) {
        const a = event.angle !== undefined ? event.angle + this.rng.range(-1, 1) : this.rng.range(0, 6.28);
        const c = new Color(this.rng.pick(colors));
        const v = speed * this.rng.range(0.4, 1.1);
        this.particles.spawn({
          x, y, z, vx: Math.sin(a) * v, vz: Math.cos(a) * v, vy: this.rng.range(1.2, 3), gravity: 9, floor, life: this.rng.range(0.5, 0.95), size: size * this.rng.range(0.6, 1.3),
          shape: 0, r: c.r * 0.9, g: c.g * 0.9, b: c.b * 0.9, spin: this.rng.range(-9, 9),
        });
      }
    };
    const puff = (count: number, size: number, spread: number, tone = 0.42, rise = 0.5) => {
      for (let i = 0; i < n(count); i++)
        this.particles.spawn({
          x: x + this.rng.range(-spread, spread), y: y + this.rng.range(0, 0.25), z: z + this.rng.range(-spread, spread), vx: this.rng.range(-0.5, 0.5), vz: this.rng.range(-0.5, 0.5),
          vy: this.rng.range(0.1, rise), life: this.rng.range(0.7, 1.5), size: size * this.rng.range(0.6, 1.2), grow: size * 0.9, shape: 1, r: tone, g: tone * 0.86, b: tone * 0.68, alpha: 0.42,
        });
    };
    switch (event.fx) {
      case 'wood':
        chips(6, [0xe0bd86, 0xb98850, 0x7a5636]);
        break;
      case 'stone':
      case 'gold':
        chips(5, event.fx === 'gold' ? [0xf0c64e, 0x8c8272] : [0xc9c8c0, 0x8f8e86]);
        this.particles.spawn({ x, y, z, life: 0.12, size: 0.3, shape: 3, r: 1, g: 0.8, b: 0.45 });
        puff(1, 0.16, 0.05, 0.5);
        break;
      case 'berry':
      case 'leaves':
        chips(3, [0x4f7a30, 0x6d8636], 0.7, 0.06);
        break;
      case 'wheat':
        chips(4, [0xdcb450, 0xf0d07a], 0.9, 0.07);
        break;
      case 'build':
        chips(3, [0xd9bd8c, 0xa57c4a], 1.2, 0.055);
        puff(1, 0.14, 0.05, 0.55);
        break;
      case 'smash':
        chips(12, [0xa57c4a, 0x9b978c, 0x5d3f28], 2.8, 0.13);
        puff(5, 0.4, 0.4, 0.45);
        this.cameraRig.shake(0.07);
        break;
      case 'hit':
        chips(3, [0xb8433a, 0xd9d2c0], 1.4, 0.05);
        this.particles.spawn({ x, y, z, life: 0.1, size: 0.34, shape: 3, r: 1, g: 0.85, b: 0.6 });
        break;
      case 'timber':
        // Dust and leaves when the crown reaches the ground, a second after the last blow.
        window.setTimeout(() => {
          const a = event.angle ?? 0;
          for (let i = 0; i < n(12); i++) {
            const d = this.rng.range(1.4, 4.2);
            this.particles.spawn({ x: x + Math.sin(a) * d + this.rng.range(-0.8, 0.8), y: floor + 0.2, z: z + Math.cos(a) * d + this.rng.range(-0.8, 0.8), vy: this.rng.range(0.3, 1.4), vx: this.rng.range(-0.8, 0.8), vz: this.rng.range(-0.8, 0.8), life: this.rng.range(0.7, 1.4), size: 0.35, grow: 0.4, shape: 1, r: 0.42, g: 0.38, b: 0.26, alpha: 0.4 });
          }
        }, 900);
        break;
      case 'collapse': {
        const size = event.h ?? 1;
        for (let i = 0; i < n(10 * size); i++)
          this.particles.spawn({ x: x + this.rng.range(-size, size), y: floor + this.rng.range(0, size), z: z + this.rng.range(-size, size), vx: this.rng.range(-1.6, 1.6), vz: this.rng.range(-1.6, 1.6), vy: this.rng.range(0.2, 1.4), life: this.rng.range(1.2, 2.8), size: 0.5, grow: 0.9, shape: 1, r: 0.44, g: 0.39, b: 0.32, alpha: 0.5 });
        this.cameraRig.shake(0.05 * size);
        break;
      }
      case 'death':
        puff(3, 0.28, 0.2, 0.42, 0.3);
        break;
      case 'sparkle':
        for (let i = 0; i < n(14); i++)
          this.particles.spawn({ x: x + this.rng.range(-1.5, 1.5), y: y + this.rng.range(0, 2), z: z + this.rng.range(-1.5, 1.5), vy: this.rng.range(0.6, 1.8), life: this.rng.range(0.6, 1.3), size: 0.12, shape: 3, r: 1, g: 0.8, b: 0.35 });
        break;
      case 'heal':
        for (let i = 0; i < n(3); i++)
          this.particles.spawn({ x: x + this.rng.range(-0.35, 0.35), y: y + this.rng.range(-0.3, 0.5), z: z + this.rng.range(-0.35, 0.35), vy: this.rng.range(0.5, 1), life: this.rng.range(0.5, 1), size: 0.1, shape: 3, r: 0.45, g: 1, b: 0.6 });
        break;
      case 'spores':
        for (let i = 0; i < n(9); i++)
          this.particles.spawn({ x: x + this.rng.range(-0.5, 0.5), y: y + this.rng.range(0, 0.8), z: z + this.rng.range(-0.5, 0.5), vx: this.rng.range(-0.4, 0.4), vz: this.rng.range(-0.4, 0.4), vy: this.rng.range(0.3, 1.1), life: this.rng.range(1, 2.2), size: 0.13, shape: 1, r: 0.85, g: 0.7, b: 0.95, alpha: 0.7 });
        break;
      default:
        puff(2, 0.2, 0.1);
    }
  }

  // ───────────────────────── frame ─────────────────────────

  render(dt: number, alpha: number, selection: RenderSelection, running = true): void {
    if (this.lost || !this.world) return;
    const world = this.world;
    this.adapt(dt);
    if (running) this.clock += dt;
    globals.uTime.value = this.clock % 3600;
    if (world.levelled.length) {
      this.ground.refresh(world.levelled.splice(0));
      for (const items of this.decor.values()) for (const item of items) item.y = groundHeight(world.map, item.x / TILE_SIZE, item.z / TILE_SIZE);
    }
    this.cameraRig.update(dt);
    const camera = this.cameraRig.camera;
    globals.uCam.value.copy(camera.position);
    globals.uAir.value.z = this.cameraRig.distance;
    const { target } = this.cameraRig;
    this.rain.update(world.weather, target.x, target.y, target.z, Math.max(globals.uView.value.x, globals.uView.value.y) / this.cameraRig.scale / 2, TIERS[this.quality].motes * this.thrift);
    this.frustum.setFromProjectionMatrix(this.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    this.updateFog(dt);

    for (const batch of this.batches) batch.begin();

    const rt = world.time - TICK_DT * (1 - alpha);
    this.drawNodes(rt);
    this.drawBuildings(rt, dt, selection);
    this.drawUnits(rt, alpha, dt, selection);
    this.drawCritters(running ? dt : 0);
    this.drawProjectiles(alpha);
    this.drawSites(rt);
    this.drawDecor();
    this.drawMarks(selection);
    if (running) this.emit(dt);

    for (const batch of this.batches) batch.end();
    this.marks.flush();
    this.bars.flush();
    this.particles.update(running ? dt : 0);

    this.wearClock += dt;
    if (this.wearClock > 1.2) {
      const yards = world.buildings.filter((b) => b.kind !== 'wall' && (b.owner === 0 || world.isTileExplored(b.x, b.z))).map((b): [number, number, number] => [b.x * TILE_SIZE, b.z * TILE_SIZE, (b.size * TILE_SIZE) / 2]);
      for (const unit of world.units) if (unit.speed > 0.1 && !unit.garrisonedIn) this.ground.tread(unit.x * TILE_SIZE, unit.z * TILE_SIZE, 0.035);
      this.ground.updateWear(yards, Math.min(this.wearClock, 2));
      this.wearClock = 0;
      this.animator.sweep(this.clock);
    }

    this.renderer.info.reset();
    if (this.shadowTarget) this.renderShadows();
    const { post } = this;
    const { width, height } = this.renderer.domElement;
    globals.uPost.value = post ? 1 : 0;
    this.renderer.setRenderTarget(post ? post.begin(width, height) : null);
    this.renderer.setClearColor(0x0b1210, post ? 0 : 1);
    this.renderer.clear();
    this.renderer.render(this.scene, camera);
    post?.end(this.renderer, camera);
    globals.uPost.value = 0;
  }

  private renderShadows(): void {
    const { target } = this.cameraRig;
    const corners = this.cameraRig.getViewportCorners();
    let radius = 8;
    for (const corner of corners) radius = Math.max(radius, Math.hypot(corner.x * TILE_SIZE - target.x, corner.z * TILE_SIZE - target.z));
    radius = Math.min(radius, 62);
    const texel = (radius * 2) / this.shadowTarget!.width;
    const camera = this.shadowCamera;
    camera.left = camera.bottom = -radius;
    camera.right = camera.top = radius;
    camera.position.copy(target).addScaledVector(globals.uSun.value, 80);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    // Whole texels only: shadows must not crawl while the camera moves.
    const right = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    const up = new Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    const u = camera.position.dot(right);
    const v = camera.position.dot(up);
    camera.position.addScaledVector(right, Math.round(u / texel) * texel - u).addScaledVector(up, Math.round(v / texel) * texel - v);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    globals.uShadowMat.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.renderer.setRenderTarget(this.shadowTarget);
    this.renderer.clear();
    this.renderer.render(this.shadowScene, camera);
  }

  private updateFog(dt: number): void {
    const { fogState, explored } = this.world;
    const k = Math.min(1, dt * 5);
    for (let i = 0; i < fogState.length; i++) {
      const a = this.fogNow[i * 2]! + ((fogState[i] === 2 ? 1 : 0) - this.fogNow[i * 2]!) * k;
      const b = this.fogNow[i * 2 + 1]! + ((explored[i] ? 1 : 0) - this.fogNow[i * 2 + 1]!) * k;
      this.fogNow[i * 2] = a;
      this.fogNow[i * 2 + 1] = b;
      this.fogData[i * 2] = a * 255;
      this.fogData[i * 2 + 1] = b * 255;
    }
    this.fogTexture.needsUpdate = true;
  }

  /** Margin lets shadows of things just outside the picture still fall into it. */
  private inView(x: number, y: number, z: number, radius: number): boolean {
    for (const plane of this.frustum.planes) if (plane.normal.x * x + plane.normal.y * y + plane.normal.z * z + plane.constant < -radius) return false;
    return true;
  }

  /** Height on screen in points of something one metre tall. */
  private pixels(x: number, y: number, z: number): number {
    const c = this.cameraRig.camera.position;
    return (this.cameraRig.scale * this.cameraRig.distance) / Math.max(1, Math.hypot(x - c.x, y - c.y, z - c.z));
  }

  private seen(x: number, z: number): boolean {
    const tx = clamp(Math.floor(x / TILE_SIZE), 1, this.size - 2);
    const tz = clamp(Math.floor(z / TILE_SIZE), 1, this.size - 2);
    const e = this.world.explored;
    const i = tz * this.size + tx;
    return !!(e[i] || e[i - 1] || e[i + 1] || e[i - this.size] || e[i + this.size]);
  }

  private prop(name: string, lod: number): PropBatch {
    const batches = this.propBatches[name]!;
    return batches[Math.min(lod, batches.length - 1)]!;
  }

  private put(name: string, lod: number, x: number, y: number, z: number, yaw: number, build: number, stock: number, fall: number, move: number, look: number, scale: number, seed: number, age: number): void {
    this.prop(name, lod).add(x, y, z, yaw, build, stock, fall, move, look, scale, seed, age);
    if (this.shadowTarget) this.propCasters[name]?.add(x, y, z, yaw, build, stock, fall, move, look, scale, seed, age);
  }

  private treeName(node: ResourceNode): string {
    if (node.kind === 'tree_birch') return 'tree_birch';
    return node.variant === 1 ? `${node.kind}2` : node.kind;
  }

  private drawNodes(rt: number): void {
    const detail = TIERS[this.quality].detail * this.thrift;
    for (const node of this.world.nodes.values()) {
      if (node.id < 0) continue;
      const x = node.x * TILE_SIZE;
      const z = node.z * TILE_SIZE;
      const tree = node.resource === 'wood';
      const y = groundHeight(this.world.map, node.x, node.z);
      if (!this.seen(x, z) || !this.inView(x, y + 2, z, tree ? 5 : 2)) continue;
      const yaw = node.id * 2.4;
      const px = this.pixels(x, y, z) * detail;
      const jolt = Math.max(0, 1 - (rt - node.hitAt) / 0.35);
      if (!tree) {
        if (!node.depleted) this.put(node.kind, px > 21 ? 0 : px > 11 ? 1 : 2, x, y, z, yaw, 1, node.amount / node.maxAmount, 0, node.kind === 'berry' ? jolt : 0, 0, 1, node.id, 0);
        else if (rt - node.depletedAt < 1.5) this.put(node.kind, 1, x, y - (rt - node.depletedAt) * 0.4, z, yaw, 1, 0, 0, 0, 0, 1, node.id, 0);
        continue;
      }
      const scale = 0.86 + ((node.id * 37) % 23) / 80;
      const lod = px > 24 ? 0 : px > 11 ? 1 : 2;
      if (node.depleted) {
        this.put('stump', px > 18 ? 0 : 1, x, y, z, yaw, 1, 1, 0, 0, 0, 1, 0, 0);
        const t = rt - node.depletedAt;
        if (t > 7) continue;
        // Slow at first, then all at once, with a small bounce.
        const fall = t < 1.05 ? 1.5 * Math.pow(t / 1.05, 2.6) : 1.5 - Math.exp(-(t - 1.05) * 7) * 0.09 * Math.sin((t - 1.05) * 18);
        this.put(this.treeName(node), lod, x, y - Math.max(0, t - 5) * 0.8, z, yaw, 1, 1, Math.max(0.001, fall), 0, 0, scale, node.hitFrom, 0);
      } else this.put(this.treeName(node), lod, x, y, z, yaw, 1, 1, 0, jolt, 0, scale, node.id, 0);
    }
  }

  private buildingName(building: { kind: BuildingKind; id: number; owner: Owner }): string {
    if (building.kind === 'monument') return this.monumentName(building.owner);
    return building.kind === 'house' && building.id % 2 ? 'house2' : building.kind;
  }

  private monumentName(owner: Owner): string {
    const name = `monument_${this.world.civs[owner]}`;
    return this.library.props[name] ? name : this.library.props.monument ? 'monument' : 'towncenter';
  }

  private heightOf(building: Building): number {
    return this.library.props[this.buildingName(building)]!.height;
  }

  private drawWall(x: number, y: number, z: number, tx: number, tz: number, owner: number, lod: number, build: number, look: number, state: number, fall = 0, batchOf?: (name: string) => PropBatch): void {
    const joins = (dx: number, dz: number) => {
      const other = this.world.buildingAtTile(tx + dx, tz + dz);
      return (!!other && other.owner === owner && (other.kind === 'wall' || other.kind === 'gate' || other.kind === 'tower')) || this.ghostTiles.some((g) => g.kind === 'wall' && g.tx === tx + dx && g.tz === tz + dz);
    };
    const e = joins(1, 0);
    const w = joins(-1, 0);
    const s = joins(0, 1);
    const n = joins(0, -1);
    const put = (name: string, yaw: number) => {
      if (batchOf) batchOf(name).add(x, y, z, yaw, build, 1, fall, 0, look, 1, 0, state);
      else this.put(name, lod, x, y, z, yaw, build, 1, fall, 0, look, 1, tx * 1.3 + tz, state);
    };
    if (e && w && !s && !n) return put('wall', 0);
    if (s && n && !e && !w) return put('wall', Math.PI / 2);
    put('wallpost', 0);
    if (e) put('wallhalf', 0);
    if (n) put('wallhalf', Math.PI / 2);
    if (w) put('wallhalf', Math.PI);
    if (s) put('wallhalf', -Math.PI / 2);
  }

  /** A gate turns to continue the palisade it belongs to. */
  private gateYaw(tx: number, tz: number): number {
    const line = (dx: number, dz: number) => ['wall', 'gate', 'tower'].includes(this.world.buildingAtTile(tx + dx, tz + dz)?.kind ?? '') || this.ghostTiles.some((g) => g.tx === tx + dx && g.tz === tz + dz);
    return line(0, 1) || line(0, -1) ? Math.PI / 2 : 0;
  }

  private stockOf(building: Building): number {
    if (building.kind === 'farm') return building.complete ? building.farmAmount / Math.max(1, building.farmMax) : 0;
    const bank = this.world.economies[building.owner];
    if (building.kind === 'lumbercamp') return clamp(bank.wood / 500, 0.15, 1);
    if (building.kind === 'miningcamp') return clamp((bank.gold + bank.stone) / 700, 0.15, 1);
    return 1;
  }

  private drawBuildings(rt: number, dt: number, selection: RenderSelection): void {
    const { world } = this;
    const detail = TIERS[this.quality].detail * this.thrift;
    for (const building of world.buildings) {
      if (building.owner !== 0 && !world.isTileExplored(building.x, building.z)) continue;
      const x = building.x * TILE_SIZE;
      const z = building.z * TILE_SIZE;
      const y = groundHeight(world.map, building.x, building.z);
      const shown = this.raised.get(building.id) ?? 0;
      const goal = building.complete ? 1.1 : Math.max(0.01, building.progress * 0.99);
      const raised = shown < goal ? Math.min(goal, shown + dt * (building.complete ? 0.09 : 0.3)) : goal;
      this.raised.set(building.id, raised);
      const size = building.size * TILE_SIZE;
      if (!this.inView(x, y + size * 0.4, z, size * 1.1)) continue;
      const lod = this.pixels(x, y, z) * detail > 13 ? 0 : 1;
      const hurt = 1 - building.hp / building.maxHp;
      const damage = building.complete ? clamp((hurt - 0.25) * 1.3, 0, 0.98) : 0;
      const age = world.economies[building.owner].age + damage;
      const flash = Math.max(0, 1 - (rt - building.lastDamageAt) / 0.18) * 0.35;
      const look = building.owner + Math.min(0.99, flash);
      if (building.kind === 'wall') this.drawWall(x, y, z, building.tx, building.tz, building.owner, lod, raised, look, age);
      else {
        const since = rt - building.doorAt;
        const door = clamp(since * 4, 0, 1) * clamp((building.kind === 'gate' ? 1.4 : 2.2) - since, 0, 1);
        const yaw = building.kind === 'gate' ? this.gateYaw(building.tx, building.tz) : 0;
        this.put(this.buildingName(building), lod, x, y, z, yaw, raised, this.stockOf(building), 0, door, look, 1, building.id * 1.7, age);
      }
      const chosen = selection.buildings.has(building.id);
      if (chosen) this.marks.add(Mark.Square, x, y + 0.04, z, size / 2 + 0.25, 0.95, 0.85, 0.5, 1);
      if (building.owner !== 0 && !world.isTileVisible(building.x, building.z)) continue;
      const height = this.heightOf(building);
      const width = clamp(building.size * 15, 20, 56);
      if (!building.complete) this.bars.add(x, y + height * 0.75 + 0.8, z, width, building.progress, false, true);
      else if (chosen || (hurt > 0.01 && rt - building.lastDamageAt < 6)) this.bars.add(x, y + height + 0.5, z, width, building.hp / building.maxHp, building.owner !== 0);
    }
    for (const ruin of world.rubble) {
      if (!world.isTileExplored(ruin.x, ruin.z)) continue;
      const t = rt - ruin.at;
      const x = ruin.x * TILE_SIZE;
      const z = ruin.z * TILE_SIZE;
      const y = groundHeight(world.map, ruin.x, ruin.z) - clamp(t - (ruin.until - ruin.at - 3), 0, 3) * 0.5;
      if (!this.inView(x, y, z, ruin.size * 2)) continue;
      const fall = clamp(t / 1.5, 0.001, 1);
      const build = ruin.progress >= 1 ? 1.1 : ruin.progress;
      if (ruin.kind === 'wall') this.put('wallpost', 0, x, y, z, 0, build, 1, fall, 0, ruin.owner, 1, 0, 1.6);
      else this.put(this.buildingName(ruin), 0, x, y, z, 0, build, 0.4, fall, 0, ruin.owner, 1, 0, world.economies[ruin.owner].age + 0.7);
    }
    for (const id of this.raised.keys()) if (!world.getBuilding(id)) this.raised.delete(id);

    for (const tile of this.ghostTiles) {
      const def = BUILDING_DEFS[tile.kind];
      const tx = tile.tx + def.size / 2;
      const tz = tile.tz + def.size / 2;
      const x = tx * TILE_SIZE;
      const z = tz * TILE_SIZE;
      const y = groundHeight(world.map, tx, tz) + 0.02;
      const good = tile.valid;
      const batchOf = (name: string) => {
        const ghost = this.ghosts[name]!;
        ghost.tint.set(good ? 0.12 : 0.75, good ? 0.6 : 0.06, good ? 0.16 : 0.04, 0.72);
        return ghost;
      };
      if (tile.kind === 'wall') this.drawWall(x, y, z, tile.tx, tile.tz, 0, 1, 1.1, 0, 1, 0, batchOf);
      else batchOf(tile.kind === 'monument' ? this.monumentName(0) : tile.kind).add(x, y, z, tile.kind === 'gate' ? this.gateYaw(tile.tx, tile.tz) : 0, 1.1, 1, 0, 0, 0, 1, 0, world.economies[0].age);
      this.marks.add(Mark.Tile, x, y, z, def.size, good ? 0.35 : 0.95, good ? 0.95 : 0.2, good ? 0.4 : 0.15, 0.8);
    }
  }

  private drawUnits(rt: number, alpha: number, dt: number, selection: RenderSelection): void {
    const { world } = this;
    const tier = TIERS[this.quality];
    // In a crowd nobody looks at one face: the more there are on screen, the lighter each one is drawn.
    const crowd = (this.thrift = clamp(Math.sqrt(45 / Math.max(1, this.crowd)), 0.42, 1));
    this.crowd = 0;
    for (const unit of world.units) {
      if (unit.garrisonedIn) continue;
      const tx = lerp(unit.prevX, unit.x, alpha);
      const tz = lerp(unit.prevZ, unit.z, alpha);
      if (unit.owner !== 0 && !world.isTileVisible(tx, tz)) continue;
      const x = tx * TILE_SIZE;
      const z = tz * TILE_SIZE;
      let y = groundHeight(world.map, tx, tz);
      if (!this.inView(x, y + 1, z, 2.6)) continue;
      const pose = this.animator.evaluate(unit, world, rt, alpha, this.clock, dt);
      let fade = 0;
      if (unit.phase === 'dead') {
        const left = unit.deathTimer;
        fade = clamp(1 - left / 1.4, 0, 0.98);
        y -= clamp(1.4 - left, 0, 1.4) * 0.25;
      } else if (unit.garrisonedIn) continue;
      const yaw = unit.prevFacing + shortestAngle(unit.prevFacing, unit.facing) * alpha;
      const flash = Math.max(0, 1 - (rt - unit.lastDamageAt) / 0.16) * 0.8;
      const px = this.pixels(x, y, z) * 2 * tier.detail;
      const { age } = world.economies[unit.owner];
      const civ = world.civs[unit.owner];
      const batch = this.unitBatch(unit.kind, px * crowd > 58 ? 0 : px * crowd > 32 ? 1 : 2, age, civ);
      this.crowd++;
      const o = batch.push();
      const f = batch.floats;
      f[o] = x;
      f[o + 1] = y;
      f[o + 2] = z;
      f[o + 3] = yaw;
      f[o + 4] = pose.frame;
      f[o + 5] = pose.previous;
      f[o + 6] = pose.blend;
      f[o + 7] = pose.mask;
      f[o + 8] = unit.owner + Math.min(0.99, flash);
      f[o + 9] = UNIT_SCALE;
      f[o + 10] = (unit.id * 13) % 97;
      f[o + 11] = fade;
      if (tier.shadow) {
        const caster = this.unitBatch(unit.kind, -1, age, civ);
        const c = caster.push();
        caster.floats.set(f.subarray(o, o + 12), c);
      }
      if (unit.phase === 'dead') continue;
      const radius = unit.kind === 'ram' ? 1.5 : unit.kind === 'scout' ? 0.95 : 0.52;
      this.marks.add(Mark.Blob, x, y, z, radius * 1.15, 0, 0, 0, tier.shadow ? 0.34 : 0.6);
      const chosen = selection.units.has(unit.id);
      if (chosen) this.marks.add(Mark.Ring, x, y + 0.01, z, radius * 1.3, 0.55, 0.95, 0.5, 0.95);
      else if (unit.owner !== 0) this.marks.add(Mark.Ring, x, y + 0.01, z, radius * 1.1, ...OWNER_LIGHT[unit.owner], 0.45);
      if (unit.boonUntil > rt) this.marks.add(Mark.Ring, x, y + 0.015, z, radius * (1.55 + 0.1 * Math.sin(rt * 6)), 1, 0.8, 0.3, 0.7);
      if (unit.holdUntil > rt) this.marks.add(Mark.Ring, x, y + 0.015, z, radius * 1.5, 0.7, 0.6, 1, 0.8);
      const recent = rt - unit.lastDamageAt < 4;
      if (this.showBars && (this.allBars || ((chosen || recent) && (unit.hp < unit.maxHp || recent)))) this.bars.add(x, y + UNIT_RENDER_HEIGHT[unit.kind] * 1.12 + 0.75, z, clamp(px * 0.55 / tier.detail, 16, 34), unit.hp / unit.maxHp, unit.owner !== 0);
    }
  }

  /** Deer and sheep: only for the eye, they never touch the simulation. */
  private drawCritters(dt: number): void {
    const { world } = this;
    for (const c of this.critters) {
      if (!world.isTileExplored(c.x, c.z)) continue;
      c.wait -= dt;
      let threat: Unit | null = null;
      for (const unit of world.units) if (unit.phase !== 'dead' && Math.abs(unit.x - c.x) < 2.4 && Math.abs(unit.z - c.z) < 2.4) threat = unit;
      if (threat && c.wait > -0.5 && dt > 0) {
        const a = Math.atan2(c.x - threat.x, c.z - threat.z) + this.rng.range(-0.4, 0.4);
        c.goalX = clamp(c.x + Math.sin(a) * 4, 2, this.size - 2);
        c.goalZ = clamp(c.z + Math.cos(a) * 4, 2, this.size - 2);
        c.homeX = c.goalX;
        c.homeZ = c.goalZ;
        c.speed = 2.6;
        c.wait = -1;
      } else if (c.wait < 0 && c.speed === 0) {
        c.goalX = c.homeX + this.rng.range(-2.5, 2.5);
        c.goalZ = c.homeZ + this.rng.range(-2.5, 2.5);
        c.speed = 0.5;
      }
      const dx = c.goalX - c.x;
      const dz = c.goalZ - c.z;
      const left = Math.hypot(dx, dz);
      if (c.speed > 0 && dt > 0) {
        c.yaw += clamp(shortestAngle(c.yaw, Math.atan2(dx, dz)), -dt * 5, dt * 5);
        const step = Math.min(left, c.speed * dt);
        const nx = c.x + Math.sin(c.yaw) * step;
        const nz = c.z + Math.cos(c.yaw) * step;
        if (left < 0.15 || !world.standable(nx, nz, 0.3) || world.map.terrain[Math.floor(nz) * this.size + Math.floor(nx)]! > 2) {
          c.speed = 0;
          c.wait = this.rng.range(3, 11);
          c.graze = this.rng.chance(0.7);
        } else {
          c.x = nx;
          c.z = nz;
          c.travel += step * TILE_SIZE;
        }
      }
      if (!world.isTileVisible(c.x, c.z)) continue;
      const x = c.x * TILE_SIZE;
      const z = c.z * TILE_SIZE;
      const y = groundHeight(world.map, c.x, c.z);
      if (!this.inView(x, y + 0.5, z, 1.5)) continue;
      const clips = this.library.rigs.animal!.clips;
      const name = c.speed > 1 ? 'run' : c.speed > 0 ? 'walk' : c.graze ? 'graze' : 'idle';
      const clip = clips[name]!;
      const t = c.speed > 0 ? c.travel / (clip.stride ?? 1.7) : (this.clock + c.homeX) / clip.dur;
      const frame = clip.start + Math.min((t % 1) * clip.n, clip.n - 0.001);
      const batch = this.unitBatch(c.kind, this.pixels(x, y, z) > 22 ? 0 : 1, 1, 'crown');
      const o = batch.push();
      batch.floats.set([x, y, z, c.yaw, frame, frame, 0, 0xffffff, 0, 1, c.homeX * 7, 0], o);
      this.marks.add(Mark.Blob, x, y, z, 0.6, 0, 0, 0, 0.3);
    }
  }

  private drawProjectiles(alpha: number): void {
    const batch = this.prop('arrow', 0);
    for (const arrow of this.world.projectiles) {
      const t = clamp((arrow.t - TICK_DT * (1 - alpha)) / arrow.duration, 0, 1);
      const at = this.arrowAt(arrow, t);
      const next = this.arrowAt(arrow, Math.min(1.05, t + 0.05));
      if (!this.world.isTileVisible(at.x / TILE_SIZE, at.z / TILE_SIZE)) continue;
      const dx = next.x - at.x;
      const dz = next.z - at.z;
      const pitch = -Math.atan2(next.y - at.y, Math.hypot(dx, dz));
      batch.add(at.x, at.y, at.z, Math.atan2(dx, dz), 1, 1, pitch, 0, 0, 1.25, 0, 0);
    }
  }

  private arrowAt(arrow: Projectile, t: number): { x: number; y: number; z: number } {
    const sx = arrow.sx * TILE_SIZE;
    const sz = arrow.sz * TILE_SIZE;
    const ex = arrow.tx * TILE_SIZE;
    const ez = arrow.tz * TILE_SIZE;
    const from = this.ground.height(sx, sz) + arrow.height * 1.12;
    const to = this.ground.height(ex, ez) + (arrow.hit ? 1.15 : 0.1);
    const arc = Math.hypot(ex - sx, ez - sz) * 0.11;
    return { x: lerp(sx, ex, t), z: lerp(sz, ez, t), y: lerp(from, to, t) + arc * 4 * t * (1 - t) };
  }

  private drawSites(rt: number): void {
    const { world } = this;
    for (const { kind, x: tx, z: tz, holder, sway, by } of world.sites) {
      if (!world.isTileExplored(tx, tz)) continue;
      const x = tx * TILE_SIZE;
      const z = tz * TILE_SIZE;
      const y = groundHeight(world.map, tx, tz);
      if (!this.inView(x, y + 2, z, SITE_REACH * TILE_SIZE)) continue;
      const lod = this.pixels(x, y, z) * TIERS[this.quality].detail * this.thrift > 13 ? 0 : 1;
      this.put(kind === 'mill' ? 'mill' : `site${kind}`, lod, x, y, z, 0, 1.1, 1, 0, 0, holder === -1 ? 4 : holder, 1, tx, 1);
      const [r, g, b] = holder === -1 ? [0.95, 0.88, 0.65] : OWNER_LIGHT[holder];
      this.marks.add(Mark.Ring, x, y + 0.02, z, SITE_REACH * TILE_SIZE, r!, g!, b!, 0.18 + 0.05 * Math.sin(rt * 2));
      if (sway > 0.02 && sway < 1 && world.isTileVisible(tx, tz)) this.bars.add(x, y + 5.4, z, 46, sway, by !== 0);
    }
  }

  /** A power has been used: a ring as wide as it reaches, and what comes down or up inside it. */
  showPower(owner: Owner, tx: number, tz: number): void {
    const civ = this.world.civs[owner];
    const power = POWERS[civ];
    const reach = power.reach * TILE_SIZE;
    const x = tx * TILE_SIZE;
    const z = tz * TILE_SIZE;
    this.casts.push({ x, z, at: this.clock, reach: reach || 7, owner });
    const { rng, particles } = this;
    const [r, g, b] = SHADES[civ] ?? [1, 0.82, 0.4];
    const n = Math.round((power.hurt ? 70 : 46) * particles.density);
    for (let i = 0; i < n; i++) {
      const a = rng.range(0, 6.28);
      const d = Math.sqrt(rng.next()) * (reach || 7);
      const px = x + Math.sin(a) * d;
      const pz = z + Math.cos(a) * d;
      const floor = this.ground.height(px, pz) + 0.05;
      const tone = rng.range(0.75, 1.1);
      if (power.hurt) particles.spawn({ x: px, y: floor + rng.range(6, 13), z: pz, vy: -5, gravity: 14, floor, life: rng.range(1.1, 1.7), size: civ === 'elves' ? 0.09 : 0.2, shape: civ === 'elves' ? 3 : 0, r: r * tone, g: g * tone, b: b * tone, spin: rng.range(-9, 9) });
      else if (civ === 'bureau') particles.spawn({ x: px, y: floor + rng.range(3, 7), z: pz, vx: rng.range(-0.6, 0.6), vy: -0.6, vz: rng.range(-0.6, 0.6), gravity: 0.7, floor, life: rng.range(2, 3.4), size: 0.16, shape: 0, r: tone, g: tone * 0.97, b: tone * 0.86, spin: rng.range(-4, 4) });
      else particles.spawn({ x: px, y: floor + rng.range(0, 0.8), z: pz, vy: rng.range(0.8, 2.4), life: rng.range(0.8, 1.7), size: power.hold || power.cloud ? 0.34 : 0.14, grow: power.hold || power.cloud ? 0.4 : 0, shape: power.hold || power.cloud ? 1 : 3, r: r * tone, g: g * tone, b: b * tone, alpha: 0.6 });
    }
    if (power.hurt || power.boon?.attack) this.cameraRig.shake(0.05);
  }

  private drawDecor(): void {
    if (this.quality === 'low' && this.cameraRig.zoom < 0.7) return;
    const { explored } = this.world;
    // With a crowd on the field the small things thin out and get simpler.
    const least = this.quality === 'low' ? 0.5 : (1 - this.thrift) * 1.15;
    for (const [patch, items] of this.decor)
      if (this.inView(((patch % 100) + 0.5) * 8 * TILE_SIZE, 1, (Math.floor(patch / 100) + 0.5) * 8 * TILE_SIZE, 8 * TILE_SIZE)) for (const item of items) {
      if (item.worth < least || !explored[item.tile] || !this.inView(item.x, item.y, item.z, 1)) continue;
      const px = this.pixels(item.x, item.y, item.z);
      if (px < 12 && item.name !== 'boulder' && item.name !== 'deadlog') continue;
      if (this.world.buildingAtTile(item.tile % this.size, Math.floor(item.tile / this.size))) continue;
      this.put(item.name, px * this.thrift > 30 ? 0 : 1, item.x, item.y, item.z, item.yaw, 1, 1, 0, 0, 0, item.scale, 0, 0);
    }
  }

  private drawMarks(selection: RenderSelection): void {
    this.casts = this.casts.filter((cast) => this.clock - cast.at < 1.3);
    for (const { x, z, at, reach, owner } of this.casts) {
      const t = (this.clock - at) / 1.3;
      this.marks.add(Mark.Ring, x, this.ground.height(x, z) + 0.05, z, reach * Math.min(1, 0.4 + t * 2.4), owner ? 1 : 1, owner ? 0.35 : 0.85, owner ? 0.2 : 0.45, 1 - t);
    }
    for (let i = this.pings.length - 1; i >= 0; i--) {
      const ping = this.pings[i]!;
      const age = (this.clock - ping.at) / 0.7;
      if (age >= 1) {
        this.pings.splice(i, 1);
        continue;
      }
      const x = ping.x * TILE_SIZE;
      const z = ping.z * TILE_SIZE;
      this.marks.add(Mark.Pulse, x, this.ground.height(x, z) + 0.04, z, 1.1, ping.attack ? 1 : 0.6, ping.attack ? 0.3 : 1, ping.attack ? 0.2 : 0.55, 1, age);
    }
    for (const id of selection.buildings) {
      const building = this.world.getBuilding(id);
      if (!building?.hasRally || !building.complete) continue;
      const x = building.rallyX * TILE_SIZE;
      const z = building.rallyZ * TILE_SIZE;
      this.put('rally', 0, x, this.ground.height(x, z), z, 0, 1, 1, 0, 0, building.owner, 1, 0, 0);
    }
  }

  /** Continuous effects: chimneys, burning roofs, dust under hooves. */
  private emit(dt: number): void {
    this.emitClock += dt;
    if (this.emitClock < 0.1) return;
    const step = this.emitClock;
    this.emitClock = 0;
    const density = this.particles.density;
    const { world, rng, particles } = this;
    for (const building of world.buildings) {
      if (!building.complete || !world.isTileVisible(building.x, building.z)) continue;
      const x = building.x * TILE_SIZE;
      const z = building.z * TILE_SIZE;
      const y = groundHeight(world.map, building.x, building.z);
      if (!this.inView(x, y + 3, z, building.size * 1.6 + 2)) continue;
      const chimney = CHIMNEYS[this.buildingName(building)];
      if (chimney && rng.chance(step * 1.5 * density))
        particles.spawn({ x: x + chimney[0], y: y + chimney[1], z: z + chimney[2], vx: 0.35, vy: rng.range(0.5, 0.8), vz: -0.12, life: rng.range(2.4, 3.6), size: 0.16, grow: 0.26, shape: 1, r: 0.5, g: 0.5, b: 0.52, alpha: 0.3 });
      const plume = building.kind === 'monument' ? PLUMES[world.civs[building.owner]] : undefined;
      if (plume && rng.chance(step * 4 * density)) {
        const [px, py, pz, size, shade] = plume;
        particles.spawn({ x: x + px + rng.range(-size, size), y: y + py, z: z + pz + rng.range(-size, size), vx: 0.2, vy: rng.range(0.5, 0.9), vz: -0.08, life: rng.range(1.8, 3), size, grow: 0.3, shape: 1, r: shade, g: shade, b: shade, alpha: 0.26 });
      }
      const health = building.hp / building.maxHp;
      if (health > 0.6 || building.kind === 'wall' || building.kind === 'farm') continue;
      const heat = (0.6 - health) * building.size;
      const height = this.heightOf(building);
      const fires = Math.min(3, 1 + Math.floor(heat * 1.6));
      for (let i = 0; i < fires; i++) {
        const a = building.id * 1.9 + i * 2.3;
        const fx = x + Math.sin(a) * building.size * 0.55;
        const fz = z + Math.cos(a) * building.size * 0.55;
        const fy = y + height * (0.45 + 0.12 * i);
        if (rng.chance(step * 14 * density)) particles.spawn({ x: fx + rng.range(-0.3, 0.3), y: fy, z: fz + rng.range(-0.3, 0.3), vy: rng.range(0.8, 1.7), life: rng.range(0.4, 0.8), size: rng.range(0.25, 0.45), grow: -0.25, shape: 2, r: 1, g: 0.36, b: 0.08 });
        if (rng.chance(step * 3.5 * density)) particles.spawn({ x: fx, y: fy + 0.6, z: fz, vx: 0.4, vy: rng.range(0.9, 1.4), vz: -0.15, life: rng.range(1.8, 3), size: 0.35, grow: 0.5, shape: 1, r: 0.09, g: 0.085, b: 0.08, alpha: 0.55 });
      }
    }
    for (const cloud of world.clouds) {
      if (!world.isTileVisible(cloud.x, cloud.z)) continue;
      const civ = world.civs[cloud.owner];
      const reach = POWERS[civ].reach * TILE_SIZE;
      const [r, g, b] = SHADES[civ] ?? [0.9, 0.9, 0.9];
      for (let i = 0; i < 5; i++) {
        if (!rng.chance(density)) continue;
        const a = rng.range(0, 6.28);
        const d = Math.sqrt(rng.next()) * reach;
        const x = cloud.x * TILE_SIZE + Math.sin(a) * d;
        const z = cloud.z * TILE_SIZE + Math.cos(a) * d;
        particles.spawn({ x, y: this.ground.height(x, z) + rng.range(0.1, 0.8), z, vx: 0.2, vy: rng.range(0.25, 0.7), life: rng.range(1.6, 2.8), size: 0.95, grow: 0.6, shape: 1, r, g, b, alpha: 0.6 });
      }
    }
    for (const unit of world.units) {
      if (world.weather === 'snow' || world.weather === 'rain') break;
      if (unit.speed < 1.4 || unit.garrisonedIn || !rng.chance(step * (unit.kind === 'scout' ? 5 : 1.5) * density) || !world.isTileVisible(unit.x, unit.z)) continue;
      const x = unit.x * TILE_SIZE - Math.sin(unit.facing) * 0.5;
      const z = unit.z * TILE_SIZE - Math.cos(unit.facing) * 0.5;
      particles.spawn({ x, y: this.ground.height(x, z) + 0.1, z, vy: 0.25, life: 0.8, size: 0.16, grow: 0.3, shape: 1, r: 0.44, g: 0.37, b: 0.27, alpha: 0.32 });
    }
  }

  // ───────────────────────── information ─────────────────────────

  /** Small pictures of every unit and building, made from the models themselves for the buttons. */
  portraits(civ: CivId, side: Owner = 0, size = 112): Record<string, string> {
    const units = ['villager', 'militia', 'spearman', 'archer', 'scout', 'ram'];
    const names = side ? units : [...units, ...Object.keys(BUILDING_DEFS)];
    this.setPeoples([...Array<CivId>(side).fill('crown'), civ]);
    setLight('clear');
    const columns = 5;
    const rows = Math.ceil(names.length / columns);
    const target = new WebGLRenderTarget(size * columns, size * rows, { samples: 4 });
    const white = new DataTexture(new Uint8Array([255, 255]), 1, 1, RGFormat, UnsignedByteType);
    white.needsUpdate = true;
    const shadow = globals.uShadow.value.x;
    globals.uFow.value = white;
    const map = globals.uShadowMap.value;
    globals.uShadowMap.value = this.noShadow;
    globals.uShadow.value.x = 0;
    const scene = new Scene();
    const camera = new PerspectiveCamera(20, 1, 0.5, 80);
    const { renderer } = this;
    renderer.setRenderTarget(target);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    const out: Record<string, string> = {};
    names.forEach((name, i) => {
      const unit = units.includes(name) ? this.library.units[name] : undefined;
      let batch: UnitBatch | PropBatch;
      let height: number;
      let width: number;
      let look = 0;
      if (unit) {
        const rig = this.library.rigs[unit.rig]!;
        const unitBatch = new UnitBatch(dress(this.library, name as UnitKind, 1, civ, 0), this.library.bones[unit.rig]!, rig.rest, unit.scale, false, 1, name === 'ram');
        const clip = rig.clips[name === 'militia' ? 'm_idle' : name === 'spearman' ? 's_idle' : name === 'archer' ? 'a_idle' : 'idle']!;
        const mask = name === 'villager' ? (1 << (Part.VarA - 1)) | (1 << (Part.HatA - 1)) : 0xffffff;
        unitBatch.floats.set([0, 0, 0, 0.45, clip.start, clip.start, 0, mask, side, 1, 1, 0], unitBatch.push());
        batch = unitBatch;
        const close = name !== 'ram' && name !== 'scout';
        // Long necks and long ears need more room.
        const room = HEADROOM[civ] ?? 1.05;
        height = close ? room : name === 'scout' ? 1.7 : 1.9;
        width = height;
        look = close ? 1.42 + (room - 1.05) * 0.93 + (HEADROOM[civ] ? 0 : (CIVS[civ].build[1] - 1) * 1.5) : name === 'scout' ? 1.65 : 0.95;
      } else {
        const model = this.library.props[name === 'wall' ? 'wallpost' : name === 'monument' ? `monument_${civ}` : name] ?? this.library.props[name] ?? this.library.props.towncenter!;
        const prop = new PropBatch(model.lods[0]!, model.scale, 'building', { leafy: LEAFY.has(name), capacity: 1, toned: name !== 'monument' });
        prop.add(0, 0, 0, 0, 1.1, 1, 0, 0, 0, 1, 0, 1);
        batch = prop;
        width = BUILDING_DEFS[name as BuildingKind].size * TILE_SIZE * 1.18;
        height = Math.max(model.height * 1.05, width * 0.86);
        look = model.height * 0.42;
      }
      batch.end();
      scene.add(batch.mesh);
      const distance = Math.max(height, width) / (2 * Math.tan((10 * Math.PI) / 180));
      const pitch = unit ? 0.16 : 0.62;
      const yaw = unit ? 0.05 : -Math.PI / 4;
      camera.position.set(-Math.sin(-yaw) * Math.cos(pitch) * distance, look + Math.sin(pitch) * distance, Math.cos(yaw) * Math.cos(pitch) * distance);
      camera.lookAt(0, look, 0);
      camera.far = distance * 3;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      globals.uCam.value.copy(camera.position);
      target.viewport.set((i % columns) * size, Math.floor(i / columns) * size, size, size);
      target.scissor.copy(target.viewport);
      target.scissorTest = true;
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      scene.remove(batch.mesh);
      batch.dispose();
    });
    const pixels = new Uint8Array(size * columns * size * rows * 4);
    renderer.readRenderTargetPixels(target, 0, 0, size * columns, size * rows, pixels);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    names.forEach((name, i) => {
      const image = ctx.createImageData(size, size);
      const x0 = (i % columns) * size;
      const y0 = Math.floor(i / columns) * size;
      for (let y = 0; y < size; y++) image.data.set(pixels.subarray(((y0 + size - 1 - y) * columns * size + x0) * 4, ((y0 + size - 1 - y) * columns * size + x0 + size) * 4), y * size * 4);
      ctx.putImageData(image, 0, 0);
      out[name] = canvas.toDataURL('image/png');
    });
    renderer.setRenderTarget(null);
    renderer.setClearColor(new Color(0x0b1210), 1);
    target.dispose();
    white.dispose();
    globals.uFow.value = this.fogTexture;
    globals.uShadow.value.x = shadow;
    globals.uShadowMap.value = map;
    if (this.world) {
      this.setPeoples(this.world.civs);
      setLight(this.world.weather);
    }
    return out;
  }


  stats(): { calls: number; triangles: number; textures: number; geometries: number; quality: Quality } {
    const { render, memory } = this.renderer.info;
    return { calls: render.calls, triangles: render.triangles, textures: memory.textures, geometries: memory.geometries, quality: this.quality };
  }

  /** Memory held by textures and the shadow map, for the budget check. */
  textureBytes(): number {
    const shadow = this.shadowTarget ? this.shadowTarget.width ** 2 * 8 : 0;
    const poses = Object.values(this.library.bones).reduce((sum, t) => sum + (t.image as { width: number; height: number }).width * (t.image as { height: number }).height * 16, 0);
    return shadow + poses + this.fogData.length + this.ground.textureBytes + detailBytes() + (this.post?.bytes ?? 0);
  }

  /** Point of the land the picture is centred on, in tiles. */
  get centre(): Vec2 {
    return this.cameraRig.centre;
  }

  dispose(): void {
    this.observer.disconnect();
    for (const batch of this.batches) batch.dispose();
    this.ground.dispose();
    this.marks.dispose();
    this.bars.dispose();
    this.particles.dispose();
    this.shadowTarget?.dispose();
    this.post?.dispose();
    this.fogTexture.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
