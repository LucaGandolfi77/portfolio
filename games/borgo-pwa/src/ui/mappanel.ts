import type { Language, Localized } from '../data/types';
import { pick, t } from '../data/strings';
import type { GameState } from '../core/GameState';
import { drawFullMap, resolveFastTravelClick, type FastTravelTarget } from './map';
import { boardDepartures, clock, fogDelayNote, kindName, platformSpot, projectOnTrack, spotBeside, TRACKS } from '../game/mainline';
import { localTime } from '../simulation/Seasons';

function byId<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing element #${id}`);
  return element as T;
}

import { shops } from '../data/shops';
import { SQUARE_BARS, squareBarDoor } from '../data/squareBars';

const QUICK_STOPS: Array<{ label: Localized; x: number; z: number }> = [
  { label: { it: 'Binario 1 · 18:42', en: 'Platform 1 · 18:42' }, x: 230, z: -150 },
  { label: { it: 'Casa tua', en: 'Your home' }, x: -300, z: 8 },
  { label: { it: 'Sala giochi', en: 'Arcade' }, x: -55, z: 101 },
  { label: { it: 'Duomo', en: 'Cathedral' }, x: -295.5, z: 2.0 },
  { label: { it: 'Porta San Donnino', en: 'Porta San Donnino' }, x: -305.2, z: -38.0 },
  { label: { it: 'Piazza Garibaldi', en: 'Piazza Garibaldi' }, x: -13.4, z: 22.0 },
  { label: { it: 'Palazzo Comunale', en: 'Town Hall' }, x: -18.7, z: 43.8 },
  { label: { it: 'Teatro Magnani', en: 'Teatro Magnani' }, x: -71.8, z: 86.6 },
  { label: { it: 'Caffè Nuovo', en: 'Caffè Nuovo' }, x: -32.8, z: 26.8 },
  { label: { it: 'Bar Cavour', en: 'Bar Cavour' }, x: -96.5, z: -24.1 },
  ...SQUARE_BARS.map(bar => ({ label: bar.name, ...squareBarDoor(bar) })),
  { label: { it: 'Madeleine', en: 'Madeleine' }, x: 139.5, z: 72.7 },
  { label: { it: 'Stazione', en: 'Station' }, x: 172.1, z: -116.2 },
  { label: { it: 'Binario 2 · treni', en: 'Platform 2 · trains' }, ...platformSpot(TRACKS.A, -6) },
  { label: { it: 'Fermata Fidenza Ovest', en: 'Fidenza West halt' }, ...spotBeside(TRACKS.C, projectOnTrack(TRACKS.C, TRACKS.C.halt!.centre).s, 3.6) },
  ...shops.map(({ name, x, z }) => ({ label: { it: name, en: name }, x, z })),
  { label: { it: 'Gran Madre', en: 'Gran Madre' }, x: 420.0, z: 120.2 }
];

export class MapPanel {
  private root = byId<HTMLDivElement>('map-panel');
  private canvas = byId<HTMLCanvasElement>('map-canvas');
  private chips = byId<HTMLDivElement>('map-fast-travel');
  private open = false;
  private detail = false;
  private last: {
    state: GameState;
    player: { x: number; z: number };
    heading: number;
    lang: Language;
    waypoint: { x: number; z: number } | null;
  } | null = null;

  constructor(
    private onClose: () => void,
    private onFastTravel?: (target: FastTravelTarget) => void
  ) {
    byId<HTMLButtonElement>('map-close').addEventListener('click', () => this.close());
    byId<HTMLButtonElement>('map-zoom').addEventListener('click', () => this.toggleZoom());
    this.canvas.addEventListener('click', event => {
      if (!this.open || !this.last?.state.life.free || !this.onFastTravel) return;
      const target = resolveFastTravelClick(
        this.canvas,
        event.clientX,
        event.clientY,
        this.last.state,
        this.last.player,
        this.last.lang,
        this.detail
      );
      if (target) {
        this.close();
        this.onFastTravel(target);
      }
    });
  }

  get isOpen(): boolean {
    return this.open;
  }

  show(
    state: GameState,
    player: { x: number; z: number },
    heading: number,
    lang: Language,
    waypoint: { x: number; z: number } | null
  ): void {
    this.open = true;
    this.detail = false;
    this.root.hidden = false;
    this.last = { state, player, heading, lang, waypoint };
    this.renderChips(lang);
    this.draw();
  }

  refresh(lang: Language, waypoint?: { x: number; z: number } | null): void {
    if (!this.open || !this.last) return;
    this.last.lang = lang;
    if (waypoint !== undefined) this.last.waypoint = waypoint;
    this.renderChips(lang);
    this.draw();
  }

  private renderChips(lang: Language): void {
    this.chips.textContent = '';
    const enabled = !!this.last?.state.life.free;
    const hint = this.root.querySelector('.map-ft-hint');
    if (hint)
      hint.textContent = enabled
        ? t('mapFastTravelHint', lang)
        : lang === 'it'
          ? 'In Passeggiata si viaggia senza teletrasporto.'
          : 'Walk mode has no fast travel.';
    this.chips.hidden = !enabled;
    if (!enabled) return;
    for (const stop of QUICK_STOPS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ft-chip';
      btn.textContent = pick(stop.label, lang);
      btn.addEventListener('click', () => {
        if (!this.onFastTravel) return;
        this.close();
        this.onFastTravel({ name: pick(stop.label, lang), x: stop.x, z: stop.z });
      });
      this.chips.appendChild(btn);
    }
  }

  private toggleZoom(): void {
    this.detail = !this.detail;
    const button = byId<HTMLButtonElement>('map-zoom');
    button.setAttribute('aria-pressed', String(this.detail));
    if (this.last) this.draw();
  }

  private renderDepartures(): void {
    const box = byId<HTMLElement>('map-departures');
    const last = this.last;
    if (!last || last.state.life.epoch !== 'present') { box.hidden = true; return; }
    box.hidden = false;
    const lang = last.lang, it = lang === 'it';
    byId('legend-regional').textContent = kindName('regional', lang);
    byId('legend-highspeed').textContent = kindName('highspeed', lang);
    byId('legend-railcar').textContent = it ? 'Linea Salsomaggiore' : 'Salsomaggiore line';
    const fog = localTime(last.state).mist >= 1;
    const rows = boardDepartures(last.state.elapsed, 5).map(d => {
      const svc = d.service;
      const when = (d.status === 'boarding' ? (it ? `in partenza · ${clock(d.departsIn)}` : `boarding · ${clock(d.departsIn)}`)
        : `${it ? 'arriva tra' : 'arrives in'} ${clock(d.arrivesIn)}`) +
        (fog && d.status !== 'boarding' ? ` · <b class="fog-delay">${fogDelayNote(lang)}</b>` : '');
      return `<tr class="${svc.kind}${d.status === 'boarding' ? ' boarding' : ''}"><td><i></i>${kindName(svc.kind, lang)} <small>${svc.number}</small></td>` +
        `<td>${svc.to[lang]}</td><td>${it ? 'Bin.' : 'Pl.'} ${TRACKS[svc.track].platform.number}</td><td>${when}</td></tr>`;
    }).join('');
    box.innerHTML = `<h3>${it ? 'Partenze da Fidenza' : 'Departures from Fidenza'}</h3><table>${rows}</table>`;
  }

  private draw(): void {
    if (!this.last) return;
    this.renderDepartures();
    byId<HTMLButtonElement>('map-zoom').setAttribute('aria-pressed', String(this.detail));
    drawFullMap(
      this.canvas,
      this.last.state,
      this.last.player,
      this.last.heading,
      this.last.lang,
      this.last.waypoint,
      this.detail
    );
  }

  hide(): void {
    this.open = false;
    this.root.hidden = true;
  }

  close(): void {
    if (!this.open) return;
    this.hide();
    this.onClose();
  }
}
