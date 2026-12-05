/* Entry point for the optional 3D layer.
 *
 * The 2D game works first; this module upgrades it when WebGL and the GLBs are
 * available. A single canvas follows the menu and the garden stage, while a
 * second tiny renderer paints the talking cat inside the story card.
 */
import { createGarden } from './garden.js';
import { createPortrait } from './portrait.js';

const bridge = () => window.Dererum;

async function boot() {
  const results = await Promise.allSettled([
    createGarden({ onPick: id => bridge()?.pickFlower?.(id) }),
    createPortrait(),
  ]);
  const garden = results[0].status === 'fulfilled' ? results[0].value : null;
  const portrait = results[1].status === 'fulfilled' ? results[1].value : null;
  if (results[0].status === 'rejected') console.warn('[garden3d] garden unavailable', results[0].reason);
  if (results[1].status === 'rejected') console.warn('[garden3d] portrait unavailable', results[1].reason);

  if (!garden) {
    document.body.classList.add('no-garden');
    const loader = document.querySelector('#menu-stage .scene-loading');
    if (loader) loader.remove();
  }
  if (!garden && !portrait) document.body.classList.add('no-3d');

  const api = {
    get ready() { return Boolean(garden); },
    setScreen(id) { garden?.setScreen(id); },
    setSeason(id) { garden?.setSeason(id); },
    setFlowers(states) { garden?.setFlowers(states); },
    setNight(on) { garden?.setNight(on); },
    focusFlower(id) { garden?.focusFlower(id); },
    clearFocus() { garden?.clearFocus(); },
    bloom(id) { garden?.bloom(id); },
    setQuality(q) { garden?.setQuality(q); portrait?.setQuality(q); },
    pause() { garden?.pause(); },
    resume() { garden?.resume(); },
    showPortrait(id, mood) { portrait?.show(id, mood); },
    hidePortrait() { portrait?.hide(); },
    resize() { garden?.resize(); },
    debug() { return garden?.debug(); },
  };
  window.Garden3D = api;
  if (typeof bridge()?.refresh3D === 'function') bridge().refresh3D();
}

boot().catch(e => {
  console.warn('[garden3d] failed', e);
  document.body.classList.add('no-3d');
  const loader = document.querySelector('#menu-stage .scene-loading');
  if (loader) loader.remove();
});
