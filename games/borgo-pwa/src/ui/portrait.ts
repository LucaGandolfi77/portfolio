import './portrait.css';
import * as THREE from 'three';
import type { Language } from '../data/types';
import { complexions, hairColors, cuts, randomPortrait, type Portrait } from '../game/appearance';
import { outfits, wardrobe } from '../game/home';
import { applyPortrait } from '../rendering/Portrait';
import { createPerson } from '../world/person';

export function choosePortrait(
  lang: Language,
  initial: Portrait,
  editing: boolean
): Promise<Portrait | null> {
  const t = (it: string, en: string) => (lang === 'it' ? it : en);
  let draft = { appearance: { ...initial.appearance }, outfit: initial.outfit };
  const modal = document.createElement('dialog');
  modal.className = 'borgo-tools portrait';
  modal.setAttribute('aria-labelledby', 'portrait-heading');
  modal.innerHTML = `
    <div class="portrait-grid">
      <div class="portrait-stage">
        <span>Borgo San Donnino</span>
        <div class="portrait-window"></div>
        <div class="portrait-turn">
          <button type="button" aria-label="${t('Ruota a sinistra', 'Rotate left')}">↶</button>
          <button type="button" aria-label="${t('Ruota a destra', 'Rotate right')}">↷</button>
        </div>
      </div>
      <section>
        <header><h2 id="portrait-heading">${t('Il tuo personaggio', 'Your character')}</h2>
          <button type="button" class="portrait-random">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M7 8h2m6 0h2m-6 4h2m-6 4h2m6 0h2"/></svg>
            ${t('Casuale', 'Random')}
          </button>
        </header>
        <div class="portrait-options"></div>
        <footer>
          <button type="button" class="portrait-back">${t('Indietro', 'Back')}</button>
          <button type="button" class="portrait-start">${editing ? t('Salva aspetto', 'Save look') : t('Inizia la passeggiata', 'Start walking')} →</button>
        </footer>
      </section>
    </div>`;
  const button = (selector: string) => modal.querySelector<HTMLButtonElement>(selector)!;
  const stage = modal.querySelector<HTMLElement>('.portrait-window')!;
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-0.8, 0.8, 1.14, -1.14, 0.1, 10);
  camera.position.set(0, 1.19, 4);
  camera.lookAt(0, 1.025, 0);
  const model = createPerson('player');
  model.group.rotation.y = -0.23;
  const sun = new THREE.DirectionalLight(0xffefd9, 2.1);
  sun.position.set(-3, 4, 4);
  scene.add(model.group, sun, new THREE.HemisphereLight(0xffffff, 0xffdfbf, 1.96));
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  stage.append(renderer.domElement);
  const draw = () => renderer.render(scene, camera);
  const resize = new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = stage;
    if (!w || !h) return;
    const half = Math.max(1.15, (0.52 * h) / w);
    camera.top = half;
    camera.bottom = -half;
    camera.right = (half * w) / h;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    draw();
  });
  const turn = (amount: number) => {
    model.group.rotation.y += amount;
    draw();
  };
  button('.portrait-turn button:first-child').onclick = () => turn(-Math.PI / 4);
  button('.portrait-turn button:last-child').onclick = () => turn(Math.PI / 4);
  let start = 0;
  stage.onpointerdown = (e) => {
    stage.setPointerCapture(e.pointerId);
    start = e.clientX;
  };
  stage.onpointermove = (e) => {
    if (stage.hasPointerCapture(e.pointerId)) {
      turn((e.clientX - start) * 0.017);
      start = e.clientX;
    }
  };
  const refresh: (() => void)[] = [];
  function render() {
    refresh.forEach((fn) => fn());
    applyPortrait(model.group, draft);
    draw();
  }
  function row(title: string) {
    const field = document.createElement('fieldset');
    const legend = document.createElement('legend');
    legend.textContent = title;
    field.append(legend);
    modal.querySelector('.portrait-options')!.append(field);
    return field;
  }
  function option(
    field: HTMLElement,
    label: string,
    selected: () => boolean,
    update: () => void,
    color?: number
  ) {
    const b = document.createElement('button');
    b.type = 'button';
    if (color !== undefined) {
      b.className = 'portrait-swatch';
      b.style.setProperty('--swatch', '#' + color.toString(16).padStart(6, '0'));
      b.setAttribute('aria-label', label);
      b.title = label;
    } else b.textContent = label;
    b.onclick = () => {
      update();
      render();
    };
    refresh.push(() => b.setAttribute('aria-pressed', String(selected())));
    field.append(b);
  }
  const skin = row(t('Carnagione', 'Skin tone'));
  complexions.forEach((c, i) =>
    option(
      skin,
      t('Tono ', 'Tone ') + (i + 1),
      () => draft.appearance.skin === i,
      () => (draft.appearance.skin = i),
      c
    )
  );
  const hair = row(t('Colore dei capelli', 'Hair colour'));
  const names =
    lang === 'it'
      ? ['Castano', 'Nero', 'Ramato', 'Biondo', 'Grigio', 'Bianco']
      : ['Brown', 'Black', 'Copper', 'Blond', 'Grey', 'White'];
  hairColors.forEach((c, i) =>
    option(
      hair,
      names[i],
      () => draft.appearance.hair === i,
      () => (draft.appearance.hair = i),
      c
    )
  );
  const cut = row(t('Taglio', 'Hairstyle'));
  const labels =
    lang === 'it' ? ['Corto', 'Mosso', 'Caschetto', 'Chignon'] : ['Short', 'Wavy', 'Bob', 'Bun'];
  cuts.forEach((c, i) =>
    option(
      cut,
      labels[i],
      () => draft.appearance.cut === c,
      () => (draft.appearance.cut = c)
    )
  );
  const details = row(t('Dettagli', 'Details'));
  option(
    details,
    t('Barba', 'Beard'),
    () => draft.appearance.beard,
    () => (draft.appearance.beard = !draft.appearance.beard)
  );
  option(
    details,
    t('Occhiali', 'Glasses'),
    () => draft.appearance.glasses,
    () => (draft.appearance.glasses = !draft.appearance.glasses)
  );
  const wear = row(t('Abito', 'Outfit'));
  wear.className = 'portrait-clothes';
  wardrobe.forEach((id) =>
    option(
      wear,
      outfits[id][lang],
      () => draft.outfit === id,
      () => (draft.outfit = id)
    )
  );
  button('.portrait-random').onclick = () => {
    draft = randomPortrait(draft);
    model.group.rotation.y = -0.23;
    render();
  };
  return new Promise((resolve) => {
    button('.portrait-start').onclick = () => modal.close('start');
    button('.portrait-back').onclick = () => modal.close();
    modal.onclose = () => {
      resize.disconnect();
      model.group.traverse((o) => {
        if (o instanceof THREE.Mesh) o.geometry.dispose();
      });
      renderer.dispose();
      renderer.forceContextLoss();
      modal.remove();
      resolve(modal.returnValue === 'start' ? draft : null);
    };
    document.body.append(modal);
    modal.showModal();
    resize.observe(stage);
    render();
  });
}
