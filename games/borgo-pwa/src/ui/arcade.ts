import type { Language } from '../data/types';
import { createArcade, maze, type ArcadeKey, type CabinetId, cabinets } from '../gameplay/MinigameSystem';

const keys: Record<string, ArcadeKey> = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
  KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down', Space: 'fire'
};

export function playCabinet(
  id: CabinetId,
  lang: Language,
  initialBest: number,
  onBest: (score: number) => void
): Promise<void> {
  const spec = cabinets.find(cabinet => cabinet.id === id)!;
  const italian = lang === 'it';
  const dialog = document.createElement('dialog');
  dialog.className = 'arcade-dialog';
  dialog.setAttribute('aria-labelledby', 'arcade-title');
  const title = document.createElement('h2');
  title.id = 'arcade-title';
  title.textContent = spec.name[lang];
  const hint = document.createElement('p');
  hint.textContent = spec.hint[lang];
  const status = document.createElement('p');
  status.className = 'arcade-score';
  const result = document.createElement('p');
  result.setAttribute('role', 'status');
  const canvas = document.createElement('canvas');
  canvas.width = 352;
  canvas.height = 288;
  canvas.setAttribute('aria-label', spec.name[lang]);
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.resolve();

  const controls = document.createElement('div');
  controls.className = 'arcade-buttons';
  const button = (label: string, action: () => void) => {
    const element = document.createElement('button');
    element.type = 'button';
    element.textContent = label;
    element.onclick = action;
    controls.append(element);
    return element;
  };
  let best = initialBest;
  let game = createArcade(id);
  let running = false;
  let lastFrame: number | null = null;
  let frame = 0;
  let lastStatus = '';
  const accent = '#' + spec.color.toString(16);
  const rectangle = (x: number, y: number, width: number, height: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, width, height);
  };

  function draw() {
    const { state } = game;
    rectangle(0, 0, 352, 288, '#111827');
    if (id === 'portici') {
      maze.forEach((row, y) => Array.from(row).forEach((cell, x) => {
        if (cell === '#') rectangle(x * 32 + 1, y * 32 + 1, 30, 30, '#644898');
        if (cell === 'E') rectangle(x * 32 + 8, y * 32 + 4, 17, 24, state.coins.size ? '#78646e' : '#63eac5');
        if (state.coins.has(y * 11 + x)) rectangle(x * 32 + 11, y * 32 + 11, 10, 10, '#ffc15e');
      }));
      rectangle(state.x * 32 + 7, state.y * 32 + 7, 18, 18, accent);
    } else if (id === 'segnali') {
      rectangle(20, 118, 312, 52, '#29374d');
      rectangle(20 + (state.zone - game.signalWidth() / 2) * 312, 118, game.signalWidth() * 312, 52, '#257e60');
      rectangle(18 + state.signal * 312, 109, 4, 70, accent);
      for (let i = 0; i < 10; i++) rectangle(44 + i * 27, 204, 19, 9, i < state.hits ? accent : '#384559');
    } else {
      for (let lane = 0; lane < 3; lane++) {
        rectangle(39 + lane * 92, 0, 90, 288, lane === 1 ? '#1b4255' : '#183649');
      }
      for (const row of state.rows) {
        rectangle(73 + row.lane * 92, row.y * 264, row.coin ? 14 : 27, row.coin ? 14 : 18,
          row.coin ? '#ffc15e' : '#c47557');
      }
      rectangle(70 + state.lane * 92, 224, 29, 33, accent);
      rectangle(77 + state.lane * 92, 234, 15, 13, '#1b4255');
    }
    const timer = id === 'portici' ? ' · ' + Math.max(0, Math.ceil(35 - state.time)) + ' s'
      : ' · ♥ ' + Math.max(0, state.lives);
    const text = (italian ? 'Punti ' : 'Score ') + state.score + ' · Record ' + best + timer;
    if (text !== lastStatus) status.textContent = lastStatus = text;
  }

  function run(now: number) {
    if (!running || !dialog.open) return;
    if (document.hidden) lastFrame = null;
    else {
      if (lastFrame !== null) game.tick(Math.min(0.05, (now - lastFrame) / 1000));
      lastFrame = now;
    }
    if (game.state.finished) {
      running = false;
      start.disabled = false;
      start.textContent = italian ? 'Rigioca' : 'Play again';
      if (game.state.score > best) {
        best = game.state.score;
        onBest(best);
        result.textContent = italian ? 'Nuovo record!' : 'New best!';
      } else result.textContent = italian ? 'Partita conclusa.' : 'Game over.';
      start.focus();
    } else frame = requestAnimationFrame(run);
    draw();
  }

  const start = button(italian ? 'Inizia' : 'Start', () => {
    cancelAnimationFrame(frame);
    game = createArcade(id);
    result.textContent = '';
    lastFrame = null;
    running = true;
    start.disabled = true;
    canvas.focus();
    draw();
    frame = requestAnimationFrame(run);
  });
  const controlKeys: ArcadeKey[] = id === 'portici' ? ['left', 'up', 'down', 'right']
    : id === 'stirone' ? ['left', 'right'] : ['fire'];
  const labels = { left: '←', right: '→', up: '↑', down: '↓', fire: italian ? 'Segnale' : 'Signal' };
  const names = italian
    ? { left: 'Sinistra', right: 'Destra', up: 'Su', down: 'Giù', fire: 'Segnale' }
    : { left: 'Left', right: 'Right', up: 'Up', down: 'Down', fire: 'Signal' };
  for (const key of controlKeys) {
    const control = button(labels[key], () => { if (running) game.press(key); });
    control.setAttribute('aria-label', names[key]);
  }
  button(italian ? 'Esci' : 'Exit', () => dialog.close());
  canvas.tabIndex = 0;
  dialog.addEventListener('keydown', event => {
    event.stopPropagation();
    const key = keys[event.code];
    if (!running || !key || (event.code === 'Space' && event.target instanceof HTMLButtonElement)) return;
    event.preventDefault();
    game.press(key);
  });
  dialog.append(title, hint, canvas, status, controls, result);

  return new Promise(resolve => {
    dialog.addEventListener('close', () => {
      running = false;
      cancelAnimationFrame(frame);
      dialog.remove();
      resolve();
    }, { once: true });
    document.body.append(dialog);
    dialog.showModal();
    draw();
  });
}
