import { loadSave, writeSave } from './state.js';
import { createSim, stepSim, triggerDash } from './sim.js';
import { createRenderer } from './renderer.js';
import { createInput } from './input.js';
import { createUI } from './ui.js';
import { initAudio, sfx } from './audio.js';

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

async function boot() {
  const canvas = document.getElementById('game');
  const splash = document.getElementById('splash');
  const btnStart = document.getElementById('btn-start');
  const btnDash = document.getElementById('btn-dash');

  const save = loadSave();
  const renderer = await createRenderer(canvas, save.chapter || 1);

  let ui = null;
  const events = {
    onPopup: (x, z, text, color) => ui?.spawnPopup(x, z, text, color),
    onPowerup: (cfg) => {
      sfx.upgrade();
      ui?.showToast(`${cfg.icon} ${cfg.name[save.lang || 'en'].toUpperCase()}!`);
    },
    onDevour: (e) => {
      sfx.devour();
      renderer.spawnBurst(e.x, e.z, e.kind === 'BossMech' ? 0xffaa00 : 0x00ff9d, e.kind === 'BossMech' ? 24 : 9);
    },
    onDeposit: (m, d) => {
      sfx.deposit();
      writeSave(save);
      if (m > 0 || d > 0) ui?.spawnPopup(0, 0, `+${m}🥩` + (d ? ` +${d}🧬` : ''), '#00e5ff');
    },
    onLevelUp: (lvl) => {
      sfx.levelUp();
      renderer.triggerShake(0.35);
      writeSave(save);
      ui?.showToast(`EVOLVED TO LEVEL ${lvl}!`);
    },
    onQuestComplete: (q) => {
      sfx.levelUp();
      writeSave(save);
      ui?.showToast(`QUEST COMPLETE! +${q.rewardMeat}🥩 +${q.rewardDna}🧬`);
    },
    onBossDefeated: () => {
      renderer.triggerShake(0.6);
      ui?.showToast('COMMANDER VANCE DEFEATED!');
    },
    onDash: () => {
      sfx.dash();
      renderer.spawnBurst(sim.player.x, sim.player.z, 0x00e5ff, 8);
    },
    onEnemyShoot: () => sfx.shoot(),
    onPlayerHit: () => {
      sfx.hit();
      renderer.triggerShake(0.22);
    },
    onRespawn: () => {
      sfx.hit();
      ui?.showToast('RECOVERING AT BIO-POD...');
    }
  };

  const sim = createSim(save, events);
  ui = createUI(sim, renderer, () => writeSave(save));

  const handleDash = () => triggerDash(sim);
  btnDash.addEventListener('click', handleDash);
  const input = createInput(
    canvas,
    document.getElementById('joystick'),
    document.getElementById('joy-knob'),
    handleDash
  );

  let started = false;
  btnStart.addEventListener('click', () => {
    initAudio(save.muted);
    splash.classList.add('hidden');
    started = true;
  });

  // Auto-save every 8s
  setInterval(() => {
    if (started) writeSave(save);
  }, 8000);

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (started) {
      stepSim(sim, input.getVector(), dt);
    }
    renderer.render(sim, dt);
    ui.update();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

boot();
