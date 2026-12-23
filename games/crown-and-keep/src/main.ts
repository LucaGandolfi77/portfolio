import './style.css';
import { preferredLanguage, setLanguage, t } from './core/i18n';
import { Game } from './engine/Game';
import { loadSettings } from './engine/persistence';

function registerServiceWorker(): void {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(new URL('./sw.js', document.baseURI), { scope: './' }).catch((error) => {
      console.warn('[Crown & Keep] offline play is not available', error);
    });
  });
}

/** Safari zooms the page on pinch and double tap even where the page asks it not to. */
function keepPageStill(): void {
  document.addEventListener('gesturestart', (event) => event.preventDefault());
  document.addEventListener('dblclick', (event) => event.preventDefault(), { passive: false });
  document.addEventListener(
    'touchmove',
    (event) => {
      if (!(event.target as HTMLElement | null)?.closest('.scroll, .cards, input') || event.touches.length > 1) event.preventDefault();
    },
    { passive: false },
  );
}

async function boot(): Promise<void> {
  setLanguage(preferredLanguage());
  setLanguage(loadSettings().language);
  registerServiceWorker();
  keepPageStill();
  const curtain = document.getElementById('boot')!;
  const status = curtain.querySelector<HTMLElement>('.boot-status')!;
  const bar = curtain.querySelector<HTMLElement>('.boot-progress > span')!;
  try {
    const game = new Game(document.getElementById('scene')!, document.getElementById('ui')!, document.getElementById('fx-layer')!);
    if (import.meta.env.DEV || new URLSearchParams(location.search).has('debug')) (window as unknown as { crownKeep: Game }).crownKeep = game;
    await game.boot((share, text) => {
      bar.style.transform = `scaleX(${share})`;
      if (text) status.textContent = text;
    });
    curtain.classList.add('leaving');
    window.setTimeout(() => curtain.remove(), 500);
  } catch (error) {
    console.error('[Crown & Keep] start failed', error);
    curtain.querySelector('h1')!.textContent = t('boot.fail');
    status.textContent = t('boot.webgl');
    bar.parentElement!.remove();
  }
}

void boot();
