/**
 * Art loader for the Blender-rendered backdrops and key art.
 *
 * Images are plain <img> elements: the renderer can draw them with
 * `ctx.drawImage` as soon as they are complete. Everything degrades to the
 * original procedural art while an image is loading or if it is missing.
 */

const images = new Map<string, HTMLImageElement>();

function load(path: string): HTMLImageElement | null {
  let img = images.get(path);
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    img.src = new URL(`./art/${path}`, document.baseURI).href;
    images.set(path, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function areaBackdrop(areaId: string): HTMLImageElement | null {
  return load(`areas/${areaId}.webp`);
}

export function titleArt(): string {
  return new URL('./art/ui/title.webp', document.baseURI).href;
}

export function preloadArt(areaIds: string[]): void {
  for (const id of areaIds) areaBackdrop(id);
  void load('ui/title.webp');
}

/**
 * Progressive warm-up: decode the remaining backdrops one at a time while the
 * player is in menus, then draw each once off-screen so the first battle in a
 * new area never stalls on image decode or GPU upload.
 */
const whenIdle = (cb: () => void) => {
  const ric = (globalThis as unknown as { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => void }).requestIdleCallback;
  if (ric) ric(cb, { timeout: 800 }); else setTimeout(cb, 120);
};

/** Fetch and decode area backdrops in idle time, so entering an area never stalls a frame. */
export async function warmUpArt(areaIds: string[], idle: (cb: () => void) => void = whenIdle): Promise<void> {
  const scratch = document.createElement('canvas');
  scratch.width = 8; scratch.height = 8;
  const g = scratch.getContext('2d');
  for (const id of areaIds) {
    await new Promise<void>((r) => idle(r));
    areaBackdrop(id);
    const img = images.get(`areas/${id}.webp`);
    if (!img) continue;
    try { await img.decode(); g?.drawImage(img, 0, 0, 8, 8); } catch { /* missing art: procedural fallback */ }
  }
}
