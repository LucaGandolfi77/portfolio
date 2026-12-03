import * as THREE from 'three';
import { AssetLoader } from './AssetLoader';
import type { ArmyPaintScheme } from '../data/types';

const VIEWER_MODELS = [
  'models/factions/covenant/covenant_vanguard.glb',
  'models/factions/covenant/covenant_paladin.glb',
  'models/factions/covenant/covenant_marshal.glb',
  'models/factions/covenant/covenant_walker.glb',
  'models/factions/covenant/covenant_gunship.glb',
  'models/factions/covenant/covenant_hq.glb',
  'models/factions/void_choir/void_cultist.glb',
  'models/factions/void_choir/void_archon.glb',
  'models/factions/void_choir/void_stalker.glb',
  'models/factions/scrap_horde/scrap_boy.glb',
  'models/factions/scrap_horde/scrap_warboss.glb',
  'models/factions/scrap_horde/scrap_killa_rig.glb',
  'models/factions/chronos/chronos_warrior.glb',
  'models/factions/chronos/chronos_sovereign.glb',
  'models/factions/chronos/chronos_monolith.glb',
  'models/core/env_strategic_point.glb',
  'models/core/env_relic_shrine.glb',
  'models/core/env_cover_ruin.glb',
];

const VIEWER_SCHEMES: ArmyPaintScheme[] = [
  { id: 'covenant_default', name: 'Aegis Cobalt', primary: '#1f4ed8', secondary: '#e2e8f0', trim: '#f59e0b', emissive: '#38bdf8' },
  { id: 'crimson_crusade', name: 'Crimson Crusade', primary: '#991b1b', secondary: '#1e293b', trim: '#fbbf24', emissive: '#f97316' },
  { id: 'void_default', name: 'Void Magenta', primary: '#7f1d1d', secondary: '#18181b', trim: '#d97706', emissive: '#e879f9' },
  { id: 'chronos_default', name: 'Astral Emerald', primary: '#18181b', secondary: '#475569', trim: '#eab308', emissive: '#10b981' },
];

export async function mountAssetViewer(sceneEl: HTMLElement, uiEl: HTMLElement): Promise<void> {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  sceneEl.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#090c14');
  const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(3.2, 2.5, 4.2);
  camera.lookAt(0, 1.0, 0);

  const keyLight = new THREE.DirectionalLight('#fff7ed', 2.4);
  keyLight.position.set(4, 7, 5);
  keyLight.castShadow = true;
  scene.add(keyLight, new THREE.AmbientLight('#60a5fa', 0.7));

  const grid = new THREE.GridHelper(10, 10, '#d97706', '#1e293b');
  scene.add(grid);

  const loader = new AssetLoader();
  let currentGroup: THREE.Group | null = null;
  let mixer: THREE.AnimationMixer | null = null;
  let currentUrl = VIEWER_MODELS[0];
  let currentScheme = VIEWER_SCHEMES[0];

  uiEl.innerHTML = `
    <div class="interactive" style="position:fixed;top:12px;left:12px;right:12px;display:flex;flex-wrap:wrap;gap:8px;background:var(--panel);border:1px solid var(--border);padding:10px;border-radius:10px;z-index:10">
      <strong style="color:var(--gold);align-self:center">BLENDER ASSET INSPECTOR</strong>
      <select id="av-model" style="background:#0f172a;color:#fff;padding:6px;border-radius:6px;border:1px solid #334155">
        ${VIEWER_MODELS.map((m) => `<option value="${m}">${m.split('/').pop()}</option>`).join('')}
      </select>
      <select id="av-scheme" style="background:#0f172a;color:#fff;padding:6px;border-radius:6px;border:1px solid #334155">
        ${VIEWER_SCHEMES.map((s) => `<option value="${s.id}">${s.name}</option>`).join('')}
      </select>
      <select id="av-anim" style="background:#0f172a;color:#fff;padding:6px;border-radius:6px;border:1px solid #334155"></select>
      <span id="av-stats" style="color:var(--aether);font-size:12px;align-self:center;margin-left:auto"></span>
      <a href="./" style="color:#fff;background:var(--gold);padding:6px 10px;border-radius:6px;text-decoration:none;font-weight:600;font-size:12px">Play Game</a>
    </div>
  `;

  const modelSel = document.getElementById('av-model') as HTMLSelectElement;
  const schemeSel = document.getElementById('av-scheme') as HTMLSelectElement;
  const animSel = document.getElementById('av-anim') as HTMLSelectElement;
  const statsEl = document.getElementById('av-stats') as HTMLElement;

  const loadSelected = async () => {
    if (currentGroup) scene.remove(currentGroup);
    mixer = null;
    const { scene: grp, animations } = await loader.spawnInstance(currentUrl, currentScheme);
    currentGroup = grp;
    scene.add(grp);

    let tris = 0;
    grp.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && m.geometry) {
        tris += m.geometry.index ? m.geometry.index.count / 3 : m.geometry.attributes.position.count / 3;
      }
    });
    statsEl.textContent = `${Math.round(tris)} tris · ${animations.length} NLA clips`;

    animSel.innerHTML = animations.length
      ? animations.map((a, i) => `<option value="${i}">${a.name}</option>`).join('')
      : '<option value="-1">Static Prop</option>';

    if (animations.length) {
      mixer = new THREE.AnimationMixer(grp);
      mixer.clipAction(animations[0]).play();
      animSel.onchange = () => {
        const idx = Number(animSel.value);
        if (!mixer || !animations[idx]) return;
        mixer.stopAllAction();
        mixer.clipAction(animations[idx]).play();
      };
    }
  };

  modelSel.onchange = () => {
    currentUrl = modelSel.value;
    void loadSelected();
  };
  schemeSel.onchange = () => {
    currentScheme = VIEWER_SCHEMES.find((s) => s.id === schemeSel.value) ?? VIEWER_SCHEMES[0];
    void loadSelected();
  };

  await loadSelected();

  const clock = new THREE.Clock();
  const loop = () => {
    const dt = clock.getDelta();
    if (mixer) mixer.update(dt);
    if (currentGroup) currentGroup.rotation.y += dt * 0.45;
    renderer.render(scene, camera);
    requestAnimationFrame(loop);
  };
  loop();
}
