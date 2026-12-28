import * as THREE from 'three';
import type { CompiledFilm, CompiledStage, EnvironmentKind } from '../data/types';
import { environmentLabel } from '../i18n';
import { AmbienceLibrary } from './ambience';
import { ENVIRONMENT_MODELS, isModelLoaded, preloadModels } from './ModelLoader';
import { BaseEnvironment } from '../environments/BaseEnvironment';
import { Valley } from '../environments/Valley';
import { Ascent } from '../environments/Ascent';
import { Archive } from '../environments/Archive';
import { Shore } from '../environments/Shore';
import { Sea } from '../environments/Sea';
import { Carnival } from '../environments/Carnival';
import { Dawn } from '../environments/Dawn';

type StageFactory = (id: string) => BaseEnvironment;

const STAGE_FACTORIES: Record<EnvironmentKind, StageFactory> = {
  valley: (id) => new Valley(id),
  ascent: (id) => new Ascent(id),
  archive: (id) => new Archive(id),
  shore: (id) => new Shore(id),
  sea: (id) => new Sea(id),
  carnival: (id) => new Carnival(id),
  dawn: (id) => new Dawn(id),
};

export interface BuildProgress {
  ratio: number;
  label: string;
}

export class SceneManager {
  readonly scene = new THREE.Scene();
  readonly renderer: THREE.WebGLRenderer;
  private readonly stages = new Map<string, BaseEnvironment>();
  private readonly building = new Map<string, Promise<BaseEnvironment | null>>();
  private readonly fogs = new Map<string, THREE.Fog>();
  private readonly ambience: AmbienceLibrary;
  /** Called once for each place, right after it is built. */
  onStageBuilt: ((stageId: string) => void) | null = null;
  private film: CompiledFilm | null = null;
  private active: BaseEnvironment | null = null;
  private menuStageId: string | null = null;
  private qualityLow = false;

  constructor(renderer: THREE.WebGLRenderer) {
    this.renderer = renderer;
    this.scene.name = 'l-inventario-della-luna';
    this.ambience = new AmbienceLibrary(renderer);
  }

  /**
   * Prepara solo lo stage del menu (l'Archivio lunare): gli altri atti vengono
   * costruiti in modo progressivo quando servono, con i propri modelli GLB.
   */
  async build(
    film: CompiledFilm,
    onProgress?: (progress: BuildProgress) => void,
  ): Promise<void> {
    this.film = film;
    const menuStage = film.stages.find((stage) => stage.kind === 'archive') ?? film.stages[0];
    if (!menuStage) return;
    await this.ensureStage(menuStage.id, (ratio, label) => {
      onProgress?.({ ratio, label });
    });
    this.activate(menuStage.id, true);
  }

  private stageLabel(stage: CompiledStage): string {
    return environmentLabel(stage.kind);
  }

  /** Costruisce uno stage (caricando prima i suoi modelli) una sola volta. */
  ensureStage(
    stageId: string,
    onProgress?: (ratio: number, label: string) => void,
  ): Promise<BaseEnvironment | null> {
    const existing = this.stages.get(stageId);
    if (existing) return Promise.resolve(existing);
    const inflight = this.building.get(stageId);
    if (inflight) return inflight;
    const film = this.film;
    const stage = film?.stages.find((item) => item.id === stageId);
    if (!film || !stage) return Promise.resolve(null);

    const promise = (async () => {
      const names = ENVIRONMENT_MODELS[stage.kind] ?? [];
      const label = this.stageLabel(stage);
      await preloadModels(
        names,
        (loaded, total) => {
          onProgress?.(total > 0 ? loaded / total : 1, label);
        },
        this.qualityLow,
      );
      // offline, a place whose models never arrived is not built: it can be retried
      const missing = typeof fetch === 'undefined' ? [] : names.filter((name) => !isModelLoaded(name));
      if (missing.length > 0) throw new Error(`Modelli non disponibili: ${missing.join(', ')}`);
      const environment = STAGE_FACTORIES[stage.kind](stage.id);
      environment.group.visible = false;
      this.ambience.prepare(stage.kind);
      environment.applyTimeline(film);
      environment.applyQuality(this.qualityLow);
      this.stages.set(stage.id, environment);
      this.scene.add(environment.group);
      this.onStageBuilt?.(stage.id);
      onProgress?.(1, label);
      return environment;
    })().finally(() => {
      this.building.delete(stageId);
    });

    this.building.set(stageId, promise);
    return promise;
  }

  /** Tutti gli stage di un atto sono pronti? */
  isActReady(actId: string): boolean {
    const film = this.film;
    if (!film) return false;
    const stages = film.stages.filter((stage) => stage.actId === actId);
    return stages.length > 0 && stages.every((stage) => this.stages.has(stage.id));
  }

  /** Carica e costruisce in sequenza tutti gli stage di un atto. */
  async ensureActReady(
    actId: string,
    onProgress?: (ratio: number, label: string) => void,
  ): Promise<boolean> {
    const film = this.film;
    if (!film) return false;
    const stages = film.stages.filter((stage) => stage.actId === actId);
    if (stages.length === 0) return false;
    for (let index = 0; index < stages.length; index += 1) {
      const stage = stages[index];
      await this.ensureStage(stage.id, (ratio, label) => {
        onProgress?.((index + ratio) / stages.length, label);
      });
    }
    return true;
  }

  /** Precaricamento in background (senza bloccare la proiezione). */
  preloadAct(actId: string): void {
    if (this.isActReady(actId)) return;
    void this.ensureActReady(actId).catch(() => undefined);
  }

  activate(stageId: string, force = false): BaseEnvironment | null {
    const next = this.stages.get(stageId);
    if (!next) return null;
    if (this.active === next && !force) return next;

    if (this.active && this.active !== next) {
      this.active.group.visible = false;
    }

    this.active = next;
    next.group.visible = true;

    this.ambience.apply(this.scene, next.kind);
    const fog = next.fog;
    // one Fog per place: a new object makes three.js re-check every material
    let haze = this.fogs.get(stageId);
    if (!haze) {
      haze = new THREE.Fog(fog.color, fog.near, fog.far);
      this.fogs.set(stageId, haze);
    }
    this.scene.fog = haze;
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.setHex(fog.color);
    } else {
      this.scene.background = new THREE.Color(fog.color);
    }
    return next;
  }

  /** Runs `work` as if `stageId` were on screen, then puts the current place back. */
  withStage(stageId: string, work: () => void): void {
    const current = this.active;
    this.activate(stageId);
    try {
      work();
    } finally {
      if (current) this.activate(current.id);
      else if (this.active) {
        this.active.group.visible = false;
        this.active = null;
      }
    }
  }

  enterMenuMode(): BaseEnvironment | null {
    const preferred = [...this.stages.values()].find((stage) => stage.kind === 'archive');
    const fallback = this.stages.values().next().value as BaseEnvironment | undefined;
    const stage = preferred ?? fallback ?? null;
    if (!stage) return null;
    this.menuStageId = stage.id;
    const active = this.activate(this.menuStageId, true);
    if (active) {
      for (const actor of active.actors.values()) actor.root.visible = false;
    }
    return active;
  }

  /** The place behind the menu. */
  get menuStageKey(): string | null {
    const stages = [...this.stages.values()];
    return (stages.find((stage) => stage.kind === 'archive') ?? stages[0])?.id ?? null;
  }

  leaveMenuMode(): void {
    this.menuStageId = null;
  }

  getActiveStage(): BaseEnvironment | null {
    return this.active;
  }

  getStage(stageId: string): BaseEnvironment | null {
    return this.stages.get(stageId) ?? null;
  }

  getMenuStage(): BaseEnvironment | null {
    return this.menuStageId ? this.stages.get(this.menuStageId) ?? null : null;
  }

  get stagesList(): BaseEnvironment[] {
    return [...this.stages.values()];
  }

  update(time: number, playing: boolean): void {
    this.active?.update(time, playing);
  }

  /** Tells the loader which material tier to build, before `build()`. */
  expectQuality(low: boolean): void {
    this.qualityLow = low;
  }

  get isLow(): boolean {
    return this.qualityLow;
  }

  applyQuality(low: boolean): void {
    this.qualityLow = low;
    for (const stage of this.stages.values()) stage.applyQuality(low);
    this.renderer.shadowMap.enabled = !low;
    this.renderer.setPixelRatio(
      low ? 1 : Math.min(window.devicePixelRatio || 1, 1.75),
    );
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
  }

  setRendererSize(width: number, height: number): void {
    this.renderer.setSize(width, height, false);
  }
}
