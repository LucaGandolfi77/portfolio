/**
 * Quality presets and auto-detection. Kept free of Three.js imports so it can
 * be unit tested in Node and shared with the UI.
 */
export type QualityTier = 'high' | 'med' | 'low';
export type QualitySetting = 'auto' | QualityTier;

export interface QualityProfile {
  tier: QualityTier;
  label: string;
  dpr: number;
  shadowSize: number;
  shadowRadius: number;
  shadowBlur: number;
  snowCount: number;
  smokePuffs: number;
  bloom: boolean;
  bloomStrength: number;
  dof: boolean;
  dofMaxBlur: number;
  transmissionScale: number;
  antialias: boolean;
}

export const QUALITY_PROFILES: Record<QualityTier, QualityProfile> = {
  high: {
    tier: 'high',
    label: 'Alta',
    dpr: 2,
    shadowSize: 2048,
    shadowRadius: 4,
    shadowBlur: 16,
    snowCount: 2600,
    smokePuffs: 7,
    bloom: true,
    bloomStrength: 0.54,
    dof: true,
    dofMaxBlur: 0.012,
    transmissionScale: 1,
    antialias: true,
  },
  med: {
    tier: 'med',
    label: 'Media',
    dpr: 1.5,
    shadowSize: 1024,
    shadowRadius: 3.5,
    shadowBlur: 12,
    snowCount: 1700,
    smokePuffs: 5,
    bloom: true,
    bloomStrength: 0.5,
    dof: true,
    dofMaxBlur: 0.0095,
    transmissionScale: 0.75,
    antialias: true,
  },
  low: {
    tier: 'low',
    label: 'Bassa',
    dpr: 1,
    shadowSize: 1024,
    shadowRadius: 3,
    shadowBlur: 8,
    snowCount: 900,
    smokePuffs: 4,
    bloom: true,
    bloomStrength: 0.42,
    dof: false,
    dofMaxBlur: 0,
    transmissionScale: 0.5,
    antialias: false,
  },
};

export interface DeviceSignals {
  memory?: number;
  cores?: number;
  touch?: boolean;
  smallScreen?: boolean;
  softwareRenderer?: boolean;
  reducedMotion?: boolean;
}

/** Sceglie il preset automatico in base all'hardware (e a SwiftShader). */
export function resolveAutoQuality(signals: DeviceSignals): QualityTier {
  if (signals.softwareRenderer) return 'low';
  if (
    (signals.memory ?? 8) <= 4 ||
    (signals.cores ?? 8) <= 4 ||
    (signals.smallScreen && signals.touch)
  ) {
    return 'med';
  }
  if (signals.reducedMotion) return 'med';
  return 'high';
}

export function resolveQuality(setting: QualitySetting, signals: DeviceSignals): QualityProfile {
  const tier: QualityTier =
    setting === 'auto' ? resolveAutoQuality(signals) : setting;
  return QUALITY_PROFILES[tier];
}

export function qualityFromQuery(search: string): QualitySetting | null {
  try {
    const q = new URLSearchParams(search).get('q');
    if (q === 'high' || q === 'med' || q === 'low' || q === 'auto') return q;
    return null;
  } catch {
    return null;
  }
}
