import './styles/hud.css';
import { GameEngine } from './game/GameEngine';

// Optional PWA Install Prompt hook
let deferredInstallPrompt: Event & { prompt?: () => Promise<void> } | null = null;

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e as Event & { prompt?: () => Promise<void> };
  const installBtn = document.getElementById('btn-install-pwa');
  if (installBtn) {
    installBtn.classList.remove('hidden');
    installBtn.addEventListener('click', async () => {
      if (deferredInstallPrompt?.prompt) {
        await deferredInstallPrompt.prompt();
        deferredInstallPrompt = null;
        installBtn.classList.add('hidden');
      }
    });
  }
});

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const engine = new GameEngine(canvas);
void engine.boot();
