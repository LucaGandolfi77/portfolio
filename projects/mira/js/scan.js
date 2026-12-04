/**
 * scan.js — pure logic for MIRA's Scan mode.
 *
 * Merges the playful analysis of Vision Lab / Smile Detection with
 * Armochromy's seasonal palette, without uploading a frame.
 */

export const PALETTES = {
  winter: {
    name: 'Winter',
    colors: ['#0b1020', '#ffffff', '#1c39bb', '#800020', '#00b4d8', '#c0c0c0'],
    desc: 'Cool undertones and high contrast. Icy, sharp and jewel tones make the most of your features.'
  },
  summer: {
    name: 'Summer',
    colors: ['#778899', '#b0c4de', '#e6e6fa', '#ffb6c1', '#add8e6', '#f08080'],
    desc: 'Cool undertones with a softer contrast. Pastel, dusty and muted colours keep everything light.'
  },
  autumn: {
    name: 'Autumn',
    colors: ['#8b4513', '#d2691e', '#556b2f', '#daa520', '#800000', '#ff8c00'],
    desc: 'Warm undertones and rich depth. Earthy, golden and spicy colours feel naturally in tune.'
  },
  spring: {
    name: 'Spring',
    colors: ['#ff7f50', '#98fb98', '#ffd700', '#40e0d0', '#ff69b4', '#f0e68c'],
    desc: 'Warm undertones and a bright, clear look. Fresh, vivid and warm colours make you shine.'
  }
};

/** RGB (0–255) → HSV with h in 0–1, s/v in 0–1. */
export function rgbToHsv(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const v = max;
  const s = max === 0 ? 0 : d / max;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
    else if (max === g) h = ((b - r) / d + 2) / 6;
    else h = ((r - g) / d + 4) / 6;
  }
  return [h, s, v];
}

export function rgbToHex({ r, g, b }) {
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  return '#' + [r, g, b].map((v) => clamp(v).toString(16).padStart(2, '0')).join('');
}

/**
 * Classify the seasonal palette from average skin and hair colours.
 * This is intentionally a playful estimate, not a colour-science diagnosis.
 */
export function classifySeason(skin, hair) {
  const skinHSV = rgbToHsv(skin.r, skin.g, skin.b);
  const hairHSV = rgbToHsv(hair.r, hair.g, hair.b);
  const warm = skinHSV[0] >= 0.045 && skinHSV[0] <= 0.17 && skinHSV[1] > 0.08;
  const skinBright = skinHSV[2];
  const hairBright = hairHSV[2];
  const contrast = Math.abs(skinBright - hairBright);
  const highContrast = contrast > 0.28;
  const darkHair = hairBright < 0.42;

  let season;
  if (!warm) season = highContrast || darkHair ? 'winter' : 'summer';
  else season = highContrast || darkHair ? 'autumn' : 'spring';

  return {
    season,
    palette: PALETTES[season],
    warm,
    highContrast,
    contrast: Math.round(contrast * 100) / 100,
    skinHex: rgbToHex(skin),
    hairHex: rgbToHex(hair)
  };
}

/** Average a small square around each normalized landmark. */
export function averageColor(data, width, height, points, radius = 2) {
  if (!data || !width || !height || !points || !points.length) {
    return { r: 0, g: 0, b: 0, count: 0 };
  }
  let r = 0, g = 0, b = 0, count = 0;
  for (const point of points) {
    const cx = Math.floor(point.x * width);
    const cy = Math.floor(point.y * height);
    for (let dy = -radius; dy <= radius; dy += 1) {
      for (let dx = -radius; dx <= radius; dx += 1) {
        const x = cx + dx;
        const y = cy + dy;
        if (x < 0 || y < 0 || x >= width || y >= height) continue;
        const i = (y * width + x) * 4;
        r += data[i]; g += data[i + 1]; b += data[i + 2];
        count += 1;
      }
    }
  }
  if (!count) return { r: 0, g: 0, b: 0, count: 0 };
  return { r: r / count, g: g / count, b: b / count, count };
}

/** Landmark indices reused from Armochromy (478-point FaceLandmarker mesh). */
export const SKIN_POINTS = [116, 117, 345, 346, 10, 109];
export const HAIR_POINTS = [70, 63, 105, 336, 296, 334];

/** 0–100 smile score plus a friendly label. */
export function smileScore(metrics) {
  if (!metrics) return { score: 0, label: 'No face' };
  const score = Math.round(Math.max(0, Math.min(1, metrics.smile || 0)) * 100);
  return { score, label: smileLabel(score) };
}

export function smileLabel(score) {
  if (score < 20) return 'Subtle';
  if (score < 45) return 'Warm';
  if (score < 70) return 'Bright';
  return 'Radiant';
}

export function describePose(pose) {
  if (!pose) return '—';
  const deg = (v) => Math.round((v * 180) / Math.PI);
  return `${deg(pose.yaw)}° / ${deg(pose.pitch)}° / ${deg(pose.roll)}°`;
}
