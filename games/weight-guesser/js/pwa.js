/*
 * PWA del gabinetto: service worker, prompt di installazione e stato offline.
 * Tutto relativo, così funziona sotto /portfolio/ su GitHub Pages.
 */

export function isStandalone() {
  try {
    return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  } catch {
    return false;
  }
}

export function isIos() {
  const ua = navigator.userAgent || '';
  return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

export function registerServiceWorker({ onUpdate } = {}) {
  if (!('serviceWorker' in navigator)) return null;
  const register = async () => {
    try {
      const registration = await navigator.serviceWorker.register('./sw.js', { scope: './' });
      const notify = () => {
        if (registration.waiting && typeof onUpdate === 'function') onUpdate(registration);
      };
      registration.addEventListener('updatefound', () => {
        const worker = registration.installing;
        if (!worker) return;
        worker.addEventListener('statechange', () => {
          if (worker.state === 'installed' && navigator.serviceWorker.controller) notify();
        });
      });
      if (registration.waiting) notify();
      return registration;
    } catch {
      return null;
    }
  };
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
  return register;
}

export function createInstallPrompt() {
  let deferred = null;
  const listeners = new Set();
  const emit = () => listeners.forEach((fn) => fn({ canInstall: Boolean(deferred), standalone: isStandalone(), ios: isIos() }));

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferred = event;
    emit();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    emit();
  });

  return {
    canInstall: () => Boolean(deferred),
    subscribe(fn) {
      listeners.add(fn);
      fn({ canInstall: Boolean(deferred), standalone: isStandalone(), ios: isIos() });
      return () => listeners.delete(fn);
    },
    async prompt() {
      if (!deferred) return { outcome: 'unavailable' };
      const event = deferred;
      deferred = null;
      emit();
      await event.prompt();
      const choice = await event.userChoice;
      return choice || { outcome: 'dismissed' };
    },
  };
}

export function watchConnectivity(onChange) {
  const update = () => onChange({ online: navigator.onLine !== false });
  window.addEventListener('online', update);
  window.addEventListener('offline', update);
  update();
  return () => {
    window.removeEventListener('online', update);
    window.removeEventListener('offline', update);
  };
}
