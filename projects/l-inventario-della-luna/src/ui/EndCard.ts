export interface EndCardCallbacks {
  onReplay: () => void;
  onMenu: () => void;
  onShare: () => void;
  onExtras: () => void;
  onTranscript: () => void;
}

export class EndCard {
  private readonly root: HTMLElement;

  constructor(callbacks: EndCardCallbacks) {
    this.root = document.querySelector('#end-card') as HTMLElement;
    const replay = this.root.querySelector('#btn-replay') as HTMLButtonElement;
    const menu = this.root.querySelector('#btn-end-menu') as HTMLButtonElement;
    const share = this.root.querySelector('#btn-end-share') as HTMLButtonElement;
    const extras = this.root.querySelector('#btn-end-extras') as HTMLButtonElement;
    const transcript = this.root.querySelector('#btn-end-transcript') as HTMLButtonElement;
    replay.addEventListener('click', () => callbacks.onReplay());
    menu.addEventListener('click', () => callbacks.onMenu());
    share.addEventListener('click', () => callbacks.onShare());
    extras.addEventListener('click', () => callbacks.onExtras());
    transcript.addEventListener('click', () => callbacks.onTranscript());
  }

  show(): void {
    this.root.hidden = false;
    (this.root.querySelector('#btn-replay') as HTMLButtonElement | null)?.focus({ preventScroll: true });
  }

  hide(): void {
    this.root.hidden = true;
  }

  get isVisible(): boolean {
    return !this.root.hidden;
  }
}
