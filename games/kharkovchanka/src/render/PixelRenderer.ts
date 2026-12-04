import { ExpeditionSim } from '../sim/ExpeditionSim';

interface SnowFlake {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
}

export class PixelRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly buf: HTMLCanvasElement;
  private readonly bctx: CanvasRenderingContext2D;
  private cruiserSprite: HTMLImageElement | null = null;
  private flakes: SnowFlake[] = [];

  private pw = 320;
  private ph = 180;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.buf = document.createElement('canvas');
    this.bctx = this.buf.getContext('2d')!;

    const img = new Image();
    img.src = 'sprites/kharkovchanka_side.png';
    img.onload = () => {
      this.cruiserSprite = img;
    };

    for (let i = 0; i < 85; i++) {
      this.flakes.push({
        x: Math.random() * 340,
        y: Math.random() * 280,
        vx: -24 - Math.random() * 40,
        vy: 12 + Math.random() * 20,
        size: Math.random() < 0.3 ? 2 : 1,
      });
    }
    this.resize();
  }

  resize(): void {
    const portrait = window.innerHeight > window.innerWidth;
    this.pw = portrait ? 210 : 320;
    this.ph = portrait ? 260 : 180;
    this.buf.width = this.pw;
    this.buf.height = this.ph;
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }

  render(sim: ExpeditionSim, dt: number): void {
    const g = this.bctx;
    const w = this.pw;
    const h = this.ph;

    if (sim.viewMode === 'cabin') {
      this.drawCozyCabin(g, w, h, sim);
    } else {
      this.drawExterior(g, w, h, sim, dt);
    }

    this.ctx.imageSmoothingEnabled = false;
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.ctx.drawImage(this.buf, 0, 0, this.canvas.width, this.canvas.height);
  }

  private drawExterior(g: CanvasRenderingContext2D, w: number, h: number, sim: ExpeditionSim, dt: number): void {
    const sec = sim.getSectorAt();
    const grad = g.createLinearGradient(0, 0, 0, h * 0.72);
    grad.addColorStop(0, sec.skyTop);
    grad.addColorStop(1, sec.skyBottom);
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);

    // Pixel stars
    g.fillStyle = '#e2e8f0';
    for (let i = 0; i < 28; i++) {
      const sx = ((i * 73 + Math.floor(sim.distanceKm * 0.2)) % w + w) % w;
      const sy = (i * 31) % Math.floor(h * 0.45);
      if ((Math.floor(sim.timeSec * 2) + i) % 5 !== 0) {
        g.fillRect(sx, sy, 1, 1);
      }
    }

    // Southern Aurora ribbons
    if (sim.auroraStrength > 0.12) {
      for (let x = 0; x < w; x += 2) {
        const wave = Math.sin(x * 0.04 + sim.timeSec * 1.1) * 8 + Math.cos(x * 0.02 - sim.timeSec * 0.7) * 5;
        const ay = Math.floor(h * 0.16 + wave);
        const ah = Math.floor(14 + Math.sin(x * 0.07 + sim.timeSec) * 6);
        g.fillStyle = `rgba(52, 211, 153, ${(sim.auroraStrength * 0.34).toFixed(2)})`;
        g.fillRect(x, ay, 2, ah);
        g.fillStyle = `rgba(167, 139, 250, ${(sim.auroraStrength * 0.18).toFixed(2)})`;
        g.fillRect(x, ay - 6, 2, 6);
      }
    }

    const groundY = Math.floor(h * 0.64);

    // Parallax Antarctic ridges
    g.fillStyle = '#142a47';
    for (let x = 0; x < w; x += 4) {
      const offset = (x + sim.distanceKm * 1.6) * 0.05;
      const mh = Math.floor(10 + Math.sin(offset) * 7 + Math.cos(offset * 2.1) * 4);
      g.fillRect(x, groundY - mh, 4, mh);
    }

    // Snow plain
    g.fillStyle = '#cbd5e1';
    g.fillRect(0, groundY, w, h - groundY);
    g.fillStyle = '#f1f5f9';
    g.fillRect(0, groundY, w, 4);

    // Sastrugi snow ripples scrolling by
    g.fillStyle = '#94a3b8';
    for (let i = 0; i < 14; i++) {
      const rx = (((i * 34 - sim.distanceKm * 12) % (w + 30)) + (w + 30)) % (w + 30) - 15;
      const ry = groundY + 6 + (i % 4) * 9;
      g.fillRect(Math.floor(rx), ry, 10, 2);
    }

    const cruiserX = Math.floor(w * 0.24);
    const pxPerKm = 3.2;

    // Draw Crevasses
    for (const c of sim.crevasses) {
      const dx = (c.km - sim.distanceKm) * pxPerKm;
      const cx = Math.floor(cruiserX + 24 + dx);
      if (cx < -30 || cx > w + 20) continue;
      if (c.revealed) {
        g.fillStyle = '#0f172a';
        g.fillRect(cx, groundY, Math.max(8, Math.floor(c.widthKm * pxPerKm)), 14);
        g.fillStyle = '#38bdf8';
        g.fillRect(cx, groundY, Math.max(8, Math.floor(c.widthKm * pxPerKm)), 2);
      } else {
        // Faint hairline crack
        g.fillStyle = '#94a3b8';
        g.fillRect(cx, groundY + 1, 6, 1);
      }
    }

    // Draw Supply Beacons & Lost Letters
    for (const b of sim.beacons) {
      if (b.collected) continue;
      const bx = Math.floor(cruiserX + 24 + (b.km - sim.distanceKm) * pxPerKm);
      if (bx < -10 || bx > w + 10) continue;
      g.fillStyle = b.kind === 'letter' ? '#fbbf24' : '#34d399';
      g.fillRect(bx, groundY - 12, 2, 12);
      if (Math.floor(sim.timeSec * 4) % 2 === 0) {
        g.fillRect(bx - 1, groundY - 14, 4, 3);
      }
    }

    // Pole of Inaccessibility Monument at 1500 km
    const poleX = Math.floor(cruiserX + 34 + (sim.targetKm - sim.distanceKm) * pxPerKm);
    if (poleX < w + 40) {
      g.fillStyle = '#78350f';
      g.fillRect(poleX, groundY - 18, 28, 18);
      g.fillStyle = '#f8fafc';
      g.fillRect(poleX - 2, groundY - 20, 32, 3);
      g.fillStyle = '#d97706';
      g.fillRect(poleX + 10, groundY - 30, 8, 10);
      g.fillStyle = '#38bdf8';
      g.fillRect(poleX + 22, groundY - 34, 2, 14);
    }

    // Headlight beam
    if (sim.lightsOn && sim.battery > 1) {
      g.fillStyle = 'rgba(254, 240, 138, 0.22)';
      g.beginPath();
      g.moveTo(cruiserX + 66, groundY - 22);
      g.lineTo(w, groundY - 38);
      g.lineTo(w, groundY + 14);
      g.lineTo(cruiserX + 66, groundY - 10);
      g.closePath();
      g.fill();
    }

    // Diesel exhaust puffs
    if (sim.fuel > 0 && sim.speedKmh > 0.5) {
      g.fillStyle = 'rgba(226, 232, 240, 0.45)';
      for (let i = 0; i < 4; i++) {
        const age = ((sim.timeSec * 2.5 + i * 0.25) % 1);
        const ex = Math.floor(cruiserX + 12 - age * 26);
        const ey = Math.floor(groundY - 40 - age * 14);
        g.fillRect(ex, ey, 4, 3);
      }
    }

    // Draw Blender-rendered Kharkovchanka sprite (with gentle suspension bounce)
    const bounce = sim.speedKmh > 1 ? Math.round(Math.sin(sim.timeSec * 14) * 1) : 0;
    const sprW = 84;
    const sprH = 47;
    if (this.cruiserSprite) {
      g.drawImage(this.cruiserSprite, cruiserX, groundY - sprH + 6 + bounce, sprW, sprH);
    } else {
      g.fillStyle = '#ea580c';
      g.fillRect(cruiserX + 8, groundY - 32 + bounce, 64, 22);
      g.fillStyle = '#1e293b';
      g.fillRect(cruiserX + 4, groundY - 10 + bounce, 72, 10);
    }

    // Radar Sonar Pulse Ring
    if (sim.radarPulseTimer > 0) {
      const p = 1 - sim.radarPulseTimer / 1.6;
      const rad = Math.floor(p * 140);
      g.strokeStyle = `rgba(56, 189, 248, ${(1 - p).toFixed(2)})`;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(cruiserX + 42, groundY - 20, rad, -0.7, 0.7);
      g.stroke();
    }

    // Driving Snowflakes
    g.fillStyle = '#f8fafc';
    const flakeCount = Math.floor(25 + sim.windIntensity * 60);
    for (let i = 0; i < flakeCount; i++) {
      const f = this.flakes[i];
      f.x += (f.vx - sim.speedKmh * 1.8) * dt * (0.6 + sim.windIntensity);
      f.y += f.vy * dt;
      if (f.x < 0) f.x = w + 5;
      if (f.y > h) f.y = 0;
      g.fillRect(Math.floor(f.x), Math.floor(f.y), f.size, f.size);
    }
  }

  private drawCozyCabin(g: CanvasRenderingContext2D, w: number, h: number, sim: ExpeditionSim): void {
    // Deep polar night outside
    g.fillStyle = '#060c1a';
    g.fillRect(0, 0, w, h);

    const cx = Math.floor(w * 0.08);
    const cy = Math.floor(h * 0.16);
    const cw = Math.floor(w * 0.84);
    const ch = Math.floor(h * 0.64);

    // Insulated Kharkovchanka outer hull & warm timber interior
    g.fillStyle = '#9a3412';
    g.fillRect(cx - 4, cy - 4, cw + 8, ch + 8);
    g.fillStyle = '#3b2114';
    g.fillRect(cx, cy, cw, ch);
    g.fillStyle = '#29150c';
    g.fillRect(cx, cy + ch - 14, cw, 14); // floorboards

    // Two frost-rimmed porthole windows showing snow outside
    for (const wx of [cx + Math.floor(cw * 0.25), cx + Math.floor(cw * 0.65)]) {
      g.fillStyle = '#0f2942';
      g.fillRect(wx, cy + 16, 26, 20);
      g.strokeStyle = '#94a3b8';
      g.lineWidth = 2;
      g.strokeRect(wx, cy + 16, 26, 20);
      g.fillStyle = '#f8fafc';
      const sx = wx + ((Math.floor(sim.timeSec * 25)) % 22);
      g.fillRect(sx, cy + 24, 2, 2);
    }

    // Galley Stove (left) with warm amber glow & rising steam
    const stoveX = cx + 14;
    const stoveY = cy + ch - 38;
    g.fillStyle = '#475569';
    g.fillRect(stoveX, stoveY, 22, 24);
    g.fillStyle = sim.cabinTempC > 5 ? '#f97316' : '#334155';
    g.fillRect(stoveX + 4, stoveY + 10, 14, 8);
    if (sim.cabinTempC > 5) {
      g.fillStyle = 'rgba(248,250,252,0.55)';
      const stOff = Math.floor(sim.timeSec * 8) % 8;
      g.fillRect(stoveX + 8, stoveY - 6 - stOff, 2, 3);
      g.fillRect(stoveX + 13, stoveY - 10 - stOff, 2, 3);
    }

    // V-12 Engine Hatch in center floor
    const engX = cx + Math.floor(cw * 0.44);
    const engY = cy + ch - 24;
    g.fillStyle = '#334155';
    g.fillRect(engX, engY, 30, 10);
    g.fillStyle = sim.fuel > 0 ? '#fbbf24' : '#ef4444';
    g.fillRect(engX + 12, engY + 3, 6, 3);

    // Shortwave Radio Desk (right)
    const radX = cx + cw - 42;
    const radY = cy + ch - 34;
    g.fillStyle = '#1e293b';
    g.fillRect(radX, radY, 28, 20);
    g.fillStyle = Math.floor(sim.timeSec * 3) % 2 === 0 ? '#22c55e' : '#15803d';
    g.fillRect(radX + 4, radY + 4, 8, 5);

    // Crew Silhouettes (Nadia, Boris, Vera) sitting warmly inside
    const crew = [
      { x: cx + Math.floor(cw * 0.24), col: '#38bdf8' },
      { x: cx + Math.floor(cw * 0.50), col: '#fb923c' },
      { x: cx + Math.floor(cw * 0.72), col: '#34d399' },
    ];
    crew.forEach((c, idx) => {
      const bob = Math.floor(Math.sin(sim.timeSec * 2 + idx) * 1);
      g.fillStyle = c.col;
      g.fillRect(c.x, cy + ch - 28 + bob, 8, 12);
      g.fillStyle = '#fde68a';
      g.fillRect(c.x + 1, cy + ch - 35 + bob, 6, 6);
    });

    // Warm golden ambient overlay
    if (sim.cabinTempC > 8) {
      g.fillStyle = 'rgba(251, 191, 36, 0.08)';
      g.fillRect(cx, cy, cw, ch);
    }
  }
}
