/* Cena della Ditta 2026 — hub, router and game loop */

import { Assets } from './assets.js';
import { Renderer } from './render.js';
import { FX } from './effects.js';
import { Audio } from './audio.js';
import { Save, GAMES } from './state.js';
import { UI } from './ui.js';
import { Stage3D } from './stage3d.js';
import { ShareCard } from './share.js';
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

const MUSIC_FOR_GAME = {
  runner: 'runner',
  throw: 'runner',
  raffle: 'hub',
  outfit: 'hub',
  dj: 'dj'
};

let active = null;
let currentId = null;
let lastResult = null;
let lastSummary = null;
let paused = false;
let gameOver = false;
let last = performance.now();
let hubTime = 0;
let snow = [];
let snowW = 0;
let muted = false;
let resetConfirm = false;

function readMuted() {
  try { return localStorage.getItem('cddMuted') === '1'; } catch (e) { return false; }
}

function t(key) { return UI.t(key); }

function apiFor(id) {
  return {
    get lang() { return UI.lang; },
    t,
    hud(patch) { UI.setHud(patch); },
    setRunnerPlates(count) { UI.setRunnerPlates(count); },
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
  Stage3D.setActive(false);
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
  UI.setRunnerPlates(0);
  FX.clear();
  paused = false;
  gameOver = false;
  lastResult = null;
  lastSummary = null;
  currentId = id;
  active = FACTORY[id](apiFor(id));
  active.start();
  UI.focusGame();
  UI.announce(`${t('live.playing')} ${game.title[UI.lang]}. ${game.desc[UI.lang]}`);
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
  const cleanScore = Math.max(0, Math.floor(result.score || 0));
  const record = Save.record(id, cleanScore, {
    tableViolations: result.tableViolations,
    panettone: result.panettone,
    tickets: result.tickets
  });
  const unlocked = beforeLocked && Save.isDjUnlocked() && id !== 'dj';
  const nextMedal = Save.nextThreshold(id, cleanScore);
  const gameTitle = GAMES.find((g) => g.id === id).title[UI.lang];
  lastResult = { id, result };
  const summary = {
    ...result,
    id,
    title: gameTitle,
    score: cleanScore,
    medal: record.runMedal,
    bestMedal: record.medal,
    best: record.best,
    record: record.record,
    nextMedal,
    unlocked,
    daily: record.dailyCompleted ? { streak: record.streak } : null
  };
  lastSummary = summary;
  UI.hideGameHud();
  UI.showOverlay(UI.resultsHtml(summary), { kind: 'results' });
  UI.announce(
    `${t('live.results')} ${gameTitle}: ${cleanScore} ${t('results.score').toLowerCase()}` +
    `${record.record ? '. ' + t('results.newRecord') : ''}` +
    `${unlocked ? '. ' + t('results.unlock') : ''}` +
    `${record.dailyCompleted ? '. ' + t('results.dailyDone') : ''}`
  );
  UI.updateHub();
}

function handleShare(kind) {
  const job = kind === 'pagella'
    ? ShareCard.exportPagella(UI.sharePagellaPayload())
    : (lastSummary ? ShareCard.exportResult(UI.shareResultPayload(lastSummary)) : Promise.resolve('cancelled'));
  job.then((mode) => {
    if (mode === 'download') UI.toast(t('share.done'));
  }).catch(() => {
    UI.toast(t('share.fail'));
  });
}

function quitToHub() {
  const lastId = currentId;
  stopGame();
  Stage3D.setActive(true);
  Stage3D.pulse(0.9);
  UI.hideOverlay();
  UI.showHub(lastId);
  Audio.resume();
  Audio.startMusic('hub');
  paused = false;
  gameOver = false;
  currentId = null;
  lastResult = null;
  lastSummary = null;
  resetConfirm = false;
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
  UI.announce(t('live.resumed'));
}

function retryGame() {
  const id = (lastResult && lastResult.id) || currentId;
  if (!id) return;
  lastResult = null;
  openGame(id);
}

function toggleLanguage() {
  const next = UI.lang === 'it' ? 'en' : 'it';
  UI.applyLang(next);
  if (currentId && active) {
    const game = GAMES.find((g) => g.id === currentId);
    if (game) {
      UI.setHud({
        label: t('hud.score'),
        title: game.title[UI.lang],
        sub: game.desc[UI.lang]
      });
    }
    UI.showControls(currentId);
  }
  if (!active) Stage3D.pulse(0.35);
  Audio.sfx('click');
}

function toggleMute() {
  muted = !muted;
  try { localStorage.setItem('cddMuted', muted ? '1' : '0'); } catch (e) { /* noop */ }
  Audio.setEnabled(!muted);
  UI.setMuted(muted);
  if (!muted) {
    Audio.unlock();
    Audio.startMusic(currentId ? (MUSIC_FOR_GAME[currentId] || 'hub') : 'hub');
    Audio.sfx('click');
  }
}

function pauseStage() {
  if (!active) Stage3D.setActive(false);
}

function showInfo() {
  resetConfirm = false;
  pauseStage();
  UI.showOverlay(UI.infoHtml(false), { kind: 'info' });
  Audio.sfx('click');
}

function showPagella() {
  resetConfirm = false;
  pauseStage();
  UI.showOverlay(UI.pagellaHtml(), { kind: 'pagella' });
  Audio.sfx('click');
}

function showOutfit() {
  pauseStage();
  UI.showOverlay(UI.outfitHtml(), { kind: 'outfit' });
  Audio.sfx('click');
}

function bindInstantButton(container, handler) {
  if (!container) return;
  container.addEventListener('pointerdown', (event) => {
    const btn = event.target.closest('button');
    if (!btn) return;
    event.preventDefault();
    Audio.unlock();
    handler(btn);
  });
  container.addEventListener('click', (event) => {
    if (event.detail !== 0) return; // Already handled by pointerdown
    const btn = event.target.closest('button');
    if (!btn) return;
    Audio.unlock();
    handler(btn);
  });
}

function bindUi() {
  document.getElementById('langBtn').addEventListener('click', toggleLanguage);
  document.getElementById('muteBtn').addEventListener('click', toggleMute);
  document.getElementById('outfitTool').addEventListener('click', showOutfit);
  document.getElementById('infoBtn').addEventListener('click', showInfo);
  document.getElementById('outfitBtn').addEventListener('click', showOutfit);
  document.getElementById('pagellaBtn').addEventListener('click', showPagella);
  document.getElementById('ghPause').addEventListener('click', pauseGame);

  bindInstantButton(document.getElementById('actionBar'), () => {
    if (active && !paused && !gameOver) active.action('stop');
  });

  document.getElementById('hub').addEventListener('click', (event) => {
    const card = event.target.closest('[data-game]');
    if (card) openGame(card.getAttribute('data-game'));
  });

  bindInstantButton(document.getElementById('runnerControls'), (btn) => {
    if (!active || paused || gameOver) return;
    if (btn.id === 'ctrlLeft') active.action('left');
    else if (btn.id === 'ctrlRight') active.action('right');
    else if (btn.id === 'ctrlJump') active.action('jump');
    else if (btn.id === 'ctrlThrow') active.action('throw');
  });

  bindInstantButton(document.getElementById('djControls'), (btn) => {
    if (!active || paused || gameOver) return;
    const lane = btn.getAttribute('data-lane');
    if (lane !== null) active.action('lane' + lane);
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
    if (action === 'share-result') {
      handleShare('result');
    } else if (action === 'share-pagella') {
      handleShare('pagella');
    } else if (action === 'close') {
      resetConfirm = false;
      UI.hideOverlay();
      if (!active) { Stage3D.setActive(true); Stage3D.pulse(0.45); }
    } else if (action === 'resume') {
      resumeGame();
    } else if (action === 'hub') {
      quitToHub();
    } else if (action === 'retry') {
      retryGame();
    } else if (action === 'reset-arm') {
      resetConfirm = true;
      UI.showOverlay(UI.infoHtml(true), { kind: 'info' });
    } else if (action === 'reset-confirm') {
      Save.reset();
      resetConfirm = false;
      UI.updateHub();
      UI.updateOutfitLabel();
      UI.hideOverlay();
      if (!active) { Stage3D.setActive(true); Stage3D.pulse(0.45); }
      UI.toast(t('toast.reset'));
    }
    Audio.sfx('click');
  });

  const canvas = Renderer.canvas;
  let startX = 0;
  let startY = 0;
  let down = false;

  canvas.addEventListener('pointerdown', (event) => {
    Audio.unlock();
    if (!active || paused || gameOver) return;
    down = true;
    startX = event.clientX;
    startY = event.clientY;
    if (active.pointerDown) active.pointerDown(event.clientX, event.clientY);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!active || paused || gameOver) return;
    if (active.pointerHover) active.pointerHover(event.clientX, event.clientY);
    if (!down) return;
    if (active.pointerMove) active.pointerMove(event.clientX, event.clientY);
  });
  canvas.addEventListener('pointerup', (event) => {
    if (!active || paused || gameOver) { down = false; return; }
    if (down && active.pointerUp) {
      active.pointerUp(event.clientX, event.clientY, event.clientX - startX, event.clientY - startY);
    }
    down = false;
  });
  canvas.addEventListener('pointercancel', () => { down = false; });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Tab' && UI.overlayVisible()) {
      UI.trapFocus(event);
      return;
    }
    if (event.key === 'Escape' || event.code === 'KeyP') {
      if (UI.overlayVisible()) {
        const kind = UI.overlayKind();
        if (paused || kind === 'pause') {
          resumeGame();
        } else if (kind === 'results') {
          quitToHub();
        } else {
          resetConfirm = false;
          UI.hideOverlay();
          if (!active) { Stage3D.setActive(true); Stage3D.pulse(0.45); }
        }
      } else if (active && !gameOver) {
        pauseGame();
      }
      event.preventDefault();
      return;
    }
    if (!active || paused || gameOver) return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(event.code)) {
      event.preventDefault();
    }
    active.key && active.key(event.code);
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && active && !paused && !gameOver) {
      pauseGame();
    }
  });

  document.addEventListener('pointerdown', function unlock() {
    Audio.unlock();
    if (!active) Audio.startMusic('hub');
    document.removeEventListener('pointerdown', unlock);
  }, { once: true });
}

function initSnow(w, h) {
  snowW = w;
  snow = Array.from({ length: 44 }, (_, i) => ({
    x: Math.random() * w,
    y: Math.random() * h,
    r: i < 8 ? 10 + Math.random() * 14 : 1.1 + Math.random() * 2.5,
    v: i < 8 ? 5 + Math.random() * 8 : 14 + Math.random() * 28,
    p: Math.random() * 6.28,
    bokeh: i < 8,
    color: i % 3 === 0 ? '#d9a441' : i % 3 === 1 ? '#f7ecd8' : '#a81d2a'
  }));
}

function drawHub(dt) {
  hubTime += dt;
  // With the real-time 3D theatre on stage, the 2D canvas stays transparent
  // and the WebGL stage shows through behind the hub overlay.
  if (Stage3D.status === '3d') return;
  const w = Renderer.w;
  const h = Renderer.h;
  const bg = Assets.bg('hub');
  if (bg) {
    Renderer.cover(bg, 1.06 + Math.sin(hubTime * 0.18) * 0.006, Math.sin(hubTime * 0.12) * 8, Math.cos(hubTime * 0.1) * 5);
  } else {
    Renderer.ctx.fillStyle = '#2a1710';
    Renderer.ctx.fillRect(0, 0, w, h);
  }
  Renderer.vignette(0.18, 0.46);
  const ctx = Renderer.ctx;
  if (!snow.length || Math.abs(snowW - w) > 220) {
    initSnow(w, h);
  }
  ctx.save();
  for (const s of snow) {
    s.y += s.v * dt;
    s.x += Math.sin(hubTime * 0.9 + s.p) * (s.bokeh ? 6 : 14) * dt;
    if (s.y > h + s.r + 6) { s.y = -s.r - 6; s.x = Math.random() * w; }
    if (s.x < -s.r) s.x = w + s.r;
    if (s.x > w + s.r) s.x = -s.r;
    if (s.bokeh) {
      ctx.globalAlpha = 0.08 + Math.sin(hubTime * 1.4 + s.p) * 0.04;
      ctx.fillStyle = s.color;
    } else {
      ctx.globalAlpha = 0.28 + Math.sin(hubTime * 2.2 + s.p) * 0.16;
      ctx.fillStyle = '#f7ecd8';
    }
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
  // 3D theatre runs only while the hub/overlays are on screen: in-game the
  // opaque 2D canvas covers it, so rendering it would just burn battery.
  if (!active) Stage3D.update(dt);
  draw(dt);
}

function warmStageCache() {
  if (!('serviceWorker' in navigator)) return;
  const send = () => {
    const sw = navigator.serviceWorker.controller;
    if (!sw) return false;
    try { sw.postMessage({ type: 'cdd:warm' }); return true; } catch (e) { return false; }
  };
  const schedule = window.requestIdleCallback || ((fn) => setTimeout(fn, 1800));
  /* Deferred warm-up: never competes with the first hub frame. If the worker
     claims the page a moment later, keep retrying briefly. */
  schedule(() => {
    if (send()) return;
    navigator.serviceWorker.ready.then(() => {
      if (send()) return;
      let tries = 0;
      const timer = setInterval(() => {
        if (send() || ++tries >= 24) clearInterval(timer);
      }, 500);
    }).catch(() => {});
  }, { timeout: 2500 });
}

function boot() {
  Renderer.init(document.getElementById('game'));
  UI.init();
  muted = readMuted();
  Audio.setEnabled(!muted);
  UI.setMuted(muted);
  bindUi();

  // Boot the WebGL theatre in the background; on any failure the game keeps
  // working on its 2D curtain backdrop (never throws, never blocks the hub).
  Stage3D.init(document.getElementById('stage3d'));

  Assets.onProgress((pct) => {
    const text = UI.lang === 'it'
      ? (pct < 0.35 ? 'ALZIAMO IL SIPARIO…' : pct < 0.72 ? 'ACCENDIAMO LE LUCI…' : 'APRIAMO LE DANZE…')
      : (pct < 0.35 ? 'RAISING THE CURTAIN…' : pct < 0.72 ? 'LIGHTING THE STAGE…' : 'OPENING THE DANCE…');
    UI.setLoading(pct, text);
  });

  Assets.load().then(() => {
    UI.setLoading(1);
    setTimeout(() => {
      UI.hideLoading();
      UI.showHub();
      Stage3D.setActive(true);
      Stage3D.pulse(0.8);
      Audio.startMusic('hub');
      warmStageCache();
      requestAnimationFrame(loop);
      window.__cdd = {
        ready: true,
        stage: () => Stage3D.status,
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
    }, 220);
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
