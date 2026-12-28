import './styles/main.css';
import { applyI18n, setLanguage, t } from './i18n';
import { FilmController } from './scene/FilmController';
import { loadSettings } from './utils/storage';

document.documentElement.classList.add('js');

const bootSettings = loadSettings();
setLanguage(bootSettings.language);
applyI18n();

window.addEventListener('error', (event) => {
  console.error("[L'INVENTARIO DELLA LUNA]", event.error ?? event.message);
});

window.addEventListener('unhandledrejection', (event) => {
  console.error("[L'INVENTARIO DELLA LUNA] Promise non gestita", event.reason);
});

try {
  const film = new FilmController();
  void film;
} catch (error) {
  console.error("[L'INVENTARIO DELLA LUNA] Avvio fallito", error);
  const loading = document.querySelector('#loading') as HTMLElement | null;
  const status = document.querySelector('#loading-status') as HTMLElement | null;
  if (loading) loading.classList.remove('is-done');
  if (status) status.textContent = t('loading.error');
}

/* PWA: service worker generato in fase di build (precache shell + cache runtime modelli). */
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('./sw.js').catch(() => undefined);
    // first visit: what was fetched before the worker was active is not cached yet
    const sendFetched = (registration: ServiceWorkerRegistration): void => {
      const urls = performance
        .getEntriesByType('resource')
        .map((entry) => entry.name)
        .filter((name) => /\/(assets\/models|stills)\//.test(name));
      registration.active?.postMessage({ type: 'cache-runtime', urls });
    };
    void navigator.serviceWorker.ready.then((registration) => {
      sendFetched(registration);
      // downloads already under way when the worker took over finish later
      window.setTimeout(() => sendFetched(registration), 10_000);
    });
  });
}
