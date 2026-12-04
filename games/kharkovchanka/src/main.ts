import './style.css';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { PolarAudio } from './audio/PolarAudio';
import { PixelRenderer } from './render/PixelRenderer';
import { ExpeditionSim } from './sim/ExpeditionSim';

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  void navigator.serviceWorker.register('./sw.js', { scope: './' });
}

const app = document.getElementById('app')!;
const audio = new PolarAudio();

function showTitleScreen(): void {
  app.innerHTML = `
    <div class="modal-backdrop" style="background:radial-gradient(circle at top,#142b47,#060b16 70%)">
      <div class="modal-card">
        <div style="text-align:center">
          <div style="font-size:11px;letter-spacing:0.14em;color:var(--ice);font-weight:700">ANTARCTIC EXPEDITION 1958</div>
          <h1 style="margin:4px 0;font-size:24px;color:var(--amber)">KHARKOVCHANKA</h1>
          <p style="font-size:12px;color:var(--muted)">The Long White Silence · 1,500 km to the Pole of Inaccessibility</p>
        </div>
        <div id="title-3d" class="title-canvas"></div>
        <p style="font-size:13px;color:#cbd5e1">
          Pilot the legendary 35-ton Soviet snow cruiser across hidden ice crevasses and -80°C blizzards. Step inside the warm wooden cabin to cook borscht, tend the V-12 diesel heart, and discover why humans cross empty frozen worlds.
        </p>
        <button id="btn-start" class="amber">🧭 Begin Polar Expedition</button>
      </div>
    </div>
  `;

  // Mount Blender 3D Kharkovchanka showcase on Title Screen
  const holder = document.getElementById('title-3d')!;
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(holder.clientWidth || 380, 220);
  holder.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#071224');
  const camera = new THREE.PerspectiveCamera(40, (holder.clientWidth || 380) / 220, 0.1, 60);
  camera.position.set(6.5, 4.2, 6.8);
  camera.lookAt(0, 1.3, 0);
  const sun = new THREE.DirectionalLight('#fef08a', 2.4);
  sun.position.set(5, 8, 6);
  scene.add(sun, new THREE.AmbientLight('#38bdf8', 0.85));

  let cruiser: THREE.Group | null = null;
  new GLTFLoader().load('models/kharkovchanka.glb', (g) => {
    cruiser = g.scene;
    scene.add(cruiser);
  });

  let titleRaf = 0;
  const spin = () => {
    if (cruiser) cruiser.rotation.y += 0.01;
    renderer.render(scene, camera);
    titleRaf = requestAnimationFrame(spin);
  };
  spin();

  document.getElementById('btn-start')!.addEventListener('click', () => {
    cancelAnimationFrame(titleRaf);
    renderer.dispose();
    startExpedition();
  });
}

function startExpedition(): void {
  const sim = new ExpeditionSim(1958);

  app.innerHTML = `
    <canvas id="px-canvas" class="pixel-canvas"></canvas>
    <div class="hud-layer">
      <header class="top-hud interactive" id="top-hud"></header>
      <div class="log-strip interactive" id="log-strip"></div>
      <footer class="controls-dock interactive" id="dock"></footer>
    </div>
    <div id="modal-root"></div>
  `;

  const canvas = document.getElementById('px-canvas') as HTMLCanvasElement;
  const topHud = document.getElementById('top-hud')!;
  const logStrip = document.getElementById('log-strip')!;
  const dock = document.getElementById('dock')!;
  const modalRoot = document.getElementById('modal-root')!;

  const pxRenderer = new PixelRenderer(canvas);
  window.addEventListener('resize', () => pxRenderer.resize());

  let showLetters = false;

  const renderUi = () => {
    const sec = sim.getSectorAt();
    const outC = sim.getOutsideTempC();
    topHud.innerHTML = `
      <span class="stat ice">🧭 ${Math.floor(sim.distanceKm)}/${sim.targetKm} km · ${sec.name}</span>
      <span class="stat ${sim.fuel < 22 ? 'warn' : 'warm'}">⛽ ${Math.round(sim.fuel)}%</span>
      <span class="stat ${sim.hull < 35 ? 'warn' : ''}">🛡 ${Math.round(sim.hull)}%</span>
      <span class="stat ${sim.cabinTempC < 6 ? 'warn' : 'warm'}">🔥 ${Math.round(sim.cabinTempC)}°C</span>
      <span class="stat">💛 ${Math.round(sim.spirit)}%</span>
      <span class="stat ice">❄ ${outC}°C</span>
      <button id="btn-letters" style="min-height:30px;padding:4px 8px;margin-left:auto">✉ ${sim.lettersFound.length}/7</button>
      <button id="btn-mute" style="min-height:30px;padding:4px 8px">${audio.muted ? '🔇' : '🔊'}</button>
    `;

    topHud.querySelector('#btn-mute')!.addEventListener('click', () => {
      audio.muted = !audio.muted;
      renderUi();
    });
    topHud.querySelector('#btn-letters')!.addEventListener('click', () => {
      showLetters = !showLetters;
      renderUi();
    });

    logStrip.textContent = sim.logs[0]?.text ?? sec.subtitle;

    if (sim.viewMode === 'cabin') {
      dock.innerHTML = `
        ${
          sim.activeDialogue
            ? `<div style="background:rgba(15,23,42,0.85);padding:8px;border-radius:10px;border:1px solid ${sim.activeDialogue.color}">
                <strong style="color:${sim.activeDialogue.color}">${sim.activeDialogue.speaker} (${sim.activeDialogue.role})</strong>
                <p style="margin:4px 0 0;font-size:12px">${sim.activeDialogue.lines.join(' ')}</p>
              </div>`
            : ''
        }
        <div class="btn-row">
          <button id="act-borscht" class="amber">🍲 Borscht (-3⛽ +🔥💛)</button>
          <button id="act-tea">🍵 Spiced Tea (-3⛽ +💛)</button>
          <button id="act-stoke">⚙ Stoke V-12 (-6⛽ +🔥⚡)</button>
        </div>
        <div class="btn-row">
          <button id="act-repair" ${sim.spareParts <= 0 || sim.hull >= 100 ? 'disabled' : ''}>🔧 Weld Hull (${sim.spareParts})</button>
          <button id="act-talk" class="ice-btn">💬 Talk to Crew</button>
          <button id="act-ext" class="amber">🚪 Outside Deck</button>
        </div>
      `;
      dock.querySelector('#act-borscht')!.addEventListener('click', () => {
        if (sim.brewMeal('borscht')) audio.playKettle();
        renderUi();
      });
      dock.querySelector('#act-tea')!.addEventListener('click', () => {
        if (sim.brewMeal('tea')) audio.playKettle();
        renderUi();
      });
      dock.querySelector('#act-stoke')!.addEventListener('click', () => {
        sim.stokeEngine();
        renderUi();
      });
      dock.querySelector('#act-repair')!.addEventListener('click', () => {
        sim.repairHull();
        renderUi();
      });
      dock.querySelector('#act-talk')!.addEventListener('click', () => {
        sim.talkToCrew();
        audio.playChime();
        renderUi();
      });
      dock.querySelector('#act-ext')!.addEventListener('click', () => {
        sim.toggleCabin();
        renderUi();
      });
    } else {
      dock.innerHTML = `
        <div class="btn-row">
          <button id="g-park" class="${sim.gear === 'park' ? 'active' : ''}">⏹ PARK</button>
          <button id="g-low" class="${sim.gear === 'low' ? 'active' : ''}">🐢 LOW (Safe)</button>
          <button id="g-high" class="${sim.gear === 'high' ? 'active' : ''}">🚀 HIGH (${Math.round(sim.speedKmh)} km/h)</button>
        </div>
        <div class="btn-row">
          <button id="act-radar" class="ice-btn" ${sim.radarCooldown > 0 ? 'disabled' : ''}>📡 RADAR PULSE ${sim.radarCooldown > 0 ? `(${Math.ceil(sim.radarCooldown)}s)` : ''}</button>
          <button id="act-lights">${sim.lightsOn ? '💡 LIGHTS: ON' : '🌑 LIGHTS: OFF'}</button>
          <button id="act-cabin" class="amber">🔥 STEP INSIDE CABIN</button>
        </div>
      `;
      dock.querySelector('#g-park')!.addEventListener('click', () => {
        sim.setGear('park');
        renderUi();
      });
      dock.querySelector('#g-low')!.addEventListener('click', () => {
        sim.setGear('low');
        renderUi();
      });
      dock.querySelector('#g-high')!.addEventListener('click', () => {
        sim.setGear('high');
        renderUi();
      });
      dock.querySelector('#act-radar')!.addEventListener('click', () => {
        if (sim.pulseRadar()) audio.playRadarPing();
        renderUi();
      });
      dock.querySelector('#act-lights')!.addEventListener('click', () => {
        sim.toggleLights();
        renderUi();
      });
      dock.querySelector('#act-cabin')!.addEventListener('click', () => {
        sim.toggleCabin();
        renderUi();
      });
    }

    // Story Dilemma, Letters, or Ending Modal
    if (showLetters) {
      modalRoot.innerHTML = `
        <div class="modal-backdrop">
          <div class="modal-card">
            <h2>✉ Polar Archive Letters (${sim.lettersFound.length}/7)</h2>
            ${
              sim.lettersFound.length === 0
                ? `<p style="color:var(--muted)">No letters recovered yet. Watch for golden beacons along the plateau.</p>`
                : sim.lettersFound.map((l) => `<p style="font-size:13px;background:#1e293b;padding:8px;border-radius:8px">${l}</p>`).join('')
            }
            <button id="m-close-let" class="amber">Close</button>
          </div>
        </div>
      `;
      modalRoot.querySelector('#m-close-let')!.addEventListener('click', () => {
        showLetters = false;
        renderUi();
      });
    } else if (sim.viewMode === 'dilemma' && sim.activeDilemma) {
      const d = sim.activeDilemma;
      modalRoot.innerHTML = `
        <div class="modal-backdrop">
          <div class="modal-card">
            <h2>📻 ${d.title}</h2>
            <p>${d.prompt}</p>
            ${d.choices.map((c, idx) => `<button class="amber" data-ch="${idx}">${c.label}</button>`).join('')}
          </div>
        </div>
      `;
      modalRoot.querySelectorAll('[data-ch]').forEach((b) => {
        b.addEventListener('click', () => {
          sim.resolveDilemmaChoice(Number(b.getAttribute('data-ch')));
          audio.playChime();
          renderUi();
        });
      });
    } else if (sim.viewMode === 'ending') {
      const isWin = Boolean(sim.ending);
      modalRoot.innerHTML = `
        <div class="modal-backdrop">
          <div class="modal-card">
            <h2 style="color:${isWin ? 'var(--amber)' : 'var(--danger)'}">${sim.ending ? sim.ending.title : 'EXPEDITION LOST'}</h2>
            <p style="color:var(--ice);font-weight:600">${sim.ending ? sim.ending.subtitle : sim.failedReason}</p>
            <p>${sim.ending ? sim.ending.epilogue : 'The snow remembers those who tried. Warm the diesel and try again.'}</p>
            <p style="font-size:12px;color:var(--muted)">Distance: ${Math.round(sim.distanceKm)} km · Letters: ${sim.lettersFound.length}/7 · Spirit: ${Math.round(sim.spirit)}%</p>
            <button id="m-restart" class="amber">↻ New Expedition</button>
          </div>
        </div>
      `;
      modalRoot.querySelector('#m-restart')!.addEventListener('click', () => {
        cancelAnimationFrame(gameRaf);
        showTitleScreen();
      });
    } else {
      modalRoot.innerHTML = '';
    }
  };

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      e.preventDefault();
      if (sim.pulseRadar()) audio.playRadarPing();
      renderUi();
    } else if (e.code === 'KeyC') {
      sim.toggleCabin();
      renderUi();
    } else if (e.code === 'KeyL') {
      sim.toggleLights();
      renderUi();
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      sim.setGear(sim.gear === 'park' ? 'low' : 'high');
      renderUi();
    } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      sim.setGear(sim.gear === 'high' ? 'low' : 'park');
      renderUi();
    }
  });

  renderUi();

  let prev = performance.now();
  let uiAccum = 0;
  let gameRaf = 0;

  const loop = (now: number) => {
    const dt = Math.min(0.05, (now - prev) / 1000);
    prev = now;

    const prevMode = sim.viewMode;
    const prevLetters = sim.lettersFound.length;
    sim.step(dt);
    if (sim.viewMode !== prevMode || sim.lettersFound.length !== prevLetters) {
      if (sim.lettersFound.length > prevLetters || sim.ending) audio.playChime();
      renderUi();
    }

    audio.updateAmbience(sim.windIntensity, sim.speedKmh, sim.viewMode === 'cabin');
    pxRenderer.render(sim, dt);

    uiAccum += dt;
    if (uiAccum >= 0.35) {
      uiAccum = 0;
      renderUi();
    }
    gameRaf = requestAnimationFrame(loop);
  };
  gameRaf = requestAnimationFrame(loop);
}

showTitleScreen();
