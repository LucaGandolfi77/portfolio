import { t } from '../i18n';
import type { Progress } from '../utils/storage';
import { formatTime } from '../utils/storage';

export interface MainMenuCallbacks {
  onWatch: () => void;
  onResume: () => void;
  onSettings: () => void;
  onActs: () => void;
  onExtras: () => void;
  onShare: () => void;
  onLanguage: () => void;
}

export class MainMenu {
  private readonly root: HTMLElement;
  private readonly watchButton: HTMLButtonElement;
  private readonly resumeButton: HTMLButtonElement;
  private readonly progressLabel: HTMLElement;
  private readonly languageButton: HTMLButtonElement;
  private lastActTitle = '';
  private lastProgress: Progress | null = null;
  private lastDuration = 0;

  constructor(callbacks: MainMenuCallbacks) {
    this.root = document.querySelector('#menu') as HTMLElement;
    this.watchButton = document.querySelector('#btn-watch') as HTMLButtonElement;
    this.resumeButton = document.querySelector('#btn-resume') as HTMLButtonElement;
    this.progressLabel = document.querySelector('#menu-progress') as HTMLElement;
    this.languageButton = document.querySelector('#btn-menu-language') as HTMLButtonElement;

    this.watchButton.addEventListener('click', () => callbacks.onWatch());
    this.resumeButton.addEventListener('click', () => callbacks.onResume());
    (document.querySelector('#btn-menu-settings') as HTMLButtonElement).addEventListener(
      'click',
      () => callbacks.onSettings(),
    );
    (document.querySelector('#btn-menu-acts') as HTMLButtonElement).addEventListener(
      'click',
      () => callbacks.onActs(),
    );
    (document.querySelector('#btn-menu-extras') as HTMLButtonElement).addEventListener(
      'click',
      () => callbacks.onExtras(),
    );
    (document.querySelector('#btn-menu-share') as HTMLButtonElement).addEventListener(
      'click',
      () => callbacks.onShare(),
    );
    this.languageButton.addEventListener('click', () => callbacks.onLanguage());
  }

  show(progress: Progress | null, actTitle: string, duration: number): void {
    this.lastProgress = progress;
    this.lastActTitle = actTitle;
    this.lastDuration = duration;
    this.root.removeAttribute('aria-hidden');
    this.root.removeAttribute('inert');
    this.root.style.pointerEvents = '';

    this.languageButton.textContent = t('menu.language');
    this.languageButton.setAttribute('aria-label', t('menu.languageAria'));

    if (progress && progress.time > 4 && !progress.completed) {
      this.resumeButton.hidden = false;
      this.resumeButton.textContent = t('menu.resumeAt', { time: formatTime(progress.time) });
      const time = formatTime(progress.time);
      const total = formatTime(duration);
      this.progressLabel.textContent = actTitle
        ? t('menu.progressInfo', { act: actTitle, time, total })
        : `${time} / ${total}`;
    } else {
      this.resumeButton.hidden = true;
      this.progressLabel.textContent = progress?.completed
        ? t('menu.progressDone')
        : t('menu.progressNone');
    }
  }

  refresh(): void {
    this.languageButton.textContent = t('menu.language');
    this.languageButton.setAttribute('aria-label', t('menu.languageAria'));
    if (this.isVisible) this.show(this.lastProgress, this.lastActTitle, this.lastDuration);
  }

  hide(): void {
    this.root.setAttribute('aria-hidden', 'true');
    this.root.setAttribute('inert', '');
    this.root.style.pointerEvents = 'none';
  }

  get isVisible(): boolean {
    return this.root.getAttribute('aria-hidden') !== 'true';
  }
}
