/** Offline play and installing. The worker never swaps the game under a player: updates wait for the title screen. */
import { registerSW } from 'virtual:pwa-register';
import { asset, assetNames } from './view/assets';
interface Prompt extends Event { prompt(): Promise<void> }
export const VERSION = __APP_VERSION__; const NS = `after-dusk-${VERSION}`; export const ZONES = `${NS}-places`;
let ask: Prompt | null = null; export const ios = (): boolean => (/iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) && !matchMedia('(display-mode: standalone)').matches;
export function pwa(on: { install(go: (() => void) | null): void; update(go: () => void): void }): void {
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ask = e as Prompt; on.install(() => { void ask?.prompt(); }); }); addEventListener('appinstalled', () => { ask = null; on.install(null); });
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return; const go = registerSW({ onNeedRefresh: () => on.update(() => void go(true)), onRegisterError: () => { /* the game still plays online */ } });
  // only this game's own older caches, and only once this version's worker is in charge
  void navigator.serviceWorker.ready.then(async (r) => { if (r.waiting || !('caches' in window)) return; for (const k of await caches.keys()) if (k.startsWith('after-dusk-') && !k.startsWith(NS)) await caches.delete(k); });
}
/** brings the remaining places down quietly, one at a time */
export async function fetchPlaces(status: (s: 'busy' | 'yes' | 'no') => void): Promise<void> {
  if (!import.meta.env.PROD || !('caches' in window) || !('serviceWorker' in navigator)) return;
  try { await navigator.serviceWorker.ready; const c = await caches.open(ZONES); let told = false; for (const n of assetNames()) { const u = new URL(asset(n), location.href).href; if (await caches.match(u, { ignoreSearch: true })) continue; if (!told) { told = true; status('busy'); } await c.add(u); } status('yes'); } catch { status('no'); }
}
let lock: { release(): Promise<void> } | null = null;
export async function awake(on: boolean): Promise<void> { try { if (on && !lock) lock = await (navigator as unknown as { wakeLock?: { request(t: string): Promise<{ release(): Promise<void> }> } }).wakeLock?.request('screen') ?? null; else if (!on && lock) { await lock.release(); lock = null; } } catch { lock = null; } }
