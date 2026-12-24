/* Cockpit Arena — bootstrap: start the app and register the service worker for offline play. */
import { start } from './app.js';

start();

const swOk = 'serviceWorker' in navigator && (location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname));
if (swOk && !new URLSearchParams(location.search).has('nosw')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
