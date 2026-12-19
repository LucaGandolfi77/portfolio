import { MessageKey, t } from '../i18n';

interface TutorialSlideKeys {
  kicker: MessageKey;
  title: MessageKey;
  body: MessageKey;
  hint: MessageKey;
}

const SLIDES: readonly TutorialSlideKeys[] = [
  { kicker: 'tut.1.kicker', title: 'tut.1.title', body: 'tut.1.body', hint: 'tut.1.hint' },
  { kicker: 'tut.2.kicker', title: 'tut.2.title', body: 'tut.2.body', hint: 'tut.2.hint' },
  { kicker: 'tut.3.kicker', title: 'tut.3.title', body: 'tut.3.body', hint: 'tut.3.hint' }
];

export interface TutorialOptions {
  /** First-run flow: finish or skip starts the run. Help mode just closes. */
  firstRun: boolean;
  onDone: () => void;
}

/**
 * Three-card onboarding / help dialog (IT/EN aware). Keeps DOM updates simple
 * and restores focus to the invoking control when dismissed in help mode.
 */
export class TutorialController {
  private readonly overlay = document.getElementById('tutorial-overlay')!;
  private readonly kickerEl = document.getElementById('tut-kicker')!;
  private readonly titleEl = document.getElementById('tut-title')!;
  private readonly bodyEl = document.getElementById('tut-body')!;
  private readonly hintEl = document.getElementById('tut-hint')!;
  private readonly dots = Array.from(document.querySelectorAll<HTMLElement>('.tut-dot'));
  private readonly prevBtn = document.getElementById('btn-tut-prev') as HTMLButtonElement;
  private readonly nextBtn = document.getElementById('btn-tut-next') as HTMLButtonElement;
  private readonly skipBtn = document.getElementById('btn-tut-skip') as HTMLButtonElement;

  private step = 0;
  private options: TutorialOptions | null = null;
  private returnFocus: HTMLElement | null = null;

  constructor() {
    this.prevBtn.addEventListener('click', () => this.goTo(this.step - 1));
    this.nextBtn.addEventListener('click', () => {
      if (this.step < SLIDES.length - 1) this.goTo(this.step + 1);
      else this.finish();
    });
    this.skipBtn.addEventListener('click', () => this.finish());
    this.overlay.addEventListener('keydown', (e) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        this.finish();
      } else if (e.code === 'Tab') {
        e.stopPropagation();
        this.trapTab(e);
      }
    });
  }

  public isOpen(): boolean {
    return !this.overlay.classList.contains('hidden');
  }

  public open(options: TutorialOptions): void {
    this.options = options;
    this.step = 0;
    this.returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.render();
    this.overlay.classList.remove('hidden');
    this.nextBtn.focus({ preventScroll: true });
  }

  /** Re-renders the visible slide after a language switch. */
  public refresh(): void {
    if (this.options) this.render();
  }

  private goTo(step: number): void {
    this.step = Math.max(0, Math.min(SLIDES.length - 1, step));
    this.render();
  }

  private render(): void {
    const slide = SLIDES[this.step]!;
    const firstRun = this.options?.firstRun ?? false;
    this.kickerEl.textContent = t(slide.kicker);
    this.titleEl.textContent = t(slide.title);
    this.bodyEl.textContent = t(slide.body);
    this.hintEl.textContent = t(slide.hint);
    this.dots.forEach((dot, idx) => dot.classList.toggle('active', idx === this.step));
    this.prevBtn.disabled = this.step === 0;
    this.prevBtn.textContent = t('tut.prev');
    this.nextBtn.textContent =
      this.step === SLIDES.length - 1
        ? t(firstRun ? 'tut.dropIn' : 'tut.gotIt')
        : t('tut.next');
    this.skipBtn.textContent = t(firstRun ? 'tut.skip' : 'tut.close');
  }

  private finish(): void {
    if (!this.options) return;
    const opts = this.options;
    this.options = null;
    this.overlay.classList.add('hidden');
    if (!opts.firstRun && this.returnFocus && this.returnFocus.isConnected) {
      this.returnFocus.focus({ preventScroll: true });
    }
    opts.onDone();
  }

  private trapTab(e: KeyboardEvent): void {
    const focusables = Array.from(this.overlay.querySelectorAll<HTMLElement>('button:not([disabled])'));
    if (focusables.length === 0) return;
    const first = focusables[0]!;
    const last = focusables[focusables.length - 1]!;
    const active = document.activeElement;
    if (e.shiftKey && (active === first || !this.overlay.contains(active))) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  }
}
