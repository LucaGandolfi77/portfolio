/**
 * Pose e gesti dei personaggi. Tutte le ossa hanno a riposo gli assi del mondo
 * (vedi blender/people.py), quindi le stesse rotazioni valgono per ogni corpo,
 * modello Blender o ripiego procedurale. Nessuna dipendenza da Three.
 *
 * Convenzioni: x positivo piega in avanti ciò che sta sopra e porta indietro
 * ciò che pende (braccia e gambe: x negativo = in avanti); z positivo apre il
 * braccio sinistro verso l'esterno.
 */
export type Stance = "stand" | "elder" | "write" | "hold" | "robot" | "phone" | "umbrella";

export interface PoseState {
  stance: Stance;
  /** Secondi di vita del personaggio (con sfasamento proprio). */
  time: number;
  /** Fase del passo in radianti: avanza con la strada fatta, i piedi non scivolano. */
  stride: number;
  /** 0 fermo … 1 passo pieno. */
  walk: number;
  /** 0 passeggia … 1 corre. */
  run: number;
  /** 0 zitto … 1 sta parlando. */
  talk: number;
  /** Rotazione della testa verso chi si guarda (rad). */
  lookYaw: number;
  lookPitch: number;
  /** 0 occhi aperti … 1 chiusi. */
  blink: number;
  /** 0 … 1 ampiezza del saluto o del gesto in corso. */
  greet: number;
  calm: boolean;
}

export type Rotation = [number, number, number];
export type Pose = Record<string, Rotation>;

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Braccia a riposo: il modello le ha aperte, la posa le riaccosta al corpo. */
const ARM_DOWN = 0.4;

const STANCES: Record<Stance, Pose> = {
  stand: {
    armL: [0.03, 0, -ARM_DOWN], armR: [0.03, 0, ARM_DOWN], foreL: [-0.28, 0, -0.1], foreR: [-0.28, 0, 0.1],
    handL: [-0.05, 0, 0.05], handR: [-0.05, 0, -0.05]
  },
  // mani raccolte davanti, schiena un po' curva
  elder: {
    spine: [0.05, 0, 0], chest: [0.09, 0, 0], neck: [0.04, 0, 0], head: [-0.13, 0, 0],
    armL: [-0.34, 0.25, -0.34], armR: [-0.34, -0.25, 0.34], foreL: [-1.02, -0.3, -0.78], foreR: [-1.02, 0.3, 0.78],
    handL: [-0.1, 0, -0.25], handR: [-0.1, 0, 0.25], legL: [-0.05, 0, 0], legR: [-0.05, 0, 0], shinL: [0.1, 0, 0], shinR: [0.1, 0, 0]
  },
  // pennello nella destra, sinistra che tiene la manica
  write: {
    spine: [0.1, 0, 0], chest: [0.14, 0, 0], head: [0.2, 0, 0],
    armL: [-0.55, 0.3, -0.3], armR: [-0.85, -0.05, 0.2], foreL: [-0.95, -0.2, -0.75], foreR: [-0.62, 0, 0.15],
    handL: [0, 0, -0.1], handR: [0.35, 0, 0]
  },
  // stringe qualcosa contro il petto
  hold: {
    spine: [0.04, 0, 0], chest: [0.07, 0, 0], head: [0.05, 0, 0],
    armL: [-0.42, 0.3, -0.42], armR: [-0.42, -0.3, 0.42], foreL: [-1.62, -0.35, -0.72], foreR: [-1.62, 0.35, 0.72],
    handL: [0, 0, -0.3], handR: [0, 0, 0.3]
  },
  robot: {
    armL: [0, 0, -ARM_DOWN * 0.8], armR: [0, 0, ARM_DOWN * 0.8], foreL: [-0.5, 0, -0.08], foreR: [-0.5, 0, 0.08]
  },
  umbrella: {
    armL: [0.03, 0, -ARM_DOWN], armR: [-0.62, 0, 0.42], foreL: [-0.28, 0, -0.1], foreR: [-1.5, 0, 0.1], handR: [0.4, 0, 0]
  },
  phone: {
    head: [0.16, 0, 0], armL: [0.03, 0, -ARM_DOWN], armR: [-0.55, 0, 0.32], foreL: [-0.28, 0, -0.1], foreR: [-1.35, 0, 0.35],
    handR: [-0.1, 0, 0]
  }
};

export const BONES = [
  "hips", "spine", "chest", "neck", "head", "armL", "foreL", "handL", "armR", "foreR", "handR",
  "legL", "shinL", "footL", "legR", "shinR", "footR", "tail1", "tail2"
] as const;

export interface PoseResult {
  bones: Pose;
  /** Spostamento verticale del bacino (m). */
  lift: number;
  sway: number;
  lids: number;
  mouth: number;
  brow: number;
  gazeX: number;
  gazeY: number;
}

const isElder = (stance: Stance): boolean => stance === "elder" || stance === "hold" || stance === "write";

/** Apertura della gamba nel passo (rad). */
export const reachOf = (stance: Stance, run: number): number => (0.46 + run * 0.24) * (isElder(stance) ? 0.72 : 1);

/** Radianti di passo per metro percorso, per una gamba lunga `leg`. */
export const strideRate = (stance: Stance, run: number, leg: number): number =>
  Math.PI / (2 * leg * Math.sin(reachOf(stance, run)));

export function createPose(): PoseResult {
  const bones: Pose = {};
  for (const bone of BONES) bones[bone] = [0, 0, 0];
  return { bones, lift: 0, sway: 0, lids: 1, mouth: 0, brow: 0, gazeX: 0, gazeY: 0 };
}

/** Calcola la posa in `out` (riusato a ogni fotogramma: niente spazzatura). */
export function pose(state: PoseState, out: PoseResult): PoseResult {
  const { time: t, walk, talk, stride, run } = state;
  const still = state.calm ? 0.35 : 1;
  const base = STANCES[state.stance];
  const free = STANCES.stand;
  const armsWalk = state.stance === "hold" ? 0 : state.stance === "phone" || state.stance === "umbrella" ? 0.15 : 1;
  for (const bone of BONES) {
    const r = out.bones[bone];
    const a = base[bone];
    const b = free[bone];
    const k = walk * armsWalk;
    for (let i = 0; i < 3; i += 1) r[i] = mix(a ? a[i] : 0, b ? b[i] : 0, k);
  }
  const add = (bone: string, x: number, y = 0, z = 0): void => {
    const r = out.bones[bone];
    r[0] += x;
    r[1] += y;
    r[2] += z;
  };
  const elder = isElder(state.stance) ? 0.7 : 1;

  // respiro e peso che passa da una gamba all'altra
  const breath = Math.sin(t * 1.55) * still;
  const shift = Math.sin(t * 0.42) * still * (1 - walk);
  add("chest", breath * 0.014);
  add("armL", 0, 0, breath * 0.012);
  add("armR", 0, 0, -breath * 0.012);
  add("hips", 0, shift * 0.03, shift * 0.018);
  add("spine", 0, -shift * 0.02, -shift * 0.026);
  add("legL", 0, 0, -shift * 0.018);
  add("legR", 0, 0, -shift * 0.018);

  // passo: contatto, carico, passaggio; il ginocchio piega solo quando la gamba avanza
  const s = Math.sin(stride);
  const c = Math.cos(stride);
  const reach = reachOf(state.stance, run) * walk;
  const kneeL = Math.max(0, Math.sin(stride + 1.05)) ** 1.5;
  const kneeR = Math.max(0, Math.sin(stride + Math.PI + 1.05)) ** 1.5;
  add("legL", c * reach - kneeL * 0.28 * walk);
  add("legR", c * -reach - kneeR * 0.28 * walk);
  add("shinL", (0.08 + kneeL * 0.95 * elder) * walk);
  add("shinR", (0.08 + kneeR * 0.95 * elder) * walk);
  add("footL", (-kneeL * 0.25 + Math.max(0, c) * 0.28) * walk);
  add("footR", (-kneeR * 0.25 + Math.max(0, -c) * 0.28) * walk);
  const swing = (0.42 + run * 0.22) * elder * walk * armsWalk;
  add("armL", -c * swing);
  add("armR", c * swing);
  // di corsa: busto in avanti, gomiti piegati
  add("spine", 0.1 * run);
  add("head", -0.07 * run);
  add("shinL", kneeL * 0.35 * run);
  add("shinR", kneeR * 0.35 * run);
  add("foreL", -0.75 * run * armsWalk);
  add("foreR", -0.75 * run * armsWalk);
  add("foreL", (-0.12 - Math.max(0, c) * 0.3) * walk * armsWalk);
  add("foreR", (-0.12 - Math.max(0, -c) * 0.3) * walk * armsWalk);
  add("hips", 0.03 * walk, c * 0.09 * walk, s * 0.03 * walk);
  add("spine", 0.02 * walk, -c * 0.08 * walk, -s * 0.02 * walk);
  add("chest", 0, -c * 0.07 * walk);
  add("head", 0, c * 0.05 * walk);
  out.lift = (-0.012 - 0.018 * Math.cos(stride * 2)) * walk + breath * 0.0015;
  out.sway = s * 0.012 * walk + shift * 0.008;

  // parola: mani e testa accompagnano la frase, non a ritmo fisso
  const phrase = Math.sin(t * 2.1) * 0.6 + Math.sin(t * 3.3 + 1.2) * 0.4;
  const beat = Math.max(0, Math.sin(t * 1.27 + Math.sin(t * 0.61) * 1.4));
  const k = talk * (state.calm ? 0.4 : 1) * (state.stance === "hold" ? 0.25 : 1);
  add("head", phrase * 0.045 * k, Math.sin(t * 1.1) * 0.06 * k, Math.sin(t * 0.9 + 0.5) * 0.05 * k);
  add("chest", 0, Math.sin(t * 0.8) * 0.04 * k);
  add("armR", -0.42 * beat * k, 0, -0.1 * beat * k);
  add("foreR", (-0.62 * beat - 0.12 * phrase) * k, 0.25 * beat * k);
  add("handR", (-0.25 * beat + 0.2 * phrase) * k);
  add("armL", -0.16 * (1 - beat) * k);
  add("foreL", (-0.34 * (1 - beat) + 0.08 * phrase) * k);

  // saluto con la mano alzata
  if (state.greet > 0.001) {
    const g = state.greet;
    const r = out.bones.armR;
    const f = out.bones.foreR;
    r[0] = mix(r[0], -0.35, g);
    r[2] = mix(r[2], -0.35, g);
    f[0] = mix(f[0], -0.5, g);
    f[1] = mix(f[1], 0, g);
    f[2] = mix(f[2], -1.75 + Math.sin(t * 9) * 0.22 * still, g);
  }

  // sguardo: la testa fa gran parte del giro, il collo il resto, gli occhi arrivano prima
  const yaw = Math.max(-1.05, Math.min(1.05, state.lookYaw));
  const pitch = Math.max(-0.4, Math.min(0.4, state.lookPitch));
  add("neck", pitch * 0.3, yaw * 0.35);
  add("head", pitch * 0.7, yaw * 0.6);
  if (state.stance === "robot") add("head", 0, 0, Math.sin(t * 0.5) * 0.08 * still);

  // coda di capelli: resta indietro rispetto alla testa
  add("tail1", 0.1 * walk + Math.sin(stride * 2) * 0.09 * walk + breath * 0.02, 0, -c * 0.16 * walk - shift * 0.04);
  add("tail2", 0.08 * walk + Math.sin(stride * 2 - 0.8) * 0.12 * walk, 0, -Math.cos(stride - 0.7) * 0.18 * walk - shift * 0.05);

  out.lids = Math.max(0.1, 1 - state.blink * 0.9);
  const syllable = Math.abs(Math.sin(t * 8.3) * 0.6 + Math.sin(t * 12.7 + 0.8) * 0.4);
  out.mouth = talk * syllable;
  out.brow = talk * phrase * 0.5;
  out.gazeX = Math.max(-1, Math.min(1, state.lookYaw * 0.9)) + Math.sin(t * 0.37) * 0.18 * still;
  out.gazeY = Math.max(-1, Math.min(1, -state.lookPitch));
  return out;
}
