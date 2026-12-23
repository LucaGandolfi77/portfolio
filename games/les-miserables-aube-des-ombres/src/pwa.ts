interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/** Registra il service worker (scope relativo) e gestisce il prompt d'installazione PWA. */
export function setupPwaLifecycle(callbacks: {
  onInstallReady: (trigger: () => Promise<void>) => void;
  onVisibilityChange?: (hidden: boolean) => void;
}): void {
  if ('serviceWorker' in navigator && import.meta.env.PROD) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js', { scope: './' }).catch(() => {
        /* SW non disponibile: il gioco resta usabile online */
      });
    });
  }
  let deferred: InstallPromptEvent | null = null;
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferred = event as InstallPromptEvent;
    callbacks.onInstallReady(async () => {
      if (!deferred) return;
      await deferred.prompt();
      await deferred.userChoice;
      deferred = null;
    });
  });
  document.addEventListener('visibilitychange', () => {
    callbacks.onVisibilityChange?.(document.visibilityState === 'hidden');
  });
}
