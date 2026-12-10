import './style.css';
import { Game } from './engine/Game';

function registerServiceWorker(): void {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return;
  window.addEventListener('load', () => {
    const base = import.meta.env.BASE_URL || './';
    const swUrl = new URL(`${base}sw.js`, document.baseURI).href;
    navigator.serviceWorker.register(swUrl, { scope: './' }).catch((error) => {
      console.warn('[Crown & Keep] service worker registration failed', error);
    });
  });
}

function preventBrowserGestures(): void {
  document.addEventListener('gesturestart', (event) => event.preventDefault());
  document.addEventListener('dblclick', (event) => event.preventDefault(), { passive: false });
  document.addEventListener(
    'touchmove',
    (event) => {
      if ((event.target as HTMLElement | null)?.closest('.overlay, .panel-content, .menu-frame, .modal-card')) return;
      if (event.touches.length > 1) event.preventDefault();
    },
    { passive: false },
  );
}

function boot(): void {
  registerServiceWorker();
  preventBrowserGestures();
  const scene = document.getElementById('scene');
  const ui = document.getElementById('ui');
  const fx = document.getElementById('fx-layer');
  if (!scene || !ui || !fx) {
    console.error('[Crown & Keep] missing mount points');
    return;
  }
  const game = new Game(scene, ui, fx);
  void game.boot();
  if (import.meta.env.DEV) {
    (window as unknown as { crownKeep?: Game }).crownKeep = game;
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}
