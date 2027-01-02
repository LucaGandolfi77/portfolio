// Renderer facade used by main.js. Loads the Blender assets, runs the Three.js scene and the 2D text layer,
// scales quality to the device and falls back to the old canvas drawing when WebGL 2 is missing.
import { PALETTES, clamp, wallTopFor } from './config.js';
import { PICKUPS } from './content.js';

const DISPLAY = '"Arial Narrow", "Avenir Next Condensed", "Franklin Gothic Medium", sans-serif';

// dpr cap, MSAA samples, shadow map, bloom
const TIERS = [
  { name: 'low', dpr: 1, samples: 0, shadow: 0, bloom: 0 },
  { name: 'medium', dpr: 1.5, samples: 4, shadow: 1024, bloom: 0.42 },
  { name: 'high', dpr: 2, samples: 4, shadow: 2048, bloom: 0.46 }
];

function hasWebGL() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return Boolean(gl);
  } catch {
    return false;
  }
}

function startTier() {
  const asked = new URLSearchParams(globalThis.location?.search || '').get('quality');
  const named = TIERS.findIndex((tier) => tier.name === asked);
  if (named >= 0) return { tier: named, locked: true };
  const weak = (navigator.deviceMemory || 8) <= 3 || (navigator.hardwareConcurrency || 8) <= 4;
  const touch = globalThis.matchMedia?.('(pointer: coarse)').matches;
  return { tier: weak ? 0 + Number(!touch) : touch ? 1 : 2, locked: false };
}

export function createRenderer(canvas) {
  let width = 1;
  let height = 1;
  let theme = 'royal';
  let reducedMotion = false;
  let shakeEnabled = true;
  let shake = 0;
  let time = 0;
  let floats = [];
  let engine = null;       // the 3D scene once loaded
  let flat = null;         // the 2D fallback
  let ready = false;
  let fade = 0;
  let wasRun = null;
  let themeJob = 0;
  let { tier, locked } = startTier();
  const slow = { time: 0, frames: 0 };

  const text = document.createElement('canvas');
  text.className = 'fx-text';
  text.setAttribute('aria-hidden', 'true');
  canvas.after(text);
  const tc = text.getContext('2d');
  let textDirty = false;

  async function boot() {
    if (!hasWebGL()) {
      await useFlat('This browser has no WebGL 2, so the siege is drawn in 2D.');
      return;
    }
    try {
      const [THREE, assets, stageMod, actorsMod, postMod] = await Promise.all([
        import('../vendor/three.js'), import('./assets.js'), import('./stage.js'), import('./actors.js'), import('./post.js')
      ]);
      const [core, pack] = await Promise.all([assets.loadCore(), assets.loadTheme(theme)]);
      const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      renderer.info.autoReset = false;
      const stage = stageMod.createStage(renderer, core);
      const actors = actorsMod.createActors(stage, core);
      engine = { renderer, stage, actors, post: postMod.createPost(renderer), assets, shown: theme, shared: (await import('./materials.js')).shared };
      actors.setCalm(reducedMotion);
      stage.resize(width, height);
      stage.setTheme(theme, pack);
      applySize();
      await engine.post.warm(stage.scene, stage.camera, TIERS[tier].bloom > 0);
      if (engine.shown !== theme) setTheme(theme);
      canvas.addEventListener('webglcontextlost', (event) => event.preventDefault());
      ready = true;
      document.body.dataset.scene = '3d';
    } catch (error) {
      console.warn('3D scene unavailable, using the 2D one:', error);
      await useFlat('The 3D scene could not be loaded, so the siege is drawn in 2D.');
    }
  }

  async function useFlat(message) {
    const { createRenderer: createFlat } = await import('./render2d.js');
    // a canvas that already holds a WebGL context cannot switch to 2D: draw on a twin above it
    let target = canvas;
    if (engine || !canvas.getContext('2d', { alpha: false })) {
      target = document.createElement('canvas');
      target.className = 'flat-canvas';
      canvas.after(target);
    }
    engine = null;
    flat = createFlat(target);
    flat.setTheme(theme);
    flat.setReducedMotion(reducedMotion);
    flat.resize(width, height);
    ready = true;
    document.body.dataset.scene = '2d';
    const note = document.getElementById('scene-note');
    if (note) {
      note.textContent = message;
      note.hidden = false;
      setTimeout(() => {
        note.hidden = true;
      }, 6000);
    }
  }

  function applySize() {
    const quality = TIERS[tier];
    const dpr = Math.min(quality.dpr, globalThis.devicePixelRatio || 1);
    engine.renderer.setPixelRatio(dpr);
    engine.renderer.setSize(width, height, false);
    engine.post.setSize(Math.round(width * dpr), Math.round(height * dpr), quality.samples);
    engine.post.setStrength(quality.bloom);
    engine.stage.setShadows(quality.shadow);
  }

  function resize(nextWidth, nextHeight) {
    width = Math.max(280, Math.round(nextWidth));
    height = Math.max(420, Math.round(nextHeight));
    const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
    text.width = Math.round(width * dpr);
    text.height = Math.round(height * dpr);
    tc.setTransform(dpr, 0, 0, dpr, 0, 0);
    flat?.resize(width, height);
    if (engine) {
      engine.stage.resize(width, height);
      applySize();
    }
  }

  function setTheme(next) {
    if (!PALETTES[next]) return;
    theme = next;
    flat?.setTheme(next);
    if (!engine || engine.shown === next) return;
    const job = ++themeJob;
    engine.assets.loadTheme(next).then((pack) => {
      if (job !== themeJob || !engine) return;
      engine.shown = next;
      engine.stage.setTheme(next, pack);
      fade = 0;
    }).catch(() => {});
  }

  function setReducedMotion(value) {
    reducedMotion = Boolean(value);
    flat?.setReducedMotion(reducedMotion);
    engine?.actors.setCalm(reducedMotion);
  }

  function addFloat(x, y, label, color, size = 12) {
    floats.push({ x, y, label, color, size, life: 1 });
    if (floats.length > 30) floats.splice(0, floats.length - 30);
  }

  function jolt(amount) {
    if (shakeEnabled && !reducedMotion) shake = Math.max(shake, amount);
  }

  function handleEvent(event) {
    if (!event) return;
    if (flat) {
      flat.handleEvent(event);
      return;
    }
    if (!engine) return;
    const p = PALETTES[theme];
    const { burst, shock, playKing, guardBlock } = engine.actors;
    const { x, y } = event;
    const mid = width / 2;
    const top = wallTopFor(height);
    switch (event.type) {
      case 'shoot':
        playKing('shoot');
        burst('spark', x, y, p.shot, { count: 4, speed: 70, size: 3, gravity: 0, life: 0.25, z: 11, glow: 1.6 });
        break;
      case 'hit': {
        const wet = event.enemy === 'slime';
        const tint = { slime: p.enemy, bat: p.stoneLight, runner: p.runner, brute: p.boulder, boss: p.boss }[event.enemy] || p.enemy;
        burst(wet ? 'splash' : 'chunk', x, y, tint, { count: event.crit ? 9 : 5, speed: event.crit ? 180 : 100, size: 2.6, life: 0.45 });
        if (event.crit) {
          burst('spark', x, y, p.accent, { count: 9, speed: 230, size: 5, gravity: 0, life: 0.4, glow: 2.4 });
          shock(x, y, 34);
          addFloat(x, y - 10, 'BULLSEYE', p.accent, 11);
        }
        break;
      }
      case 'kill': {
        const boss = event.enemy === 'boss';
        const tint = { slime: p.enemy, bat: '#8b7fd6', runner: p.runner, brute: p.boulder, boss: p.boss }[event.enemy] || p.enemy;
        burst(event.enemy === 'slime' ? 'splash' : 'chunk', x, y, tint, { count: boss ? 42 : 15, speed: boss ? 290 : 170, size: boss ? 6 : 4, life: boss ? 0.95 : 0.6 });
        burst('puff', x, y, '#cfc6da', { count: boss ? 14 : 4, speed: boss ? 130 : 50, size: boss ? 16 : 9, gravity: -30, life: 0.55 });
        if (event.enemy === 'runner' || boss) burst('spark', x, y, '#ff9a3c', { count: boss ? 26 : 9, speed: 210, size: 4, gravity: 60, glow: 2.6 });
        if (boss) shock(x, y, 120, 0.6);
        addFloat(x, y - 8, `+${event.points}`, event.crit ? p.accent : p.text, event.crit ? 15 : 12);
        jolt(event.crit ? 4 : 2);
        break;
      }
      case 'wallHit':
        playKing('hurt');
        burst('chunk', x, y, p.stoneLight, { count: 18, speed: 200, size: 4.5, z: 7, life: 0.8, up: 0.8 });
        burst('puff', x, y, '#b9b0c4', { count: 7, speed: 80, size: 13, gravity: -20, z: 7, life: 0.7 });
        burst('spark', x, y, p.danger, { count: 10, speed: 200, size: 4, z: 8, glow: 2 });
        addFloat(x, y - 14, `-${event.damage ?? 1}`, p.danger, 18);
        jolt(12);
        break;
      case 'blocked':
        guardBlock();
        burst('spark', x, y, p.accent, { count: 14, speed: 190, size: 4.5, gravity: 120, z: 8, glow: 2.2 });
        shock(x, y, 46);
        addFloat(x, y - 16, 'BLOCKED', p.accent, 11);
        jolt(4);
        break;
      case 'pickup':
        burst('spark', x, y, PICKUPS[event.id]?.color || p.pickup, { count: 16, speed: 170, size: 4.5, gravity: 60, glow: 2.2 });
        shock(x, y, 40);
        addFloat(x, y - 16, event.name, p.accent, 10);
        break;
      case 'heal':
        burst('spark', mid, top - 55, p.hp, { count: 15, speed: 110, size: 4.5, gravity: -60, z: 11, glow: 2 });
        addFloat(mid, top - 80, `+${event.amount}`, p.hp, 15);
        break;
      case 'shatter':
        burst('chunk', x, y, p.boulder, { count: 15, speed: 170, size: 4, life: 0.7 });
        burst('puff', x, y, '#a9a2b8', { count: 4, speed: 50, size: 9, gravity: -10 });
        break;
      case 'summon':
        burst('splash', x, y, p.enemyDark, { count: 10, speed: 100, size: 3.5, gravity: -30 });
        break;
      case 'boss':
        jolt(9);
        addFloat(mid, height * 0.34, 'WARLORD', p.danger, 22);
        break;
      case 'volley':
        playKing('shoot');
        burst('spark', mid, top - 45, p.accent, { count: 26, speed: 260, size: 5, gravity: 0, z: 11, glow: 2.4 });
        shock(mid, top - 40, 70);
        jolt(5);
        break;
      case 'gameover':
        playKing('fall');
        burst('chunk', mid, top, p.stoneLight, { count: 34, speed: 280, size: 5.5, z: 8, life: 1.1, up: 0.8 });
        burst('puff', mid, top, '#b9b0c4', { count: 14, speed: 130, size: 18, gravity: -20, z: 8, life: 1 });
        jolt(16);
        break;
      default:
        break;
    }
  }

  function drawText(dt) {
    if (!floats.length && !textDirty) return;
    tc.clearRect(0, 0, width, height);
    textDirty = floats.length > 0;
    tc.textAlign = 'center';
    tc.textBaseline = 'middle';
    tc.lineJoin = 'round';
    for (let i = floats.length - 1; i >= 0; i -= 1) {
      const f = floats[i];
      f.y -= 24 * dt;
      f.life -= 1.15 * dt;
      if (f.life <= 0) {
        floats.splice(i, 1);
        continue;
      }
      tc.globalAlpha = clamp(f.life * 1.4, 0, 1);
      tc.font = `900 ${f.size}px ${DISPLAY}`;
      tc.lineWidth = Math.max(2.5, f.size * 0.22);
      tc.strokeStyle = 'rgba(8, 6, 20, .72)';
      tc.strokeText(f.label, f.x, f.y);
      tc.fillStyle = f.color;
      tc.fillText(f.label, f.x, f.y);
    }
    tc.globalAlpha = 1;
  }

  /** Steps quality down when frames stay slow while playing; it never bounces back up. */
  function watchSpeed(dt, moving) {
    if (locked || !moving || tier === 0 || document.hidden) return;
    slow.time += dt;
    slow.frames += 1;
    if (slow.time < 2.5) return;
    const average = slow.time / slow.frames;
    slow.time = slow.frames = 0;
    if (average > 0.024) {
      tier -= 1;
      applySize();
    }
  }

  function draw(run, dt = 0.016, moving = true) {
    const step = clamp(dt, 0, 0.05);
    time += step;
    if (flat) {
      flat.draw(run, step);
      return;
    }
    if (!engine || !ready) return;
    const { renderer, stage, actors, post, shared } = engine;
    if (run !== wasRun) {
      if (Boolean(run) !== Boolean(wasRun)) fade = 0;
      actors.reset();
      floats = [];
      textDirty = true;
      wasRun = run;
    }
    stage.setTitle(!run);
    fade = reducedMotion ? 1 : Math.min(1, fade + step * 3.2);
    shake = Math.max(0, shake - step * 34);
    const on = shake > 0.2 && shakeEnabled && !reducedMotion;
    stage.shake(on ? (Math.random() - 0.5) * shake : 0, on ? (Math.random() - 0.5) * shake : 0);
    const wind = run ? clamp(run.wind / 150, -1, 1) : 0.25;
    shared.uTime.value = reducedMotion ? 0 : time;
    shared.uWind.value.set(wind, reducedMotion ? 0 : 0.6 + Math.abs(wind));
    stage.update(time, reducedMotion);
    actors.update(run, step, time, moving);
    renderer.info.reset();
    if (TIERS[tier].bloom > 0) post.render(stage.scene, stage.camera, fade);
    else {
      renderer.setRenderTarget(null);
      renderer.render(stage.scene, stage.camera);
    }
    drawText(moving || !run ? step : 0);
    watchSpeed(dt, run && moving);
  }

  const loaded = boot();

  return {
    resize,
    setTheme,
    setReducedMotion,
    setShake(value) {
      shakeEnabled = Boolean(value);
    },
    handleEvent,
    draw,
    loaded,
    get ready() {
      return ready && (flat || engine.shown === theme);
    },
    get info() {
      if (!engine) return { scene: flat ? '2d' : 'loading' };
      const { render, memory, programs } = engine.renderer.info;
      return { scene: '3d', tier: TIERS[tier].name, calls: render.calls, triangles: render.triangles, geometries: memory.geometries, textures: memory.textures, programs: programs.length };
    },
    get palette() {
      return PALETTES[theme];
    }
  };
}
