/**
 * Profili di qualità grafica: rilevamento hardware + scelta manuale.
 *
 * Nessuna dipendenza da three (testabile in Vitest e importabile senza
 * gonfiare il chunk iniziale). Il renderer applica il profilo risolto in
 * src/world/world.ts; l'utente può forzare Alta / Media / Bassa dal menu.
 */

export type QualityChoice = "auto" | "high" | "medium" | "low";
export type QualityTier = "high" | "medium" | "low";
export type ShadowMode = "none" | "pcf" | "soft";

export interface HardwareInfo {
  cores: number;
  memory: number | null;
  softwareGL: boolean;
  userAgent: string;
  platform: string;
  maxTouchPoints: number;
  coarsePointer: boolean;
  shortSide: number;
  saveData: boolean;
}

export interface QualityProfile {
  tier: QualityTier;
  /** Tetto al devicePixelRatio (poi limitato da maxPixels). */
  pixelRatioCap: number;
  /** Tetto ai pixel di disegno (larghezza × altezza del canvas). */
  maxPixels: number;
  antialias: boolean;
  shadows: ShadowMode;
  shadowMapSize: number;
  environment: boolean;
  /** Larghezza dell'equirettangolare prima del PMREM (0 = nessuna). */
  envResolution: number;
  /** Composer GTAO + bloom. */
  post: boolean;
  reflectiveWater: boolean;
  /** Frazione di particelle atmosferiche (pioggia, lucciole, lanterne). */
  particleScale: number;
  groundAnisotropy: number;
}

export const QUALITY_PROFILES: Record<QualityTier, QualityProfile> = {
  high: {
    tier: "high",
    pixelRatioCap: 2,
    maxPixels: 4_200_000,
    antialias: true,
    shadows: "soft",
    shadowMapSize: 2048,
    environment: true,
    envResolution: 1024,
    post: true,
    reflectiveWater: true,
    particleScale: 1,
    groundAnisotropy: 4
  },
  medium: {
    tier: "medium",
    pixelRatioCap: 1.6,
    maxPixels: 1_800_000,
    antialias: false,
    shadows: "pcf",
    shadowMapSize: 512,
    environment: true,
    envResolution: 512,
    post: false,
    reflectiveWater: false,
    particleScale: 0.6,
    groundAnisotropy: 2
  },
  low: {
    tier: "low",
    pixelRatioCap: 1,
    maxPixels: 1_000_000,
    antialias: false,
    shadows: "none",
    shadowMapSize: 512,
    environment: false,
    envResolution: 0,
    post: false,
    reflectiveWater: false,
    particleScale: 0.35,
    groundAnisotropy: 1
  }
};

export const QUALITY_CHOICES: QualityChoice[] = ["auto", "high", "medium", "low"];

export function nextQualityChoice(current: QualityChoice): QualityChoice {
  const index = QUALITY_CHOICES.indexOf(current);
  return QUALITY_CHOICES[(index + 1) % QUALITY_CHOICES.length] ?? "auto";
}

/** iPhone/iPad/iPod, incluso iPadOS che si presenta come MacIntel con touch. */
export function isIOS(info: Pick<HardwareInfo, "userAgent" | "platform" | "maxTouchPoints">): boolean {
  return (
    /iPhone|iPad|iPod/i.test(info.userAgent) ||
    (info.platform === "MacIntel" && info.maxTouchPoints > 1)
  );
}

/** Smartphone/tablet (iOS, Android, altri touch con schermo contenuto). */
export function isMobileDevice(
  info: Pick<
    HardwareInfo,
    "userAgent" | "platform" | "maxTouchPoints" | "coarsePointer" | "shortSide"
  >
): boolean {
  if (isIOS(info)) return true;
  if (/Android|Mobile/i.test(info.userAgent)) return true;
  return info.maxTouchPoints > 1 && info.coarsePointer && info.shortSide <= 1024;
}

export function detectTier(info: HardwareInfo): QualityTier {
  if (info.softwareGL) return "low";
  if (info.cores <= 2 || (info.memory !== null && info.memory <= 2) || info.saveData) return "low";
  if (
    isMobileDevice(info) ||
    info.cores <= 4 ||
    (info.memory !== null && info.memory <= 4)
  ) {
    return "medium";
  }
  return "high";
}

export function resolveProfile(choice: QualityChoice, info: HardwareInfo): QualityProfile {
  // WebGL software (CI, VM senza GPU): sempre percorso minimo, qualunque
  // impostazione scelga l'utente, così i test e i device senza GPU restano usabili.
  if (info.softwareGL) return QUALITY_PROFILES.low;
  const tier = choice === "auto" ? detectTier(info) : choice;
  return QUALITY_PROFILES[tier];
}

export function maxPixelRatio(
  profile: QualityProfile,
  devicePixelRatio: number,
  width: number,
  height: number
): number {
  const cssPixels = Math.max(1, width * height);
  const areaCap = Math.sqrt(profile.maxPixels / cssPixels);
  return Math.max(1, Math.min(devicePixelRatio || 1, profile.pixelRatioCap, areaCap));
}

/** True se il renderer WebGL è un rasterizzatore software (SwiftShader, llvmpipe…). */
export function probeSoftwareGL(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") as WebGL2RenderingContext | null;
    if (!gl) return true;
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : "";
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return /swiftshader|llvmpipe|software|basic render/i.test(name);
  } catch {
    return false;
  }
}

export function supportsWebGL2(): boolean {
  if (typeof document === "undefined") return true;
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") as WebGL2RenderingContext | null;
    if (!gl) return false;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}

export function collectHardwareInfo(softwareGL = probeSoftwareGL()): HardwareInfo {
  const nav = typeof navigator !== "undefined" ? navigator : undefined;
  const win = typeof window !== "undefined" ? window : undefined;
  const memoryRaw = (nav as (Navigator & { deviceMemory?: number }) | undefined)?.deviceMemory;
  const connection = (
    nav as (Navigator & { connection?: { saveData?: boolean } }) | undefined
  )?.connection;
  const coarsePointer =
    win && typeof win.matchMedia === "function"
      ? win.matchMedia("(pointer: coarse)").matches
      : false;
  const screenShort =
    typeof screen !== "undefined" ? Math.min(screen.width || 1024, screen.height || 768) : 1024;
  const viewShort = win
    ? Math.min(win.innerWidth || screenShort, win.innerHeight || screenShort)
    : screenShort;
  return {
    cores: nav?.hardwareConcurrency || 8,
    memory: typeof memoryRaw === "number" ? memoryRaw : null,
    softwareGL,
    userAgent: nav?.userAgent ?? "",
    platform: (nav as (Navigator & { platform?: string }) | undefined)?.platform ?? "",
    maxTouchPoints: nav?.maxTouchPoints ?? 0,
    coarsePointer,
    shortSide: viewShort || screenShort,
    saveData: Boolean(connection?.saveData)
  };
}
