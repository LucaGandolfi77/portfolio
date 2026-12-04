import type { ProgressStore } from '../core/progress-store';
import { getActiveShot, getActiveSubtitle, getNearbyDirectorPins } from '../core/timeline-player';
import { TRAILER_DURATION } from '../data/trailer-script';
import { getLocale, t } from '../i18n';
import type { PlatformBridge } from '../platform/native-bridge';
import type { CinemaLensMm, TrailerDirectorModule } from '../render/trailer-director';

export class TrailerHud {
  private readonly root = document.createElement('div');
  private readonly letterbox = document.createElement('div');
  private readonly subtitleEl = document.createElement('div');
  private readonly panel = document.createElement('div');
  private freeCam = false;
  private lens: CinemaLensMm | null = null;
  private showCommentary = true;
  private scrubberInput: HTMLInputElement | null = null;
  private timeLabel: HTMLElement | null = null;
  private shotLabel: HTMLElement | null = null;
  private playBtn: HTMLButtonElement | null = null;
  private commentaryBox: HTMLElement | null = null;

  constructor(
    private readonly director: TrailerDirectorModule,
    private readonly progress: ProgressStore,
    private readonly bridge: PlatformBridge
  ) {
    this.root.style.cssText = 'flex:1;display:flex;flex-direction:column;justify-content:flex-end;min-height:0;';

    this.letterbox.className = 'cinema-letterbox';
    this.letterbox.innerHTML = `<div class="cinema-bar"></div><div class="cinema-bar"></div>`;

    this.subtitleEl.className = 'subtitle-box';
    this.subtitleEl.style.marginBottom = '8px';

    this.panel.className = 'hud-panel glass-bar interactive';
    this.root.append(this.letterbox, this.subtitleEl, this.panel);
    this.renderControls();
  }

  getElement(): HTMLElement {
    return this.root;
  }

  onTimelineTick(timeSec: number, playing: boolean): void {
    const loc = getLocale();
    const dict = t();
    if (timeSec >= TRAILER_DURATION - 0.1) {
      this.progress.markTrailerWatched();
    }

    if (this.scrubberInput) {
      this.scrubberInput.value = timeSec.toFixed(2);
    }
    if (this.timeLabel) {
      const s = Math.floor(timeSec);
      this.timeLabel.textContent = `0:${String(s).padStart(2, '0')} / 1:00`;
    }
    const shot = getActiveShot(timeSec);
    if (this.shotLabel) {
      this.shotLabel.textContent = shot.label[loc];
    }
    if (this.playBtn) {
      this.playBtn.textContent = playing ? `⏸ ${dict.trailer.pause}` : `▶ ${dict.trailer.play}`;
    }

    const sub = getActiveSubtitle(timeSec);
    if (sub) {
      this.subtitleEl.style.display = 'block';
      this.subtitleEl.textContent = sub.speaker ? `${sub.speaker}: ${sub.text[loc]}` : sub.text[loc];
    } else {
      this.subtitleEl.style.display = 'none';
    }

    if (this.commentaryBox) {
      if (!this.showCommentary) {
        this.commentaryBox.style.display = 'none';
      } else {
        const pins = getNearbyDirectorPins(timeSec, undefined, 6);
        if (pins.length > 0) {
          this.commentaryBox.style.display = 'block';
          this.commentaryBox.innerHTML = `<strong style="color:var(--accent-brass);font-size:11px;">🎬 ${pins[0].title[loc]}</strong><div style="font-size:11px;color:var(--text-muted);">${pins[0].note[loc]}</div>`;
        } else {
          this.commentaryBox.style.display = 'none';
        }
      }
    }
  }

  renderControls(): void {
    const dict = t();
    this.panel.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
        <span data-role="shot" style="font-size:12px;font-weight:700;color:var(--accent-flora);"></span>
        <span data-role="time" style="font-size:11px;font-family:monospace;color:var(--text-muted);">0:00 / 1:00</span>
      </div>
      <div data-role="commentary" style="display:none;padding:6px 10px;border-radius:10px;background:rgba(15,25,48,0.75);border:1px solid var(--border-glass);"></div>
      <div style="display:flex;align-items:center;gap:8px;">
        <button class="pill-btn active" data-role="play" style="min-width:94px;">▶ ${dict.trailer.play}</button>
        <input data-role="scrub" type="range" min="0" max="${TRAILER_DURATION}" step="0.1" value="${this.director.player.time}" style="flex:1;accent-color:var(--accent-flora);" aria-label="Trailer Timeline" />
      </div>
      <div class="chip-row" data-role="tools"></div>
    `;

    this.shotLabel = this.panel.querySelector('[data-role="shot"]');
    this.timeLabel = this.panel.querySelector('[data-role="time"]');
    this.commentaryBox = this.panel.querySelector('[data-role="commentary"]');
    this.playBtn = this.panel.querySelector('[data-role="play"]');
    this.scrubberInput = this.panel.querySelector('[data-role="scrub"]');

    this.playBtn!.onclick = () => {
      this.bridge.hapticImpact('light');
      this.director.player.toggle();
      this.onTimelineTick(this.director.player.time, this.director.player.playing);
    };

    this.scrubberInput!.oninput = () => {
      const val = Number(this.scrubberInput!.value);
      this.director.player.seek(val);
      this.onTimelineTick(val, this.director.player.playing);
    };

    const tools = this.panel.querySelector('[data-role="tools"]')!;
    const lenses: Array<{ label: string; mm: CinemaLensMm | null }> = [
      { label: 'Auto', mm: null },
      { label: '24mm', mm: 24 },
      { label: '50mm', mm: 50 },
      { label: '85mm', mm: 85 },
    ];
    for (const l of lenses) {
      const btn = document.createElement('button');
      btn.className = `chip ${this.lens === l.mm ? 'active' : ''}`;
      btn.textContent = `${dict.trailer.lens}: ${l.label}`;
      btn.onclick = () => {
        this.bridge.hapticImpact('light');
        this.lens = l.mm;
        this.director.setLensOverride(l.mm);
        this.renderControls();
      };
      tools.appendChild(btn);
    }

    const freeBtn = document.createElement('button');
    freeBtn.className = `chip brass ${this.freeCam ? 'active' : ''}`;
    freeBtn.textContent = dict.trailer.freeCam;
    freeBtn.onclick = () => {
      this.bridge.hapticImpact('medium');
      this.freeCam = !this.freeCam;
      this.director.setFreeCam(this.freeCam);
      this.renderControls();
    };
    tools.appendChild(freeBtn);

    const commBtn = document.createElement('button');
    commBtn.className = `chip ${this.showCommentary ? 'active' : ''}`;
    commBtn.textContent = dict.trailer.commentary;
    commBtn.onclick = () => {
      this.showCommentary = !this.showCommentary;
      this.renderControls();
    };
    tools.appendChild(commBtn);

    this.onTimelineTick(this.director.player.time, this.director.player.playing);
  }
}
