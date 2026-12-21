import * as THREE from "three";

/**
 * Grana di pellicola proiettata: texture canvas animata a ~12 fps per lo
 * schermo della sala e per lo spioncino della cabina. Nessuna immagine
 * esterna: macchie, graffi, sfarfallio e polvere sono disegnati a runtime.
 */
export type FilmMode = "warm" | "flicker" | "final";

export interface FilmGrainTexture {
  texture: THREE.CanvasTexture;
  update(time: number, mode: FilmMode, animate?: boolean): void;
  dispose(): void;
}

const W = 192;
const H = 96;

function rng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function createFilmGrainTexture(): FilmGrainTexture {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  let lastStep = -1;
  let lastMode: FilmMode | null = null;

  const draw = (step: number, mode: FilmMode): void => {
    if (!ctx) return;
    const rand = rng(101 + step * 37 + (mode === "flicker" ? 11 : mode === "final" ? 23 : 0));
    // Fondo caldo con vignettatura.
    const base = ctx.createRadialGradient(W * 0.5, H * 0.5, 4, W * 0.5, H * 0.5, W * 0.62);
    if (mode === "final") {
      base.addColorStop(0, "#fff0c8");
      base.addColorStop(0.42, "#e2ab62");
      base.addColorStop(0.82, "#5c341c");
      base.addColorStop(1, "#170c08");
    } else if (mode === "flicker") {
      base.addColorStop(0, "#f2b16a");
      base.addColorStop(0.45, "#8a4a28");
      base.addColorStop(0.85, "#2c1710");
      base.addColorStop(1, "#0f0806");
    } else {
      base.addColorStop(0, "#f0c583");
      base.addColorStop(0.5, "#b27a44");
      base.addColorStop(0.86, "#3a2114");
      base.addColorStop(1, "#140b07");
    }
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, W, H);

    // Sfarfallio luminoso.
    const flick = mode === "flicker" ? 0.05 + rand() * 0.16 : 0.02 + rand() * 0.05;
    ctx.fillStyle = `rgba(255, 232, 190, ${flick})`;
    ctx.fillRect(0, 0, W, H);

    if (mode === "flicker") {
      // Macchie di bruciatura e lampi arancioni.
      for (let i = 0; i < 5; i += 1) {
        const bx = rand() * W;
        const by = rand() * H;
        const br = 12 + rand() * 30;
        const spot = ctx.createRadialGradient(bx, by, 0, bx, by, br);
        const hot = rand() > 0.55;
        spot.addColorStop(0, hot ? "rgba(255, 150, 70, 0.55)" : "rgba(24, 8, 4, 0.6)");
        spot.addColorStop(1, "rgba(24, 8, 4, 0)");
        ctx.fillStyle = spot;
        ctx.fillRect(bx - br, by - br, br * 2, br * 2);
      }
    }

    // Fotogrammi sbiaditi: bande orizzontali e macchie di luce.
    ctx.fillStyle = `rgba(20, 10, 6, ${0.08 + rand() * 0.1})`;
    ctx.fillRect(0, H * (0.72 + rand() * 0.2), W, 1.5 + rand() * 3);
    const leak = ctx.createLinearGradient(0, 0, W, 0);
    leak.addColorStop(0, "rgba(255, 180, 110, 0.16)");
    leak.addColorStop(0.35, "rgba(255, 180, 110, 0)");
    leak.addColorStop(1, "rgba(40, 18, 10, 0.22)");
    ctx.fillStyle = leak;
    ctx.fillRect(0, 0, W, H);

    // Polvere e grana.
    for (let i = 0; i < 46; i += 1) {
      const x = rand() * W;
      const y = rand() * H;
      const r = 0.3 + rand() * 1.1;
      ctx.fillStyle = rand() > 0.35 ? `rgba(255, 236, 200, ${0.25 + rand() * 0.45})` : `rgba(24, 12, 8, ${0.25 + rand() * 0.4})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Graffi verticali.
    for (let i = 0; i < 2; i += 1) {
      const x = rand() * W;
      ctx.strokeStyle = `rgba(255, 238, 205, ${0.1 + rand() * 0.18})`;
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + (rand() - 0.5) * 5, H);
      ctx.stroke();
    }
    // Bordo vignettato.
    ctx.strokeStyle = "rgba(12, 6, 4, 0.55)";
    ctx.lineWidth = 3;
    ctx.strokeRect(1, 1, W - 2, H - 2);
    texture.needsUpdate = true;
  };

  return {
    texture,
    update(time: number, mode: FilmMode, animate = true) {
      const step = animate ? Math.floor(time * 12) : 0;
      if (step === lastStep && mode === lastMode) return;
      lastStep = step;
      lastMode = mode;
      draw(step, mode);
    },
    dispose() {
      texture.dispose();
    }
  };
}
