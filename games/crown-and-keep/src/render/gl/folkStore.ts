/**
 * The packs of the peoples are fetched when somebody chooses them and kept on the device, so that they also work offline afterwards.
 * The page keeps them itself: the service worker would miss whatever is chosen before it takes over.
 */
import { CIV_IDS, type CivId } from '../../core/civs';

const STORE = 'crown-and-keep-peoples';
/** Fingerprint and size of every pack, written by the build. */
const PACKS: Record<string, [hash: string, bytes: number]> = typeof __PACKS__ === 'undefined' ? {} : __PACKS__;

const address = (base: string, civ: CivId): string => new URL(`${base}models/folk_${civ}.ckp?v=${PACKS[civ]?.[0] ?? '0'}`, document.baseURI).href;

/** Absent without https, in some private windows, or when there is no room left. */
async function store(): Promise<Cache | null> {
  try {
    return typeof caches === 'undefined' ? null : await caches.open(STORE);
  } catch {
    return null;
  }
}

export function packSize(civ: CivId): number {
  return PACKS[civ]?.[1] ?? 0;
}

export async function fetchFolk(base: string, civ: CivId): Promise<Response> {
  if (civ === 'crown') return fetch(`${base}models/folk_crown.ckp`);
  const url = address(base, civ);
  const shelf = await store();
  const kept = await shelf?.match(url).catch(() => undefined);
  if (kept) return kept;
  const fresh = await fetch(url);
  if (!fresh.ok) throw new Error(`${url}: ${fresh.status}`);
  if (shelf) {
    const copy = fresh.clone();
    void (async () => {
      const name = new URL(url).pathname;
      for (const old of await shelf.keys()) if (new URL(old.url).pathname === name && old.url !== url) await shelf.delete(old);
      await shelf.put(url, copy);
    })().catch(() => undefined);
  }
  return fresh;
}

/** Peoples that can be played without a network. The Azure Crown comes with the game. */
export async function keptPeoples(base = './'): Promise<CivId[]> {
  const shelf = await store();
  const urls = new Set((await shelf?.keys().catch(() => []))?.map((request) => request.url));
  return CIV_IDS.filter((civ) => civ === 'crown' || urls.has(address(base, civ)));
}
