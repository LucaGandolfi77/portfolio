import { readFileSync, readdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import CLIP_TIMES from '../src/core/clipTimes.json';
import { Pack, type FolkHeader, type PropHeader, type UnitHeader } from '../src/render/gl/pack';

const open = <H>(name: string): Pack<H> => {
  const raw = gunzipSync(readFileSync(`public/models/${name}.ckp`));
  return Pack.parse<H>(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer);
};

/** Every mesh of the packs, unpacked as the game does. */
function check(pack: Pack<unknown>, lods: Parameters<Pack<unknown>['geometry']>[0][]): void {
  for (const lod of lods) {
    const geometry = pack.geometry(lod);
    const position = geometry.getAttribute('position');
    const normal = geometry.getAttribute('aNor').array as Int8Array;
    expect(position.count).toBe(lod.n);
    expect(geometry.getIndex()!.count).toBe(lod.tris * 3);
    expect(Math.max(...(geometry.getIndex()!.array as Uint16Array))).toBeLessThan(lod.n);
    for (let i = 0; i < normal.length; i += 4) {
      const length = Math.hypot(normal[i]!, normal[i + 1]!, normal[i + 2]!);
      if (length < 120 || length > 134) throw new Error(`normal of length ${length}`);
      const surface = normal[i + 3]!;
      if (surface < 0 || (surface & 15) > 12 || surface >> 4 > 2) throw new Error(`surface ${surface}`);
      const material = (position.array as Int16Array)[i + 3]!;
      if (material < 0 || material > 7) throw new Error(`material ${material}`);
    }
  }
}

describe('model packs', () => {
  it('unpack into sound meshes', () => {
    const units = open<UnitHeader>('units');
    for (const unit of Object.values(units.header.units)) check(units, unit.lods);
    const props = open<PropHeader>('props');
    for (const prop of Object.values(props.header.props)) check(props, prop.lods);
    for (const file of readdirSync('public/models').filter((name) => name.startsWith('folk_'))) {
      const folk = open<FolkHeader>(file.replace('.ckp', ''));
      check(folk, [...folk.header.monument.lods, ...(folk.header.kit?.lods ?? [])]);
    }
  });

  it('strike when the rules say', () => {
    const { rigs } = open<UnitHeader>('units').header;
    for (const [rig, clips] of Object.entries(CLIP_TIMES as Record<string, Record<string, { dur: number; hit?: number; stride?: number }>>))
      for (const [name, { dur, hit, stride }] of Object.entries(clips)) expect(rigs[rig]!.clips[name]).toMatchObject({ dur, ...(hit !== undefined && { hit }), ...(stride !== undefined && { stride }) });
  });
});
