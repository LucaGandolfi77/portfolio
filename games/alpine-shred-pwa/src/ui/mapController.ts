import { DailyConfig } from '../engine/daily';
import { CHUNK_LENGTH, MountainTerrain, finishDistanceFor } from '../engine/terrain';
import {
  applyStaticTranslations,
  dailyThemeLabel,
  formatNumber,
  formatShortDate,
  lineLabel,
  t,
  zoneLabel
} from '../i18n';
import { CuratedLineId, GameMode, ZoneType } from '../types';

export interface MapOpenOptions {
  mode: GameMode;
  /** Layout seed (Daily Descent); 0 for standard modes. */
  seed: number;
  /** Present for Daily Descent to show theme and date in the header. */
  daily?: DailyConfig | null;
  /** When opened from the pause screen: rider's current distance in metres. */
  riderDistance?: number;
}

const SVG_W = 900;
const SVG_H = 300;
const LEFT = 42;
const RIGHT = 28;
const PLOT_W = SVG_W - LEFT - RIGHT;
const BAND_TOP = 34;
const BAND_H = 236;
const MID_Y = 152;
const AMP = 58;
const RIBBON_HALF = 17;

const ZONE_STYLE: Record<ZoneType, { fill: string; text: string }> = {
  'SNOW PARK': { fill: 'rgba(255,154,82,0.16)', text: '#ffc08a' },
  'SLALOM CURVES': { fill: 'rgba(111,214,255,0.14)', text: '#a7e6ff' },
  'PINE GLADES': { fill: 'rgba(111,227,162,0.13)', text: '#a8f0c8' },
  'CLIFF DROPS': { fill: 'rgba(197,155,255,0.14)', text: '#d9c0ff' }
};

interface ZoneRun {
  zone: ZoneType;
  start: number;
  end: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function escapeText(value: string): string {
  return value.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch] ?? ch);
}

/**
 * "Carta della Montagna": an accessible SVG trail map of the whole course,
 * generated from the same deterministic terrain that drives the 3D world.
 * Shows zones, curated lines, kickers, rails, gates, glades, start/finish
 * and the rider's position when opened from the pause screen.
 */
export class MountainMapController {
  private readonly overlay = document.getElementById('map-overlay')!;
  private readonly metaEl = document.getElementById('map-meta')!;
  private readonly svgWrap = document.getElementById('map-svg-wrap')!;
  private readonly legendEl = document.getElementById('map-legend')!;
  private readonly routeEl = document.getElementById('map-route')!;
  private readonly closeBtn = document.getElementById('btn-map-close') as HTMLButtonElement;

  private lastOptions: MapOpenOptions | null = null;
  private returnFocus: HTMLElement | null = null;

  constructor(private readonly terrain: MountainTerrain) {
    document.getElementById('btn-map-close')?.addEventListener('click', () => this.close());
    document.getElementById('btn-map-close-2')?.addEventListener('click', () => this.close());
    this.overlay.addEventListener('keydown', (e) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        this.close();
      } else if (e.code === 'Tab') {
        e.stopPropagation();
        this.trapTab(e);
      }
    });
  }

  public isOpen(): boolean {
    return !this.overlay.classList.contains('hidden');
  }

  public open(options: MapOpenOptions): void {
    this.lastOptions = options;
    this.returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.render();
    this.overlay.classList.remove('hidden');
    this.closeBtn.focus({ preventScroll: true });
  }

  public close(): void {
    if (!this.isOpen()) return;
    this.overlay.classList.add('hidden');
    this.lastOptions = null;
    const target = this.returnFocus;
    this.returnFocus = null;
    if (target && target.isConnected) target.focus({ preventScroll: true });
  }

  /** Re-renders the map after a language switch while it stays open. */
  public refresh(): void {
    if (this.lastOptions) this.render();
  }

  private trapTab(e: KeyboardEvent): void {
    const focusables = Array.from(
      this.overlay.querySelectorAll<HTMLElement>('button:not([disabled])')
    );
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

  private render(): void {
    const opts = this.lastOptions;
    if (!opts) return;
    applyStaticTranslations(this.overlay);

    const { mode, seed, daily, riderDistance } = opts;
    const finishDist = finishDistanceFor(mode);
    const finite = Number.isFinite(finishDist);
    const maxDist = finite ? finishDist : 2500;

    const sampleStep = 10;
    const samples: number[] = [];
    for (let d = 0; d <= maxDist; d += sampleStep) samples.push(d);
    if (samples[samples.length - 1] !== maxDist) samples.push(maxDist);

    let maxCenter = 1;
    for (const d of samples) maxCenter = Math.max(maxCenter, Math.abs(this.terrain.getPisteCenterX(-d)));

    const xForDist = (d: number): number => LEFT + (clamp(d, 0, maxDist) / maxDist) * PLOT_W;
    const yForCenter = (d: number): number =>
      MID_Y - (this.terrain.getPisteCenterX(-d) / maxCenter) * AMP;
    const yAt = (d: number, lateralMetres: number): number =>
      yForCenter(d) + clamp(lateralMetres * 0.72, -RIBBON_HALF + 4.5, RIBBON_HALF - 4.5);

    // Zone runs along the course
    const runs: ZoneRun[] = [];
    for (const d of samples) {
      const zone = this.terrain.getZone(-d);
      const prev = runs[runs.length - 1];
      if (prev && prev.zone === zone) prev.end = d;
      else runs.push({ zone, start: d, end: d });
    }

    const parts: string[] = [];
    parts.push(
      `<svg viewBox="0 0 ${SVG_W} ${SVG_H}" role="img" aria-label="${escapeText(
        t('map.aria', { mode: t(`mode.${mode}` as 'mode.slopestyle') })
      )}" xmlns="http://www.w3.org/2000/svg">`
    );
    parts.push(
      '<defs>' +
        '<linearGradient id="mapBg" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0" stop-color="#1b2544"/><stop offset="0.55" stop-color="#251f3e"/><stop offset="1" stop-color="#121a30"/>' +
        '</linearGradient>' +
        '<linearGradient id="mapSnow" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#cfe6f7"/>' +
        '</linearGradient>' +
        '</defs>'
    );
    parts.push(`<rect x="0" y="0" width="${SVG_W}" height="${SVG_H}" rx="16" fill="url(#mapBg)"/>`);

    // Zone bands + labels
    for (const run of runs) {
      const style = ZONE_STYLE[run.zone];
      const x0 = xForDist(run.start);
      const x1 = xForDist(run.end);
      const w = Math.max(2, x1 - x0);
      parts.push(
        `<rect class="map-zone" data-zone="${run.zone}" x="${x0.toFixed(1)}" y="${BAND_TOP}" width="${w.toFixed(
          1
        )}" height="${BAND_H}" fill="${style.fill}"/>`
      );
      if (w >= 54) {
        parts.push(
          `<text x="${((x0 + x1) / 2).toFixed(1)}" y="24" text-anchor="middle" font-size="10" letter-spacing="1.4" fill="${
            style.text
          }">${escapeText(zoneLabel(run.zone).toUpperCase())}</text>`
        );
      }
    }

    // Piste ribbon
    const upper: string[] = [];
    const lower: string[] = [];
    const centerPts: string[] = [];
    for (const d of samples) {
      const x = xForDist(d);
      const y = yForCenter(d);
      upper.push(`${x.toFixed(1)},${(y - RIBBON_HALF).toFixed(1)}`);
      lower.push(`${x.toFixed(1)},${(y + RIBBON_HALF).toFixed(1)}`);
      centerPts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    parts.push(
      `<polygon class="map-piste" points="${upper.join(' ')} ${lower.reverse().join(' ')}" fill="url(#mapSnow)" stroke="rgba(255,190,120,0.85)" stroke-width="1.2"/>`
    );
    parts.push(
      `<polyline points="${centerPts.join(' ')}" fill="none" stroke="#ff8a45" stroke-width="1.3" stroke-dasharray="5 7" opacity="0.55"/>`
    );

    // Features generated from the same deterministic terrain
    const counts = { kickers: 0, rails: 0, gates: 0 };
    const lineCounts = new Map<CuratedLineId, number>();
    const chunkCount = Math.ceil(maxDist / CHUNK_LENGTH);

    for (let chunkIndex = 0; chunkIndex < chunkCount; chunkIndex++) {
      const f = this.terrain.generateChunkFeatures(chunkIndex, mode, seed);
      if (f.lineId !== 'spawn') lineCounts.set(f.lineId, (lineCounts.get(f.lineId) ?? 0) + 1);

      // Glade pines inside the piste (only in Pine Glades chunks)
      if (f.zone === 'PINE GLADES') {
        for (const tr of f.trees) {
          const d = -tr.z;
          if (d < 0 || d > maxDist) continue;
          const lateral = tr.x - this.terrain.getPisteCenterX(tr.z);
          if (Math.abs(lateral) > 19.5) continue;
          const x = xForDist(d);
          const y = yAt(d, lateral);
          parts.push(
            `<polygon class="map-tree" points="${(x - 2.6).toFixed(1)},${(y + 2.4).toFixed(1)} ${x.toFixed(1)},${(
              y - 4
            ).toFixed(1)} ${(x + 2.6).toFixed(1)},${(y + 2.4).toFixed(1)}" fill="#59c188" opacity="0.85"/>`
          );
        }
      }

      for (const g of f.gates) {
        const d = -g.z;
        if (d < 0 || d > maxDist) continue;
        const x = xForDist(d);
        const lateral = g.x - this.terrain.getPisteCenterX(g.z);
        const y = yAt(d, lateral);
        const color = g.isRed ? '#ff5c74' : '#4aa8ff';
        parts.push(
          `<g class="map-gate" data-gate="${g.isRed ? 'red' : 'blue'}">` +
            `<circle cx="${(x - 2.2).toFixed(1)}" cy="${(y - 1.4).toFixed(1)}" r="2.3" fill="${color}" stroke="#fff" stroke-width="0.7"/>` +
            `<circle cx="${(x + 2.2).toFixed(1)}" cy="${(y + 1.4).toFixed(1)}" r="2.3" fill="${color}" stroke="#fff" stroke-width="0.7"/>` +
            '</g>'
        );
        counts.gates++;
      }

      for (const r of f.rails) {
        const d1 = -r.startZ;
        const d2 = -r.endZ;
        if (Math.max(d1, d2) < 0 || Math.min(d1, d2) > maxDist) continue;
        const midD = (clamp(d1, 0, maxDist) + clamp(d2, 0, maxDist)) * 0.5;
        const x1 = xForDist(d1);
        const x2 = xForDist(d2);
        const lat1 = r.startX - this.terrain.getPisteCenterX(r.startZ);
        const lat2 = r.endX - this.terrain.getPisteCenterX(r.endZ);
        const y1 = yForCenter(midD) + clamp(((lat1 + lat2) * 0.5) * 0.72, -RIBBON_HALF + 5, RIBBON_HALF - 5);
        parts.push(
          `<line class="map-rail" x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(
            1
          )}" y2="${y1.toFixed(1)}" stroke="#ffd166" stroke-width="3.2" stroke-linecap="round"/>`
        );
        counts.rails++;
      }

      for (const k of f.kickers) {
        const d = -k.z;
        if (d < 0 || d > maxDist) continue;
        const x = xForDist(d);
        const lateral = k.x - this.terrain.getPisteCenterX(k.z);
        const y = yAt(d, lateral);
        if (k.kind === 'tabletop') {
          parts.push(
            `<polygon class="map-kicker" data-kind="tabletop" points="${x.toFixed(1)},${(y - 5).toFixed(1)} ${(
              x + 5
            ).toFixed(1)},${y.toFixed(1)} ${x.toFixed(1)},${(y + 5).toFixed(1)} ${(x - 5).toFixed(1)},${y.toFixed(
              1
            )}" fill="#ff7a2e" stroke="#fff0dc" stroke-width="0.9"/>`
          );
        } else {
          parts.push(
            `<polygon class="map-kicker" data-kind="${k.kind}" points="${(x - 4.8).toFixed(1)},${(y + 4).toFixed(
              1
            )} ${x.toFixed(1)},${(y - 5).toFixed(1)} ${(x + 4.8).toFixed(1)},${(y + 4).toFixed(1)}" fill="#ff7a2e" stroke="#fff0dc" stroke-width="0.9"/>`
          );
        }
        counts.kickers++;
      }
    }

    // Start marker
    const startY = yForCenter(0);
    parts.push(
      `<g class="map-start">` +
        `<line x1="${LEFT}" y1="${(startY - 11).toFixed(1)}" x2="${LEFT}" y2="${(startY + 11).toFixed(1)}" stroke="#fff3e0" stroke-width="2" stroke-linecap="round"/>` +
        `<polygon points="${LEFT},${(startY - 11).toFixed(1)} ${LEFT + 12},${(startY - 7).toFixed(1)} ${LEFT},${(
          startY - 3
        ).toFixed(1)}" fill="#ffb347"/>` +
        `<text x="${LEFT - 2}" y="284" text-anchor="start" font-size="10" letter-spacing="1.2" fill="#ffe2bd">${escapeText(
          t('map.start')
        )}</text>` +
        '</g>'
    );

    // Finish / loop marker
    const endX = xForDist(maxDist);
    const endY = yForCenter(maxDist);
    if (finite) {
      parts.push(
        `<g class="map-finish">` +
          `<rect x="${(endX - 6.5).toFixed(1)}" y="${(endY - 12).toFixed(1)}" width="13" height="9" rx="1.5" fill="#ff7a2e" stroke="#fff3e0" stroke-width="1.4"/>` +
          `<line x1="${(endX - 6.5).toFixed(1)}" y1="${(endY - 4).toFixed(1)}" x2="${(endX - 6.5).toFixed(1)}" y2="${(
            endY + 11
          ).toFixed(1)}" stroke="#fff3e0" stroke-width="2" stroke-linecap="round"/>` +
          `<line x1="${(endX + 6.5).toFixed(1)}" y1="${(endY - 4).toFixed(1)}" x2="${(endX + 6.5).toFixed(1)}" y2="${(
            endY + 11
          ).toFixed(1)}" stroke="#fff3e0" stroke-width="2" stroke-linecap="round"/>` +
          `<text x="${endX + 2}" y="284" text-anchor="end" font-size="10" letter-spacing="1.2" fill="#ffe2bd">${escapeText(
            t('map.finish')
          )}</text>` +
          '</g>'
      );
    } else {
      parts.push(
        `<g class="map-finish">` +
          `<text x="${endX + 2}" y="284" text-anchor="end" font-size="10" letter-spacing="1.2" fill="#ffe2bd">∞ ${escapeText(
            t('map.loop')
          )}</text>` +
          '</g>'
      );
    }

    // Rider position (pause map)
    if (typeof riderDistance === 'number' && Number.isFinite(riderDistance)) {
      const d = clamp(riderDistance, 0, maxDist);
      const rx = xForDist(d);
      const ry = yForCenter(d);
      parts.push(
        `<g id="map-rider" class="map-rider" transform="translate(${rx.toFixed(1)}, ${ry.toFixed(1)})">` +
          `<circle class="map-rider-pulse" r="10" fill="rgba(255,209,102,0.25)"/>` +
          `<circle r="4.6" fill="#ffd166" stroke="#221208" stroke-width="1.6"/>` +
          `<text y="-13" text-anchor="middle" font-size="9.5" letter-spacing="1" fill="#fff0d0">${escapeText(
            t('map.you')
          )}</text>` +
          '</g>'
      );
    }

    parts.push('</svg>');
    this.svgWrap.innerHTML = parts.join('');
    // Re-apply translated static attributes inside freshly injected SVG text
    this.svgWrap.querySelector('svg')?.setAttribute(
      'aria-label',
      t('map.aria', { mode: t(`mode.${mode}` as 'mode.slopestyle') })
    );

    // Header chips
    const modeLabel = t(`mode.${mode}` as 'mode.slopestyle');
    const startCenter = this.terrain.getPisteCenterX(0);
    const summit = this.terrain.getHeight(startCenter, 0);
    const endKeyZ = finite ? -(finishDist as number) : -2500;
    const valley = this.terrain.getHeight(this.terrain.getPisteCenterX(endKeyZ), endKeyZ);
    const drop = Math.max(0, Math.round(summit - valley));
    const chips: string[] = [];
    chips.push(`<span class="map-chip map-chip-mode">${escapeText(modeLabel)}</span>`);
    if (daily) {
      chips.push(
        `<span class="map-chip map-chip-daily">${escapeText(
          t('map.dailyMeta', { theme: dailyThemeLabel(daily.lighting), date: formatShortDate(daily.dateKey) })
        )}</span>`
      );
    }
    if (finite) {
      chips.push(
        `<span class="map-chip">${escapeText(t('map.distance', { distance: formatNumber(maxDist) }))}</span>`
      );
    } else {
      chips.push(`<span class="map-chip">${escapeText(t('map.endlessNote'))}</span>`);
    }
    chips.push(`<span class="map-chip">${escapeText(t('map.drop', { drop: formatNumber(drop) }))}</span>`);
    chips.push(`<span class="map-chip">${escapeText(t('map.zones', { n: runs.length }))}</span>`);
    if (daily) {
      chips.push(`<span class="map-chip">${escapeText(t('map.seed', { seed }))}</span>`);
    }
    this.metaEl.innerHTML = chips.join('');

    // Legend (only for feature types that exist on this course)
    const legend: string[] = [];
    if (counts.kickers > 0) {
      legend.push(
        `<span class="map-legend-item"><svg viewBox="0 0 16 14" width="16" height="14" aria-hidden="true"><polygon points="2,12 8,2 14,12" fill="#ff7a2e" stroke="#fff0dc" stroke-width="1"/></svg>${escapeText(
          t('map.legendKicker')
        )}</span>`
      );
    }
    if (counts.rails > 0) {
      legend.push(
        `<span class="map-legend-item"><svg viewBox="0 0 20 14" width="20" height="14" aria-hidden="true"><line x1="2" y1="7" x2="18" y2="7" stroke="#ffd166" stroke-width="3.2" stroke-linecap="round"/></svg>${escapeText(
          t('map.legendRail')
        )}</span>`
      );
    }
    if (counts.gates > 0) {
      legend.push(
        `<span class="map-legend-item"><svg viewBox="0 0 16 14" width="16" height="14" aria-hidden="true"><circle cx="5" cy="5" r="2.6" fill="#ff5c74"/><circle cx="11" cy="9" r="2.6" fill="#4aa8ff"/></svg>${escapeText(
          t('map.legendGate')
        )}</span>`
      );
    }
    this.legendEl.innerHTML = legend.join('');

    // Curated lines summary
    const lineBits: string[] = [];
    for (const [lineId, count] of lineCounts) {
      lineBits.push(`${escapeText(lineLabel(lineId))} ×${count}`);
    }
    this.routeEl.innerHTML = `<strong>${escapeText(t('map.linesTitle'))}:</strong> ${lineBits.join(' · ')}`;
  }
}
