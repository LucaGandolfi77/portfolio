import type { BroDef, EnemyDef } from '../game/types';

const cache = new Map<string, HTMLCanvasElement>();

type FrameRect = [number, number, number, number];

let atlas: HTMLImageElement | null = null;
let atlasFrames: Record<string, FrameRect> | null = null;
const atlasCache = new Map<string, HTMLCanvasElement>();

/**
 * Load the Blender-rendered sprite atlas. Until both the PNG and the JSON
 * frame table are ready, the original procedural sprites are used.
 */
/** Atlas pixels per logical game pixel (the Blender atlas is rendered at 3x). */
export let atlasScale = 1;

export function preloadSprites(): void {
  const img = new Image();
  img.decoding = 'async';
  img.onload = () => { void img.decode?.().catch(() => undefined).then(() => { atlas = img; }); };
  img.src = new URL('./art/sprites/atlas.webp', document.baseURI).href;

  fetch(new URL('./art/sprites/atlas.json', document.baseURI).href)
    .then((res) => (res.ok ? res.json() : null))
    .then((data: { frames?: Record<string, FrameRect>; scale?: number } | null) => {
      if (data?.frames) { atlasFrames = data.frames; atlasScale = data.scale ?? 1; }
    })
    .catch(() => { /* procedural fallback stays active */ });
}

function atlasSprite(key: string): HTMLCanvasElement | null {
  if (!atlas || !atlasFrames) return null;
  const cached = atlasCache.get(key);
  if (cached) return cached;
  const rect = atlasFrames[key];
  if (!rect) return null;
  const [x, y, w, h] = rect;
  const c = canvas(w, h);
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  g.drawImage(atlas, x, y, w, h, 0, 0, w, h);
  atlasCache.set(key, c);
  return c;
}

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const clamp = (v: number) => Math.max(0, Math.min(255, v));
  return `rgb(${clamp((n >> 16) + amount)},${clamp(((n >> 8) & 255) + amount)},${clamp((n & 255) + amount)})`;
}

/** GBA-like sprite with 4-frame walk, shaded volumes and readable silhouette. */
export function broSprite(def: BroDef, frame: number, action = false, pose?: 'hurt' | 'cheer' | 'idle'): HTMLCanvasElement {
  const f = frame % 4;
  const rendered = (pose && atlasSprite(`bro/${def.id}/${pose}`)) || atlasSprite(`bro/${def.id}/${action ? 'action' : f}`);
  if (rendered) return rendered;
  const key = `b:${def.id}:${f}:${action}`;
  const found = cache.get(key);
  if (found) return found;
  const c = canvas(20, 28);
  const g = c.getContext('2d')!;
  const col = def.colors;
  const r = (x: number, y: number, w: number, h: number, color: string) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
  const outline = '#161a28';
  const eye = col.eye;

  const bob = f === 1 || f === 3 ? 1 : 0;
  const legA = f === 1 ? 1 : f === 2 ? 0 : f === 3 ? -1 : 0;
  const legB = -legA;

  // shadow
  g.fillStyle = 'rgba(10,14,24,.28)';
  g.fillRect(3, 26, 14, 2);

  if (def.id === 'nib') {
    // Round forge-mouse, spring tail and oversized hammer mitt.
    r(15, 20 + bob, 2, 2, col.fur);
    r(17, 18 + bob, 2, 2, col.accent);
    r(16, 16 + bob, 2, 2, col.metal);
    // legs + feet
    r(5 + legA, 21 + bob, 4, 5, outline);
    r(6 + legA, 22 + bob, 2, 3, col.fur);
    r(5 + legA, 25 + bob, 4, 1, shade(col.cloth, -20));
    r(11 + legB, 21 + bob, 4, 5, outline);
    r(12 + legB, 22 + bob, 2, 3, col.fur);
    r(11 + legB, 25 + bob, 4, 1, shade(col.cloth, -20));
    // round vest body with belly patch
    r(4, 12 + bob, 12, 10, outline);
    r(5, 13 + bob, 10, 8, col.cloth);
    r(7, 15 + bob, 6, 5, col.belly);
    r(8, 13 + bob, 4, 2, shade(col.cloth, 24));
    // ember scarf
    r(5, 11 + bob, 9, 2, col.accent);
    r(13, 12 + bob, 2, 3, shade(col.accent, -28));
    // left paw
    r(2, 15 + bob, 3, 5, outline);
    r(3, 16 + bob, 2, 3, col.fur);
    // right forge gauntlet
    if (action) {
      r(14, 10 + bob, 5, 6, outline);
      r(15, 11 + bob, 3, 4, col.metal);
      r(16, 9 + bob, 2, 2, shade(col.metal, 35));
    } else {
      r(15, 14 + bob, 4, 5, outline);
      r(15, 15 + bob, 3, 3, col.metal);
    }
    // head with big ears
    r(6, 5 + bob, 8, 7, outline);
    r(7, 6 + bob, 6, 5, col.fur);
    r(8, 9 + bob, 4, 2, col.belly);
    r(4, 1 + bob, 4, 5, outline);
    r(5, 2 + bob, 2, 3, col.fur);
    r(5, 4 + bob, 1, 1, col.accent);
    r(12, 1 + bob, 4, 5, outline);
    r(13, 2 + bob, 2, 3, col.fur);
    r(14, 4 + bob, 1, 1, col.accent);
    // brass goggles on forehead
    r(7, 5 + bob, 6, 2, col.metal);
    r(8, 5 + bob, 1, 1, '#232334');
    r(11, 5 + bob, 1, 1, '#232334');
    // eyes and snout
    r(8, 8 + bob, 2, 2, eye);
    r(11, 8 + bob, 2, 2, eye);
    r(9, 10 + bob, 2, 1, action ? '#8a3028' : shade(col.fur, -24));
  } else {
    // Tall storm-rat with long ears, monocle, striped scarf and coil pack.
    r(16, 20 + bob, 2, 2, col.metal);
    r(17, 18 + bob, 2, 2, col.accent);
    r(15, 16 + bob, 2, 2, col.metal);
    // coil backpack peeking behind the left shoulder
    r(2, 12 + bob, 3, 5, outline);
    r(3, 13 + bob, 1, 3, col.metal);
    r(2, 13 + bob, 1, 1, col.accent);
    // legs
    r(6 + legA, 21 + bob, 3, 5, outline);
    r(7 + legA, 22 + bob, 1, 3, col.cloth);
    r(6 + legA, 25 + bob, 3, 1, shade(col.cloth, -28));
    r(11 + legB, 21 + bob, 3, 5, outline);
    r(12 + legB, 22 + bob, 1, 3, col.cloth);
    r(11 + legB, 25 + bob, 3, 1, shade(col.cloth, -28));
    // long teal coat
    r(5, 12 + bob, 10, 10, outline);
    r(6, 13 + bob, 8, 8, col.cloth);
    r(7, 14 + bob, 6, 2, shade(col.cloth, 24));
    r(9, 16 + bob, 2, 5, col.belly);
    r(10, 17 + bob, 1, 1, col.metal);
    // arms: paw and magnetic glove
    r(3, 15 + bob, 3, 4, outline);
    r(4, 16 + bob, 2, 2, col.fur);
    r(15, 14 + bob, 4, 5, outline);
    r(15, 15 + bob, 3, 3, col.metal);
    if (action) {
      r(15, 10 + bob, 4, 5, outline);
      r(16, 11 + bob, 2, 3, col.metal);
      r(16, 9 + bob, 2, 2, col.accent);
    }
    // striped scarf
    r(5, 11 + bob, 10, 2, col.accent);
    r(6, 11 + bob, 2, 2, shade(col.cloth, 18));
    r(11, 11 + bob, 2, 2, shade(col.cloth, 18));
    r(14, 12 + bob, 2, 4, col.accent);
    r(14, 14 + bob, 2, 1, shade(col.cloth, 18));
    // head and long ears
    r(6, 5 + bob, 8, 7, outline);
    r(7, 6 + bob, 6, 5, col.fur);
    r(8, 9 + bob, 4, 2, col.belly);
    r(4, 0 + bob, 3, 7, outline);
    r(5, 1 + bob, 1, 5, col.fur);
    r(5, 3 + bob, 1, 2, col.accent);
    r(12, 0 + bob, 3, 7, outline);
    r(13, 1 + bob, 1, 5, col.fur);
    r(13, 3 + bob, 1, 2, col.accent);
    // monocle on the right eye
    r(11, 7 + bob, 3, 3, col.metal);
    r(12, 8 + bob, 1, 1, eye);
    r(8, 8 + bob, 2, 2, eye);
    r(9, 10 + bob, 3, 1, action ? '#2e7a88' : shade(col.fur, -24));
  }

  cache.set(key, c);
  return c;
}

/** Distinct silhouettes per enemy family, including crowned bosses. */
export function enemySprite(def: EnemyDef, frame = 0): HTMLCanvasElement {
  const f = frame % 2;
  const rendered = atlasSprite(`enemy/${def.id}/${f}`);
  if (rendered) return rendered;
  const key = `e:${def.id}:${f}`;
  const found = cache.get(key);
  if (found) return found;
  const c = canvas(32, 28);
  const g = c.getContext('2d')!;
  const body = def.colors.body;
  const accent = def.colors.accent;
  const r = (x: number, y: number, w: number, h: number, color: string) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
  const bob = f;
  const outline = '#14121c';

  g.fillStyle = 'rgba(8,10,18,.3)';
  g.fillRect(6, 26, 20, 2);

  // common body
  r(8, 12 + bob, 16, 11, outline);
  r(9, 13 + bob, 14, 9, body);
  r(9, 13 + bob, 14, 3, shade(body, 24));
  r(9, 19 + bob, 14, 3, shade(body, -22));
  // legs
  r(10, 22 + bob, 4, 4, shade(body, -28));
  r(18, 22 + bob, 4, 4, shade(body, -28));
  // eyes
  r(12, 16 + bob, 3, 3, accent);
  r(19, 16 + bob, 3, 3, accent);
  r(13, 17 + bob, 1, 1, def.colors.eye);
  r(20, 17 + bob, 1, 1, def.colors.eye);

  switch (def.id) {
    case 'grubbo':
      r(11, 10 + bob, 10, 3, shade(body, 18));
      r(6, 15 + bob, 3, 5, body); r(23, 15 + bob, 3, 5, body);
      break;
    case 'snapper':
      r(9, 20 + bob, 14, 4, outline);
      r(11, 21 + bob, 2, 2, accent); r(16, 21 + bob, 2, 2, accent); r(21, 21 + bob, 2, 2, accent);
      r(7, 11 + bob, 18, 3, shade(body, 20));
      break;
    case 'flitta':
    case 'skyfin':
      r(4, 12 + bob, 6, 8, shade(accent, -20));
      r(22, 12 + bob, 6, 8, shade(accent, -20));
      r(14, 8 + bob, 4, 4, accent);
      break;
    case 'shroom':
    case 'mimicap':
      r(6, 8 + bob, 20, 6, outline);
      r(7, 9 + bob, 18, 4, accent);
      r(12, 10 + bob, 3, 3, shade(body, -30)); r(19, 10 + bob, 3, 3, shade(body, -30));
      break;
    case 'pebble':
    case 'ashgolem':
      r(7, 9 + bob, 18, 6, shade(body, 18));
      r(10, 6 + bob, 4, 4, body); r(19, 6 + bob, 4, 4, body);
      break;
    case 'emberling':
    case 'voidmoth':
      r(14, 6 + bob, 4, 6, accent);
      r(11, 8 + bob, 3, 5, shade(accent, -20)); r(18, 8 + bob, 3, 5, shade(accent, -20));
      break;
    case 'crystalbug':
    case 'iceling':
    case 'tidewraith':
      r(10, 8 + bob, 12, 5, shade(accent, -10));
      r(13, 9 + bob, 2, 3, '#ffffff'); r(19, 9 + bob, 2, 3, '#ffffff');
      break;
  }

  if (def.boss) {
    // crown, horns and gold trim
    r(9, 6 + bob, 14, 3, accent);
    r(10, 3 + bob, 3, 4, accent);
    r(15, 2 + bob, 3, 5, accent);
    r(20, 3 + bob, 3, 4, accent);
    r(9, 20 + bob, 14, 2, accent);
    r(5, 14 + bob, 3, 7, shade(body, -18));
    r(24, 14 + bob, 3, 7, shade(body, -18));
  }

  cache.set(key, c);
  return c;
}

export function chestSprite(open: boolean): HTMLCanvasElement {
  const rendered = atlasSprite(`chest/${open ? 1 : 0}`);
  if (rendered) return rendered;
  const key = `c:${open}`;
  const found = cache.get(key);
  if (found) return found;
  const c = canvas(18, 16);
  const g = c.getContext('2d')!;
  g.fillStyle = '#6a3f22'; g.fillRect(1, 5, 16, 10);
  g.fillStyle = '#a87034'; g.fillRect(2, 6, 14, 8);
  g.fillStyle = open ? '#2a2018' : '#c89048'; g.fillRect(1, open ? 1 : 3, 16, 5);
  g.fillStyle = '#f4c542'; g.fillRect(8, open ? 3 : 8, 3, 5);
  g.fillStyle = '#ffe6a0'; g.fillRect(8, open ? 3 : 8, 1, 4);
  cache.set(key, c);
  return c;
}
