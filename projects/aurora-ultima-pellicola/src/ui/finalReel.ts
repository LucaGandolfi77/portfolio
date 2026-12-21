import type { Lang } from "../data/types";
import { t, type StringKey } from "../data/strings";

/**
 * La pellicola rossa: sequenza finale proiettata sullo schermo prima del
 * finale. Quattro fotogrammi per il finale segreto "Aurora", tre per "Il
 * quadro bruciato" (la memoria che prende fuoco e lascia un solo fotogramma).
 *
 * Tutto è disegnato su canvas: nessuna immagine esterna, nessun filmato.
 * `reelFrames` è pura e testabile in Node; il DOM viene creato solo da
 * `createFinalReel`.
 */

export type FinalReelOutcome = "aurora" | "bruciato";
export type ReelScene = "piaFulvio" | "ninoFather" | "liliana" | "town1968" | "burn";

export interface ReelFrameSpec {
  scene: ReelScene;
  captionKey: StringKey;
  durationMs: number;
}

export function reelFrames(outcome: FinalReelOutcome): ReelFrameSpec[] {
  if (outcome === "bruciato") {
    return [
      { scene: "piaFulvio", captionKey: "finalReelBurn1", durationMs: 2400 },
      { scene: "ninoFather", captionKey: "finalReelBurn2", durationMs: 2000 },
      { scene: "burn", captionKey: "finalReelBurn3", durationMs: 3400 }
    ];
  }
  return [
    { scene: "piaFulvio", captionKey: "finalReelAurora1", durationMs: 2500 },
    { scene: "ninoFather", captionKey: "finalReelAurora2", durationMs: 2500 },
    { scene: "liliana", captionKey: "finalReelAurora3", durationMs: 2800 },
    { scene: "town1968", captionKey: "finalReelAurora4", durationMs: 3000 }
  ];
}

export interface FinalReelCue {
  (cue: "start" | "frame" | "burn" | "end", index: number): void;
}

export interface FinalReelOptions {
  outcome: FinalReelOutcome;
  lang: Lang;
  reducedMotion: boolean;
  onCue?: FinalReelCue;
  onFinish: () => void;
}

const W = 1280;
const H = 640;

/* ------------------------------------------------------------ helpers */

function rng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

const DUST = (() => {
  const rand = rng(17);
  return Array.from({ length: 150 }, () => ({
    x: rand() * W,
    y: rand() * H,
    r: 0.6 + rand() * 1.8,
    a: 0.08 + rand() * 0.2,
    phase: rand() * Math.PI * 2
  }));
})();

const PEOPLE_SEEDS = (() => {
  const rand = rng(29);
  return Array.from({ length: 16 }, () => ({
    x: 60 + rand() * 1160,
    scale: 0.72 + rand() * 0.42,
    hat: rand() > 0.55,
    bun: rand() > 0.6,
    hold: rand(),
    phase: rand() * Math.PI * 2
  }));
})();

const COBBLES = (() => {
  const rand = rng(53);
  return Array.from({ length: 90 }, () => ({ x: rand() * W, y: 440 + rand() * 200, w: 20 + rand() * 50 }));
})();

function spacedText(ctx: CanvasRenderingContext2D, text: string, cx: number, y: number, spacing: number): void {
  const chars = [...text];
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const total = widths.reduce((sum, value) => sum + value, 0) + spacing * (chars.length - 1);
  let x = cx - total / 2;
  const previous = ctx.textAlign;
  ctx.textAlign = "left";
  chars.forEach((ch, index) => {
    ctx.fillText(ch, x, y);
    x += widths[index] + spacing;
  });
  ctx.textAlign = previous;
}

function sky(ctx: CanvasRenderingContext2D, top: string, mid: string, bottom: string): void {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, top);
  g.addColorStop(0.58, mid);
  g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha = 1): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

function marquee(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, lit = true): void {
  ctx.fillStyle = "#1a0e0a";
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = lit ? "#e7b56a" : "#6b4a30";
  ctx.lineWidth = 4;
  ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
  ctx.fillStyle = lit ? "#ffd9a0" : "#7a5a3c";
  const bulbs = Math.max(6, Math.round(w / 36));
  for (let i = 0; i < bulbs; i += 1) {
    const bx = x + 18 + (i / (bulbs - 1)) * (w - 36);
    ctx.beginPath();
    ctx.arc(bx, y - 8, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bx, y + h + 8, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = lit ? "#ffe3ae" : "#8a6a4a";
  ctx.font = `600 ${Math.round(h * 0.52)}px Georgia, "Times New Roman", serif`;
  ctx.textBaseline = "middle";
  ctx.shadowColor = lit ? "rgba(255,214,150,0.8)" : "transparent";
  ctx.shadowBlur = lit ? 18 : 0;
  spacedText(ctx, "AURORA", x + w / 2, y + h / 2 + 2, Math.max(6, Math.round(h * 0.2)));
  ctx.shadowBlur = 0;
  ctx.shadowColor = "transparent";
}

function filmTreatment(ctx: CanvasRenderingContext2D, time: number, reduced: boolean, strength = 1): void {
  // Grana e polvere.
  for (const speck of DUST) {
    const flicker = reduced ? 0.7 : 0.45 + 0.55 * Math.sin(time * 9 + speck.phase);
    ctx.fillStyle = `rgba(245, 226, 190, ${Math.max(0, speck.a * flicker * strength)})`;
    ctx.beginPath();
    ctx.arc(speck.x + (reduced ? 0 : Math.sin(time * 4 + speck.phase) * 3), speck.y, speck.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Graffi verticali.
  if (!reduced) {
    ctx.strokeStyle = `rgba(250, 232, 200, ${0.1 * strength})`;
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 2; i += 1) {
      const x = ((time * (60 + i * 37) + i * 430) % (W + 80)) - 40;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 8, H);
      ctx.stroke();
    }
  }
  // Sfarfallio del proiettore.
  if (!reduced) {
    const flicker = 0.025 + 0.022 * Math.sin(time * 21) + 0.012 * Math.sin(time * 47 + 1.3);
    ctx.fillStyle = `rgba(255, 226, 178, ${Math.max(0, flicker * strength)})`;
    ctx.fillRect(0, 0, W, H);
  }
  // Vignettatura.
  const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.28, W / 2, H / 2, H * 0.82);
  v.addColorStop(0, "rgba(10,5,3,0)");
  v.addColorStop(1, `rgba(10,5,3,${0.78 * Math.min(1, strength + 0.25)})`);
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
}

/* ------------------------------------------------------------ scenes */

function drawPiaFulvio(ctx: CanvasRenderingContext2D, time: number): void {
  sky(ctx, "#1a0e0a", "#5b341d", "#d39a5c");
  glow(ctx, 300, 400, 300, "rgba(255, 214, 150, 0.9)");
  // Paese sullo sfondo.
  ctx.fillStyle = "#2e1911";
  ctx.fillRect(0, 330, 650, 200);
  for (const [hx, hw, hh] of [[40, 130, 150], [190, 110, 190], [320, 150, 130]] as const) {
    ctx.fillRect(hx, 470 - hh, hw, hh);
    ctx.beginPath();
    ctx.moveTo(hx - 14, 470 - hh);
    ctx.lineTo(hx + hw / 2, 470 - hh - 52);
    ctx.lineTo(hx + hw + 14, 470 - hh);
    ctx.closePath();
    ctx.fill();
  }
  // Facciata del cinema.
  ctx.fillStyle = "#3d2417";
  ctx.fillRect(610, 140, 530, 390);
  ctx.fillStyle = "#28150e";
  ctx.fillRect(588, 118, 574, 30);
  ctx.fillRect(760, 84, 230, 38);
  ctx.fillRect(588, 506, 574, 30);
  ctx.fillStyle = "#c59c68";
  ctx.globalAlpha = 0.25;
  ctx.fillRect(610, 332, 530, 6);
  ctx.globalAlpha = 1;
  marquee(ctx, 672, 236, 406, 76, true);
  glow(ctx, 875, 280, 230, "rgba(255, 210, 140, 0.28)");
  // Porte con luce calda.
  for (const dx of [726, 848, 970]) {
    ctx.fillStyle = "#1d0f0a";
    ctx.fillRect(dx, 392, 84, 134);
    ctx.strokeStyle = "rgba(240, 188, 116, 0.35)";
    ctx.lineWidth = 3;
    ctx.strokeRect(dx + 3, 395, 78, 128);
    ctx.fillStyle = "rgba(255, 205, 130, 0.5)";
    ctx.fillRect(dx + 14, 406, 56, 40);
  }
  // Biglietteria a sinistra.
  ctx.fillStyle = "#2c170f";
  ctx.fillRect(498, 372, 118, 158);
  ctx.beginPath();
  ctx.moveTo(482, 372);
  ctx.lineTo(557, 318);
  ctx.lineTo(632, 372);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffd593";
  ctx.fillRect(518, 398, 78, 58);
  glow(ctx, 557, 427, 92, "rgba(255, 205, 130, 0.6)");
  // Lucine.
  ctx.fillStyle = "#ffe0aa";
  for (let i = 0; i < 12; i += 1) {
    const lx = 80 + i * 98;
    const ly = 352 - Math.sin((i / 11) * Math.PI) * 36;
    ctx.beginPath();
    ctx.arc(lx, ly, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Terreno.
  const ground = ctx.createLinearGradient(0, 530, 0, H);
  ground.addColorStop(0, "#5a3520");
  ground.addColorStop(1, "#1d0f0a");
  ctx.fillStyle = ground;
  ctx.fillRect(0, 530, W, 110);
  ctx.fillStyle = "rgba(255, 205, 140, 0.16)";
  ctx.fillRect(700, 548, 340, 10);
  ctx.fillRect(720, 572, 280, 6);
  // La coppia, in controluce.
  ctx.save();
  ctx.translate(320 + Math.sin(time * 0.7) * 4, 0);
  const ink = "#170c08";
  ctx.fillStyle = ink;
  // Lui: cappello, cappotto, gambe.
  ctx.beginPath();
  ctx.ellipse(64, 380, 42, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(36, 372, 54, 14);
  ctx.beginPath();
  ctx.arc(64, 398, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(26, 430);
  ctx.lineTo(102, 430);
  ctx.lineTo(114, 566);
  ctx.lineTo(16, 566);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(26, 560, 30, 92);
  ctx.fillRect(66, 560, 30, 92);
  // Lei: chignon, gonna, braccio intrecciato.
  ctx.beginPath();
  ctx.arc(158, 392, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(174, 374, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(134, 420);
  ctx.lineTo(184, 420);
  ctx.lineTo(200, 520);
  ctx.lineTo(206, 600);
  ctx.lineTo(108, 600);
  ctx.lineTo(118, 520);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(132, 592, 25, 60);
  ctx.fillRect(162, 592, 25, 60);
  // Braccio di lui verso di lei.
  ctx.strokeStyle = ink;
  ctx.lineWidth = 20;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(96, 458);
  ctx.quadraticCurveTo(122, 492, 142, 474);
  ctx.stroke();
  ctx.lineCap = "butt";
  // Bordo di luce calda.
  ctx.strokeStyle = "rgba(248, 198, 128, 0.5)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(102, 432);
  ctx.lineTo(114, 564);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(184, 424);
  ctx.lineTo(198, 520);
  ctx.stroke();
  // La caramella alla menta.
  glow(ctx, 146, 476, 26, "rgba(255, 236, 190, 0.9)");
  ctx.fillStyle = "#ffe9be";
  ctx.beginPath();
  ctx.arc(146, 476, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawNinoFather(ctx: CanvasRenderingContext2D, time: number): void {
  sky(ctx, "#1c0f0a", "#61371d", "#d59c5e");
  glow(ctx, 930, 380, 270, "rgba(255, 214, 150, 0.85)");
  // Campanile.
  ctx.fillStyle = "#2a160f";
  ctx.fillRect(1050, 130, 96, 400);
  ctx.fillStyle = "#1d0e09";
  ctx.fillRect(1098, 152, 30, 64);
  ctx.beginPath();
  ctx.moveTo(1038, 132);
  ctx.lineTo(1098, 40);
  ctx.lineTo(1158, 132);
  ctx.closePath();
  ctx.fill();
  // Case.
  for (const [hx, hw, hh, roof] of [[690, 170, 170, 54], [880, 130, 130, 42], [70, 180, 150, 48], [270, 140, 200, 60]] as const) {
    ctx.fillStyle = "#33201a";
    ctx.fillRect(hx, 470 - hh, hw, hh);
    ctx.fillStyle = "#22130d";
    ctx.beginPath();
    ctx.moveTo(hx - 12, 470 - hh);
    ctx.lineTo(hx + hw / 2, 470 - hh - roof);
    ctx.lineTo(hx + hw + 12, 470 - hh);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(255, 208, 140, 0.55)";
    ctx.fillRect(hx + hw * 0.22, 470 - hh + 34, 22, 28);
    ctx.fillRect(hx + hw * 0.62, 470 - hh + 34, 22, 28);
  }
  // Peschiera / fontana.
  ctx.fillStyle = "#3a2118";
  ctx.beginPath();
  ctx.ellipse(250, 492, 150, 40, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#6b4a32";
  ctx.beginPath();
  ctx.ellipse(250, 486, 122, 28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#2c1810";
  ctx.fillRect(238, 380, 24, 108);
  ctx.beginPath();
  ctx.ellipse(250, 378, 56, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(246, 320, 8, 60);
  ctx.beginPath();
  ctx.arc(250, 314, 12, 0, Math.PI * 2);
  ctx.fill();
  // Selciato.
  const ground = ctx.createLinearGradient(0, 470, 0, H);
  ground.addColorStop(0, "#5d3922");
  ground.addColorStop(1, "#1e100a");
  ctx.fillStyle = ground;
  ctx.fillRect(0, 510, W, 130);
  ctx.strokeStyle = "rgba(24, 12, 8, 0.35)";
  ctx.lineWidth = 2;
  for (const c of COBBLES) {
    ctx.strokeRect(c.x - c.w / 2, c.y + 30, c.w, 14);
  }
  // Uccelli.
  ctx.strokeStyle = "rgba(26, 14, 10, 0.8)";
  ctx.lineWidth = 3;
  for (const [bx, by, bp] of [[520, 170, 0.2], [590, 140, 1.1], [680, 190, 2.0], [800, 150, 0.8]] as const) {
    const flap = Math.sin(time * 6 + bp) * 8;
    ctx.beginPath();
    ctx.moveTo(bx - 14, by - flap);
    ctx.quadraticCurveTo(bx, by + 4, bx + 14, by - flap);
    ctx.stroke();
  }
  // Ciclista che attraversa la piazza.
  ctx.save();
  const cx = 560 + (time * 28) % 120;
  ctx.translate(cx, 512);
  const ink = "#170c08";
  // Polvere dietro le ruote.
  ctx.fillStyle = "rgba(240, 205, 150, 0.16)";
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath();
    ctx.ellipse(-110 - i * 34, 34 - i * 6, 26 + i * 9, 10 + i * 3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = ink;
  ctx.lineWidth = 9;
  for (const wx of [-88, 88]) {
    ctx.beginPath();
    ctx.arc(wx, 0, 52, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 3;
    for (let s = 0; s < 6; s += 1) {
      const a = (s / 6) * Math.PI * 2 + time * 2;
      ctx.beginPath();
      ctx.moveTo(wx, 0);
      ctx.lineTo(wx + Math.cos(a) * 48, Math.sin(a) * 48);
      ctx.stroke();
    }
    ctx.lineWidth = 9;
  }
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(-88, 0);
  ctx.lineTo(-24, -74);
  ctx.lineTo(62, -70);
  ctx.lineTo(-12, -10);
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-24, -74);
  ctx.lineTo(-6, 8);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(62, -70);
  ctx.lineTo(88, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(62, -70);
  ctx.lineTo(54, -112);
  ctx.lineTo(86, -122);
  ctx.stroke();
  // Busta con la bobina sul portapacchi.
  ctx.fillStyle = "#2a1810";
  ctx.fillRect(-140, -96, 58, 46);
  ctx.strokeStyle = "rgba(250, 205, 140, 0.6)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(-111, -73, 15, 0, Math.PI * 2);
  ctx.stroke();
  // Ciclista.
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.moveTo(-16, -106);
  ctx.lineTo(44, -104);
  ctx.lineTo(66, -36);
  ctx.lineTo(20, -24);
  ctx.lineTo(-4, -58);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(26, -138, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(28, -154, 34, 9, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(14, -172, 28, 22);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 16;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(38, -102);
  ctx.lineTo(82, -118);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(12, -40);
  ctx.lineTo(-10, 8);
  ctx.stroke();
  ctx.lineCap = "butt";
  ctx.restore();
}

function drawLiliana(ctx: CanvasRenderingContext2D, time: number): void {
  // Interno della cabina.
  ctx.fillStyle = "#1b0e09";
  ctx.fillRect(0, 0, W, H);
  const wall = ctx.createLinearGradient(0, 0, W, H);
  wall.addColorStop(0, "#2c1810");
  wall.addColorStop(0.6, "#3a2116");
  wall.addColorStop(1, "#1a0d08");
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(20, 10, 6, 0.5)";
  ctx.lineWidth = 3;
  for (let x = 60; x < W; x += 96) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  // Spioncino luminoso e fascio.
  const beam = ctx.createLinearGradient(430, 330, 1030, 220);
  beam.addColorStop(0, "rgba(255, 216, 150, 0.08)");
  beam.addColorStop(0.6, "rgba(255, 216, 150, 0.34)");
  beam.addColorStop(1, "rgba(255, 228, 175, 0.6)");
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(432, 318);
  ctx.lineTo(830, 96);
  ctx.lineTo(830, 356);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffdca0";
  ctx.fillRect(834, 120, 236, 196);
  ctx.strokeStyle = "#2a160e";
  ctx.lineWidth = 14;
  ctx.strokeRect(834, 120, 236, 196);
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(952, 120);
  ctx.lineTo(952, 316);
  ctx.stroke();
  glow(ctx, 952, 218, 300, "rgba(255, 214, 150, 0.55)");
  // Proiettore a sinistra.
  ctx.fillStyle = "#160b07";
  ctx.fillRect(160, 340, 260, 220);
  ctx.fillRect(188, 292, 200, 58);
  ctx.strokeStyle = "#c9954f";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(230, 244, 54, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(350, 238, 46, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(230, 244, 16, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(350, 238, 14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#160b07";
  ctx.fillRect(418, 310, 56, 26);
  glow(ctx, 432, 322, 70, "rgba(255, 220, 160, 0.7)");
  // Scaffale di bobine a destra.
  ctx.fillStyle = "#24130c";
  ctx.fillRect(1110, 70, 130, 480);
  ctx.strokeStyle = "#3a2116";
  ctx.lineWidth = 6;
  for (const y of [170, 270, 370, 470]) {
    ctx.beginPath();
    ctx.moveTo(1110, y);
    ctx.lineTo(1240, y);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(214, 166, 102, 0.5)";
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath();
    ctx.arc(1150 + (i % 2) * 48, 130 + i * 100, 20, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Liliana con Ada in braccio.
  ctx.save();
  ctx.translate(640 + Math.sin(time * 0.8) * 3, 0);
  const ink = "#150b08";
  // Velo della lampada.
  ctx.fillStyle = "rgba(255, 214, 150, 0.22)";
  ctx.beginPath();
  ctx.moveTo(852, 364);
  ctx.lineTo(978, 364);
  ctx.lineTo(1014, 430);
  ctx.lineTo(816, 430);
  ctx.closePath();
  ctx.fill();
  // Corpo e gonna.
  ctx.fillStyle = "#2b1811";
  ctx.beginPath();
  ctx.moveTo(-40, 376);
  ctx.lineTo(54, 376);
  ctx.lineTo(76, 600);
  ctx.lineTo(-68, 600);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.moveTo(-28, 350);
  ctx.lineTo(44, 350);
  ctx.lineTo(58, 452);
  ctx.lineTo(-40, 452);
  ctx.closePath();
  ctx.fill();
  // Testa e foulard.
  ctx.beginPath();
  ctx.arc(14, 300, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#8f3229";
  ctx.beginPath();
  ctx.moveTo(-22, 300);
  ctx.quadraticCurveTo(6, 244, 48, 292);
  ctx.lineTo(56, 360);
  ctx.quadraticCurveTo(40, 392, 20, 368);
  ctx.quadraticCurveTo(-2, 396, -26, 356);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 200, 150, 0.35)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(4, 274);
  ctx.quadraticCurveTo(28, 262, 44, 288);
  ctx.stroke();
  // Braccia e fagotto.
  ctx.strokeStyle = ink;
  ctx.lineWidth = 24;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-6, 382);
  ctx.quadraticCurveTo(24, 448, 64, 436);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(38, 392);
  ctx.quadraticCurveTo(64, 448, 92, 420);
  ctx.stroke();
  ctx.lineCap = "butt";
  // Bimba fasciata.
  ctx.fillStyle = "#e8c891";
  ctx.beginPath();
  ctx.ellipse(66, 420, 62, 34, -0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#f1d9ae";
  ctx.beginPath();
  ctx.arc(108, 396, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(90, 52, 30, 0.45)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(34, 400);
  ctx.quadraticCurveTo(64, 434, 100, 430);
  ctx.stroke();
  // Alone caldo sul volto.
  glow(ctx, 26, 298, 70, "rgba(255, 208, 140, 0.5)");
  ctx.restore();
}

function drawTown1968(ctx: CanvasRenderingContext2D, time: number): void {
  sky(ctx, "#161a2e", "#5a3430", "#efb066");
  glow(ctx, 640, 470, 420, "rgba(255, 214, 150, 0.55)");
  // Facciata.
  ctx.fillStyle = "#3a2118";
  ctx.fillRect(420, 190, 440, 320);
  ctx.fillStyle = "#26140e";
  ctx.fillRect(404, 168, 472, 26);
  ctx.fillRect(520, 136, 240, 34);
  marquee(ctx, 470, 262, 340, 62, true);
  for (const dx of [510, 612, 714]) {
    ctx.fillStyle = "#1b0e09";
    ctx.fillRect(dx, 372, 68, 112);
    ctx.strokeStyle = "rgba(255, 214, 150, 0.4)";
    ctx.lineWidth = 3;
    ctx.strokeRect(dx + 3, 375, 62, 106);
  }
  // Sportello del proiettore e fascio verso l'alto.
  ctx.fillStyle = "#1a0e0a";
  ctx.fillRect(612, 196, 46, 42);
  const beam = ctx.createLinearGradient(630, 210, 40, 0);
  beam.addColorStop(0, "rgba(255, 226, 170, 0.75)");
  beam.addColorStop(1, "rgba(255, 226, 170, 0)");
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(634, 200);
  ctx.lineTo(0, 0);
  ctx.lineTo(310, 0);
  ctx.closePath();
  ctx.fill();
  glow(ctx, 636, 214, 90, "rgba(255, 230, 180, 0.9)");
  // Polvere nel fascio.
  ctx.fillStyle = "rgba(255, 236, 200, 0.7)";
  for (let i = 0; i < 22; i += 1) {
    const p = (i / 22 + (time * 0.015) % 1) % 1;
    const bx = 610 - p * 540 + Math.sin(i * 5 + time) * 8;
    const by = 196 - p * 190 + Math.cos(i * 3 + time * 0.8) * 8;
    ctx.beginPath();
    ctx.arc(bx, by, 1.5 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }
  // Piazza e folla.
  const ground = ctx.createLinearGradient(0, 486, 0, H);
  ground.addColorStop(0, "#5c3824");
  ground.addColorStop(1, "#180d09");
  ctx.fillStyle = ground;
  ctx.fillRect(0, 486, W, 154);
  const ink = "#140b08";
  PEOPLE_SEEDS.forEach((person, index) => {
    const baseY = 600 + (index % 3) * 22;
    const sway = Math.sin(time * 1.1 + person.phase) * 3;
    ctx.save();
    ctx.translate(person.x + sway, baseY);
    ctx.scale(person.scale, person.scale);
    ctx.fillStyle = ink;
    // Spalle e busto.
    ctx.beginPath();
    ctx.moveTo(-44, 44);
    ctx.quadraticCurveTo(-36, -12, 0, -14);
    ctx.quadraticCurveTo(36, -12, 44, 44);
    ctx.closePath();
    ctx.fill();
    // Testa.
    ctx.beginPath();
    ctx.arc(0, -42, 24, 0, Math.PI * 2);
    ctx.fill();
    if (person.hat) {
      ctx.fillRect(-28, -62, 56, 12);
      ctx.fillRect(-17, -82, 34, 24);
    }
    if (person.bun) {
      ctx.beginPath();
      ctx.arc(20, -52, 12, 0, Math.PI * 2);
      ctx.fill();
    }
    // Braccio alzato con una bobina o una fotografia.
    ctx.strokeStyle = ink;
    ctx.lineWidth = 14;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(26, 2);
    ctx.lineTo(38, -58);
    ctx.stroke();
    ctx.lineCap = "butt";
    const itemY = -78;
    if (person.hold > 0.45) {
      ctx.strokeStyle = "rgba(255, 214, 150, 0.85)";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(40, itemY, 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(40, itemY, 6, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.strokeStyle = "rgba(255, 214, 150, 0.85)";
      ctx.lineWidth = 4;
      ctx.strokeRect(22, itemY - 20, 38, 30);
      ctx.fillStyle = "rgba(255, 214, 150, 0.18)";
      ctx.fillRect(22, itemY - 20, 38, 30);
    }
    ctx.restore();
  });
  // Cornice luminosa del fascio sullo sfondo.
  ctx.fillStyle = "rgba(255, 232, 190, 0.06)";
  ctx.fillRect(0, 0, W, H);
}

function drawBurnOverlay(ctx: CanvasRenderingContext2D, amount: number, time: number, reduced: boolean): void {
  const t = Math.max(0, Math.min(1, amount));
  // La luce calda divora i bordi.
  const g = ctx.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, 720);
  g.addColorStop(0, `rgba(255, 170, 80, 0)`);
  g.addColorStop(Math.max(0.02, 0.82 - t * 0.55), `rgba(255, 120, 50, ${0.25 * t})`);
  g.addColorStop(0.9, `rgba(40, 14, 6, ${0.92 * t})`);
  g.addColorStop(1, `rgba(12, 5, 3, ${Math.min(1, t * 1.1)})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const rand = rng(91);
  for (let i = 0; i < 14; i += 1) {
    const bx = rand() * W;
    const by = rand() * H;
    const br = 40 + rand() * 130;
    const pulse = reduced ? 1 : 0.85 + 0.15 * Math.sin(time * 9 + i);
    // Buco scuro con bordo incandescente.
    const hole = ctx.createRadialGradient(bx, by, 0, bx, by, br * t * pulse);
    hole.addColorStop(0, `rgba(8, 4, 2, ${0.95 * t})`);
    hole.addColorStop(0.7, `rgba(24, 8, 4, ${0.85 * t})`);
    hole.addColorStop(0.86, `rgba(255, 140, 60, ${0.75 * t})`);
    hole.addColorStop(1, "rgba(255, 140, 60, 0)");
    ctx.fillStyle = hole;
    ctx.beginPath();
    ctx.arc(bx, by, br * t * pulse + 1, 0, Math.PI * 2);
    ctx.fill();
  }
  // Braci che salgono.
  if (!reduced) {
    ctx.fillStyle = "rgba(255, 170, 90, 0.8)";
    for (let i = 0; i < 26; i += 1) {
      const seed = i * 73.13;
      const ex = (seed * 17) % W;
      const ey = H - (((time * (60 + (i % 5) * 28) + seed * 3) % (H + 80)));
      ctx.beginPath();
      ctx.arc(ex + Math.sin(time * 2 + i) * 14, ey, 1.5 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawFrame(ctx: CanvasRenderingContext2D, scene: ReelScene, time: number, reduced: boolean, burn: number): void {
  ctx.save();
  ctx.clearRect(0, 0, W, H);
  if (!reduced) {
    ctx.translate(Math.sin(time * 7.3) * 1.6, Math.cos(time * 5.1) * 1.2);
  }
  ctx.textBaseline = "middle";
  switch (scene) {
    case "piaFulvio":
      drawPiaFulvio(ctx, time);
      if (burn > 0) drawBurnOverlay(ctx, burn, time, reduced);
      filmTreatment(ctx, time, reduced, 1);
      break;
    case "ninoFather":
      drawNinoFather(ctx, time);
      if (burn > 0) drawBurnOverlay(ctx, burn, time, reduced);
      filmTreatment(ctx, time, reduced, 1);
      break;
    case "liliana":
      drawLiliana(ctx, time);
      if (burn > 0) drawBurnOverlay(ctx, burn, time, reduced);
      filmTreatment(ctx, time, reduced, 0.9);
      break;
    case "town1968":
      drawTown1968(ctx, time);
      filmTreatment(ctx, time, reduced, 0.8);
      break;
    case "burn": {
      // Il fotogramma superstite di Liliana, mentre il resto brucia.
      ctx.fillStyle = "#120805";
      ctx.fillRect(0, 0, W, H);
      drawLiliana(ctx, time);
      ctx.fillStyle = "rgba(16, 7, 4, 0.72)";
      ctx.fillRect(0, 0, W, H);
      drawBurnOverlay(ctx, 0.95, time, reduced);
      // Riquadro sopravvissuto.
      const fw = 340;
      const fh = 224;
      const fx = W / 2 - fw / 2;
      const fy = H / 2 - fh / 2 + 6;
      ctx.save();
      ctx.beginPath();
      ctx.rect(fx, fy, fw, fh);
      ctx.clip();
      const scale = fw / W;
      ctx.translate(fx + 40 * scale, fy - 100 * scale);
      ctx.scale(scale, scale);
      drawLiliana(ctx, 0);
      ctx.restore();
      glow(ctx, W / 2, H / 2 + 6, 300, "rgba(255, 176, 90, 0.28)");
      ctx.strokeStyle = "#ffd691";
      ctx.lineWidth = 6;
      ctx.strokeRect(fx, fy, fw, fh);
      ctx.strokeStyle = "rgba(255, 214, 145, 0.35)";
      ctx.lineWidth = 2;
      ctx.strokeRect(fx - 10, fy - 10, fw + 20, fh + 20);
      filmTreatment(ctx, time, reduced, 0.7);
      break;
    }
  }
  ctx.restore();
}

/* ------------------------------------------------------------ DOM */

export function createFinalReel(options: FinalReelOptions): HTMLElement {
  const frames = reelFrames(options.outcome);
  const root = document.createElement("div");
  root.className = `reel-sequence reel-${options.outcome}`;
  root.tabIndex = -1;
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-label", t(options.lang, "finalReelLabel"));

  const film = document.createElement("div");
  film.className = "reel-film";
  const canvas = document.createElement("canvas");
  canvas.className = "reel-canvas";
  canvas.width = W;
  canvas.height = H;
  film.appendChild(canvas);

  const caption = document.createElement("p");
  caption.className = "reel-caption";
  caption.setAttribute("aria-live", "polite");

  const controls = document.createElement("div");
  controls.className = "reel-controls";
  const dots = document.createElement("div");
  dots.className = "reel-dots";
  dots.setAttribute("aria-hidden", "true");
  frames.forEach(() => dots.appendChild(document.createElement("span")));
  const buttons = document.createElement("div");
  buttons.className = "reel-buttons";
  const skip = document.createElement("button");
  skip.type = "button";
  skip.className = "button button-ghost button-small";
  skip.dataset.reelAction = "skip";
  skip.textContent = t(options.lang, "finalReelSkip");
  const next = document.createElement("button");
  next.type = "button";
  next.className = "button button-primary button-small";
  next.dataset.reelAction = "next";
  buttons.append(skip, next);
  controls.append(dots, buttons);

  const tag = document.createElement("p");
  tag.className = "reel-tag";
  tag.textContent = t(options.lang, options.outcome === "aurora" ? "finalReelAuroraTag" : "finalReelBurnTag");

  root.append(film, caption, controls, tag);

  const ctx = canvas.getContext("2d");
  let index = 0;
  let frameStarted = performance.now();
  let finished = false;
  let raf = 0;
  let timeout = 0;
  let lastDraw = 0;
  const frameInterval = 1000 / 24;

  const burnFor = (frameIndex: number, progress: number): number => {
    if (options.outcome !== "bruciato") return 0;
    if (frameIndex === 0) return 0;
    if (frames[frameIndex]?.scene === "burn") return 1;
    return Math.min(0.6, Math.max(0, (progress - 0.25) * 2.2));
  };

  const showFrame = (nextIndex: number): void => {
    index = nextIndex;
    frameStarted = performance.now();
    lastDraw = 0;
    const frame = frames[index];
    caption.textContent = t(options.lang, frame.captionKey);
    next.textContent = t(options.lang, index === frames.length - 1 ? "finalReelDone" : "finalReelNext");
    Array.from(dots.children).forEach((dot, dotIndex) => dot.classList.toggle("is-current", dotIndex === index));
    options.onCue?.(frame.scene === "burn" ? "burn" : "frame", index);
    if (options.reducedMotion) {
      drawStatic();
      window.clearTimeout(timeout);
      timeout = window.setTimeout(advance, frame.durationMs + 500);
    }
  };

  const drawStatic = (): void => {
    if (!ctx) return;
    const frame = frames[index];
    drawFrame(ctx, frame.scene, 0.4, true, burnFor(index, 0.7));
  };

  const tick = (now: number): void => {
    if (finished) return;
    const frame = frames[index];
    const elapsed = now - frameStarted;
    const progress = Math.min(1, elapsed / frame.durationMs);
    // Cadenza cinematografica a 24 fps: su mobile e software rendering evita
    // di ridisegnare l'intera scena a ogni frame del display.
    if (ctx && now - lastDraw >= frameInterval - 1) {
      lastDraw = now;
      drawFrame(ctx, frame.scene, elapsed / 1000, false, burnFor(index, progress));
    }
    if (elapsed >= frame.durationMs + 250) {
      advance();
      return;
    }
    raf = requestAnimationFrame(tick);
  };

  const advance = (): void => {
    if (finished) return;
    if (index >= frames.length - 1) {
      finish();
      return;
    }
    showFrame(index + 1);
    if (!options.reducedMotion) {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(tick);
    }
  };

  const finish = (): void => {
    if (finished) return;
    finished = true;
    cancelAnimationFrame(raf);
    window.clearTimeout(timeout);
    window.removeEventListener("keydown", onKey, true);
    options.onCue?.("end", frames.length);
    options.onFinish();
  };

  const onKey = (event: KeyboardEvent): void => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      finish();
    } else if (event.key === "Enter" || event.key === " " || event.key === "ArrowRight") {
      event.preventDefault();
      event.stopPropagation();
      advance();
    }
  };

  root.addEventListener("click", (event) => {
    const target = (event.target as HTMLElement).closest<HTMLElement>("[data-reel-action]");
    if (!target) {
      advance();
      return;
    }
    if (target.dataset.reelAction === "skip") finish();
    else advance();
  });

  window.addEventListener("keydown", onKey, true);
  options.onCue?.("start", 0);
  showFrame(0);
  if (!options.reducedMotion) {
    raf = requestAnimationFrame((now) => {
      frameStarted = now;
      raf = requestAnimationFrame(tick);
    });
  }
  return root;
}
