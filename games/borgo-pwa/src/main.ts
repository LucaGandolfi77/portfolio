import { prepareTransportModels } from './rendering/TransportModels';
import { prepareInteriorProps } from './world/interiorProps';
import { prepareHairModels } from './rendering/HairModels';
import { prepareVillage } from './world/village';
import './styles.css';
import { BorgoApp } from './app/app';

function showFailure(error: unknown): void {
  console.error('[BORGO]', error);
  const loading = document.getElementById('loading');
  if (!loading) return;
  loading.hidden = false;
  loading.classList.remove('is-out');
  const message = loading.querySelector('p');
  if (message) {
    message.textContent =
      'BORGO non riesce ad aprire la scena 3D. Serve un browser con WebGL 2 attivo.';
  }
  const mark = loading.querySelector('.loading-mark');
  if (mark) mark.textContent = 'BORGO';
}

async function boot(): Promise<void> {
  try {
    await Promise.all([prepareVillage(), prepareInteriorProps(), prepareHairModels(), prepareTransportModels()]);
    new BorgoApp();
  } catch (error) {
    showFailure(error);
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}

if (import.meta.env.PROD && 'serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
    .catch(error => console.warn('[BORGO] offline cache unavailable', error));
}
