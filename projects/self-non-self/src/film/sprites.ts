/**
 * Blender-rendered cell sprites, used as foreground bokeh and as the poster's
 * secondary anatomy. They are deliberately few and small: the live Canvas
 * drawing still owns the characters.
 */
export type SpriteId =
  | 'cell_hero'
  | 'cell_wounded'
  | 'erythrocyte'
  | 'bacterium'
  | 'tcell'
  | 'antibody'
  | 'platelet';

export const SPRITES: Record<SpriteId, string> = {
  cell_hero: 'sprites/cell_hero.webp',
  cell_wounded: 'sprites/cell_wounded.webp',
  erythrocyte: 'sprites/erythrocyte.webp',
  bacterium: 'sprites/bacterium.webp',
  tcell: 'sprites/tcell.webp',
  antibody: 'sprites/antibody.webp',
  platelet: 'sprites/platelet.webp',
};

const images = new Map<SpriteId, HTMLImageElement>();

function urlFor(file: string): string {
  return new URL(file, document.baseURI).href;
}

export function preloadSprites(): Promise<void> {
  if (typeof Image === 'undefined') return Promise.resolve();
  const loads = (Object.keys(SPRITES) as SpriteId[]).map(
    (id) =>
      new Promise<void>((resolve) => {
        const existing = images.get(id);
        if (existing?.complete && existing.naturalWidth > 0) {
          resolve();
          return;
        }
        const image = new Image();
        image.decoding = 'async';
        image.onload = () => resolve();
        image.onerror = () => resolve();
        image.src = urlFor(SPRITES[id]);
        images.set(id, image);
      }),
  );
  return Promise.all(loads).then(() => undefined);
}

export function spriteReady(id: SpriteId): boolean {
  const image = images.get(id);
  return Boolean(image?.complete && image.naturalWidth > 0);
}

export interface SpriteOptions {
  x: number;
  y: number;
  size: number;
  rotation?: number;
  alpha?: number;
  composite?: GlobalCompositeOperation;
  flip?: boolean;
  squash?: number;
}

export function drawSprite(
  ctx: CanvasRenderingContext2D,
  id: SpriteId,
  options: SpriteOptions,
): boolean {
  const image = images.get(id);
  if (!image || !image.complete || image.naturalWidth === 0) return false;
  const {
    x,
    y,
    size,
    rotation = 0,
    alpha = 1,
    composite = 'source-over',
    flip = false,
    squash = 1,
  } = options;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  if (flip) ctx.scale(-1, 1);
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.globalCompositeOperation = composite;
  ctx.drawImage(image, -size / 2, (-size * squash) / 2, size, size * squash);
  ctx.restore();
  return true;
}
