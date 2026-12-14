import { WORLD, NPCS, DISCOVERIES } from '../data/town';
import { forecasts, type Weather } from '../simulation/WeatherSystem';
import { validId } from '../gameplay/InventorySystem';
import type { Language } from '../data/types';

export type Point = { x: number; z: number };
export const kinds = ['npc', 'item', 'poi', 'shop', 'prop'] as const;
export type Entity = Point & {
  id: string;
  kind: (typeof kinds)[number];
  name: string;
  nameEn?: string;
  dialogue?: string;
  dialogueEn?: string;
  route?: Point[];
};
export type Obstacle = Point & { id: string; radius: number };
export type Objective =
  | { type: 'find'; item: string }
  | { type: 'talk'; npc: string }
  | { type: 'photograph'; target: string };
export type Quest = {
  id: string;
  title: string;
  titleEn?: string;
  start: { location: string; time?: string; weather?: Weather };
  objectives: Objective[];
  rewards: { item?: string; unlock?: string };
};
export type Pack = {
  version: 1;
  entities: Entity[];
  collisions: Obstacle[];
  quests: Quest[];
  unlocks: { id: string; text: string; textEn?: string }[];
};
export const emptyPack = (): Pack => ({
  version: 1,
  entities: [],
  collisions: [],
  quests: [],
  unlocks: []
});
export const targetId = (o: Objective) =>
  o.type === 'find' ? o.item : o.type === 'talk' ? o.npc : o.target;
export const nameOf = (e: Entity, lang: Language) => (lang === 'en' && e.nameEn) || e.name;
export const titleOf = (q: Quest, lang: Language) => (lang === 'en' && q.titleEn) || q.title;
export const validTime = (time: string) =>
  typeof time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
export function inWorld(p: Point) {
  return (
    !!p &&
    Number.isFinite(p.x) &&
    Number.isFinite(p.z) &&
    p.x >= WORLD.minX &&
    p.x <= WORLD.maxX &&
    p.z >= WORLD.minZ &&
    p.z <= WORLD.maxZ
  );
}
const text = (v: unknown) => typeof v === 'string' && v.trim().length > 0 && v.length <= 600;
function check(ok: unknown, issue: string): asserts ok {
  if (!ok) throw new Error(issue);
}

export function parsePack(raw: unknown): Pack {
  check(raw && typeof raw === 'object' && !Array.isArray(raw), 'JSON object required');
  const obj = raw as Record<string, unknown>;
  check(obj.version === 1, 'version = 1');
  const p = emptyPack(),
    ids = new Set<string>();
  for (const key of ['entities', 'collisions', 'quests', 'unlocks'] as const) {
    const list = obj[key] === undefined ? [] : obj[key];
    check(Array.isArray(list) && list.length <= 256, key + ' · array (max 256)');
    for (const entry of list) {
      check(
        entry && validId(entry.id) && !ids.has(entry.id),
        key + ' · invalid or duplicate id ' + entry?.id
      );
      ids.add(entry.id);
    }
    Object.assign(p, { [key]: list });
  }
  for (const e of p.entities) {
    check(inWorld(e) && kinds.includes(e.kind) && text(e.name), e.id + ' · kind/name/x/z');
    check(
      !NPCS.some((n) => n.id === e.id) && !DISCOVERIES.some((d) => d.id === e.id),
      e.id + ' · reserved'
    );
    for (const value of [e.nameEn, e.dialogue, e.dialogueEn])
      check(value === undefined || text(value), e.id + ' · text');
    if (e.route !== undefined)
      check(
        e.kind === 'npc' && Array.isArray(e.route) && e.route.length <= 256 && e.route.every(inWorld),
        e.id + ' · route'
      );
  }
  for (const c of p.collisions)
    check(
      inWorld(c) && Number.isFinite(c.radius) && c.radius >= 0.1 && c.radius <= 50,
      c.id + ' · radius 0.1–50'
    );
  for (const u of p.unlocks)
    check(text(u.text) && (u.textEn === undefined || text(u.textEn)), u.id + ' · text');
  const place = (id: string) =>
    DISCOVERIES.some((d) => !d.interior && d.id === id) || p.entities.some((e) => e.id === id);
  for (const q of p.quests) {
    check(text(q.title) && (q.titleEn === undefined || text(q.titleEn)), q.id + ' · title');
    check(q.start && validId(q.start.location) && place(q.start.location), q.id + ' · start.location');
    check(q.start.time === undefined || validTime(q.start.time), q.id + ' · HH:MM');
    check(q.start.weather === undefined || forecasts.includes(q.start.weather), q.id + ' · weather');
    check(
      Array.isArray(q.objectives) && q.objectives.length > 0 && q.objectives.length <= 64,
      q.id + ' · objectives'
    );
    for (const [i, o] of q.objectives.entries()) {
      check(o && ['find', 'talk', 'photograph'].includes(o.type), q.id + ' · type ' + (i + 1));
      const id = targetId(o),
        e = p.entities.find((x) => x.id === id);
      check(
        validId(id) &&
          (o.type === 'find'
            ? e?.kind === 'item'
            : o.type === 'talk'
              ? e?.kind === 'npc' || e?.kind === 'shop' || NPCS.some((n) => n.id === id)
              : place(id)),
        q.id + ' · ' + o.type + ' → ' + String(id)
      );
    }
    check(
      q.rewards &&
        typeof q.rewards === 'object' &&
        !Array.isArray(q.rewards) &&
        [q.rewards.item, q.rewards.unlock].every((v) => v === undefined || validId(v)),
      q.id + ' · rewards'
    );
  }
  return p;
}

export function combine(files: unknown[]) {
  const all = emptyPack();
  for (const file of files) {
    const part = parseShape(file);
    for (const key of ['entities', 'collisions', 'quests', 'unlocks'] as const) {
      const list = part[key] ?? [];
      check(Array.isArray(list) && list.length <= 256, key);
      (all[key] as unknown[]).push(...list);
    }
  }
  return parsePack(all);
}
function parseShape(file: unknown): Partial<Pack> {
  check(file && typeof file === 'object', 'JSON');
  if ('objectives' in file) return { quests: [file as Quest] };
  check('version' in file && file.version === 1, 'version = 1');
  return file as Partial<Pack>;
}

// Extract just the new records for additive publication alongside the existing files.
export function additions(base: Pack, draft: Pack) {
  const extra = emptyPack();
  for (const key of ['entities', 'collisions', 'quests', 'unlocks'] as const) {
    const original = new Map(base[key].map((e) => [e.id, e]));
    for (const entry of draft[key]) {
      if (!original.has(entry.id)) (extra[key] as unknown[]).push(entry);
    }
  }
  combine([base, extra]);
  return extra;
}

export const bundled = combine(
  Object.values(import.meta.glob('./{quests,packs}/*.json', { eager: true, import: 'default' }))
);
