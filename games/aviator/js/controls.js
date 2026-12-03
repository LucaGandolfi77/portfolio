/* Pause and look buttons; they live in the HUD, so they show only in flight */
import { STR } from './config.js';
import { look, toggleLook } from './look.js';

export function addControls({ game, i18n }) {
  const bar = document.createElement('div');
  bar.className = 'av-controls';
  const pause = document.createElement('button');
  const style = document.createElement('button');
  pause.id = 'av-pause';
  style.id = 'av-look';
  pause.type = style.type = 'button';
  bar.append(pause, style);
  document.getElementById('arcade-hud').append(bar);

  const refresh = () => {
    const L = STR[i18n.getLang()] || STR.en;
    const paused = game.status === 'paused';
    pause.textContent = paused ? '▶' : '❚❚';
    pause.setAttribute('aria-label', paused ? L.resume : L.pause);
    style.textContent = look.minimal ? '3D' : 'MINI';
    style.setAttribute('aria-label', look.minimal ? L.look3d : L.lookMinimal);
  };
  const togglePause = () => {
    if (game.status === 'playing') game.status = 'paused';
    else if (game.status === 'paused') game.status = 'playing';
    refresh();
  };
  pause.addEventListener('click', () => { togglePause(); pause.blur(); });
  style.addEventListener('click', () => { toggleLook(); refresh(); style.blur(); });
  document.addEventListener('keydown', e => {
    if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.status === 'playing') togglePause();
  });
  i18n.onChange(refresh);
  refresh();
}
