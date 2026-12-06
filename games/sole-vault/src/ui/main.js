/* Boot: load the data, start the app, register the service worker. */
import { App } from './app.js';
import { DropsView } from './views/drops.js';
import { BinderView } from './views/binder.js';
import { WallView } from './views/wall.js';
import { RaffleView } from './views/raffle.js';
import { BattleView } from './views/battle.js';
import { ArchiveView } from './views/archive.js';

const json = (p) => fetch(new URL(`../../data/${p}`, import.meta.url)).then((r) => {
  if (!r.ok) throw new Error(`${p}: ${r.status}`);
  return r.json();
});

async function boot() {
  const [catalog, silhouettes, archive] = await Promise.all([json('sneakers.json'), json('silhouettes.json'), json('archive.json')]);
  const app = new App({ catalog, silhouettes, archive });
  window.__vault = app;            // handy for debugging and the e2e test
  await app.init({ drops: DropsView, binder: BinderView, wall: WallView, raffle: RaffleView, battle: BattleView, archive: ArchiveView });
}

boot().catch((err) => {
  console.error(err);
  document.getElementById('views').innerHTML = '<p style="padding:24px">The vault could not open. Check your connection the first time you visit, and that WebGL is available.</p>';
});

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
