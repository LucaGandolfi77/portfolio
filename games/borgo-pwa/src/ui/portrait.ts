import './portrait.css';
import * as THREE from 'three';
import type { Language } from '../data/types';
import { complexions, hairColors, cuts, eyeColors, fabricColors, faces, brows, noses, beards,
  tops, layers, bottoms, footwear, seasons, randomPortrait, withOutfit, type Portrait } from '../game/appearance';
import { outfits, wardrobe } from '../game/home';
import { applyPortrait } from '../rendering/Portrait';
import { createPerson } from '../world/person';

export function choosePortrait(
  lang: Language,
  initial: Portrait,
  editing: boolean,
  section: 'all' | 'hair' | 'clothes' = 'all'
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
          <button type="button" class="portrait-left" aria-label="${t('Ruota a sinistra', 'Rotate left')}">↶</button>
          <button type="button" class="portrait-zoom" aria-pressed="false">${t('Viso', 'Face')}</button>
          <button type="button" class="portrait-right" aria-label="${t('Ruota a destra', 'Rotate right')}">↷</button>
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
  let closeup = false;
  function resizeStage() {
    const { clientWidth: w, clientHeight: h } = stage;
    if (!w || !h) return;
    const half = Math.max(closeup ? 0.35 : 1.15, ((closeup ? 0.25 : 0.52) * h) / w);
    camera.top = half;
    camera.bottom = -half;
    camera.right = (half * w) / h;
    camera.left = -camera.right;
    const center = closeup
      ? model.head!.getWorldPosition(new THREE.Vector3()).y + 0.04 : 1.025;
    camera.position.set(0, center + 0.165, 4);
    camera.lookAt(0, center, 0);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    draw();
  }
  const resize = new ResizeObserver(resizeStage);
  button('.portrait-zoom').onclick = () => {
    closeup = !closeup;
    const zoom = button('.portrait-zoom');
    zoom.textContent = closeup ? t('Figura', 'Full body') : t('Viso', 'Face');
    zoom.setAttribute('aria-pressed', String(closeup));
    resizeStage();
  };
  const turn = (amount: number) => {
    model.group.rotation.y += amount;
    draw();
  };
  button('.portrait-left').onclick = () => turn(-Math.PI / 4);
  button('.portrait-right').onclick = () => turn(Math.PI / 4);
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
    if (closeup) resizeStage();
    else draw();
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
  function select<T extends string | number>(
    title: string, values: readonly T[], labels: string[], get: () => T, set: (v: T) => void
  ) {
    const field = row(title);
    const input = document.createElement('select');
    input.setAttribute('aria-label', title);
    values.forEach((_, i) => {
      const o = document.createElement('option');
      o.value = String(i); o.textContent = labels[i]; input.append(o);
    });
    input.onchange = () => { set(values[Number(input.value)]); render(); };
    refresh.push(() => { input.value = String(values.indexOf(get())); });
    field.append(input);
  }
  const names = (it: string[], en: string[]) => lang === 'it' ? it : en;
  function swatches(title: string, palette: number[], get: () => number, set: (n: number) => void) {
    const field = row(title);
    palette.forEach((c, i) => option(field, t('Tono ', 'Tone ') + (i+1), () => get() === i, () => set(i), c));
  }
  function toggle(title: string, get: () => boolean, set: (v: boolean) => void) {
    const field = row(title);
    option(field, t('Attivo', 'On'), get, () => set(!get()));
  }
  const a = () => draft.appearance;
  if (section === 'all') {
    swatches(t('Carnagione','Skin tone'), complexions, () => a().skin, v => a().skin = v);
    const levels = [0,1,2,3,4];
    const sizes = names(['Molto basso','Basso','Medio','Alto','Molto alto'], ['Very short','Short','Medium','Tall','Very tall']);
    select(t('Altezza','Height'), levels, sizes, () => a().height, v => a().height = v);
    select(t('Corporatura','Build'), levels, names(['Esile','Snella','Media','Robusta','Ampia'], ['Slim','Lean','Medium','Broad','Wide']), () => a().build, v => a().build = v);
    select(t('Viso','Face'), faces, names(['Ovale','Rotondo','Angolare','Allungato'], ['Oval','Round','Angular','Long']), () => a().face, v => a().face = v);
    swatches(t('Occhi','Eyes'), eyeColors, () => a().eyes, v => a().eyes = v);
    select(t('Sopracciglia','Brows'), brows, names(['Naturali','Folte','Arcuate','Sottili'], ['Natural','Thick','Arched','Thin']), () => a().brow, v => a().brow = v);
    select(t('Naso','Nose'), noses, names(['Piccolo','Medio','Largo','Pronunciato'], ['Small','Medium','Wide','Prominent']), () => a().nose, v => a().nose = v);
    toggle(t('Lentiggini','Freckles'), () => a().freckles, v => a().freckles = v);
    select(t('Rughe','Wrinkles'), [0,1,2], names(['Nessuna','Leggere','Marcate'], ['None','Light','Deep']), () => a().wrinkles, v => a().wrinkles = v);
    toggle(t('Occhiali','Glasses'), () => a().glasses, v => a().glasses = v);
  }
  if (section !== 'clothes') {
    swatches(t('Capelli','Hair colour'), hairColors, () => a().hair, v => a().hair = v);
    select(t('Taglio','Hairstyle'), cuts, names(
      ['Corto','Mosso','Caschetto','Chignon','Ricci','Lunghi','Treccia','Rasati'],
      ['Short','Wavy','Bob','Bun','Curly','Long','Braid','Shaved']), () => a().cut, v => a().cut = v);
    select(t('Barba','Facial hair'), beards, names(['Nessuna','Incolta','Baffi','Pizzetto','Piena'], ['None','Stubble','Moustache','Goatee','Full']), () => a().beardStyle,
      v => { a().beardStyle = v; a().beard = v !== 'none'; });
  }
  if (section !== 'hair') {
    const wear = row(t('Palette coordinate','Coordinated palettes'));
    wear.className = 'portrait-clothes';
    wardrobe.forEach(id => option(wear, outfits[id][lang], () => draft.outfit === id, () => { draft = withOutfit(draft, id); }));
    select(t('Maglia','Top'), tops, names(['T-shirt','Camicia','Maglione'], ['T-shirt','Shirt','Knit']), () => a().top, v => a().top = v);
    swatches(t('Colore maglia','Top colour'), fabricColors, () => a().topColor, v => a().topColor = v);
    select(t('Giacca','Outer layer'), layers, names(['Nessuna','Giacca','Cappotto'], ['None','Jacket','Coat']), () => a().layer, v => a().layer = v);
    swatches(t('Colore giacca','Outer colour'), fabricColors, () => a().layerColor, v => a().layerColor = v);
    select(t('Parte inferiore','Bottom'), bottoms, names(['Pantaloni','Gonna'], ['Trousers','Skirt']), () => a().bottom, v => a().bottom = v);
    swatches(t('Colore inferiore','Bottom colour'), fabricColors, () => a().bottomColor, v => a().bottomColor = v);
    select(t('Calzature','Footwear'), footwear, names(['Sneakers','Stivali','Scarpe eleganti'], ['Sneakers','Boots','Dress shoes']), () => a().shoes, v => a().shoes = v);
    swatches(t('Colore scarpe','Shoe colour'), fabricColors, () => a().shoeColor, v => a().shoeColor = v);
    toggle(t('Sciarpa','Scarf'), () => a().scarf, v => a().scarf = v);
    toggle(t('Orologio','Watch'), () => a().watch, v => a().watch = v);
    swatches(t('Colore accessori','Accessory colour'), fabricColors, () => a().accessoryColor, v => a().accessoryColor = v);
    select(t('Stagione','Season'), seasons, names(['Quotidiano','Primavera','Estate','Autunno','Inverno'], ['Everyday','Spring','Summer','Autumn','Winter']), () => a().season, v => a().season = v);
  }
  button('.portrait-random').onclick = () => {
    const random = randomPortrait(draft);
    if (section === 'hair') {
      draft.appearance = { ...draft.appearance, cut: random.appearance.cut, hair: random.appearance.hair,
        beard: random.appearance.beard, beardStyle: random.appearance.beardStyle };
    } else if (section === 'clothes') {
      const old = draft.appearance, next = random.appearance;
      draft = { ...random, appearance: { ...old, top: next.top, layer: next.layer, bottom: next.bottom,
        shoes: next.shoes, scarf: next.scarf, watch: next.watch, season: next.season,
        topColor: next.topColor, layerColor: next.layerColor, bottomColor: next.bottomColor,
        shoeColor: next.shoeColor, accessoryColor: next.accessoryColor } };
    } else draft = random;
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
