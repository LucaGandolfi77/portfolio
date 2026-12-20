import type { CompiledFilm } from '../data/types';
import { localizeAct, t } from '../i18n';
import { MODEL_NAMES } from '../scene/ModelLoader';
import { SoundtrackPreview } from '../audio/SoundtrackPreview';
import { formatTime } from '../utils/storage';
import { ModelViewer } from './ModelViewer';

export interface ActOption {
  id: string;
  number: string;
  title: string;
  start: number;
  duration: number;
}

export interface TranscriptSection {
  actId: string;
  number: string;
  title: string;
  lines: Array<{ start: number; speaker: string; text: string }>;
}

function bindDialogKeys(root: HTMLElement, onClose: () => void): void {
  root.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onClose();
      return;
    }
    if (event.key !== 'Tab') return;
    const focusables = Array.from(
      root.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], select:not([disabled]), input:not([disabled]), [tabindex="0"]',
      ),
    ).filter((el) => el.offsetParent !== null);
    if (focusables.length === 0) return;
    const first = focusables[0]!;
    const last = focusables[focusables.length - 1]!;
    const active = document.activeElement;
    if (event.shiftKey && (active === first || !root.contains(active))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  });
}

/** Pannello "Atti": salta direttamente a uno dei sei atti. */
export class ActsPanel {
  private readonly root = document.getElementById('acts-panel') as HTMLElement;
  private readonly list = document.getElementById('acts-list') as HTMLElement;
  private openState = false;
  private returnFocus: HTMLElement | null = null;
  private acts: ActOption[] = [];
  private currentActId = '';

  constructor(private readonly onSelect: (actId: string) => void) {
    document.getElementById('btn-close-acts')?.addEventListener('click', () => this.close());
    bindDialogKeys(this.root, () => this.close());
  }

  get isOpen(): boolean {
    return this.openState;
  }

  open(acts: ActOption[], currentActId: string): void {
    this.acts = acts;
    this.currentActId = currentActId;
    this.returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.openState = true;
    this.root.hidden = false;
    this.render();
    (this.root.querySelector('.act-row') as HTMLElement | null)?.focus({ preventScroll: true });
  }

  refresh(): void {
    if (this.openState) this.render();
  }

  close(): void {
    if (!this.openState) return;
    this.openState = false;
    this.root.hidden = true;
    const target = this.returnFocus;
    this.returnFocus = null;
    if (target && target.isConnected) target.focus({ preventScroll: true });
  }

  private render(): void {
    this.list.innerHTML = '';
    for (const act of this.acts) {
      const loc = localizeAct(act);
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `act-row${act.id === this.currentActId ? ' is-current' : ''}`;
      const num = document.createElement('span');
      num.className = 'act-row__num';
      num.textContent = loc.number;
      const title = document.createElement('span');
      title.className = 'act-row__title';
      title.textContent = loc.title;
      const meta = document.createElement('span');
      meta.className = 'act-row__meta';
      meta.textContent = `${formatTime(act.duration)}${
        act.id === this.currentActId ? ` · ${t('acts.current')}` : ''
      }`;
      btn.append(num, title, meta);
      btn.setAttribute(
        'aria-label',
        t('acts.jump', { act: `${loc.number} — ${loc.title}` }),
      );
      btn.addEventListener('click', () => this.onSelect(act.id));
      li.appendChild(btn);
      this.list.appendChild(li);
    }
  }
}

/** Pannello "Copione": trascrizione completa del film nella lingua attiva. */
export class TranscriptPanel {
  private readonly root = document.getElementById('transcript-panel') as HTMLElement;
  private readonly body = document.getElementById('transcript-body') as HTMLElement;
  private openState = false;
  private returnFocus: HTMLElement | null = null;
  private sections: TranscriptSection[] = [];

  constructor() {
    document
      .getElementById('btn-close-transcript')
      ?.addEventListener('click', () => this.close());
    bindDialogKeys(this.root, () => this.close());
  }

  get isOpen(): boolean {
    return this.openState;
  }

  open(sections: TranscriptSection[]): void {
    this.sections = sections;
    this.returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.openState = true;
    this.root.hidden = false;
    this.render();
    this.body.scrollTop = 0;
    (document.getElementById('btn-close-transcript') as HTMLButtonElement | null)?.focus({
      preventScroll: true,
    });
  }

  refresh(sections?: TranscriptSection[]): void {
    if (sections) this.sections = sections;
    if (this.openState) this.render();
  }

  close(): void {
    if (!this.openState) return;
    this.openState = false;
    this.root.hidden = true;
    const target = this.returnFocus;
    this.returnFocus = null;
    if (target && target.isConnected) target.focus({ preventScroll: true });
  }

  private render(): void {
    this.body.innerHTML = '';
    for (const section of this.sections) {
      const article = document.createElement('section');
      article.className = 'transcript__act';
      const heading = document.createElement('h3');
      heading.textContent = `${section.number} — ${section.title}`;
      article.appendChild(heading);
      for (const line of section.lines) {
        const p = document.createElement('p');
        p.className = 'transcript__line';
        const speaker = document.createElement('span');
        speaker.className = 'transcript__speaker';
        speaker.textContent = line.speaker;
        const text = document.createElement('span');
        text.textContent = line.text;
        p.append(speaker, document.createTextNode(' '), text);
        article.appendChild(p);
      }
      this.body.appendChild(article);
    }
  }
}

const STILLS = [
  { src: './stills/01-valle.webp', key: 'extras.still1' },
  { src: './stills/02-carro.webp', key: 'extras.still2' },
  { src: './stills/03-archivio.webp', key: 'extras.still3' },
  { src: './stills/04-porto.webp', key: 'extras.still4' },
  { src: './stills/05-mare.webp', key: 'extras.still5' },
  { src: './stills/06-carnevale.webp', key: 'extras.still6' },
  { src: './stills/07-alba.webp', key: 'extras.still7' },
  { src: './stills/08-finale.webp', key: 'extras.still8' },
] as const;

type ExtrasTab = 'gallery' | 'models' | 'music';

function modelLabel(name: string): string {
  if (name.startsWith('scene_')) {
    const map: Record<string, string> = {
      valley: 'Valle',
      ascent: 'Ascesa',
      archive: 'Archivio',
      shore: 'Porto',
      carnival: 'Carnevale',
      dawn: 'Alba',
    };
    return `Diorama · ${map[name.slice(6)] ?? name.slice(6)}`;
  }
  return name
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

/** Pannello "Dietro le quinte": galleria, modelli 3D e colonna sonora. */
export class ExtrasPanel {
  private readonly root = document.getElementById('extras-panel') as HTMLElement;
  private readonly tabs: HTMLButtonElement[];
  private readonly panels: Record<ExtrasTab, HTMLElement>;
  private readonly galleryEl = document.getElementById('extras-gallery') as HTMLElement;
  private readonly modelSelect = document.getElementById('model-select') as HTMLSelectElement;
  private readonly modelStatus = document.getElementById('model-status') as HTMLElement;
  private readonly canvas = document.getElementById('model-viewer-canvas') as HTMLCanvasElement;
  private readonly musicList = document.getElementById('soundtrack-list') as HTMLElement;
  private readonly soundtrack: SoundtrackPreview;
  private viewer: ModelViewer | null = null;
  private viewerFailed = false;
  private activeTab: ExtrasTab = 'gallery';
  private openState = false;
  private returnFocus: HTMLElement | null = null;

  constructor(private readonly film: CompiledFilm) {
    this.soundtrack = new SoundtrackPreview(film);
    this.soundtrack.onChange = () => {
      if (this.openState && this.activeTab === 'music') this.renderSoundtrack();
    };
    this.tabs = Array.from(this.root.querySelectorAll<HTMLButtonElement>('[data-extras-tab]'));
    this.panels = {
      gallery: document.getElementById('extras-tab-gallery') as HTMLElement,
      models: document.getElementById('extras-tab-models') as HTMLElement,
      music: document.getElementById('extras-tab-music') as HTMLElement,
    };
    this.tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        const value = tab.dataset.extrasTab as ExtrasTab | undefined;
        if (value) this.selectTab(value);
      });
    });
    document.getElementById('btn-close-extras')?.addEventListener('click', () => this.close());
    this.modelSelect.innerHTML = '';
    for (const name of MODEL_NAMES) {
      const option = document.createElement('option');
      option.value = name;
      option.textContent = modelLabel(name);
      this.modelSelect.appendChild(option);
    }
    this.modelSelect.addEventListener('change', () => {
      if (this.activeTab === 'models') void this.loadSelectedModel();
    });
    bindDialogKeys(this.root, () => this.close());
    this.renderGallery();
  }

  get isOpen(): boolean {
    return this.openState;
  }

  open(tab: ExtrasTab = 'gallery'): void {
    this.returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.openState = true;
    this.root.hidden = false;
    this.selectTab(tab);
  }

  refresh(): void {
    if (!this.openState) return;
    this.renderGallery();
    this.renderSoundtrack();
  }

  close(): void {
    if (!this.openState) return;
    this.soundtrack.stop();
    this.viewer?.hide();
    this.openState = false;
    this.root.hidden = true;
    const target = this.returnFocus;
    this.returnFocus = null;
    if (target && target.isConnected) target.focus({ preventScroll: true });
  }

  private selectTab(tab: ExtrasTab): void {
    this.activeTab = tab;
    this.tabs.forEach((btn) => {
      const active = btn.dataset.extrasTab === tab;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
      btn.tabIndex = active ? 0 : -1;
    });
    (Object.keys(this.panels) as ExtrasTab[]).forEach((key) => {
      this.panels[key].hidden = key !== tab;
    });
    if (tab === 'models') {
      this.showViewer();
      void this.loadSelectedModel();
    } else {
      this.viewer?.hide();
    }
    if (tab === 'music') {
      this.renderSoundtrack();
    } else {
      this.soundtrack.stop();
    }
    if (tab === 'gallery') this.renderGallery();
    const activeButton = this.tabs.find((btn) => btn.dataset.extrasTab === tab);
    activeButton?.focus({ preventScroll: true });
  }

  private showViewer(): void {
    if (this.viewer || this.viewerFailed) return;
    try {
      this.viewer = new ModelViewer(this.canvas);
      this.viewer.show();
    } catch {
      this.viewerFailed = true;
      this.modelStatus.textContent = t('extras.noWebgl');
      this.modelStatus.dataset.state = 'error';
    }
  }

  private async loadSelectedModel(): Promise<void> {
    if (!this.viewer) this.showViewer();
    if (!this.viewer) {
      this.modelStatus.textContent = t('extras.noWebgl');
      this.modelStatus.dataset.state = 'error';
      return;
    }
    await this.viewer.load(
      this.modelSelect.value,
      this.modelStatus,
      t('extras.modelLoading'),
      t('extras.modelError'),
    );
  }

  private renderGallery(): void {
    this.galleryEl.innerHTML = '';
    for (const still of STILLS) {
      const figure = document.createElement('figure');
      figure.className = 'still';
      const img = document.createElement('img');
      img.src = still.src;
      img.alt = t(still.key);
      img.loading = 'lazy';
      img.decoding = 'async';
      img.width = 640;
      img.height = 360;
      const caption = document.createElement('figcaption');
      caption.textContent = t(still.key);
      figure.append(img, caption);
      this.galleryEl.appendChild(figure);
    }
  }

  private renderSoundtrack(): void {
    this.musicList.innerHTML = '';
    for (const act of this.film.acts) {
      const loc = localizeAct(act);
      const li = document.createElement('li');
      li.className = 'track';
      const info = document.createElement('div');
      info.className = 'track__info';
      const num = document.createElement('span');
      num.className = 'track__num';
      num.textContent = loc.number;
      const title = document.createElement('span');
      title.className = 'track__title';
      title.textContent = loc.title;
      const dur = document.createElement('span');
      dur.className = 'track__dur';
      dur.textContent = formatTime(act.duration);
      info.append(num, title, dur);
      const playing = this.soundtrack.playingActId === act.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn--small btn--ghost track__btn';
      btn.textContent = playing ? t('extras.musicStop') : t('extras.musicPlay');
      btn.setAttribute('aria-pressed', playing ? 'true' : 'false');
      btn.setAttribute(
        'aria-label',
        `${playing ? t('extras.musicStop') : t('extras.musicPlay')} — ${loc.number} ${loc.title}`,
      );
      btn.addEventListener('click', () => {
        this.soundtrack.toggle(act.id, act.start);
        this.renderSoundtrack();
      });
      li.append(info, btn);
      this.musicList.appendChild(li);
    }
  }
}
