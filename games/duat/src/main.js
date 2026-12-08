/* DUAT // THE TWELVE GATES: boot. Loads the world data and the models (with procedural fallbacks),
   starts the renderer, input and audio, and runs the frame loop with automatic quality scaling. */
import { createRenderer } from './engine/renderer.js';
import { AssetManager } from './engine/assets.js';
import { createInput } from './engine/input.js';
import { createAudio } from './engine/audio.js';
import { createUI } from './ui/ui.js';
import { createGame } from './game/game.js';
import { createGovernor, startLevel, LEVELS } from './sim/quality.js';

const canvas = document.getElementById('view');
const storage = (() => { try { localStorage.setItem('duat.probe', '1'); localStorage.removeItem('duat.probe'); return localStorage; } catch { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; } })();

async function boot() {
  const ui = createUI();
  const select = document.getElementById('quality-select');
  const pref = storage.getItem('duat.quality') || 'auto';
  select.value = pref;
  const mobile = matchMedia('(pointer: coarse)').matches;
  const governor = createGovernor(startLevel(pref, { mobile, dpr: devicePixelRatio || 1 }), { auto: pref === 'auto' });
  const renderer = createRenderer(canvas, governor.level);
  renderer.applyQuality(governor.settings);
  select.addEventListener('change', () => {
    storage.setItem('duat.quality', select.value);
    governor.set(startLevel(select.value, { mobile, dpr: devicePixelRatio || 1 }));
    renderer.applyQuality(LEVELS[governor.level]);
  });
  addEventListener('resize', () => renderer.resize());

  const W = await fetch(new URL('../data/duat_world.json', import.meta.url)).then(r => r.json());
  const assets = await new AssetManager().init();
  const status = document.querySelector('.tagline');
  const keep = status.textContent;
  await assets.load(undefined, k => { status.textContent = `Gathering the gods... ${Math.round(k * 100)}%`; });
  status.textContent = keep;

  const audio = createAudio();
  const input = createInput(canvas, document.getElementById('touch'));
  const game = createGame({ W, assets, renderer, audio, input, ui, storage, canvas, quality: governor });

  /* drop a .glb named like a model id (e.g. behemoth_cat.glb) onto the page to hot-swap it */
  addEventListener('dragover', e => e.preventDefault());
  addEventListener('drop', async e => {
    e.preventDefault();
    for (const f of e.dataTransfer?.files || []) {
      const id = f.name.replace(/\.glb$/i, '');
      if (!assets.manifest.models[id]) { ui.toast(`No model called ${id}`); continue; }
      const ok = await assets.swap(id, await f.arrayBuffer());
      ui.toast(ok ? `Hot-swapped ${id}` : `Could not load ${f.name}`);
    }
  });

  /* debug handle; step(dt) advances one frame when the page is in the background */
  window.duat = Object.assign(game.hooks, { assets, renderer, step(dt = 1 / 60) { game.frame(dt); renderer.render(); } });

  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const q = governor.sample((now - (loop.prev ?? now)) / 1000);
    loop.prev = now;
    if (q) renderer.applyQuality(q);
    game.frame(dt);
    renderer.render();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  if ('serviceWorker' in navigator && location.protocol !== 'file:' && !location.search.includes('nosw')) navigator.serviceWorker.register('./sw.js').catch(() => {});
}

boot().catch(err => {
  console.error(err);
  const t = document.querySelector('.tagline');
  if (t) t.textContent = `The gates are stuck: ${err.message}`;
});
