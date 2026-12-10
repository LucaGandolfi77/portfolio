import type { AttackKind, FighterState } from '../game/types';

export type ItemSpriteKind = 'smash_ball' | 'crate' | 'bomb' | 'heart' | 'energy';

const POSE_INDEX: Record<string, number> = {
  idle0: 0, idle1: 1, run0: 2, run1: 3, run2: 4,
  run3: 5, jump: 6, fall: 7, light1: 8, light2: 9,
  light3: 10, heavy: 11, aerial: 12, special: 13, hurt: 14,
  block: 15, dodge: 16, ko: 17, victory0: 18, victory1: 19
};

export const ITEM_FRAMES: Record<ItemSpriteKind, number> = {
  smash_ball: 6,
  crate: 1,
  bomb: 6,
  heart: 6,
  energy: 6
};

/** Preloads and caches cel-shaded Blender sprite sheets, portraits, parallax stages, 3D platforms, and animated items. */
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
      this.load(`stage_sky:${id}`, `./assets/stages/${id}_sky.png`);
      this.load(`stage_mid:${id}`, `./assets/stages/${id}_mid.png`);
      this.load(`stage_plat:${id}`, `./assets/stages/${id}_platform.png`);
      this.load(`stage:${id}`, `./assets/stages/${id}.png`);
    }
    const items: ItemSpriteKind[] = ['smash_ball', 'crate', 'bomb', 'heart', 'energy'];
    for (const item of items) {
      this.load(`item_strip:${item}`, `./assets/items/${item}_strip.png`);
      this.load(`item:${item}`, `./assets/items/${item}.png`);
    }
  }

  getFighterSheet(id: string): HTMLImageElement | null {
    const img = this.load(`fighter:${id}`, `./assets/fighters/${id}.png`);
    return this.ready(img) ? img : null;
  }

  getStageSky(id: string): HTMLImageElement | null {
    const img = this.load(`stage_sky:${id}`, `./assets/stages/${id}_sky.png`);
    return this.ready(img) ? img : null;
  }

  getStageMid(id: string): HTMLImageElement | null {
    const img = this.load(`stage_mid:${id}`, `./assets/stages/${id}_mid.png`);
    return this.ready(img) ? img : null;
  }

  getStagePlatform(id: string): HTMLImageElement | null {
    const img = this.load(`stage_plat:${id}`, `./assets/stages/${id}_platform.png`);
    return this.ready(img) ? img : null;
  }

  getStageBackdrop(id: string): HTMLImageElement | null {
    const img = this.load(`stage:${id}`, `./assets/stages/${id}.png`);
    return this.ready(img) ? img : null;
  }

  getItemStrip(kind: ItemSpriteKind): HTMLImageElement | null {
    const img = this.load(`item_strip:${kind}`, `./assets/items/${kind}_strip.png`);
    return this.ready(img) ? img : null;
  }

  getItemSprite(kind: ItemSpriteKind): HTMLImageElement | null {
    const img = this.load(`item:${kind}`, `./assets/items/${kind}.png`);
    return this.ready(img) ? img : null;
  }

  getPortraitUrl(id: string): string {
    return `./assets/portraits/${id}.png`;
  }

  /** Maps fighter state + attack kind + frame to (sx, sy, sw, sh) in the 5x4 640x512 Blender sheet. */
  poseCoords(state: FighterState, frame: number, attackKind?: AttackKind, onGround = true): { sx: number; sy: number; sw: number; sh: number } {
    let key = 'idle0';
    if (state === 'idle') key = frame % 2 === 0 ? 'idle0' : 'idle1';
    else if (state === 'run') key = `run${frame % 4}`;
    else if (state === 'jump') key = 'jump';
    else if (state === 'fall') key = 'fall';
    else if (state === 'attack') {
      if (!onGround && attackKind !== 'special') key = 'aerial';
      else if (attackKind === 'light2') key = 'light2';
      else if (attackKind === 'light3') key = 'light3';
      else if (attackKind === 'heavy') key = 'heavy';
      else if (attackKind === 'special') key = 'special';
      else key = 'light1';
    } else if (state === 'hurt') key = 'hurt';
    else if (state === 'block') key = 'block';
    else if (state === 'dodge') key = 'dodge';
    else if (state === 'ko') key = 'ko';
    else if (state === 'victory') key = frame % 2 === 0 ? 'victory0' : 'victory1';
    else if (state === 'assist') key = 'heavy';

    const idx = POSE_INDEX[key] ?? 0;
    const col = idx % 5;
    const row = Math.floor(idx / 5);
    return { sx: col * 128, sy: row * 128, sw: 128, sh: 128 };
  }
}

export const assetLoader = new AssetLoader();
