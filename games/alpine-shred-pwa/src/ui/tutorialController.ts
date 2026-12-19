interface TutorialSlide {
  kicker: string;
  title: string;
  body: string;
  mobileHint: string;
}

const SLIDES: readonly TutorialSlide[] = [
  {
    kicker: 'STEP 1 · CARVE',
    title: 'CARVE THE MOUNTAIN',
    body: 'Lean into turns and stay on the bright piste. Tuck for speed, brake to scrub it off, and line up the orange flags marking every jump and rail.',
    mobileHint: 'Left thumb joystick: left / right to carve, up to tuck, down to brake.'
  },
  {
    kicker: 'STEP 2 · BIG AIR',
    title: 'OLLIE, SPIN & LAND CLEAN',
    body: 'Hold then release OLLIE to pop higher, or ride kickers and cliff drops for free air. Steer left / right in the air to spin, up / down to flip — land straight to bank the combo.',
    mobileHint: 'Right thumb OLLIE button: hold to crouch, release to pop. Left thumb steers in the air.'
  },
  {
    kicker: 'STEP 3 · STYLE',
    title: 'GRABS, RAILS & BOOST',
    body: 'Hold a grab in the air for style points (combine it with steering for Mute and Japan grabs). Lock onto rails and keep the balance dot in the middle. Spend Adrenaline with BOOST when the meter hits 30%.',
    mobileHint: 'Right thumb: INDY / METHOD / TAIL grabs, orange BOOST, blue OLLIE. Left thumb balances on rails.'
  }
];

export interface TutorialOptions {
  /** First-run flow: finish or skip starts the run. Help mode just closes. */
  firstRun: boolean;
  onDone: () => void;
}

/**
 * Three-card onboarding / help dialog. Keeps DOM updates simple and restores
 * focus to the invoking control when dismissed in help mode.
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
        this.finish();
      } else if (e.code === 'Tab') {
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

  private goTo(step: number): void {
    this.step = Math.max(0, Math.min(SLIDES.length - 1, step));
    this.render();
  }

  private render(): void {
    const slide = SLIDES[this.step]!;
    const firstRun = this.options?.firstRun ?? false;
    this.kickerEl.textContent = slide.kicker;
    this.titleEl.textContent = slide.title;
    this.bodyEl.textContent = slide.body;
    this.hintEl.textContent = slide.mobileHint;
    this.dots.forEach((dot, idx) => dot.classList.toggle('active', idx === this.step));
    this.prevBtn.disabled = this.step === 0;
    this.nextBtn.textContent = this.step === SLIDES.length - 1
      ? (firstRun ? 'DROP IN' : 'GOT IT')
      : 'NEXT';
    this.skipBtn.textContent = firstRun ? 'SKIP' : 'CLOSE';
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
