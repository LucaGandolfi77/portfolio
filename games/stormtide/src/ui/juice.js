/* Feel: floating damage numbers, hit-stop and a red flash. Reads the simulation's
   event list before the renderer empties it. */
import { FX } from '../sim/run.js';
import { ENEMIES, ENEMY_TYPES } from '../data/islands.js';
import { play } from '../audio/sound.js';

const SOUND = { [FX.pop]: 'pop', [FX.hit]: 'hit', [FX.blast]: 'blast', [FX.slam]: 'slam', [FX.levelup]: 'levelup', [FX.hurt]: 'hurt', [FX.quake]: 'blast', [FX.evolve]: 'evolve', [FX.shoot]: 'shoot', [FX.bolt]: 'bolt', [FX.ult]: 'ult', [FX.heal]: 'heal', [FX.warn]: 'warn', [FX.cast]: 'cast' };
const MAX = 48;

export function createJuice(canvas, flashEl, settings) {
  const g = canvas.getContext('2d');
  const numbers = [];
  let stop = 0, gems = 0;

  function resize(w, h) {
    const r = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = w * r; canvas.height = h * r;
    g.setTransform(r, 0, 0, r, 0, 0);
  }

  /* call after each batch of simulation steps, before rendering */
  function read(s) {
    const f = s.fx;
    let fresh = 0;
    for (let i = 0; i < f.n; i++) {
      const type = f.type[i];
      if (SOUND[type]) play(SOUND[type]);
      if (type === FX.hit && settings().numbers && fresh < 6 && f.a[i] >= 4) {
        fresh++;
        if (numbers.length >= MAX) numbers.shift();
        numbers.push({ x: f.x[i] + (Math.random() - 0.5) * 0.5, y: f.y[i], v: Math.round(f.a[i]), t: 0 });
      } else if (type === FX.pop) {
        const def = ENEMIES[ENEMY_TYPES[f.a[i]]];
        if (def.boss) stop = 0.45; else if (def.elite) stop = Math.max(stop, 0.07);
      } else if (type === FX.hurt) {
        stop = Math.max(stop, 0.04);
        flashEl.classList.remove('on');
        void flashEl.offsetWidth;
        flashEl.classList.add('on');
        if (settings().shake) navigator.vibrate?.(30);
      }
    }
    /* gems have no event of their own: listen to the experience bar */
    const xp = s.player.xp + s.player.level * 1e5;
    if (xp > gems) play('gem');
    gems = xp;
  }

  /* true while the action should freeze for a beat */
  function frozen(dt) {
    if (stop <= 0) return false;
    stop -= dt;
    return settings().shake;
  }

  function draw(view, dt, w, h) {
    g.clearRect(0, 0, w, h);
    g.textAlign = 'center';
    g.lineJoin = 'round';
    for (let i = numbers.length - 1; i >= 0; i--) {
      const n = numbers[i];
      n.t += dt;
      if (n.t > 0.7) { numbers.splice(i, 1); continue; }
      const [x, y] = view.toScreen(n.x, n.y, 1 + n.t * 1.6, w, h);
      const size = Math.min(26, 11 + Math.sqrt(n.v));
      g.globalAlpha = Math.min(1, (0.7 - n.t) * 4);
      g.font = `900 ${size}px system-ui, sans-serif`;
      g.lineWidth = 3;
      g.strokeStyle = '#24121c';
      g.strokeText(n.v, x, y);
      g.fillStyle = n.v >= 60 ? '#ffb02e' : '#ffffff';
      g.fillText(n.v, x, y);
    }
    g.globalAlpha = 1;
  }

  function clear() { numbers.length = 0; stop = 0; gems = 1e12; g.clearRect(0, 0, canvas.width, canvas.height); }

  return { resize, read, frozen, draw, clear };
}
