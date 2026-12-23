/* Cena della Ditta 2026 — hub, router and game loop */

import { Assets } from './assets.js';
import { Renderer } from './render.js';
import { FX } from './effects.js';
import { Audio } from './audio.js';
import { Save, GAMES, gameById } from './state.js';
import { Settings } from './settings.js';
import { UI } from './ui.js';
import { Stage3D } from './stage3d.js';
import { ShareCard } from './share.js';
import { FACTORIES } from './games/index.js';

function musicFor(id) {
  const game = gameById(id);
  return (game && game.music) || 'hub';
}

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
/* Delayed game end that only counts down while the game is running, so a
 * pause during the "game over" beat never lets the results skip ahead. */
let pendingEnd = null;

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
    finish(result, delay = 0.5) {
      if (id !== currentId || gameOver || pendingEnd) return;
      pendingEnd = { id, result, left: Math.max(0, Number(delay) || 0) };
    },
    haptic(pattern) { Settings.vibrate(pattern); },
    toast(text) { UI.toast(text); }
  };
}

function showHowto(id) {
  pauseStage();
  UI.showOverlay(UI.howtoHtml(id, false), { kind: 'howto' });
  UI.announce(`${t('btn.howto')}: ${gameById(id).title[UI.lang]}`);
}

function openGame(id, opts = {}) {
  const game = gameById(id);
  if (!game || !FACTORIES[id]) return;
  if (Save.isLocked(id)) {
    UI.toast(t('toast.locked'));
    Audio.sfx('fail');
    return;
  }
  if (!opts.skipHowto && !Save.seenHowto(id)) {
    Audio.unlock();
    showHowto(id);
    Audio.sfx('click');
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
  pendingEnd = null;
  currentId = id;
  active = FACTORIES[id](apiFor(id));
  active.start();
  UI.focusGame();
  UI.announce(`${t('live.playing')} ${game.title[UI.lang]}. ${game.desc[UI.lang]}`);
  Audio.sfx('click');
}

function stopGame() {
  if (active && active.destroy) active.destroy();
  active = null;
  currentId = null;
  pendingEnd = null;
  FX.clear();
  UI.hideGameHud();
}

function endGame(id, result) {
  if (id !== currentId || gameOver) return;
  gameOver = true;
  pendingEnd = null;
  const beforeLocked = !Save.isDjUnlocked();
  const cleanScore = Math.max(0, Math.floor(result.score || 0));
  const record = Save.record(id, cleanScore, {
    tableViolations: result.tableViolations,
    panettone: result.panettone,
    tickets: result.tickets
  });
  const unlocked = beforeLocked && Save.isDjUnlocked() && id !== 'dj';
  if (record.record) Settings.vibrate([25, 40, 25]);
  const nextMedal = Save.nextThreshold(id, cleanScore);
  const gameTitle = gameById(id).title[UI.lang];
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

let autoPause = true;

function pauseGame() {
  if (!active || paused || gameOver) return;
  // Drop any held input (pour, tray direction) so nothing stays "pressed".
  if (active.blur) active.blur();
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
    const game = gameById(currentId);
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
    Audio.startMusic(currentId ? musicFor(currentId) : 'hub');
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

function showSettings() {
  resetConfirm = false;
  pauseStage();
  UI.showOverlay(UI.settingsHtml(), { kind: 'settings' });
  Audio.sfx('click');
}

function onSettingInput(event) {
  const input = event.target.closest('[data-setting]');
  if (!input) return;
  const key = input.getAttribute('data-setting');
  let value;
  if (input.type === 'checkbox') value = input.checked;
  else if (input.type === 'range') value = Number(input.value) / 100;
  else value = input.value;
  Settings.set({ [key]: value });
  const out = input.parentElement && input.parentElement.querySelector('output');
  if (out) {
    out.textContent = input.type === 'checkbox'
      ? t(value ? 'settings.on' : 'settings.off')
      : `${Math.round(value * 100)}%`;
  }
  if (input.type === 'range') input.setAttribute('aria-valuetext', `${Math.round(value * 100)}%`);
  if (key === 'sfx' && event.type === 'change') Audio.sfx('coin');
  if (key === 'vibrate' && value) Settings.vibrate(30);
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
    handler(btn, event);
  });
  container.addEventListener('click', (event) => {
    if (event.detail !== 0) return; // Already handled by pointerdown
    const btn = event.target.closest('button');
    if (!btn) return;
    Audio.unlock();
    handler(btn, event);
  });
}

function bindUi() {
  document.getElementById('langBtn').addEventListener('click', toggleLanguage);
  document.getElementById('muteBtn').addEventListener('click', toggleMute);
  document.getElementById('outfitTool').addEventListener('click', showOutfit);
  document.getElementById('infoBtn').addEventListener('click', showInfo);
  document.getElementById('settingsBtn').addEventListener('click', showSettings);
  document.getElementById('overlay').addEventListener('input', onSettingInput);
  document.getElementById('overlay').addEventListener('change', onSettingInput);
  document.getElementById('outfitBtn').addEventListener('click', showOutfit);
  document.getElementById('pagellaBtn').addEventListener('click', showPagella);
  document.getElementById('ghPause').addEventListener('click', pauseGame);

  /* Action bar: tap games get 'primary' on press; hold games also get
   * 'release' when the finger lifts or slides off. */
  const actionBar = document.getElementById('actionBar');
  const release = () => {
    const btn = document.getElementById('actionBtn');
    if (btn) btn.classList.remove('is-held');
    if (active && !paused && !gameOver) active.action('release');
  };
  bindInstantButton(actionBar, (btn, event) => {
    if (!active || paused || gameOver) return;
    active.action('primary');
    if (actionBar.dataset.kind === 'hold') {
      btn.classList.add('is-held');
      // Keyboard "clicks" (Enter/Space on the focused button) have no lift: auto-release.
      if (event && event.type === 'click') setTimeout(release, 260);
    }
  });
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) {
    actionBar.addEventListener(type, () => { if (actionBar.dataset.kind === 'hold') release(); });
  }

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
    if (action === 'howto-play') {
      const id = actionBtn.getAttribute('data-id');
      Save.markHowto(id);
      openGame(id, { skipHowto: true });
      return;
    } else if (action === 'howto-pause') {
      if (currentId) UI.showOverlay(UI.howtoHtml(currentId, true), { kind: 'pause' });
    } else if (action === 'howto-reset') {
      Save.resetHowto();
      UI.toast(t('settings.howtoDone'));
    } else if (action === 'share-result') {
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
    if (event.repeat) return;
    active.key && active.key(event.code);
  });

  document.addEventListener('keyup', (event) => {
    if (!active || paused || gameOver) return;
    if (active.keyUp) active.keyUp(event.code);
  });

  document.addEventListener('visibilitychange', () => {
    if (autoPause && document.hidden && active && !paused && !gameOver) {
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

function tick(dt) {
  if (!paused) {
    if (active && !gameOver) active.update(dt);
    if (pendingEnd) {
      pendingEnd.left -= dt;
      if (pendingEnd.left <= 0) {
        const job = pendingEnd;
        pendingEnd = null;
        endGame(job.id, job.result);
      }
    }
    FX.update(dt);
  }
}

function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  tick(dt);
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
  Settings.apply();
  Settings.onChange(() => { Stage3D.reduced = Settings.reducedMotion(); });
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
        open: (id) => openGame(id, { skipHowto: true }),
        openWithHowto: (id) => openGame(id),
        settings: Settings,
        /* Deterministic test hooks: advance the game loop by fixed steps. */
        step(seconds = 1) {
          const n = Math.max(1, Math.round(seconds * 60));
          for (let i = 0; i < n; i++) tick(1 / 60);
          draw(0);
        },
        state: () => (active && active._state) || null,
        current: () => currentId,
        autoPause(on) { autoPause = !!on; },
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
