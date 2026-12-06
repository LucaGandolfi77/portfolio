/**
 * looks.js — MIRA's colour/art look registry (pure).
 *
 * Merge of RAVE's 11 art shaders and the Camera Tracker colour grades.
 * A look is a full-frame WebGL pass, so it composes with any face lens.
 */

export const LOOK_GROUPS = [
  { id: 'base', label: 'Base' },
  { id: 'art', label: 'Art' },
  { id: 'color', label: 'Colour' },
  { id: 'mood', label: 'Mood' }
];

export const LOOKS = [
  { id: 'none', name: 'Original', icon: '◎', group: 'base', shader: 'none', gradient: 'linear-gradient(135deg,#334155,#0f172a)', note: 'No colour pass' },

  { id: 'vangogh', name: 'Van Gogh', icon: '🌻', group: 'art', shader: 'vangogh', gradient: 'linear-gradient(135deg,#f59e0b,#1d4ed8)', note: 'Swirling brushwork' },
  { id: 'picasso', name: 'Picasso', icon: '🎨', group: 'art', shader: 'picasso', gradient: 'linear-gradient(135deg,#ef4444,#3b82f6)', note: 'Cubist tiles' },
  { id: 'monet', name: 'Monet', icon: '🌸', group: 'art', shader: 'monet', gradient: 'linear-gradient(135deg,#a7f3d0,#93c5fd)', note: 'Soft impressionist wash' },
  { id: 'hokusai', name: 'Hokusai', icon: '🌊', group: 'art', shader: 'hokusai', gradient: 'linear-gradient(135deg,#1e3a8a,#e0f2fe)', note: 'Ink outlines and waves' },
  { id: 'warhol', name: 'Warhol', icon: '🟡', group: 'art', shader: 'warhol', gradient: 'linear-gradient(135deg,#facc15,#ec4899,#22d3ee)', note: 'Pop-screen poster' },
  { id: 'klimt', name: 'Klimt', icon: '✨', group: 'art', shader: 'klimt', gradient: 'linear-gradient(135deg,#fbbf24,#92400e)', note: 'Gold mosaic' },
  { id: 'matisse', name: 'Matisse', icon: '🔷', group: 'art', shader: 'matisse', gradient: 'linear-gradient(135deg,#0ea5e9,#ef4444)', note: 'Paper cut-outs' },
  { id: 'sketch', name: 'Pencil', icon: '✏️', group: 'art', shader: 'sketch', gradient: 'linear-gradient(135deg,#f8fafc,#64748b)', note: 'Graphite sketch' },
  { id: 'cyber', name: 'Cyberpunk', icon: '👾', group: 'art', shader: 'cyber', gradient: 'linear-gradient(135deg,#22d3ee,#a855f7)', note: 'RGB glitch and scanlines' },
  { id: 'watercolor', name: 'Watercolour', icon: '💧', group: 'art', shader: 'watercolor', gradient: 'linear-gradient(135deg,#bae6fd,#fbcfe8)', note: 'Wet paper wash' },

  { id: 'bw', name: 'Mono', icon: '◐', group: 'color', shader: 'bw', gradient: 'linear-gradient(135deg,#e2e8f0,#334155)', note: 'Clean black and white' },
  { id: 'sepia', name: 'Sepia', icon: '◍', group: 'color', shader: 'sepia', gradient: 'linear-gradient(135deg,#d6b98c,#6b4f2a)', note: 'Warm old-photo tone' },
  { id: 'contrast', name: 'Punch', icon: '◑', group: 'color', shader: 'contrast', gradient: 'linear-gradient(135deg,#f97316,#111827)', note: 'High-contrast grade' },
  { id: 'vignette', name: 'Vignette', icon: '◎', group: 'color', shader: 'vignette', gradient: 'linear-gradient(135deg,#475569,#020617)', note: 'Cinematic edge falloff' },
  { id: 'thermal', name: 'Thermal', icon: '♨', group: 'color', shader: 'thermal', gradient: 'linear-gradient(135deg,#facc15,#ef4444,#3b82f6)', note: 'False-colour heat map' },
  { id: 'colorsplash', name: 'Splash', icon: '✧', group: 'color', shader: 'colorsplash', gradient: 'linear-gradient(135deg,#f43f5e,#94a3b8)', note: 'Keep the reds, mute the rest' },
  { id: 'invert', name: 'Negative', icon: '◒', group: 'color', shader: 'invert', gradient: 'linear-gradient(135deg,#0ea5e9,#f8fafc)', note: 'Inverted negative' },

  { id: 'dream', name: 'Dream', icon: '☁️', group: 'mood', shader: 'dream', gradient: 'linear-gradient(135deg,#c4b5fd,#fbcfe8)', note: 'Soft glow and haze' },
  { id: 'sorbet', name: 'Sorbet', icon: '🍧', group: 'mood', shader: 'sorbet', gradient: 'linear-gradient(135deg,#ffbfd3,#7fd6c8)', note: 'Pastel pink and mint split tone', fresh: true },
  { id: 'lagoon', name: 'Lagoon', icon: '🏝️', group: 'mood', shader: 'lagoon', gradient: 'linear-gradient(135deg,#1fb3c4,#ffb36b)', note: 'Teal shadows, warm skin', fresh: true },
  { id: 'duopop', name: 'Duo Pop', icon: '🎆', group: 'color', shader: 'duopop', gradient: 'linear-gradient(135deg,#2a1470,#ff5c9e,#ffeb9e)', note: 'Two-ink poster duotone', fresh: true },
  { id: 'nightvision', name: 'Night Scope', icon: '🔭', group: 'mood', shader: 'nightvision', gradient: 'linear-gradient(135deg,#0b3d16,#3dff6a)', note: 'Green phosphor with scan lines', fresh: true },
  { id: 'prism', name: 'Prism', icon: '🌈', group: 'art', shader: 'prism', gradient: 'linear-gradient(135deg,#ff6b6b,#ffd93d,#6bcbff,#b06bff)', note: 'Rainbow light leak and split', fresh: true },
  { id: 'noir', name: 'Noir', icon: '🎬', group: 'mood', shader: 'noir', gradient: 'linear-gradient(135deg,#f8fafc,#0f172a)', note: 'Grain, hard light, dark edges' }
];

export const DEFAULT_LOOK = 'none';


export function findLook(id) {
  return LOOKS.find((look) => look.id === id) || LOOKS[0];
}

export function isValidLook(id) {
  return LOOKS.some((look) => look.id === id);
}

export function looksByGroup(group) {
  return LOOKS.filter((look) => look.group === group);
}

export function lookLabel(id, english = true) {
  const look = findLook(id);
  if (english) return look.name;
  return look.name;
}

export function nextLook(id, direction = 1) {
  const index = LOOKS.findIndex((look) => look.id === id);
  const start = index < 0 ? 0 : index;
  return LOOKS[(start + direction + LOOKS.length) % LOOKS.length];
}
