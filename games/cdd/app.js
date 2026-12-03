/* Cena della Ditta 2026 — hub, router and game loop */

import { Assets } from './assets.js';
import { Renderer } from './render.js';
import { FX } from './effects.js';
import { Audio } from './audio.js';
import { Save, GAMES } from './state.js';
import { UI } from './ui.js';
import { createRunner } from './games/runner.js';
import { createThrow } from './games/throw.js';
import { createRaffle } from './games/raffle.js';
import { createOutfit } from './games/outfit.js';
import { createDj } from './games/dj.js';

const FACTORY = {
  runner: createRunner,
  throw: createThrow,
  raffle: createRaffle,
  outfit: createOutfit,
  dj: createDj
};

let active = null;
let currentId = null;
let lastResult = null;
let paused = false;
let gameOver = false;
let last = performance.now();
let hubTime = 0;
let snow = [];
let muted = false;

function readMuted() {
  try { return localStorage.getItem('cddMuted') === '1'; } catch (e) { return false; }
}

function t(key) { return UI.t(key); }

function apiFor(id) {
  return {
    lang: UI.lang,
    t,
    hud(patch) { UI.setHud(patch); },
    end(result) { endGame(id, result); },
    toast(text) { UI.toast(text); }
  };
}

function openGame(id) {
  const game = GAMES.find((g) => g.id === id);
  if (!game) return;
  if (id === 'dj' && !Save.isDjUnlocked()) {
    UI.toast(t('toast.locked'));
    Audio.sfx('fail');
    return;
  }
  Audio.unlock();
  stopGame();
  UI.hideOverlay();
  UI.hideHub();
  UI.showGameHud({
    label: t('hud.score'),
    score: 0,
    title: game.title[UI.lang],
    sub: game.desc[UI.lang],
    extra: ''
  });
  UI.showControls(id);
  FX.clear();
  paused = false;
  gameOver = false;
  currentId = id;
  active = FACTORY[id](apiFor(id));
  active.start();
  Audio.sfx('click');
}

function stopGame() {
  if (active && active.destroy) active.destroy();
  active = null;
  currentId = null;
  FX.clear();
  UI.hideGameHud();
}

function endGame(id, result) {
  if (id !== currentId || gameOver) return;
  gameOver = true;
  const beforeLocked = !Save.isDjUnlocked();
  const record = Save.record(id, result.score, {
    tableViolations: result.tableViolations,
    panettone: result.panettone,
    tickets: result.tickets
  });
  const unlocked = beforeLocked && Save.isDjUnlocked() && id !== 'dj';
  lastResult = { id, result };
  UI.hideGameHud();
  UI.showOverlay(UI.resultsHtml({
    ...result,
    title: GAMES.find((g) => g.id === id).title[UI.lang],
    score: Math.floor(result.score),
    medal: record.medal,
    record: record.record,
    unlocked
  }), { kind: 'results' });
  UI.updateHub();
}

function quitToHub() {
  stopGame();
  UI.hideOverlay();
  UI.showHub();
  Audio.startMusic('hub');
  paused = false;
  gameOver = false;
  currentId = null;
  Audio.sfx('click');
}

function pauseGame() {
  if (!active || paused || gameOver) return;
  paused = true;
  Audio.suspend();
  UI.showOverlay(UI.pauseHtml(), { kind: 'pause' });
}

function resumeGame() {
  if (!paused) return;
  paused = false;
  UI.hideOverlay();
  Audio.resume();
}

function retryGame() {
  if (!lastResult) return;
  const id = lastResult.id;
  lastResult = null;
  openGame(id);
}

function toggleLanguage() {
  const next = UI.lang === 'it' ? 'en' : 'it';
  UI.applyLang(next);
  if (currentId && active) {
    // Restart the current HUD copy without losing the run.
    const game = GAMES.find((g) => g.id === currentId);
    if (game) {
      UI.setHud({
        title: game.title[UI.lang],
        sub: game.desc[UI.lang]
      });
    }
  }
  Audio.sfx('click');
}

function toggleMute() {
  muted = !muted;
  try { localStorage.setItem('cddMuted', muted ? '1' : '0'); } catch (e) { /* noop */ }
  Audio.setEnabled(!muted);
  UI.setMuted(muted);
  if (!muted) {
    Audio.unlock();
    Audio.startMusic(currentId ? (currentId === 'dj' ? 'dj' : 'runner') : 'hub');
    Audio.sfx('click');
  }
}

function showInfo() {
  UI.showOverlay(UI.infoHtml(), { kind: 'info' });
  Audio.sfx('click');
}

function showPagella() {
  UI.showOverlay(UI.pagellaHtml(), { kind: 'pagella' });
  Audio.sfx('click');
}

function showOutfit() {
  UI.showOverlay(UI.outfitHtml(), { kind: 'outfit' });
  Audio.sfx('click');
}

function bindUi() {
  document.getElementById('langBtn').addEventListener('click', toggleLanguage);
  document.getElementById('muteBtn').addEventListener('click', toggleMute);
  document.getElementById('outfitTool').addEventListener('click', showOutfit);
  document.getElementById('infoBtn').addEventListener('click', showInfo);
  document.getElementById('outfitBtn').addEventListener('click', showOutfit);
  document.getElementById('pagellaBtn').addEventListener('click', showPagella);
  document.getElementById('ghPause').addEventListener('click', pauseGame);
  document.getElementById('actionBtn').addEventListener('click', () => {
    if (active && !paused) active.action('stop');
  });

  document.getElementById('hub').addEventListener('click', (event) => {
    const card = event.target.closest('[data-game]');
    if (card) openGame(card.getAttribute('data-game'));
  });

  document.getElementById('runnerControls').addEventListener('click', (event) => {
    const btn = event.target.closest('button');
    if (!btn || !active || paused) return;
    if (btn.id === 'ctrlLeft') active.action('left');
    else if (btn.id === 'ctrlRight') active.action('right');
    else if (btn.id === 'ctrlJump') active.action('jump');
  });

  document.getElementById('djControls').addEventListener('click', (event) => {
    const btn = event.target.closest('[data-lane]');
    if (!btn || !active || paused) return;
    active.action('lane' + btn.getAttribute('data-lane'));
  });

  document.getElementById('overlay').addEventListener('click', (event) => {
    const actionBtn = event.target.closest('[data-action]');
    const outfitBtn = event.target.closest('[data-outfit]');
    if (outfitBtn) {
      Save.setOutfit(outfitBtn.getAttribute('data-outfit'));
      UI.updateOutfitLabel();
      UI.showOverlay(UI.outfitHtml(), { kind: 'outfit' });
      Audio.sfx('click');
      return;
    }
    if (!actionBtn) return;
    const action = actionBtn.getAttribute('data-action');
    if (action === 'close') UI.hideOverlay();
    else if (action === 'resume') resumeGame();
    else if (action === 'hub') quitToHub();
    else if (action === 'retry') retryGame();
    Audio.sfx('click');
  });

  const canvas = Renderer.canvas;
  let startX = 0;
  let startY = 0;
  let down = false;

  canvas.addEventListener('pointerdown', (event) => {
    Audio.unlock();
    if (!active || paused) return;
    down = true;
    startX = event.clientX;
    startY = event.clientY;
    if (active.pointerDown) active.pointerDown(event.clientX, event.clientY);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!active || paused || !down) return;
    if (active.pointerMove) active.pointerMove(event.clientX, event.clientY);
  });
  canvas.addEventListener('pointerup', (event) => {
    if (!active || paused) return;
    if (active.pointerUp) {
      active.pointerUp(event.clientX, event.clientY, event.clientX - startX, event.clientY - startY);
    }
    down = false;
  });
  canvas.addEventListener('pointercancel', () => { down = false; });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' || event.key === 'KeyP') {
      if (UI.overlayVisible()) {
        if (paused) resumeGame();
        else UI.hideOverlay();
      } else if (active) {
        pauseGame();
      }
      event.preventDefault();
      return;
    }
    if (!active || paused) return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(event.code)) {
      event.preventDefault();
    }
    active.key && active.key(event.code);
  });

  document.addEventListener('pointerdown', function unlock() {
    Audio.unlock();
    if (!active) Audio.startMusic('hub');
    document.removeEventListener('pointerdown', unlock);
  }, { once: true });
}

function drawHub(dt) {
  hubTime += dt;
  const w = Renderer.w;
  const h = Renderer.h;
  const bg = Assets.bg('hub');
  if (bg) {
    Renderer.cover(bg, 1.06 + Math.sin(hubTime * 0.18) * 0.006, Math.sin(hubTime * 0.12) * 8, Math.cos(hubTime * 0.1) * 5);
  } else {
    Renderer.ctx.fillStyle = '#2a1710';
    Renderer.ctx.fillRect(0, 0, w, h);
  }
  Renderer.vignette(0.16, 0.44);
  const ctx = Renderer.ctx;
  if (!snow.length) {
    snow = Array.from({ length: 46 }, () => ({
      x: Math.random() * w, y: Math.random() * h,
      r: 1 + Math.random() * 2.6, v: 10 + Math.random() * 26, p: Math.random() * 6.28
    }));
  }
  ctx.save();
  for (const s of snow) {
    s.y += s.v * dt;
    s.x += Math.sin(hubTime + s.p) * 0.18;
    if (s.y > h + 4) { s.y = -4; s.x = Math.random() * w; }
    ctx.globalAlpha = 0.25 + Math.random() * 0.25;
    ctx.fillStyle = '#f7ecd8';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function draw(dt) {
  const ctx = Renderer.ctx;
  const w = Renderer.w;
  const h = Renderer.h;
  ctx.clearRect(0, 0, w, h);
  const shake = FX.shakeOffset();
  ctx.save();
  ctx.translate(shake.x, shake.y);
  if (active) active.draw(ctx, w, h);
  else drawHub(dt);
  ctx.restore();
  if (!active) FX.draw(ctx);
}

function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  if (!paused) {
    if (active && !gameOver) active.update(dt);
    FX.update(dt);
  }
  draw(dt);
}

function boot() {
  Renderer.init(document.getElementById('game'));
  UI.init();
  muted = readMuted();
  Audio.setEnabled(!muted);
  UI.setMuted(muted);
  bindUi();

  Assets.onProgress((pct) => {
    const text = UI.lang === 'it' ? (pct < 0.35 ? 'APPARECCHIAMO LA TAVOLA…' : pct < 0.72 ? 'SCALDATE LE SEDIE…' : 'APRIAMO IL PANETTONE…') : (pct < 0.35 ? 'SETTING THE TABLE…' : pct < 0.72 ? 'WARMING THE CHAIRS…' : 'OPENING THE PANETTONE…');
    UI.setLoading(pct, text);
  });

  Assets.load().then(() => {
    UI.setLoading(1);
    setTimeout(() => {
      UI.hideLoading();
      UI.showHub();
      Audio.startMusic('hub');
      requestAnimationFrame(loop);
      window.__cdd = {
        ready: true,
        open: openGame,
        hub: quitToHub,
        pause: pauseGame,
        resume: resumeGame,
        save: Save,
        lang: () => UI.lang,
        unlockAll() {
          for (const game of GAMES) {
            Save.data.plays[game.id] = Math.max(1, Save.data.plays[game.id] || 0);
            if (!Save.data.scores[game.id]) Save.data.scores[game.id] = 1;
          }
          Save.save();
          UI.updateHub();
        },
        finish(score = 500) {
          if (active && currentId) endGame(currentId, { score, medalScore: score });
        }
      };
    }, 250);
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
