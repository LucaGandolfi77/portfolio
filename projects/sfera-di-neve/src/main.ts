import './style.css';
import { SferaExperience, type SferaState } from './render/experience';
import { GRADE_PRESETS, GRADE_IDS, type GradePresetId } from './render/colorGrade';
import { QUALITY_PROFILES, type QualitySetting } from './core/quality';

const $ = <T extends HTMLElement = HTMLElement>(id: string): T =>
  document.getElementById(id) as T;

const loader = $('loader');
const loaderStatus = $('loader-status');
const loaderFill = $('loader-fill');
const toastEl = $('toast');
const flashEl = $('flash');
const hintEl = $('hint');

let exp: SferaExperience | null = null;
let toastTimer = 0;

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const nextFrame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

function setLoader(text: string, pct: number): void {
  loaderStatus.textContent = text;
  loaderFill.style.width = `${pct}%`;
}

function toast(text: string, ms = 2400): void {
  toastEl.textContent = text;
  toastEl.classList.add('is-visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove('is-visible'), ms);
}

function flash(): void {
  flashEl.classList.remove('is-on');
  void flashEl.offsetWidth;
  flashEl.classList.add('is-on');
}

function hideHint(): void {
  hintEl.classList.add('is-hidden');
}

/* ------------------------------------------------------------ dialogs */

let lastOpener: HTMLElement | null = null;

function openSheet(sheet: HTMLElement, opener?: HTMLElement | null): void {
  lastOpener = opener ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
  sheet.hidden = false;
  const focusable = sheet.querySelector<HTMLElement>(
    'button, select, input, [tabindex="0"]',
  );
  focusable?.focus({ preventScroll: true });
}

function closeSheet(sheet: HTMLElement): void {
  if (sheet.hidden) return;
  sheet.hidden = true;
  if (lastOpener && lastOpener.isConnected) lastOpener.focus({ preventScroll: true });
  lastOpener = null;
}

function bindDialog(sheet: HTMLElement, closeBtn: HTMLElement | null): void {
  closeBtn?.addEventListener('click', () => closeSheet(sheet));
  sheet.addEventListener('pointerdown', (e) => {
    if (e.target === sheet) closeSheet(sheet);
  });
  sheet.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeSheet(sheet);
      return;
    }
    if (e.key !== 'Tab') return;
    const focusables = Array.from(
      sheet.querySelectorAll<HTMLElement>(
        'button:not([disabled]), select:not([disabled]), input:not([disabled]), [tabindex="0"]',
      ),
    ).filter((el) => el.offsetParent !== null);
    if (!focusables.length) return;
    const first = focusables[0]!;
    const last = focusables[focusables.length - 1]!;
    const active = document.activeElement;
    if (e.shiftKey && (active === first || !sheet.contains(active))) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  });
}

/* --------------------------------------------------------------- UI sync */

function buildGradeButtons(): void {
  const grid = $('grade-grid');
  grid.innerHTML = '';
  for (const id of GRADE_IDS) {
    const p = GRADE_PRESETS[id];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'grade-btn';
    btn.dataset.grade = id;
    btn.textContent = p.label;
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', 'false');
    btn.title = p.description;
    btn.addEventListener('click', () => {
      if (!exp) return;
      exp.setGrade(id);
      syncUi(exp.state);
    });
    grid.appendChild(btn);
  }
}

function syncUi(state: SferaState): void {
  if (!exp) return;
  const prefs = exp.prefs;
  const qualitySel = $<HTMLSelectElement>('sel-quality');
  qualitySel.value = state.qualitySetting;
  const profile = QUALITY_PROFILES[state.quality];
  let qHint = `Profilo attivo: ${profile.label} · ${profile.snowCount.toLocaleString('it-IT')} fiocchi · ombre ${profile.shadowSize}px`;
  if (prefs.dof && !profile.dof) qHint += ' · profondità di campo sospesa in Bassa qualità';
  if (state.qualitySetting === 'auto') qHint = `Automatica → ${profile.label}. ${qHint}`;
  $('quality-hint').textContent = qHint;

  for (const btn of Array.from(document.querySelectorAll<HTMLButtonElement>('.grade-btn'))) {
    const active = btn.dataset.grade === state.grade;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-checked', active ? 'true' : 'false');
  }
  $('grade-desc').textContent = GRADE_PRESETS[state.grade].description;

  $<HTMLInputElement>('chk-bloom').checked = prefs.bloom;
  $<HTMLInputElement>('chk-dof').checked = prefs.dof;
  $<HTMLInputElement>('chk-rotate').checked = prefs.autoRotate;

  const audioBtn = $('btn-audio');
  audioBtn.setAttribute('aria-pressed', prefs.audio ? 'true' : 'false');
  $('audio-label').textContent = prefs.audio ? 'Audio on' : 'Audio';

  document.documentElement.dataset.quality = state.quality;
  document.documentElement.dataset.grade = state.grade;
  document.documentElement.dataset.engine = state.qualitySetting;
}

function refreshAboutStats(): void {
  if (!exp) return;
  const state = exp.state;
  $('about-stats').textContent =
    `${Math.round(state.triangles).toLocaleString('it-IT')} triangoli disegnati · ` +
    `${state.drawCalls} draw call · ${state.particles.toLocaleString('it-IT')} fiocchi di neve`;
}

/* ------------------------------------------------------------------ boot */

async function boot(): Promise<void> {
  try {
    setLoader('Scolpisco la montagna…', 12);
    await nextFrame();
    await sleep(120);
    setLoader('Pianticello i pini…', 30);
    await nextFrame();

    exp = new SferaExperience($<HTMLCanvasElement>('scene'));
    setLoader('Soffio la neve…', 56);
    await nextFrame();
    setLoader('Levo il vetro…', 78);
    await nextFrame();
    await sleep(260);

    buildGradeButtons();
    bindUi(exp);
    syncUi(exp.state);
    exp.start();
    await nextFrame();
    await nextFrame();
    exp.step(0.02, 0.02);

    setLoader('Pronta.', 100);
    await sleep(240);
    loader.classList.add('is-done');
    document.documentElement.dataset.ready = 'true';
    $('app').dataset.mode = 'ready';
    window.setTimeout(() => {
      loader.hidden = true;
    }, 900);
    refreshAboutStats();
  } catch (error) {
    console.error('[Sfera di Neve] Avvio fallito', error);
    loaderStatus.textContent =
      'WebGL non è disponibile in questo browser: la sfera di neve non può essere costruita.';
    loaderFill.style.width = '100%';
    loaderFill.style.background = '#ff8f6b';
  }
}

function bindUi(experience: SferaExperience): void {
  const settings = $('settings');
  const about = $('about');

  bindDialog(settings, $('btn-close-settings'));
  bindDialog(about, $('btn-close-about'));

  $('btn-settings').addEventListener('click', () => openSheet(settings, $('btn-settings')));
  $('btn-about').addEventListener('click', () => {
    refreshAboutStats();
    openSheet(about, $('btn-about'));
  });

  $<HTMLSelectElement>('sel-quality').addEventListener('change', (e) => {
    const value = (e.target as HTMLSelectElement).value as QualitySetting;
    experience.setQuality(value);
    syncUi(experience.state);
    toast(`Qualità: ${QUALITY_PROFILES[experience.profile.tier].label}`);
  });

  $<HTMLInputElement>('chk-bloom').addEventListener('change', (e) => {
    const on = (e.target as HTMLInputElement).checked;
    experience.setBloom(on);
    syncUi(experience.state);
    toast(on ? 'Bloom attivo' : 'Bloom disattivato', 1600);
  });

  $<HTMLInputElement>('chk-dof').addEventListener('change', (e) => {
    const on = (e.target as HTMLInputElement).checked;
    experience.setDof(on);
    syncUi(experience.state);
    toast(
      on
        ? experience.profile.dof
          ? 'Profondità di campo attiva'
          : 'Profondità di campo: disponibile da qualità Media'
        : 'Profondità di campo disattivata',
      1900,
    );
  });

  $<HTMLInputElement>('chk-rotate').addEventListener('change', (e) => {
    const on = (e.target as HTMLInputElement).checked;
    experience.setAutoRotate(on);
    syncUi(experience.state);
  });

  $('btn-audio').addEventListener('click', async () => {
    const active = await experience.toggleAudio();
    syncUi(experience.state);
    toast(
      experience.prefs.audio
        ? active
          ? 'Audio sintetico attivato'
          : 'Audio non disponibile in questo browser'
        : 'Audio disattivato',
      1900,
    );
  });

  const shakeBtn = $('btn-shake');
  shakeBtn.addEventListener('click', () => {
    experience.shake();
    shakeBtn.classList.remove('is-pulse');
    void shakeBtn.offsetWidth;
    shakeBtn.classList.add('is-pulse');
    hideHint();
  });

  $('btn-lightning').addEventListener('click', () => {
    experience.strike();
    hideHint();
  });

  const photoBtn = $<HTMLButtonElement>('btn-photo');
  photoBtn.addEventListener('click', async () => {
    if (photoBtn.disabled) return;
    photoBtn.disabled = true;
    hideHint();
    flash();
    try {
      const name = await experience.takePhoto();
      toast(name ? `Foto salvata · ${name}` : 'Impossibile salvare la foto', 3000);
      refreshAboutStats();
    } finally {
      photoBtn.disabled = false;
    }
  });

  $('btn-reset').addEventListener('click', () => {
    experience.resetView();
    toast('Inquadratura ripristinata', 1500);
  });

  experience.onChange = (state) => syncUi(state);
  experience.onStrike = (manual) => {
    if (manual) flash();
    refreshAboutStats();
  };

  window.addEventListener('keydown', (e) => {
    const target = e.target as HTMLElement | null;
    const typing =
      target &&
      /^(INPUT|SELECT|TEXTAREA)$/.test(target.tagName);
    if (typing) return;
    if (e.key === 'Escape') {
      if (!settings.hidden) closeSheet(settings);
      else if (!about.hidden) closeSheet(about);
      return;
    }
    if (e.key === ' ' || e.code === 'Space') {
      if (target && /^(BUTTON|A)$/.test(target.tagName)) return;
      e.preventDefault();
      if (!e.repeat) shakeBtn.click();
      return;
    }
    if (e.repeat) return;
    const key = e.key.toLowerCase();
    if (key === 'l') $('btn-lightning').click();
    else if (key === 'p') photoBtn.click();
    else if (key === 'r') $('btn-reset').click();
    else if (key === 'm') $('btn-audio').click();
  });
}

/* ------------------------------------------------------------ debug API */

interface SferaDebug {
  readonly ready: boolean;
  readonly experience: SferaExperience | null;
  state: () => SferaState | null;
  prefs: () => SferaExperience['prefs'] | null;
  shake: (strength?: number) => void;
  strike: () => void;
  step: (seconds?: number, dt?: number) => void;
  setQuality: (q: QualitySetting) => void;
  setGrade: (id: GradePresetId) => void;
  setBloom: (on: boolean) => void;
  setDof: (on: boolean) => void;
  setAutoRotate: (on: boolean) => void;
  toggleAudio: () => Promise<boolean> | undefined;
  resetView: () => void;
  photo: () => Promise<string | null> | undefined;
}

const debug: SferaDebug = {
  get ready() {
    return document.documentElement.dataset.ready === 'true';
  },
  get experience() {
    return exp;
  },
  state: () => exp?.state ?? null,
  prefs: () => exp?.prefs ?? null,
  shake: (strength = 1) => exp?.shake(strength),
  strike: () => exp?.strike(),
  step: (seconds = 1 / 60, dt = 1 / 60) => exp?.step(seconds, dt),
  setQuality: (q) => {
    exp?.setQuality(q);
    if (exp) syncUi(exp.state);
  },
  setGrade: (id) => {
    exp?.setGrade(id);
    if (exp) syncUi(exp.state);
  },
  setBloom: (on) => {
    exp?.setBloom(on);
    if (exp) syncUi(exp.state);
  },
  setDof: (on) => {
    exp?.setDof(on);
    if (exp) syncUi(exp.state);
  },
  setAutoRotate: (on) => {
    exp?.setAutoRotate(on);
    if (exp) syncUi(exp.state);
  },
  toggleAudio: () => exp?.toggleAudio(),
  resetView: () => exp?.resetView(),
  photo: () => exp?.takePhoto(),
};

(window as unknown as { __sfera?: SferaDebug }).__sfera = debug;

/* -------------------------------------------------------------- PWA */

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((error) => {
      console.warn('[Sfera di Neve] Service worker non registrato:', error);
    });
  });
}

void boot();
