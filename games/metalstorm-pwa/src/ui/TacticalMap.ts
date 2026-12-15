import { MapId, MapLandmarkInfo } from '../types/game';
import {
  AirbaseSpec,
  CityClusterSpec,
  Poly2D,
  getTacticalMapOverlay
} from '../world/WorldMap';

export interface TacFighterMarker {
  id: string;
  x: number;
  z: number;
  team: 'blue' | 'red';
  isPlayer: boolean;
  alive: boolean;
  isBoss?: boolean;
  callsign: string;
  aircraft: string;
}

export interface TacSamMarker {
  x: number;
  z: number;
  active: boolean;
  name: string;
}

export interface TacZoneMarker {
  id: string;
  label: string;
  x: number;
  z: number;
  owner: 'blue' | 'red' | 'neutral';
}

export interface TacRingMarker {
  x: number;
  z: number;
  active: boolean;
}

export interface TacSoloMarker {
  x: number;
  z: number;
  label: string;
  index: number;
  passed: boolean;
  active: boolean;
}

export interface TacticalMapData {
  mapId: MapId;
  mapTitle: string;
  mapHalfSize: number;
  mode: string;
  scoreLine: string;
  clockLabel: string;
  cycleEnabled: boolean;
  weatherName: string;
  player: {
    x: number;
    z: number;
    dirX: number;
    dirZ: number;
    callsign: string;
    aircraft: string;
    hp: number;
    maxHp: number;
    altitude: number;
    speedKts: number;
  } | null;
  fighters: TacFighterMarker[];
  target: { x: number; z: number; callsign: string } | null;
  cities: CityClusterSpec[];
  landmarks: MapLandmarkInfo[];
  airbases: AirbaseSpec[];
  samSites: TacSamMarker[];
  zones: TacZoneMarker[];
  repairRings: TacRingMarker[];
  soloRings: TacSoloMarker[];
}

const MAP_LAND_COLORS: Record<string, string> = {
  italy: '#173d32',
  europe: '#173b35',
  africa: '#3a3220',
  world: '#183a33',
  japan_pacific: '#1b4037',
  arctic_fjords: '#1a3540',
  canyon: '#45291f',
  mars: '#5a2b1c',
  moon: '#3c414c',
  asteroid_belt: '#302b3d'
};

/** Full-screen tactical map with pan/zoom, cities, SAMs, zones and aircraft. */
export class TacticalMap {
  public isOpen = false;

  private readonly overlay = document.getElementById('tacmap-overlay') as HTMLElement | null;
  private readonly canvas = document.getElementById('tacmap-canvas') as HTMLCanvasElement | null;
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly titleEl = document.getElementById('tacmap-title');
  private readonly clockEl = document.getElementById('tacmap-clock');
  private readonly infoEl = document.getElementById('tacmap-info');

  private data: TacticalMapData | null = null;
  private overlayData: { land: Poly2D[]; rivers: Poly2D[] } = { land: [], rivers: [] };
  private zoom = 1;
  private centerX = 0;
  private centerZ = 0;
  private dragging = false;
  private dragPointerId: number | null = null;
  private dragLastX = 0;
  private dragLastY = 0;

  constructor(private readonly onClose: () => void) {
    this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
    document.getElementById('tacmap-close')?.addEventListener('click', () => this.onClose());
    document.getElementById('tacmap-zoom-in')?.addEventListener('click', () => this.changeZoom(1.3));
    document.getElementById('tacmap-zoom-out')?.addEventListener('click', () => this.changeZoom(1 / 1.3));
    document.getElementById('tacmap-center')?.addEventListener('click', () => this.centerOnPlayer());
    this.bindPointerControls();
    window.addEventListener('resize', () => {
      if (this.isOpen) this.draw();
    });
  }

  public open(data: TacticalMapData): void {
    this.isOpen = true;
    this.data = data;
    this.overlayData = getTacticalMapOverlay(data.mapId);
    this.zoom = 1;
    this.centerX = 0;
    this.centerZ = 0;
    this.overlay?.classList.remove('hidden');
    this.syncDom();
    this.draw();
  }

  public close(): void {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.dragging = false;
    this.dragPointerId = null;
    this.overlay?.classList.add('hidden');
  }

  public update(data: TacticalMapData): void {
    if (!this.isOpen) return;
    this.data = data;
    this.syncDom();
    this.draw();
  }

  private syncDom(): void {
    const d = this.data;
    if (!d) return;
    if (this.titleEl) this.titleEl.textContent = `${d.mapTitle} • ${d.mode.replace('_', ' ').toUpperCase()}`;
    if (this.clockEl) {
      this.clockEl.textContent = `${d.clockLabel} • CYCLE ${d.cycleEnabled ? 'ON' : 'OFF'} • ${d.weatherName}`;
    }
    if (this.infoEl) {
      if (d.player) {
        const kmX = (d.player.x / 1000).toFixed(1);
        const kmZ = (d.player.z / 1000).toFixed(1);
        this.infoEl.textContent = `${d.player.callsign} [${d.player.aircraft}] • ALT ${Math.round(
          d.player.altitude
        )} m • SPD ${Math.round(d.player.speedKts)} kts • POS ${kmX} / ${kmZ} km • ${d.scoreLine}`;
      } else {
        this.infoEl.textContent = d.scoreLine;
      }
    }
  }

  private changeZoom(factor: number): void {
    const before = this.zoom;
    this.zoom = Math.min(5, Math.max(1, this.zoom * factor));
    if (this.zoom === before) return;
    this.clampCenter();
    this.draw();
  }

  private centerOnPlayer(): void {
    const p = this.data?.player;
    if (!p || !this.data) return;
    this.zoom = Math.max(this.zoom, 2.6);
    this.centerX = p.x / this.data.mapHalfSize;
    this.centerZ = p.z / this.data.mapHalfSize;
    this.clampCenter();
    this.draw();
  }

  private clampCenter(): void {
    const maxOffset = Math.max(0, 1 - 1 / this.zoom);
    this.centerX = Math.min(maxOffset, Math.max(-maxOffset, this.centerX));
    this.centerZ = Math.min(maxOffset, Math.max(-maxOffset, this.centerZ));
  }

  private bindPointerControls(): void {
    const canvas = this.canvas;
    if (!canvas) return;

    canvas.addEventListener('pointerdown', (e) => {
      if (!this.isOpen) return;
      e.preventDefault();
      this.dragging = true;
      this.dragPointerId = e.pointerId;
      this.dragLastX = e.clientX;
      this.dragLastY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!this.isOpen || !this.dragging || e.pointerId !== this.dragPointerId || !this.data) return;
      e.preventDefault();
      const dx = e.clientX - this.dragLastX;
      const dy = e.clientY - this.dragLastY;
      this.dragLastX = e.clientX;
      this.dragLastY = e.clientY;
      const layout = this.getLayout();
      if (!layout) return;
      this.centerX -= dx / (layout.box * this.zoom * 0.5);
      this.centerZ -= dy / (layout.box * this.zoom * 0.5);
      this.clampCenter();
      this.draw();
    });

    const release = (e: PointerEvent) => {
      if (e.pointerId !== this.dragPointerId) return;
      this.dragging = false;
      this.dragPointerId = null;
      if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
    };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);

    canvas.addEventListener(
      'wheel',
      (e) => {
        if (!this.isOpen) return;
        e.preventDefault();
        this.changeZoom(e.deltaY < 0 ? 1.16 : 1 / 1.16);
      },
      { passive: false }
    );
  }

  private getLayout(): { w: number; h: number; dpr: number; box: number } | null {
    if (!this.canvas) return null;
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (w < 2 || h < 2) return null;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const box = Math.min(w, h) * 0.9;
    return { w, h, dpr, box };
  }

  private draw(): void {
    const ctx = this.ctx;
    const canvas = this.canvas;
    const d = this.data;
    const layout = this.getLayout();
    if (!ctx || !canvas || !d || !layout) return;

    const { w, h, dpr, box } = layout;
    const targetW = Math.round(w * dpr);
    const targetH = Math.round(h * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const half = d.mapHalfSize;
    const scale = (box * this.zoom * 0.5) / half;
    const cx = w * 0.5 - this.centerX * half * scale;
    const cy = h * 0.5 - this.centerZ * half * scale;
    const sx = (x: number) => cx + x * scale;
    const sy = (z: number) => cy + z * scale;
    const normX = (nx: number) => sx(nx * half);
    const normZ = (nz: number) => sy(nz * half);

    // Backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#041623');
    bg.addColorStop(1, '#020b14');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Playable-map rectangle
    const mapX0 = normX(-1);
    const mapY0 = normZ(-1);
    const mapSize = box * this.zoom;
    ctx.save();
    ctx.beginPath();
    ctx.rect(mapX0, mapY0, mapSize, mapSize);
    ctx.clip();

    const sea = ctx.createLinearGradient(0, mapY0, 0, mapY0 + mapSize);
    sea.addColorStop(0, '#082438');
    sea.addColorStop(1, '#051925');
    ctx.fillStyle = sea;
    ctx.fillRect(mapX0, mapY0, mapSize, mapSize);

    // Land polygons
    const landFill = MAP_LAND_COLORS[d.mapId] ?? '#183a33';
    ctx.fillStyle = landFill;
    ctx.strokeStyle = 'rgba(112, 225, 194, 0.56)';
    ctx.lineWidth = 1;
    for (const poly of this.overlayData.land) {
      if (poly.length < 3) continue;
      ctx.beginPath();
      ctx.moveTo(normX(poly[0][0]), normZ(poly[0][1]));
      for (let i = 1; i < poly.length; i++) ctx.lineTo(normX(poly[i][0]), normZ(poly[i][1]));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Rivers / canyons / shipping lanes
    ctx.strokeStyle = d.mapId === 'mars' ? 'rgba(255, 158, 108, 0.55)' : 'rgba(90, 190, 255, 0.55)';
    ctx.lineWidth = 1.25;
    for (const river of this.overlayData.rivers) {
      if (river.length < 2) continue;
      ctx.beginPath();
      ctx.moveTo(normX(river[0][0]), normZ(river[0][1]));
      for (let i = 1; i < river.length; i++) ctx.lineTo(normX(river[i][0]), normZ(river[i][1]));
      ctx.stroke();
    }

    // Grid
    ctx.strokeStyle = 'rgba(126, 215, 245, 0.12)';
    ctx.lineWidth = 1;
    for (let i = -4; i <= 4; i++) {
      const t = i / 4;
      ctx.beginPath();
      ctx.moveTo(normX(t), mapY0);
      ctx.lineTo(normX(t), mapY0 + mapSize);
      ctx.moveTo(mapX0, normZ(t));
      ctx.lineTo(mapX0 + mapSize, normZ(t));
      ctx.stroke();
    }

    // Repair rings
    for (const ring of d.repairRings) {
      if (!ring.active) continue;
      ctx.strokeStyle = '#39ff88';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(sx(ring.x), sy(ring.z), 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(57, 255, 136, 0.5)';
      ctx.beginPath();
      ctx.arc(sx(ring.x), sy(ring.z), 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Capture zones
    for (const z of d.zones) {
      const color = z.owner === 'blue' ? '#00e5ff' : z.owner === 'red' ? '#ff3b5c' : '#e2e8f0';
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(sx(z.x), sy(z.z), 15, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.font = '700 10px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(z.id, sx(z.x), sy(z.z));
    }

    // Solo ring course
    for (const r of d.soloRings) {
      if (r.passed) continue;
      ctx.strokeStyle = r.active ? '#ffbe0b' : 'rgba(0, 229, 255, 0.55)';
      ctx.lineWidth = r.active ? 2.2 : 1.25;
      ctx.beginPath();
      ctx.arc(sx(r.x), sy(r.z), r.active ? 8 : 5, 0, Math.PI * 2);
      ctx.stroke();
      if (r.active) {
        ctx.fillStyle = '#ffbe0b';
        ctx.font = '700 9px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(r.index + 1), sx(r.x), sy(r.z));
      }
    }

    // Airbases
    ctx.strokeStyle = 'rgba(240, 248, 255, 0.8)';
    ctx.fillStyle = 'rgba(240, 248, 255, 0.85)';
    ctx.lineWidth = 2;
    for (const ab of d.airbases) {
      const px = sx(ab.x);
      const py = sy(ab.z);
      const len = 12;
      const dx = Math.sin(ab.yaw) * len;
      const dy = Math.cos(ab.yaw) * len;
      ctx.beginPath();
      ctx.moveTo(px - dx, py - dy);
      ctx.lineTo(px + dx, py + dy);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(px, py, 2.3, 0, Math.PI * 2);
      ctx.fill();
      if (this.zoom >= 1.8) {
        ctx.font = '600 8px monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(220, 242, 255, 0.78)';
        ctx.fillText(ab.name, px + 6, py);
      }
    }

    // Cities (priority declutter: majors, cities, towns; towns appear more at zoom)
    const cityCandidates = d.cities
      .map((city) => ({
        city,
        tier: city.tier ?? 'city',
        px: sx(city.x),
        py: sy(city.z)
      }))
      .filter((c) => c.px > mapX0 - 40 && c.px < mapX0 + mapSize + 40 && c.py > mapY0 - 20 && c.py < mapY0 + mapSize + 20)
      .sort((a, b) => {
        const rank = (t: string) => (t === 'major' ? 3 : t === 'city' ? 2 : 1);
        return rank(b.tier) - rank(a.tier) || a.city.name.localeCompare(b.city.name);
      });

    const placed: Array<[number, number, number, number]> = [];
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (const cand of cityCandidates) {
      if (cand.tier === 'town' && this.zoom < 1.55) continue;
      const isMajor = cand.tier === 'major';
      const isTown = cand.tier === 'town';
      const dot = isMajor ? 2.6 : isTown ? 1.2 : 1.8;

      // Dot
      ctx.fillStyle = isMajor ? '#b6f2ff' : isTown ? 'rgba(170, 215, 230, 0.62)' : 'rgba(184, 234, 250, 0.82)';
      ctx.beginPath();
      ctx.arc(cand.px, cand.py, dot, 0, Math.PI * 2);
      ctx.fill();

      const fontPx = isMajor ? 10 : isTown ? 7.5 : 8.5;
      ctx.font = `${isMajor ? 800 : isTown ? 500 : 600} ${fontPx}px 'Segoe UI', system-ui, sans-serif`;
      const text = cand.city.name;
      const tw = ctx.measureText(text).width;
      const boxW = tw + 10;
      const boxH = fontPx + 3;
      const box: [number, number, number, number] = [cand.px - 2, cand.py - boxH * 0.5, boxW, boxH];
      let overlaps = false;
      for (const other of placed) {
        if (
          box[0] < other[0] + other[2] &&
          box[0] + box[2] > other[0] &&
          box[1] < other[1] + other[3] &&
          box[1] + box[3] > other[1]
        ) {
          overlaps = true;
          break;
        }
      }
      if (overlaps) continue;
      placed.push(box);
      ctx.fillStyle = isMajor ? 'rgba(238, 252, 255, 0.96)' : isTown ? 'rgba(190, 224, 238, 0.72)' : 'rgba(218, 244, 255, 0.88)';
      ctx.fillText(text, cand.px + 5, cand.py - 1);
    }

    // Landmarks
    for (const lm of d.landmarks) {
      const px = sx(lm.x);
      const py = sy(lm.z);
      ctx.strokeStyle = '#7ae8ff';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(px - 3.5, py - 3.5, 7, 7);
      ctx.fillStyle = 'rgba(122, 232, 255, 0.28)';
      ctx.fillRect(px - 3.5, py - 3.5, 7, 7);
    }

    // SAM sites
    for (const sam of d.samSites) {
      const px = sx(sam.x);
      const py = sy(sam.z);
      ctx.strokeStyle = sam.active ? '#ff5d4a' : 'rgba(150, 140, 132, 0.5)';
      ctx.fillStyle = sam.active ? 'rgba(255, 93, 74, 0.24)' : 'rgba(100, 95, 90, 0.15)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(px, py - 6);
      ctx.lineTo(px + 6, py);
      ctx.lineTo(px, py + 6);
      ctx.lineTo(px - 6, py);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (this.zoom >= 1.7 && sam.active) {
        ctx.fillStyle = 'rgba(255, 152, 138, 0.9)';
        ctx.font = '600 7.5px monospace';
        ctx.textAlign = 'left';
        ctx.fillText('SAM', px + 8, py);
      }
    }

    // Fighters (dots + player arrow)
    for (const f of d.fighters) {
      if (!f.alive || f.isPlayer) continue;
      const px = sx(f.x);
      const py = sy(f.z);
      const isRed = f.team === 'red';
      ctx.fillStyle = f.isBoss ? '#ffbe0b' : isRed ? '#ff3b5c' : '#00e5ff';
      ctx.beginPath();
      ctx.arc(px, py, f.isBoss ? 3.7 : 2.6, 0, Math.PI * 2);
      ctx.fill();
      if (isRed) {
        ctx.strokeStyle = 'rgba(255, 59, 92, 0.45)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(px, py, 5.5, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Target reticle
    if (d.target) {
      const px = sx(d.target.x);
      const py = sy(d.target.z);
      ctx.strokeStyle = '#ffbe0b';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(px, py, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(px - 14, py);
      ctx.lineTo(px - 7, py);
      ctx.moveTo(px + 7, py);
      ctx.lineTo(px + 14, py);
      ctx.moveTo(px, py - 14);
      ctx.lineTo(px, py - 7);
      ctx.moveTo(px, py + 7);
      ctx.lineTo(px, py + 14);
      ctx.stroke();
    }

    // Player arrow
    if (d.player) {
      const px = sx(d.player.x);
      const py = sy(d.player.z);
      const angle = Math.atan2(d.player.dirZ, d.player.dirX);
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(angle);
      ctx.fillStyle = '#39ff88';
      ctx.strokeStyle = '#062414';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(-5, 5);
      ctx.lineTo(-2.5, 0);
      ctx.lineTo(-5, -5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = 'rgba(57,255,136,0.35)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(px, py, 12, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();

    // Map frame + compass + scale
    ctx.strokeStyle = 'rgba(122, 232, 255, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(mapX0, mapY0, mapSize, mapSize);

    ctx.fillStyle = 'rgba(190, 240, 255, 0.9)';
    ctx.font = '700 11px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText('N ↑', mapX0 + 10, mapY0 - 8);

    const km = Math.round((half * 2) / 100) / 10;
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(170, 220, 238, 0.7)';
    ctx.font = '600 10px monospace';
    ctx.fillText(`${km} km`, mapX0 + mapSize - 8, mapY0 - 8);
  }
}
