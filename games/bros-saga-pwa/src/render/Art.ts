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
