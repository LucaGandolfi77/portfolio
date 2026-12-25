/** What is kept on this device. Old saves (afterdusk.v1.*) are read, never written or removed. */
import type { Mode, Lang } from './sim/types';
import type { Run } from './sim/world';

export interface Settings {
  lang: Lang; mode: Mode; quality: 'auto' | 'low' | 'medium' | 'high'; gamma: number; sens: number; invert: boolean; left: boolean; size: number; subs: 'm' | 'l' | 'xl';
  master: number; music: number; voice: number; softSounds: boolean; shake: number; warp: number; flash: boolean; grain: number; haptics: boolean; hints: boolean; captions: boolean; holdToggle: boolean; fps: boolean;
}
export interface Night { tags: string[]; honest: boolean; believed: string[]; flags: string[] }
export interface Save { v: 2; settings: Settings; nights: Record<string, Night>; run: Run | null; endings: string[]; ready: boolean; told: boolean }
export interface Box { getItem(k: string): string | null; setItem(k: string, v: string): void }
export const KEY = 'afterdusk.v2';
const OLD = ['afterdusk.v1.save.slot1', 'afterdusk.v1.save.slot2', 'afterdusk.v1.save.slot3'];
export const defaults = (lang: Lang = 'en'): Settings => ({ lang, mode: 'normal', quality: 'auto', gamma: 1, sens: 1, invert: false, left: false, size: 1, subs: 'm', master: .9, music: .7, voice: 1, softSounds: false, shake: 1, warp: 1, flash: true, grain: 1, haptics: true, hints: true, captions: false, holdToggle: false, fps: false });
const read = (b: Box, k: string): unknown => { try { const r = b.getItem(k); return r ? JSON.parse(r) : null; } catch { return null; } };
const num = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d);

export function hasOldSaves(b: Box): boolean { try { return OLD.some((k) => !!b.getItem(k)); } catch { return false; } }
export function load(b: Box, locale = 'en'): Save {
  let lang: Lang = locale.toLowerCase().startsWith('it') ? 'it' : 'en'; try { const l = b.getItem('afterdusk.v1.lang'); if (l === 'it' || l === 'en') lang = l; } catch { /* storage closed */ }
  const s: Save = { v: 2, settings: defaults(lang), nights: {}, run: null, endings: [], ready: false, told: false }; const raw = read(b, KEY) as Partial<Save> | null;
  if (raw && raw.v === 2) {
    const d = s.settings, q = (raw.settings ?? {}) as Partial<Settings>; for (const k of Object.keys(d) as (keyof Settings)[]) if (typeof q[k] === typeof d[k]) (d as unknown as Record<string, unknown>)[k] = q[k];
    if (raw.nights && typeof raw.nights === 'object') for (const [k, n] of Object.entries(raw.nights)) if (/^[1-5]$/.test(k) && n) s.nights[k] = { tags: arr(n.tags), honest: !!n.honest, believed: arr(n.believed), flags: arr(n.flags) };
    const r = raw.run; if (r && num(r.night, 1, 5, 0)) s.run = { night: Math.round(r.night), beat: Math.max(0, Math.round(num(r.beat, 0, 40, 0))), flags: arr(r.flags), tags: arr(r.tags), honest: (Array.isArray(r.honest) ? r.honest : []).filter((x) => typeof x === 'number'), believed: arr(r.believed), battery: num(r.battery, 5, 100, 100), mode: ['story', 'normal', 'hard'].includes(r.mode) ? r.mode : 'normal', lost: num(r.lost, 0, 1e6, 0) };
    s.endings = arr(raw.endings); s.ready = !!raw.ready; s.told = !!raw.told;
  } else { const o = read(b, 'afterdusk.v1.settings') as Record<string, unknown> | null; if (o) { const d = s.settings; if (typeof o.sensitivity === 'number') d.sens = num(o.sensitivity, .4, 2, 1); if (o.reducedMotion === true) { d.shake = 0; d.warp = .2; } if (typeof o.volume === 'number') d.master = num(o.volume, 0, 1, .9); } }
  s.settings.gamma = num(s.settings.gamma, .7, 1.6, 1); s.settings.sens = num(s.settings.sens, .3, 2.5, 1); return s;
}
const arr = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
export function store(b: Box, s: Save): boolean { try { b.setItem(KEY, JSON.stringify(s)); return true; } catch { return false; } }

/** the run that enters night n, made of what the nights before it left behind */
export function runFor(s: Save, n: number): Run {
  const r: Run = { night: n, beat: 0, flags: [], tags: [], honest: [], believed: [], battery: 100, mode: s.settings.mode, lost: 0 };
  for (const [k, v] of Object.entries(s.nights)) { r.tags.push(...v.tags.filter((t) => !r.tags.includes(t))); if (+k < n) { if (v.honest) r.honest.push(+k); r.believed.push(...v.believed); r.flags.push(...v.flags.filter((f) => !r.flags.includes(f))); } } return r;
}
/** what a finished night adds; tags are never lost */
export function close(s: Save, r: Run): void {
  const base = runFor(s, r.night), old = s.nights[r.night]; const tags = [...new Set([...(old?.tags ?? []), ...r.tags.filter((t) => !Object.entries(s.nights).some(([k, v]) => +k !== r.night && v.tags.includes(t)))])];
  s.nights[r.night] = { tags, honest: r.honest.includes(r.night), believed: r.believed.filter((b) => !base.believed.includes(b)), flags: r.flags.filter((f) => !base.flags.includes(f) && !f.startsWith('call:')) }; if (r.ending && !s.endings.includes(r.ending)) s.endings.push(r.ending);
  s.run = null;
}
export const unlocked = (s: Save): number => { let n = 1; while (n < 5 && s.nights[n]) n++; return n; };
