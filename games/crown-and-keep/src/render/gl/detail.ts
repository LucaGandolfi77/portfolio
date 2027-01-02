/**
 * Detail textures shared by every model (blender/build_detail.py): twelve materials, each with normals, occlusion, roughness and tone.
 * The models carry no texture coordinates: each face lays the tile along the grain of its material, so the scale is the same everywhere.
 */
import { DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, RedFormat, RepeatWrapping, type Texture, UnsignedByteType } from 'three';
import { globals, plain } from './shading';

const LAYERS = 12;
/** Side of a tile in the file of everything but the normals, which are twice as large. */
const MAPS = 256;

let files: Promise<[Blob, Blob] | null> | null = null;
let wanted = 0;
let held: DataArrayTexture[] = [];
let bytes = 0;

const pixels = async (blob: Blob, width: number, height: number): Promise<Uint8ClampedArray> => {
  const image = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, 0, width, height);
  image.close();
  const { data } = ctx.getImageData(0, 0, width, height);
  canvas.width = canvas.height = 0;
  return data;
};

const finish = (texture: DataArrayTexture, anisotropy: number): DataArrayTexture => {
  texture.type = UnsignedByteType;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.unpackAlignment = 1;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
};

/** Side in pixels of a tile on the card: 512 on high, 256 on medium, 0 leaves the plain colours of the models. */
export async function setDetail(size: number, base = './'): Promise<void> {
  if (size === wanted) return;
  wanted = size;
  if (!size) return release();
  files ??= Promise.all(['detail_normal', 'detail_maps'].map(async (name) => {
    const response = await fetch(`${base}textures/${name}.webp`);
    if (!response.ok) throw new Error(`${response.url}: ${response.status}`);
    return response.blob();
  })).then(([a, b]): [Blob, Blob] => [a!, b!]).catch((error: unknown) => {
    console.warn('[Crown & Keep] detail textures unavailable, using plain colours', error);
    files = null;
    return null;
  });
  const both = await files;
  if (!both || wanted !== size) return;
  const small = Math.min(size, MAPS);
  const [normals, maps] = await Promise.all([pixels(both[0], size * 4, size * 6), pixels(both[1], small * 4, small * 9)]);
  if (wanted !== size) return;
  // x, y of the normal, occlusion, roughness (for leaves: where there is one); then the tone.
  const first = new Uint8Array(LAYERS * size * size * 4);
  const tone = new Uint8Array(LAYERS * small * small);
  const ratio = size / small;
  const at = (x: number, y: number, tile: number, side: number) => ((Math.floor(tile / 4) * side + y) * side * 4 + (tile % 4) * side + x) * 4;
  for (let layer = 0, o = 0; layer < LAYERS; layer++)
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++, o += 4) {
        first[o] = normals[at(x, y, layer, size)]!;
        first[o + 1] = normals[at(x, y, layer + 12, size)]!;
        const mx = (x / ratio) | 0;
        const my = (y / ratio) | 0;
        first[o + 2] = maps[at(mx, my, layer, small)]!;
        first[o + 3] = maps[at(mx, my, layer + 12, small)]!;
      }
  for (let layer = 0, o = 0; layer < LAYERS; layer++) for (let y = 0; y < small; y++) for (let x = 0; x < small; x++) tone[o++] = maps[at(x, y, layer + 24, small)]!;
  release();
  const relief = new DataArrayTexture(first, size, size, LAYERS);
  relief.format = RGBAFormat;
  const shades = new DataArrayTexture(tone, small, small, LAYERS);
  shades.format = RedFormat;
  held = [finish(relief, size > 256 ? 8 : 4), finish(shades, 2)];
  bytes = ((first.length + tone.length) * 4) / 3;
  globals.uRelief.value = held[0] as Texture;
  globals.uShades.value = held[1] as Texture;
  globals.uDetail.value = 1;
}

function release(): void {
  globals.uDetail.value = 0;
  globals.uRelief.value = globals.uShades.value = plain;
  for (const texture of held) texture.dispose();
  held = [];
  bytes = 0;
}

export const detailBytes = (): number => bytes;
