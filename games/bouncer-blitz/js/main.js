// Entry point: loads Blender 2.5D sprites & 3D GLB models, binds mode selector, HUD & PWA install/SW.
import { AssetStore } from './assets.js';
import { SoundEngine } from './audio.js';
import { Game } from './game.js';
import { STORAGE_KEYS } from './config.js';
import { QUALITY_PRESETS } from './quality.js';
import { DIFFICULTIES, getDifficulty } from './balance.js';

const $ = (id) => document.getElementById(id);
const CHIP_LABELS = { bat: 'BAT', katana: 'KAT', ak47: 'AK', smg: 'SMG', shotgun: 'SG', revolver: 'HC', launcher: 'GL', flamer: 'FL' };

async function bootstrap() {
  const canvas = $('game-canvas');
  const glCanvas = $('gl-canvas');
  const startScreen = $('start-screen');
  const pauseScreen = $('pause-screen');
  const gameoverScreen = $('gameover-screen');
  const hud = $('hud');
  const loadingBar = $('loading-fill');
  const playBtn = $('btn-play');
  const installBtn = $('btn-install');

  // Mode selector buttons
  const modeTopdownBtn = $('mode-topdown');
  const mode3dBtn = $('mode-3d');
  const guideTouch = $('guide-touch');
  const guideDesktop = $('guide-desktop');
  const qualityBtns = Array.from(document.querySelectorAll('.qual-btn'));
  const qualityStatusStart = $('quality-status-start');
  const qualityStatusPause = $('quality-status-pause');

  // HUD refs
  const hpFill = $('hp-fill');
  const hpText = $('hp-text');
  const weaponNameEl = $('weapon-name');
  const weaponNextEl = $('weapon-next');
  const weaponFillEl = $('weapon-fill');
  const actionWeaponTitle = $('action-weapon-title');
  const ammoText = $('ammo-text');
  const reloadArc = $('reload-arc-progress');
  const dashArc = $('dash-arc-progress');
  const scoreEl = $('hud-score');
  const waveEl = $('hud-wave');
  const comboEl = $('hud-combo');
  const buffBar = $('buff-bar');
  const bossWrap = $('boss-bar-wrap');
  const bossNameEl = $('boss-name');
  const bossFill = $('boss-hp-fill');
  const waveBanner = $('wave-banner');
  const waveBannerTitle = $('wave-banner-title');
  const waveBannerSub = $('wave-banner-sub');

  const btnAutoAim = $('btn-autoaim');
  const btnSound = $('btn-sound');
  const btnPause = $('btn-pause');
  const btnDash = $('btn-dash');
  const btnReload = $('btn-reload');
  const btnSwap = $('btn-swap');
  const swapNext = $('swap-next');
  const arsenalEl = $('arsenal');
  const diffPicker = $('diff-picker');
  const diffDesc = $('diff-desc');
  const bestWaveStartEl = $('start-best-wave');
  const upgradeScreen = $('upgrade-screen');
  const upgradeChoicesEl = $('upgrade-choices');

  const bestStartEl = $('start-high-score');

  // Register PWA Service Worker
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js', { scope: './' }).catch((err) => {
        console.warn('SW registration skipped:', err);
      });
    });
  }

  // Handle PWA beforeinstallprompt for "Install App" button
  let deferredInstallPrompt = null;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    installBtn.classList.remove('hidden');
  });

  installBtn.addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    try { await deferredInstallPrompt.userChoice; } catch (_) {}
    deferredInstallPrompt = null;
    installBtn.classList.add('hidden');
  });

  window.addEventListener('appinstalled', () => {
    installBtn.classList.add('hidden');
  });

  const assets = new AssetStore();
  const audio = new SoundEngine();

  let bannerTimeout = null;
  const uiCallbacks = {
    onStateChange(mode) {
      startScreen.classList.toggle('hidden', mode !== 'menu');
      pauseScreen.classList.toggle('hidden', mode !== 'paused');
      gameoverScreen.classList.toggle('hidden', mode !== 'gameover');
      upgradeScreen.classList.toggle('hidden', mode !== 'upgrade');
      hud.classList.toggle('hidden', mode !== 'playing');
    },
    onWaveBanner(title, sub, isBoss) {
      waveBannerTitle.textContent = title;
      waveBannerSub.textContent = sub;
      waveBanner.classList.toggle('boss', Boolean(isBoss));
      waveBanner.classList.remove('hidden');
      waveBanner.classList.add('show');
      clearTimeout(bannerTimeout);
      bannerTimeout = setTimeout(() => {
        waveBanner.classList.remove('show');
        setTimeout(() => waveBanner.classList.add('hidden'), 320);
      }, isBoss ? 2500 : 1750);
    },
    onHudUpdate(data) {
      const hpPct = Math.max(0, Math.min(100, (data.hp / data.maxHp) * 100));
      hpFill.style.width = `${hpPct}%`;
      hpFill.classList.toggle('low', hpPct < 30);
      hpText.textContent = data.shieldHp > 0
        ? `${Math.ceil(data.hp)}/${data.maxHp} +${Math.ceil(data.shieldHp)}◈`
        : `${Math.ceil(data.hp)}/${data.maxHp}`;

      weaponNameEl.textContent = data.weaponName;
      weaponNextEl.textContent = data.nextWeaponName ? `${data.nextWeaponName} in ${data.killsToNext}` : `${data.arsenal.length}/8 WEAPONS`;
      weaponFillEl.style.width = `${Math.round(data.upgradeProgress * 100)}%`;

      actionWeaponTitle.textContent = data.weaponShort;
      actionWeaponTitle.style.fontSize = data.weaponShort.length > 6 ? '8px' : '';
      const circ = 163.36;
      ammoText.classList.remove('empty');
      if (data.weaponKind === 'melee') {
        ammoText.textContent = data.slashStyle === 'blade' ? 'SLASH' : 'SWING';
        ammoText.classList.remove('low');
        reloadArc.style.strokeDashoffset = String(circ * (1 - data.upgradeProgress));
        reloadArc.style.stroke = data.slashStyle === 'blade' ? '#22d3ee' : '#f59e0b';
      } else {
        const lowMark = Math.max(2, Math.round(data.magSize * 0.25));
        if (data.reloading) {
          ammoText.innerHTML = `RLD<br><span class="ammo-reserve">+${data.reserve}</span>`;
        } else if (data.ammo <= 0 && data.reserve <= 0) {
          ammoText.textContent = 'EMPTY';
          ammoText.classList.add('empty');
        } else {
          ammoText.innerHTML = `${data.ammo}<br><span class="ammo-reserve">+${data.reserve}</span>`;
        }
        ammoText.classList.toggle('low', !data.reloading && data.ammo <= lowMark);
        const rProg = data.reloading ? data.reloadProgress : data.ammo / data.magSize;
        reloadArc.style.strokeDashoffset = String(circ * (1 - Math.max(0, Math.min(1, rProg))));
        reloadArc.style.stroke = data.reloading ? '#38bdf8' : (data.ammo <= lowMark ? '#fb7185' : '#facc15');
      }

      // Arsenal chips: rebuilt only when something visible changes (keeps taps reliable).
      const sig = data.arsenal.map((a) => `${a.id}:${a.total}:${a.active ? 1 : 0}`).join('|');
      if (sig !== arsenalSig) {
        arsenalSig = sig;
        arsenalEl.innerHTML = data.arsenal.map((a) => {
          const cls = `arsenal-chip${a.active ? ' active' : ''}${a.gun && a.total <= 0 ? ' empty' : ''}`;
          const ammoLabel = a.gun ? (a.total > 0 ? a.total : '0') : '∞';
          return `<button type="button" class="${cls}" data-slot="${a.slot}" aria-label="${a.short}">${CHIP_LABELS[a.id] || a.short}<b>${ammoLabel}</b></button>`;
        }).join('');
        const usable = data.arsenal.filter((a) => !a.gun || a.total > 0);
        const idx = usable.findIndex((a) => a.active);
        const nxt = usable.length > 1 ? usable[(idx + 1) % usable.length] : null;
        swapNext.textContent = nxt ? nxt.short : '—';
        btnSwap.classList.toggle('hidden', data.arsenal.length < 2);
      }

      const dProg = Math.max(0, Math.min(1, data.dashProgress));
      dashArc.style.strokeDashoffset = String(circ * (1 - dProg));
      btnDash.classList.toggle('ready', dProg >= 0.999);

      scoreEl.textContent = data.score.toLocaleString();
      waveEl.textContent = data.endless ? `OT W${data.wave}` : `L${data.level} W${data.waveInLevel}/3`;
      waveEl.style.color = data.difficulty.color;
      if (data.combo > 1) {
        comboEl.textContent = `x${data.combo}`;
        comboEl.classList.remove('hidden');
      } else {
        comboEl.classList.add('hidden');
      }

      const pills = [];
      if (data.buffs.overdrive > 0) pills.push(`<span class="buff-pill od">OVERDRIVE ${data.buffs.overdrive.toFixed(1)}s</span>`);
      if (data.buffs.piercing > 0) pills.push(`<span class="buff-pill ap">PIERCING ${data.buffs.piercing.toFixed(1)}s</span>`);
      if (data.buffs.speed > 0) pills.push(`<span class="buff-pill spd">SPEED ${data.buffs.speed.toFixed(1)}s</span>`);
      if (data.buffs.shield > 0) pills.push(`<span class="buff-pill sh">SHIELD ${data.buffs.shield.toFixed(1)}s</span>`);
      if (data.buffs.magnet > 0) pills.push(`<span class="buff-pill mg">MAGNET ${data.buffs.magnet.toFixed(1)}s</span>`);
      if (data.buffs.double > 0) pills.push(`<span class="buff-pill dd">x2 DMG ${data.buffs.double.toFixed(1)}s</span>`);
      if (data.buffs.slowmo > 0) pills.push(`<span class="buff-pill sm">SLOW-MO ${data.buffs.slowmo.toFixed(1)}s</span>`);
      buffBar.innerHTML = pills.join('');

      if (data.boss) {
        bossWrap.classList.remove('hidden');
        bossNameEl.textContent = data.boss.name;
        bossFill.style.width = `${Math.max(0, (data.boss.hp / data.boss.maxHp) * 100)}%`;
      } else {
        bossWrap.classList.add('hidden');
      }
    },
    onGameOver(stats) {
      $('go-score').textContent = stats.score.toLocaleString();
      $('go-best').textContent = stats.highScore.toLocaleString();
      $('go-kills').textContent = stats.kills.toLocaleString();
      $('go-wave').textContent = `L${stats.level} • W${stats.wave}`;
      $('go-diff').textContent = stats.difficulty;
      syncDiffUI();
    },
    onUpgradeChoices(choices, mods, info) {
      $('upgrade-badge').textContent = info.levelCleared ? `${info.levelName} CLEARED!` : `WAVE ${info.clearedWave} CLEARED`;
      $('upgrade-heading').textContent = 'PICK AN UPGRADE';
      $('upgrade-sub').textContent = info.levelCleared && info.nextLevel
        ? `Next: ${info.nextLevel.endless ? 'OVERTIME — endless waves' : `LEVEL ${info.nextLevel.levelNumber} — ${info.nextLevel.level.name}`}`
        : 'Upgrades last for the whole run.';
      upgradeChoicesEl.innerHTML = choices.map((u) => {
        const rank = (mods.ranks[u.id] || 0) + 1;
        return `<button type="button" class="upgrade-btn" data-upgrade="${u.id}">
          <span class="upgrade-icon" aria-hidden="true">${u.icon}</span>
          <span class="upgrade-text"><span class="upgrade-name">${u.name}</span>
          <span class="upgrade-desc">${u.desc}</span>
          <span class="upgrade-rank">RANK ${rank}/${u.max}</span></span>
        </button>`;
      }).join('');
      // Ignore taps for a moment so a held fire touch does not pick a card by accident.
      upgradeChoicesEl.dataset.armedAt = String(performance.now() + 450);
    },
    onQualityChange(info) {
      syncQualityUI(info);
    },
  };

  function syncQualityUI(info) {
    const pref = info ? info.pref : game.qualityPref;
    const tier = info ? info.tier : game.qualityTier;
    const preset = QUALITY_PRESETS[tier] || QUALITY_PRESETS.medium;
    const labelText = pref === 'auto'
      ? `AUTO • ${preset.label} (${preset.sub})`
      : `${preset.label} • ${preset.sub}`;
    if (qualityStatusStart) qualityStatusStart.textContent = labelText;
    if (qualityStatusPause) qualityStatusPause.textContent = labelText;
    for (const btn of qualityBtns) {
      const active = btn.dataset.quality === pref;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
  }

  let arsenalSig = '';
  const game = new Game(canvas, glCanvas, assets, audio, uiCallbacks);
  if (/[?&]debug\b/.test(location.search)) window.__bb = game;

  function syncDiffUI() {
    const d = getDifficulty(game.difficultyId);
    for (const btn of diffPicker.querySelectorAll('.diff-btn')) {
      const active = btn.dataset.diff === d.id;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
    diffDesc.textContent = `ENEMY HP x${d.hp.toFixed(2)} • ATTACK x${d.damage.toFixed(2)}`;
    diffDesc.style.color = d.color;
    const rec = game.records[d.id];
    bestStartEl.textContent = rec.best.toLocaleString();
    bestWaveStartEl.textContent = rec.bestWave ? `WAVE ${rec.bestWave}` : '—';
  }

  diffPicker.innerHTML = DIFFICULTIES.map((d) => `<button type="button" class="diff-btn" data-diff="${d.id}" style="--diff-color:${d.color}" aria-pressed="false">${d.name}</button>`).join('');
  diffPicker.addEventListener('click', (e) => {
    const btn = e.target.closest('.diff-btn');
    if (!btn) return;
    game.setDifficulty(btn.dataset.diff);
    syncDiffUI();
  });
  syncDiffUI();

  upgradeChoicesEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.upgrade-btn');
    if (!btn) return;
    if (performance.now() < Number(upgradeChoicesEl.dataset.armedAt || 0)) return;
    game.chooseUpgrade(btn.dataset.upgrade);
  });

  arsenalEl.addEventListener('pointerdown', (e) => {
    const chip = e.target.closest('.arsenal-chip');
    if (!chip) return;
    e.preventDefault();
    e.stopPropagation();
    game.input.queueWeaponSelect({ slot: Number(chip.dataset.slot) });
  });

  // Preload both Blender 2.5D sprites AND Blender 3D .glb models in parallel
  playBtn.disabled = true;
  playBtn.textContent = 'LOADING BLENDER ASSETS...';
  let p2d = 0;
  let p3d = 0;
  const updateProgress = () => {
    if (loadingBar) loadingBar.style.width = `${Math.round(((p2d + p3d) * 0.5) * 100)}%`;
  };
  await Promise.all([
    assets.loadAll((p) => { p2d = p; updateProgress(); }),
    game.load3DModels((p) => { p3d = p; updateProgress(); }),
  ]);

  playBtn.disabled = false;
  playBtn.textContent = 'PLAY NOW';
  const loadingWrap = $('loading-wrap');
  if (loadingWrap) loadingWrap.classList.add('hidden');

  const syncModeUI = () => {
    const is3d = game.viewMode === 'tps3d';
    modeTopdownBtn.classList.toggle('active', !is3d);
    modeTopdownBtn.setAttribute('aria-pressed', String(!is3d));
    mode3dBtn.classList.toggle('active', is3d);
    mode3dBtn.setAttribute('aria-pressed', String(is3d));

    if (is3d) {
      guideTouch.innerHTML = '<strong>MOBILE 3D</strong><span>Left Stick: Move / Strafe</span><span>Right Drag: Turn &amp; Auto-Fire</span><span>Dash, Reload, Swap &amp; Auto-Aim</span>';
      guideDesktop.innerHTML = '<strong>DESKTOP 3D</strong><span>WASD: Move / Strafe</span><span>Mouse / Q-E: Turn • Click: Shoot</span><span>Space: Dash • R: Reload</span><span>1-8 / Wheel / Tab: Weapons</span>';
    } else {
      guideTouch.innerHTML = '<strong>MOBILE TOUCH</strong><span>Left Stick: Move 360°</span><span>Right Stick: Aim &amp; Auto-Fire</span><span>Dash, Reload, Swap &amp; Auto-Aim</span>';
      guideDesktop.innerHTML = '<strong>DESKTOP</strong><span>WASD / Arrows: Move</span><span>Mouse + Click: Aim &amp; Shoot</span><span>Space/Shift: Dash • R: Reload</span><span>1-8 / Wheel / Tab: Weapons</span>';
    }
  };

  game.init();
  syncModeUI();
  syncQualityUI();

  for (const btn of qualityBtns) {
    btn.addEventListener('click', () => {
      game.setQualityPreference(btn.dataset.quality);
    });
  }

  modeTopdownBtn.addEventListener('click', () => {
    game.setViewMode('topdown');
    syncModeUI();
  });
  mode3dBtn.addEventListener('click', () => {
    game.setViewMode('tps3d');
    syncModeUI();
  });

  const syncToggles = () => {
    btnAutoAim.classList.toggle('active', game.input.autoAim);
    btnAutoAim.textContent = game.input.autoAim ? 'AUTO: ON' : 'AUTO: OFF';
    btnSound.classList.toggle('muted', audio.muted);
    btnSound.textContent = audio.muted ? '🔇' : '🔊';
  };
  syncToggles();

  const unlockOnce = () => audio.unlock();
  window.addEventListener('pointerdown', unlockOnce, { passive: true });
  window.addEventListener('keydown', unlockOnce, { passive: true });

  playBtn.addEventListener('click', () => game.startGame());
  $('btn-play-again').addEventListener('click', () => game.startGame());
  $('btn-resume').addEventListener('click', () => game.togglePause());
  $('btn-restart-pause').addEventListener('click', () => game.startGame());
  $('btn-menu-pause').addEventListener('click', () => game.returnToMenu());
  $('btn-menu-go').addEventListener('click', () => game.returnToMenu());
  btnPause.addEventListener('click', () => game.togglePause());

  btnAutoAim.addEventListener('click', (e) => {
    e.stopPropagation();
    game.input.toggleAutoAim();
    syncToggles();
  });

  btnSound.addEventListener('click', (e) => {
    e.stopPropagation();
    audio.toggleMute();
    syncToggles();
  });

  const bindTouchAction = (el, fn) => {
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      audio.unlock();
      fn();
    }, { passive: false });
  };
  bindTouchAction(btnDash, () => game.input.queueDash());
  bindTouchAction(btnSwap, () => game.input.queueWeaponSelect({ cycle: 1 }));
  bindTouchAction(btnReload, () => {
    if (game.player.weapon.kind === 'melee') {
      game.input.firing = true;
      setTimeout(() => { game.input.firing = false; }, 120);
    } else {
      game.input.queueReload();
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (game.mode === 'playing' || game.mode === 'paused') {
        game.togglePause();
      }
    }
  });
}

bootstrap().catch((err) => {
  console.error('Failed to bootstrap Bouncer Blitz:', err);
});
