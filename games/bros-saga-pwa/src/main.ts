import './styles.css';
import { Game } from './game/Game';
import { missing, observe } from './i18n';
import { preloadArt, warmUpArt } from './render/Art';
import { AREAS } from './data/areas';
import { preloadSprites } from './render/Sprites';
import { preloadTiles } from './render/Tiles';

const app = document.getElementById('app') as HTMLElement;
const canvas = document.getElementById('game') as HTMLCanvasElement;

try {
  const game = new Game(app, canvas);
  observe(app);
  (window as unknown as { __TS_I18N_MISSING__?: Set<string> }).__TS_I18N_MISSING__ = missing;
  (window as unknown as { __BROS_GAME__?: Game }).__BROS_GAME__ = game;
  preloadArt(['plains']);
  preloadSprites();
  preloadTiles();
  const idle = (cb: () => void) => {
    const ric = (window as unknown as { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => void }).requestIdleCallback;
    if (ric) ric(cb, { timeout: 800 }); else setTimeout(cb, 120);
  };
  void warmUpArt(AREAS.map((a) => a.id), idle);
} catch (error) {
  console.error('[TWINSPARK SAGA] failed to start', error);
  app.innerHTML = `<div class="screen"><div class="panel"><h1>UNABLE TO START</h1>
    <p class="lead">A browser with Canvas 2D and JavaScript is required.</p>
    <p class="small muted">${String(error)}</p></div></div>`;
}

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => { /* offline cache unavailable */ });
  });
}
