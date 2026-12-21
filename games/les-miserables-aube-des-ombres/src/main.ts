import './styles.css';
import { Game } from './game/Game';
import { setupPwaLifecycle } from './pwa';
import { UIManager } from './ui/UIManager';

const sceneEl = document.getElementById('scene');
const uiEl = document.getElementById('ui');

declare global {
  interface Window {
    __lmGame?: Game;
    __lmUI?: UIManager;
  }
}

if (sceneEl && uiEl) {
  try {
    const game = new Game(sceneEl);
    const ui = new UIManager(uiEl, game);
    window.__lmGame = game;
    window.__lmUI = ui;
    setupPwaLifecycle({
      onInstallReady: (trigger) => {
        ui.onInstallClick = () => void trigger();
        ui.setInstallAvailable(true);
      }
    });
    const params = new URLSearchParams(window.location.search);
    const start = params.get('start');
    if (start === 'hub') {
      game.continueGame();
    } else if (start === 'theatre') {
      game.continueGame();
      ui.openPanel('theatre');
    }
    game.startLoop();
  } catch (error) {
    console.error(error);
    uiEl.innerHTML = `<div class="fatal-error"><h1>Les Misérables — L'Aube des Ombres</h1><p>WebGL 2 non è disponibile in questo browser. Prova con Chrome, Edge, Safari o Firefox aggiornati.</p></div>`;
  }
}
