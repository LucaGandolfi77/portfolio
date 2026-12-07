import type { FighterState } from '../game/types';

export type ItemSpriteKind = 'smash_ball' | 'crate' | 'bomb' | 'heart' | 'energy';

const POSE_INDEX: Record<string, number> = {
  idle0: 0, idle1: 1, run0: 2, run1: 3,
  run2: 4, run3: 5, jump: 6, fall: 7,
  attack0: 8, attack1: 9, attack2: 10, hurt: 11,
  block: 12, dodge: 13, ko: 14, victory: 15
};

/** Preloads and caches Blender-rendered sprite sheets, portraits, stages, and Smash items. */
export class AssetLoader {
  private images = new Map<string, HTMLImageElement>();

  private load(key: string, url: string): HTMLImageElement | null {
    if (typeof Image === 'undefined') return null;
    const existing = this.images.get(key);
    if (existing) return existing;
    const img = new Image();
    img.src = url;
    this.images.set(key, img);
    return img;
  }

  private ready(img: HTMLImageElement | null): img is HTMLImageElement {
    return !!img && img.complete && img.naturalWidth > 0;
  }

  preloadAll(fighterIds: string[], stageIds: string[]) {
    for (const id of fighterIds) {
      this.load(`fighter:${id}`, `./assets/fighters/${id}.png`);
      this.load(`portrait:${id}`, `./assets/portraits/${id}.png`);
    }
    for (const id of stageIds) {
      this.load(`stage:${id}`, `./assets/stages/${id}.png`);
    }
    const items: ItemSpriteKind[] = ['smash_ball', 'crate', 'bomb', 'heart', 'energy'];
    for (const item of items) {
      this.load(`item:${item}`, `./assets/items/${item}.png`);
    }
  }

  getFighterSheet(id: string): HTMLImageElement | null {
    const img = this.load(`fighter:${id}`, `./assets/fighters/${id}.png`);
    return this.ready(img) ? img : null;
  }

  getStageBackdrop(id: string): HTMLImageElement | null {
    const img = this.load(`stage:${id}`, `./assets/stages/${id}.png`);
    return this.ready(img) ? img : null;
  }

  getItemSprite(kind: ItemSpriteKind): HTMLImageElement | null {
    const img = this.load(`item:${kind}`, `./assets/items/${kind}.png`);
    return this.ready(img) ? img : null;
  }

  getPortraitUrl(id: string): string {
    return `./assets/portraits/${id}.png`;
  }

  /** Maps fighter state + animation frame to (col, row) in the 4x4 512x512 Blender sprite sheet. */
  poseCoords(state: FighterState, frame: number): { sx: number; sy: number; sw: number; sh: number } {
    let key = 'idle0';
    if (state === 'idle') key = frame % 2 === 0 ? 'idle0' : 'idle1';
    else if (state === 'run') key = `run${frame % 4}`;
    else if (state === 'jump') key = 'jump';
    else if (state === 'fall') key = 'fall';
    else if (state === 'attack') key = `attack${Math.min(2, frame % 3)}`;
    else if (state === 'hurt') key = 'hurt';
    else if (state === 'block') key = 'block';
    else if (state === 'dodge') key = 'dodge';
    else if (state === 'ko') key = 'ko';
    else if (state === 'victory') key = 'victory';
    else if (state === 'assist') key = 'attack1';

    const idx = POSE_INDEX[key] ?? 0;
    const col = idx % 4;
    const row = Math.floor(idx / 4);
    return { sx: col * 128, sy: row * 128, sw: 128, sh: 128 };
  }
}

export const assetLoader = new AssetLoader();
