import type { ProgressStore } from '../core/progress-store';
import { AUDITORIUM_COLS, AUDITORIUM_ROWS, computeSeatMetrics } from '../core/seat-sightline';
import { t } from '../i18n';
import type { PlatformBridge } from '../platform/native-bridge';
import type { TheaterStageModule } from '../render/theater-stage';

export class PremiereStudioView {
  private readonly root = document.createElement('div');
  private guestName = 'Luca G.';
  private emblem: 'bramble-7' | 'pip' | 'sentinel-0' = 'bramble-7';

  constructor(
    private readonly theater: TheaterStageModule,
    private readonly progress: ProgressStore,
    private readonly bridge: PlatformBridge,
    private readonly showToast: (msg: string) => void
  ) {
    this.root.className = 'premiere-overlay glass-bar';
    this.render();
  }

  getElement(): HTMLElement {
    return this.root;
  }

  private async exportTicketPng(): Promise<void> {
    const dict = t();
    const { selectedSeat } = this.progress.getState();
    const metrics = computeSeatMetrics(selectedSeat.row, selectedSeat.col);
    const cleanName = (this.guestName.trim() || 'VIP GUEST').toUpperCase();

    const cvs = document.createElement('canvas');
    cvs.width = 1080;
    cvs.height = 1920;
    const ctx = cvs.getContext('2d')!;

    // Deep cosmic gradient background
    const bg = ctx.createLinearGradient(0, 0, 1080, 1920);
    bg.addColorStop(0, '#050811');
    bg.addColorStop(0.5, '#0b1d33');
    bg.addColorStop(1, '#070b17');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1080, 1920);

    // Gold foil outer border
    ctx.strokeStyle = '#e5a94c';
    ctx.lineWidth = 10;
    ctx.strokeRect(64, 80, 952, 1760);

    ctx.strokeStyle = '#14e8b4';
    ctx.lineWidth = 3;
    ctx.strokeRect(90, 106, 900, 1708);

    // Header
    ctx.fillStyle = '#e5a94c';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(dict.studioBadge, 540, 210);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 96px sans-serif';
    ctx.fillText('SOLARIS-9', 540, 340);

    ctx.fillStyle = '#14e8b4';
    ctx.font = 'bold 38px sans-serif';
    ctx.fillText(dict.appSubtitle.toUpperCase(), 540, 405);

    // Emblem medallion
    const rad = ctx.createRadialGradient(540, 740, 30, 540, 740, 220);
    rad.addColorStop(0, this.emblem === 'sentinel-0' ? '#ff4769' : '#14e8b4');
    rad.addColorStop(0.6, '#0f2938');
    rad.addColorStop(1, 'rgba(5,8,17,0)');
    ctx.fillStyle = rad;
    ctx.beginPath();
    ctx.arc(540, 740, 220, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#e5a94c';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(540, 740, 170, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#fef9c3';
    ctx.font = 'bold 42px monospace';
    ctx.fillText(this.emblem.toUpperCase(), 540, 755);

    // Ticket Metadata
    ctx.fillStyle = '#8ea5c4';
    ctx.font = 'bold 28px monospace';
    ctx.fillText(dict.premiere.ticketTitle, 540, 1080);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 56px sans-serif';
    ctx.fillText(cleanName, 540, 1170);

    ctx.fillStyle = '#e5a94c';
    ctx.font = 'bold 84px monospace';
    ctx.fillText(`${dict.premiere.selectedSeat.toUpperCase()} ${metrics.seatId}`, 540, 1320);

    ctx.fillStyle = '#14e8b4';
    ctx.font = 'bold 32px monospace';
    ctx.fillText(`FOV ${metrics.fovFillPercent}%  ·  ACOUSTIC ${metrics.acousticScore}/100`, 540, 1410);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(dict.premiere.ticketVenue, 540, 1560);
    ctx.fillText(dict.premiere.ticketDate, 540, 1615);

    const blob = await new Promise<Blob | null>((res) => cvs.toBlob(res, 'image/png'));
    if (blob) {
      this.progress.saveTicket({ guestName: cleanName, seatId: metrics.seatId, emblem: this.emblem });
      await this.bridge.sharePng(
        blob,
        `solaris9-premiere-${metrics.seatId}.png`,
        'SOLARIS-9 World Premiere Pass',
        `${cleanName} · Seat ${metrics.seatId}`
      );
      this.bridge.hapticImpact('success');
      this.showToast(`Ticket ${metrics.seatId} exported!`);
    }
  }

  render(): void {
    const dict = t();
    const { selectedSeat } = this.progress.getState();
    const metrics = computeSeatMetrics(selectedSeat.row, selectedSeat.col);

    this.root.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
        <strong style="font-size:14px;color:var(--accent-flora);">${dict.premiere.auditoriumTitle}</strong>
        <span class="chip brass active">${dict.premiere.selectedSeat} ${metrics.seatId}</span>
      </div>
      <div style="text-align:center;font-size:10px;letter-spacing:0.12em;color:var(--accent-brass);margin-top:6px;">
        ${dict.premiere.screenLabel}
      </div>
      <div class="seat-grid" data-role="seats"></div>
      <div style="display:flex;justify-content:space-between;font-size:11px;color:var(--text-muted);margin-bottom:8px;">
        <span>${dict.premiere.fovCoverage}: <strong style="color:#fff;">${metrics.fovFillPercent}%</strong></span>
        <span>${dict.premiere.acousticScore}: <strong style="color:var(--accent-flora);">${metrics.acousticScore}/100</strong></span>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <input data-role="guest" type="text" value="${this.guestName}" placeholder="${dict.premiere.guestPlaceholder}"
          style="flex:1;min-width:140px;min-height:42px;border-radius:12px;border:1px solid var(--border-glass);background:rgba(5,8,17,0.8);color:#fff;padding:0 12px;font-size:13px;" />
        <div class="chip-row" data-role="emblems"></div>
      </div>
      <button class="pill-btn active" data-role="export" style="width:100%;margin-top:10px;">
        🎟 ${dict.premiere.exportPng}
      </button>
    `;

    const grid = this.root.querySelector('[data-role="seats"]')!;
    for (let r = 0; r < AUDITORIUM_ROWS; r++) {
      for (let c = 0; c < AUDITORIUM_COLS; c++) {
        const m = computeSeatMetrics(r, c);
        const btn = document.createElement('button');
        const isSelected = r === selectedSeat.row && c === selectedSeat.col;
        btn.className = `seat-btn ${m.isSweetSpot ? 'sweet' : ''} ${isSelected ? 'selected' : ''}`;
        btn.textContent = m.seatId;
        btn.onclick = () => {
          this.bridge.hapticImpact('light');
          this.progress.setSelectedSeat(r, c);
          this.theater.setSeat(r, c);
          this.render();
        };
        grid.appendChild(btn);
      }
    }

    const guestInput = this.root.querySelector('[data-role="guest"]') as HTMLInputElement;
    guestInput.oninput = () => {
      this.guestName = guestInput.value;
    };

    const emblemsRow = this.root.querySelector('[data-role="emblems"]')!;
    const emblems: Array<'bramble-7' | 'pip' | 'sentinel-0'> = ['bramble-7', 'pip', 'sentinel-0'];
    for (const em of emblems) {
      const btn = document.createElement('button');
      btn.className = `chip ${this.emblem === em ? 'active' : ''}`;
      btn.textContent = em;
      btn.onclick = () => {
        this.emblem = em;
        this.render();
      };
      emblemsRow.appendChild(btn);
    }

    (this.root.querySelector('[data-role="export"]') as HTMLButtonElement).onclick = () => {
      void this.exportTicketPng();
    };
  }
}
