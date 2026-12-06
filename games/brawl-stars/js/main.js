import { createWorld } from './world.js';
import { createGame, updateGame } from './game.js';
import { createInput } from './input.js';
import { initUI } from './ui.js';
import { sound } from './audio.js';

const canvas = document.getElementById('game');
const playBtn = document.getElementById('play-btn');
let world = null, game = null, ui = null, input = null;
let running = false, paused = false, last = 0, acc = 0;
let booting = true;

playBtn.disabled = true;
playBtn.querySelector('span').textContent = 'LOADING';

function resetRespawn() {
  const el = document.getElementById('respawn');
  if (el) el.innerHTML = '<span id="respawn-label">Respawn</span> <span id="respawn-time">5</span>';
}

function startGame({ brawler, mode }) {
  if (!world) return;
  sound.unlock();
  game = createGame(mode, brawler);
  world.setGame(game);
  window.__brawl = { game, world, input, ui };
  running = true;
  paused = false;
  acc = 0;
  last = performance.now();
  input.state.attackHeld = false;
  input.state.autoAim = false;
  input.state.super = false;
  input.state.gadget = false;
  resetRespawn();
  ui.showHud();
  ui.updateHud(game);
  requestAnimationFrame(loop);
}

function endGame() {
  if (!running) return;
  running = false;
  const p = game.player;
  let result;
  if (game.mode === 'showdown' && p && !p.alive) result = 'lose';
  else if (game.winner === null) result = 'draw';
  else result = game.winner === 0 ? 'win' : 'lose';
  if (result === 'win') sound.win(); else if (result === 'lose') sound.lose();
  ui.showResult(game, result);
}

function processEvents() {
  if (!game) return;
  for (const e of game.events) {
    if (e.type === 'kill') {
      const a = e.killer || 'Zona';
      ui.addKillfeed(`<b>${a}</b> → ${e.victim}`);
      if (e.isPlayer) sound.hit();
    } else if (e.type === 'gem' && e.isPlayer) {
      sound.gem();
    } else if (e.type === 'cube' && e.isPlayer) {
      sound.pickup();
      ui.toast('Power Cube +400 HP');
    } else if (e.type === 'pickup' && e.isPlayer) {
      sound.pickup();
      const label = { health: 'Cura', shield: 'Scudo', speed: 'Velocità', damage: 'Danno' }[e.pickup] || e.pickup;
      ui.toast(`Power-up: ${label}`);
    } else if (e.type === 'super' && e.isPlayer) {
      sound.super();
      world.playActor(e.ownerId, 'super');
    } else if (e.type === 'shoot' && e.isPlayer) {
      sound.shoot();
      world.playActor(e.ownerId, 'attack');
    } else if (e.type === 'shoot') {
      world.playActor(e.ownerId, 'attack');
    } else if (e.type === 'super') {
      world.playActor(e.ownerId, 'super');
    } else if (e.type === 'respawn' && e.isPlayer) {
      resetRespawn();
    }
  }
  game.events.length = 0;
}

function buildInput() {
  input.refresh();
  const s = input.state;
  const out = {
    moveX: s.moveX, moveZ: s.moveZ,
    aimX: s.aimX, aimZ: s.aimZ, aimActive: s.aimActive,
    attackHeld: s.attackHeld, autoAim: s.autoAim,
    super: s.super, gadget: s.gadget
  };
  s.super = false; s.gadget = false;
  if (input.consumeTapShot()) { out.attackHeld = true; out.autoAim = true; }
  return out;
}

function loop(now) {
  if (!running) return;
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  if (paused) { world.sync(0); return; }
  acc += dt;
  let steps = 0;
  while (acc >= 1 / 60 && steps < 5) {
    const inp = buildInput();
    updateGame(game, 1 / 60, inp);
    acc -= 1 / 60;
    steps++;
    processEvents();
    if (game.over) break;
  }
  world.sync(dt);
  ui.updateHud(game);
  if (game.over) endGame();
}

function pause() {
  if (!running || paused) return;
  paused = true;
  input.state.attackHeld = false;
  ui.showPause();
}
function resume() {
  if (!running) return;
  paused = false;
  last = performance.now();
  ui.hidePause();
}
function menu() {
  running = false;
  paused = false;
  game = null;
  resetRespawn();
  ui.showLobby();
}

async function boot() {
  try {
    world = await createWorld(canvas);
    input = createInput(canvas, {
      screenToGround: (x, y) => world.screenToGround(x, y),
      player: () => game && game.player
    });
    ui = initUI({
      onPlay: startGame,
      onPause: pause,
      onResume: resume,
      onMenu: menu,
      onRetry: () => startGame({ brawler: ui.state.brawler, mode: ui.state.mode })
    });
    booting = false;
    playBtn.disabled = false;
    playBtn.querySelector('span').textContent = ui.state.lang === 'en' ? 'PLAY' : 'GIOCA';
    ui.showLobby();
  } catch (err) {
    console.error('[Brawl Arena] boot failed', err);
    playBtn.disabled = false;
    playBtn.querySelector('span').textContent = 'ERRORE';
    const hint = document.getElementById('controls-hint');
    if (hint) hint.textContent = 'Impossibile caricare i modelli 3D. Ricarica la pagina.';
  }
}

window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (paused) resume(); else pause();
  }
});
window.addEventListener('pointerdown', () => sound.unlock(), { once: true });

boot();
