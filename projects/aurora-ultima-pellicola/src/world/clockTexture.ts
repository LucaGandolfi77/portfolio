import * as THREE from "three";

const SIZE = 256;
const REDRAW_INTERVAL = 0.08;

/**
 * Quadrante dell'orologio di sala con lancette animate.
 *
 * La base è il decal `decal-clock-face.webp` (quadrante, numeri e tacche);
 * sopra si disegnano le lancette delle ore e dei minuti in base ai minuti
 * dalla mezzanotte. Il tempo scorre con `update(dt)` interpolando verso
 * l'ora obiettivo, così al cambio rullo le lancette ruotano con calma e nel
 * rullo finale seguono l'alba. Se l'immagine manca si disegna un quadrante
 * di riserva: l'orologio funziona comunque.
 */
export class ClockTexture {
  readonly texture: THREE.CanvasTexture;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D | null;
  private base: HTMLImageElement | null = null;
  private baseReady = false;
  private initialized = false;
  private current = 0;
  private target = 0;
  private drawAccumulator = 0;
  private dirty = true;
  private disposed = false;

  constructor() {
    this.canvas = document.createElement("canvas");
    this.canvas.width = SIZE;
    this.canvas.height = SIZE;
    this.ctx = this.canvas.getContext("2d");
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;
    const image = new Image();
    image.onload = () => {
      if (this.disposed) return;
      this.base = image;
      this.baseReady = true;
      this.dirty = true;
      this.draw();
    };
    image.onerror = () => {
      if (this.disposed) return;
      this.baseReady = false;
      this.dirty = true;
      this.draw();
    };
    image.src = `${import.meta.env.BASE_URL}art/decal-clock-face.webp`;
    this.draw();
  }

  /** Imposta l'ora obiettivo in minuti dalla mezzanotte (0..1440). */
  setMinutes(minutes: number, instant = false): void {
    if (this.disposed) return;
    const normalized = ((minutes % 1440) + 1440) % 1440;
    if (!this.initialized) {
      this.initialized = true;
      this.current = normalized;
      this.target = normalized;
      this.dirty = true;
      this.draw();
      return;
    }
    if (instant) {
      this.current = normalized;
      this.target = normalized;
      this.draw();
      return;
    }
    // Salto fra rulli: scegli il verso più corto attraverso la mezzanotte.
    let goal = normalized;
    if (goal - this.current > 720) goal -= 1440;
    else if (goal - this.current < -720) goal += 1440;
    if (goal !== this.target) {
      this.target = goal;
      this.dirty = true;
    }
  }

  /** Chiamata ogni frame: avvicina le lancette all'ora obiettivo. */
  update(dt: number): void {
    if (this.disposed || !this.initialized) return;
    const diff = this.target - this.current;
    if (Math.abs(diff) < 0.01) {
      if (this.current !== this.target) {
        this.current = this.target;
        this.dirty = true;
      }
    } else {
      this.current += diff * (1 - Math.exp(-dt * 3.4));
      this.dirty = true;
    }
    this.drawAccumulator += dt;
    if (this.dirty && this.drawAccumulator >= REDRAW_INTERVAL) {
      this.drawAccumulator = 0;
      this.draw();
    }
  }

  private draw(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    ctx.clearRect(0, 0, SIZE, SIZE);
    if (this.baseReady && this.base) {
      ctx.drawImage(this.base, 0, 0, SIZE, SIZE);
    } else {
      this.drawFallbackFace(ctx);
    }
    const minutes = ((this.current % 1440) + 1440) % 1440;
    const hourAngle = (((minutes / 60) % 12) / 12) * Math.PI * 2;
    const minuteAngle = ((minutes % 60) / 60) * Math.PI * 2;
    const cx = SIZE / 2;
    const cy = SIZE / 2;
    ctx.save();
    ctx.lineCap = "round";
    ctx.strokeStyle = "#231916";
    // Lancetta delle ore (corta e spessa), poi quella dei minuti.
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.sin(hourAngle) * 54, cy - Math.cos(hourAngle) * 54);
    ctx.stroke();
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.sin(minuteAngle) * 82, cy - Math.cos(minuteAngle) * 82);
    ctx.stroke();
    ctx.fillStyle = "#b98a45";
    ctx.beginPath();
    ctx.arc(cx, cy, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#231916";
    ctx.beginPath();
    ctx.arc(cx, cy, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    this.dirty = false;
    this.texture.needsUpdate = true;
  }

  /** Quadrante di riserva se il decal WebP non è disponibile (offline senza cache). */
  private drawFallbackFace(ctx: CanvasRenderingContext2D): void {
    const cx = SIZE / 2;
    const cy = SIZE / 2;
    ctx.fillStyle = "#2a1a14";
    ctx.beginPath();
    ctx.arc(cx, cy, 120, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#efe0c4";
    ctx.beginPath();
    ctx.arc(cx, cy, 108, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#aa804e";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = "#2c1c16";
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2;
      const inner = i % 3 === 0 ? 88 : 96;
      ctx.lineWidth = i % 3 === 0 ? 4 : 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.sin(a) * inner, cy - Math.cos(a) * inner);
      ctx.lineTo(cx + Math.sin(a) * 104, cy - Math.cos(a) * 104);
      ctx.stroke();
    }
  }

  dispose(): void {
    this.disposed = true;
    this.base = null;
    this.texture.dispose();
  }
}
