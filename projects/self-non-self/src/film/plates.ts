import type { ActPalette } from './palette';
import { STAGE_H, STAGE_W } from './timeline';
import { clamp, rgba, smoothstep } from './util';

/**
 * The painted body. These are Blender-rendered matte plates: dark anatomical
 * rooms with one warm source, drawn under the live Canvas animation. They are
 * deliberately quiet in the centre, where the messenger and the captions live.
 */
export interface Plate {
  id: string;
  file: string;
  chapters: string[];
  shots?: string[];
  title: { en: string; it: string };
  note: { en: string; it: string };
  focus?: [number, number];
}

export const PLATES: Plate[] = [
  {
    id: 'heartland',
    file: 'plates/heartland.webp',
    chapters: ['prologue'],
    shots: ['p2'],
    title: { en: 'The Country', it: 'Il Paese' },
    note: {
      en: 'A horizon of warm blood behind vessel-trees: the body seen as a country at dusk.',
      it: 'Un orizzonte di sangue caldo dietro alberi di vasi: il corpo come un paese al crepuscolo.',
    },
    focus: [0.5, 0.42],
  },
  {
    id: 'capillary',
    file: 'plates/capillary.webp',
    chapters: ['watch', 'silence', 'signal'],
    shots: ['w1', 'w3', 's1', 's2', 'g2', 'g3'],
    title: { en: 'The Vessel', it: 'Il Vaso' },
    note: {
      en: 'A tunnel of endothelial rings and red cells, lit from a vanishing point.',
      it: 'Un tunnel di anelli endoteliali e globuli rossi, illuminato da un punto di fuga.',
    },
    focus: [0.5, 0.5],
  },
  {
    id: 'lymph',
    file: 'plates/lymph.webp',
    chapters: ['watch', 'silence', 'empty'],
    shots: ['w4', 'w5', 's4', 's5', 'e4', 'e5'],
    title: { en: 'The Node', it: 'Il Linfonodo' },
    note: {
      en: 'A lymph-node cathedral: arches, hanging T-cell lanterns, an empty nave.',
      it: 'Una cattedrale linfonodale: archi, lanterne di linfociti T, una navata vuota.',
    },
    focus: [0.5, 0.45],
  },
  {
    id: 'marrow',
    file: 'plates/marrow.webp',
    chapters: ['silence'],
    shots: ['s3'],
    title: { en: 'The Marrow', it: 'Il Midollo' },
    note: {
      en: 'A cavern of trabecular bone, the last stem cells still glowing in their sockets.',
      it: 'Una caverna di osso trabecolare, le ultime cellule staminali ancora accese nelle loro nicchie.',
    },
    focus: [0.5, 0.48],
  },
  {
    id: 'gut',
    file: 'plates/gut.webp',
    chapters: ['breach', 'residents'],
    shots: ['b1', 'b4', 'b5', 'r1', 'r3', 'r4', 'r5'],
    title: { en: 'The Cathedral', it: 'La Cattedrale' },
    note: {
      en: 'A forest of villi and a drifting microbiome, lit by a single shaft from the surface.',
      it: 'Una foresta di villi e un microbioma alla deriva, illuminati da un solo fascio dalla superficie.',
    },
    focus: [0.5, 0.5],
  },
  {
    id: 'barrier',
    file: 'plates/barrier.webp',
    chapters: ['breach', 'signal'],
    shots: ['b2', 'b3', 'g1', 'g4'],
    title: { en: 'The Wall', it: 'Il Muro' },
    note: {
      en: 'An epithelial honeycomb with a jagged breach, cold light coming through the wound.',
      it: 'Un favo epiteliale con una breccia irregolare, luce fredda che entra dalla ferita.',
    },
    focus: [0.55, 0.5],
  },
  {
    id: 'empty_city',
    file: 'plates/empty_city.webp',
    chapters: ['empty'],
    shots: ['e1', 'e3'],
    title: { en: 'The Empty City', it: 'La Città Vuota' },
    note: {
      en: 'An organ skyline in fog, one heart still lit, windows going out one by one.',
      it: 'Una skyline di organi nella nebbia, un cuore ancora acceso, finestre che si spengono una a una.',
    },
    focus: [0.5, 0.55],
  },
  {
    id: 'surface',
    file: 'plates/surface.webp',
    chapters: ['surface', 'empty'],
    shots: ['u1', 'u2', 'u3', 'u4', 'e2'],
    title: { en: 'The Surface', it: 'La Superficie' },
    note: {
      en: 'Collagen cables, a cold window, snow, and a hand on the other side of the glass.',
      it: 'Cavi di collagene, una finestra fredda, la neve e una mano dall’altra parte del vetro.',
    },
    focus: [0.5, 0.38],
  },
  {
    id: 'apoptosis',
    file: 'plates/apoptosis.webp',
    chapters: ['apoptosis', 'signal'],
    shots: ['a1', 'a2', 'a4', 'g5'],
    title: { en: 'The Opening', it: 'L’Apertura' },
    note: {
      en: 'A cell opening like a flower, gold fragments carrying its colours outward.',
      it: 'Una cellula che si apre come un fiore, frammenti d’oro che portano i suoi colori verso l’esterno.',
    },
    focus: [0.5, 0.5],
  },
  {
    id: 'garden',
    file: 'plates/garden.webp',
    chapters: ['garden', 'apoptosis'],
    shots: ['z1', 'z2', 'z3', 'a3'],
    title: { en: 'The Garden', it: 'Il Giardino' },
    note: {
      en: 'A night garden of glowing cells: the body does not mourn, it grows.',
      it: 'Un giardino notturno di cellule luminose: il corpo non piange, cresce.',
    },
    focus: [0.5, 0.55],
  },
  {
    id: 'poster',
    file: 'plates/poster.webp',
    chapters: ['prologue'],
    shots: ['p4'],
    title: { en: 'The Messenger', it: 'Il Messaggero' },
    note: {
      en: 'The dendritic cell as a lantern: a translucent body, gold tendrils, a nucleus like a small sun.',
      it: 'La cellula dendritica come una lanterna: corpo traslucido, tentacoli d’oro, un nucleo come un piccolo sole.',
    },
    focus: [0.5, 0.45],
  },
];

const byId = new Map(PLATES.map((plate) => [plate.id, plate]));
const byShot = new Map<string, Plate>();
const byChapter = new Map<string, Plate>();

for (const plate of PLATES) {
  for (const shot of plate.shots ?? []) {
    if (!byShot.has(shot)) byShot.set(shot, plate);
  }
  for (const chapter of plate.chapters) {
    if (!byChapter.has(chapter)) byChapter.set(chapter, plate);
  }
}

let active: Plate | null = null;
const images = new Map<string, HTMLImageElement>();

export function plateById(id: string): Plate | null {
  return byId.get(id) ?? null;
}

export function plateFor(chapterId: string, shotId: string): Plate | null {
  return byShot.get(shotId) ?? byChapter.get(chapterId) ?? null;
}

export function setActivePlate(plate: Plate | null): void {
  active = plate;
}

export function getActivePlate(): Plate | null {
  return active;
}

export function plateUrl(plate: Plate): string {
  return new URL(plate.file, document.baseURI).href;
}

export function preloadPlates(): Promise<void> {
  if (typeof Image === 'undefined') return Promise.resolve();
  const loads = PLATES.map(
    (plate) =>
      new Promise<void>((resolve) => {
        const existing = images.get(plate.id);
        if (existing?.complete && existing.naturalWidth > 0) {
          resolve();
          return;
        }
        const image = new Image();
        image.decoding = 'async';
        image.onload = () => resolve();
        image.onerror = () => resolve();
        image.src = plateUrl(plate);
        images.set(plate.id, image);
      }),
  );
  return Promise.all(loads).then(() => undefined);
}

export function plateReady(id: string): boolean {
  const image = images.get(id);
  return Boolean(image?.complete && image.naturalWidth > 0);
}

export interface PlateDrawOptions {
  time?: number;
  alpha?: number;
  cover?: number;
  zoom?: number;
  panX?: number;
  panY?: number;
  focus?: [number, number];
}

export function drawPlate(
  ctx: CanvasRenderingContext2D,
  plate: Plate,
  options: PlateDrawOptions = {},
): boolean {
  const image = images.get(plate.id);
  if (!image || !image.complete || image.naturalWidth === 0) return false;
  const {
    time = 0,
    alpha = 1,
    cover = 1.06,
    zoom = 1,
    panX = 0,
    panY = 0,
    focus = plate.focus ?? [0.5, 0.5],
  } = options;
  const phase = (plate.id.charCodeAt(0) + plate.id.length * 1.7) % (Math.PI * 2);
  const breathe = 1 + Math.sin(time * 0.055 + phase) * 0.012;
  const scale =
    Math.max(STAGE_W / image.naturalWidth, STAGE_H / image.naturalHeight) * cover * zoom * breathe;
  const width = image.naturalWidth * scale;
  const height = image.naturalHeight * scale;
  const driftX = Math.sin(time * 0.041 + phase) * 7;
  const driftY = Math.cos(time * 0.037 + phase) * 9;
  const x = (STAGE_W - width) * focus[0] + driftX + panX;
  const y = (STAGE_H - height) * focus[1] + driftY + panY;

  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.drawImage(image, x, y, width, height);
  ctx.restore();
  return true;
}

/** Draws the active plate as the base of an environment, then grades it. */
export function drawActivePlate(
  ctx: CanvasRenderingContext2D,
  palette: ActPalette,
  time: number,
): boolean {
  if (!active) return false;
  if (!drawPlate(ctx, active, { time, alpha: 0.94, cover: 1.08 })) return false;

  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  const grade = ctx.createLinearGradient(0, 0, 0, STAGE_H);
  grade.addColorStop(0, rgba(palette.sky, 0.34));
  grade.addColorStop(0.46, rgba(palette.deep, 0.16));
  grade.addColorStop(1, rgba(palette.sky, 0.52));
  ctx.fillStyle = grade;
  ctx.fillRect(0, 0, STAGE_W, STAGE_H);
  ctx.restore();

  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const glow = ctx.createRadialGradient(360, 620, 40, 360, 620, 660);
  glow.addColorStop(0, rgba(palette.glow, 0.07));
  glow.addColorStop(0.55, rgba(palette.accent, 0.03));
  glow.addColorStop(1, rgba(palette.glow, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, STAGE_W, STAGE_H);
  ctx.restore();
  return true;
}

/** A slow crossfade between two plates, for chapter cards and the gallery. */
export function drawPlateBlend(
  ctx: CanvasRenderingContext2D,
  from: Plate,
  to: Plate,
  amount: number,
  time: number,
): void {
  const t = smoothstep(0, 1, clamp(amount, 0, 1));
  ctx.save();
  ctx.globalAlpha = 1 - t;
  drawPlate(ctx, from, { time, alpha: 1, cover: 1.1 });
  ctx.globalAlpha = t;
  drawPlate(ctx, to, { time, alpha: 1, cover: 1.1 });
  ctx.restore();
}
