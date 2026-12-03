/**
 * Loader for the Blender-rendered overworld tile atlas.
 *
 * Ground and wall tiles are 16x16; exit arches are 16x22. The renderer falls
 * back to the original procedural tiles until the atlas is ready.
 */
type FrameRect = [number, number, number, number];

const cache = new Map<string, HTMLCanvasElement>();
let atlas: HTMLImageElement | null = null;
let frames: Record<string, FrameRect> | null = null;

export function preloadTiles(): void {
  const img = new Image();
  img.decoding = 'async';
  img.onload = () => { atlas = img; };
  img.src = new URL('./art/tiles/atlas.png', document.baseURI).href;

  fetch(new URL('./art/tiles/atlas.json', document.baseURI).href)
    .then((res) => (res.ok ? res.json() : null))
    .then((data: { frames?: Record<string, FrameRect> } | null) => {
      if (data?.frames) frames = data.frames;
    })
    .catch(() => { /* procedural fallback stays active */ });
}

function tileFrame(key: string): HTMLCanvasElement | null {
  if (!atlas || !frames) return null;
  const cached = cache.get(key);
  if (cached) return cached;
  const rect = frames[key];
  if (!rect) return null;
  const [x, y, w, h] = rect;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  g.drawImage(atlas, x, y, w, h, 0, 0, w, h);
  cache.set(key, c);
  return c;
}

export function groundTile(areaId: string, variant: number): HTMLCanvasElement | null {
  return tileFrame(`ground/${areaId}/${variant % 4}`);
}

export function wallTile(areaId: string, variant: number): HTMLCanvasElement | null {
  return tileFrame(`wall/${areaId}/${variant % 2}`);
}

export function doorTile(areaId: string): HTMLCanvasElement | null {
  return tileFrame(`door/${areaId}`);
}

export function npcSprite(areaId: string): HTMLCanvasElement | null {
  return tileFrame(`npc/${areaId}`);
}
