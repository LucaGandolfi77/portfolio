import * as THREE from 'three';
import { GraphicsPreset } from '../types';

/** Shared maps baked by blender/generate_alpine_assets.py (one file, many models). */
const TEXTURES = {
  snow_detail: { srgb: false, repeat: true },
  rock_detail: { srgb: false, repeat: true },
  mountain_relief: { srgb: false, repeat: true },
  pine_albedo: { srgb: true, repeat: false },
  pine_relief: { srgb: false, repeat: false },
  rock_albedo: { srgb: true, repeat: false },
  rock_normal: { srgb: false, repeat: false },
  rock_orm: { srgb: false, repeat: false },
  trim_albedo: { srgb: true, repeat: true },
  trim_normal: { srgb: false, repeat: true },
  trim_orm: { srgb: false, repeat: true },
  rider_albedo: { srgb: true, repeat: false },
  rider_normal: { srgb: false, repeat: false },
  rider_orm: { srgb: false, repeat: false },
  rider_mask: { srgb: false, repeat: false }
} as const;

export type TextureName = keyof typeof TEXTURES;

/** Share of the authored resolution uploaded to the GPU: memory drops with its square. */
const TIER_SCALE: Record<GraphicsPreset, number> = { low: 0.25, medium: 0.5, high: 1 };
/** Surfaces right under the camera keep more detail on phones. */
const KEEP_SHARP = new Set<TextureName>(['snow_detail', 'rider_albedo', 'rider_normal', 'trim_albedo']);

async function decode(url: string, scale: number): Promise<TexImageSource & { width: number; height: number }> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  const blob = await res.blob();
  // Data maps must reach the GPU untouched: no premultiplied alpha, no colour conversion.
  const raw: ImageBitmapOptions = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
  const full = await createImageBitmap(blob, raw);
  if (scale >= 1) return full;
  const w = Math.max(64, Math.round(full.width * scale));
  const h = Math.max(64, Math.round(full.height * scale));
  const small = await createImageBitmap(full, { ...raw, resizeWidth: w, resizeHeight: h, resizeQuality: 'high' });
  full.close();
  return small;
}

/**
 * Loads each map once and shares it between materials. The graphics preset decides
 * the uploaded size; changing it swaps the pixels in place.
 */
export class TextureLibrary {
  private readonly cache = new Map<TextureName, THREE.Texture>();
  private readonly pending = new Map<TextureName, Promise<THREE.Texture>>();
  private tier: GraphicsPreset;
  public maxAnisotropy = 1;

  constructor(tier: GraphicsPreset) {
    this.tier = tier;
  }

  private scaleFor(name: TextureName): number {
    const s = TIER_SCALE[this.tier];
    return KEEP_SHARP.has(name) ? Math.min(1, s * 2) : s;
  }

  public load(name: TextureName): Promise<THREE.Texture> {
    let job = this.pending.get(name);
    if (!job) {
      job = decode(`./textures/${name}.webp`, this.scaleFor(name)).then((image) => {
        const def = TEXTURES[name];
        const tex = new THREE.Texture(image as unknown as HTMLImageElement);
        tex.name = name;
        tex.flipY = false;
        tex.colorSpace = def.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        tex.wrapS = tex.wrapT = def.repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
        tex.generateMipmaps = true;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.anisotropy = Math.min(this.maxAnisotropy, this.tier === 'high' ? 8 : this.tier === 'medium' ? 4 : 1);
        tex.needsUpdate = true;
        this.cache.set(name, tex);
        return tex;
      });
      this.pending.set(name, job);
    }
    return job;
  }

  public async loadAll<T extends TextureName>(names: readonly T[]): Promise<Record<T, THREE.Texture>> {
    const list = await Promise.all(names.map((n) => this.load(n)));
    return Object.fromEntries(names.map((n, i) => [n, list[i]!])) as Record<T, THREE.Texture>;
  }

  /** Re-upload every loaded map at the size of the new preset. */
  public async setTier(tier: GraphicsPreset): Promise<void> {
    if (tier === this.tier) return;
    this.tier = tier;
    await Promise.allSettled(
      [...this.cache].map(async ([name, tex]) => {
        const image = await decode(`./textures/${name}.webp`, this.scaleFor(name));
        if (this.tier !== tier) return;
        tex.dispose();
        tex.image = image;
        tex.needsUpdate = true;
      })
    );
  }
}
