/**
 * lenses.js — MIRA's effect registry. Every effect lives here: face lenses,
 * 3D props, scenes, hand effects, colour filters and stickers. Exactly one
 * effect is active at a time; the carousel, the browser and the tests are
 * generated from this list.
 */

import { LOOKS } from './looks.js';

export const CATEGORIES = [
  { id: 'basic', label: 'BASIC', emoji: '✖️' },
  { id: 'props3d', label: '3D', emoji: '🧊' },
  { id: 'faces', label: 'EXPRESSIONS', emoji: '😆' },
  { id: 'comic', label: 'COMIC', emoji: '🤪' },
  { id: 'scenes', label: 'SCENES', emoji: '🪐' },
  { id: 'filters', label: 'FILTERS', emoji: '🎨' },
  { id: 'stickers', label: 'STICKERS', emoji: '👑' },
  { id: 'classic', label: 'CLASSICS', emoji: '🎈' },
  { id: 'animals', label: 'ANIMALS', emoji: '🐾' },
  { id: 'monsters', label: 'MONSTERS', emoji: '👽' },
  { id: 'psychedelic', label: 'PSYCHEDELIC', emoji: '🌀' },
  { id: 'reactive', label: 'REACTIVE', emoji: '✨' },
  { id: 'hands', label: 'HANDS', emoji: '✋' },
  { id: 'retro', label: 'RETRO', emoji: '📼' },
  { id: 'play', label: 'PLAY', emoji: '🎮' }
];

export const LENSES = [
  { id: 'none', name: 'No effect', emoji: '○', category: 'basic', kind: 'none' },

  { id: 'partycone', name: 'Party Cone', emoji: '🥳', category: 'props3d', kind: 'prop3d', fresh: true, thumb: 'assets/thumbs/partyCone.png', params: { prop: 'partyCone' }, hint: 'Tilt your head — the hat follows' },
  { id: 'hexshades', name: 'Hex Shades', emoji: '🕶️', category: 'props3d', kind: 'prop3d', fresh: true, thumb: 'assets/thumbs/popShades.png', params: { prop: 'popShades' }, hint: 'Turn your head to see the 3D frame' },
  { id: 'helmet', name: 'Space Helmet', emoji: '🧑‍🚀', category: 'props3d', kind: 'prop3d', fresh: true, thumb: 'assets/thumbs/astroHelmet.png', params: { prop: 'astroHelmet' }, hint: 'Ground control is listening' },
  { id: 'quack', name: 'Quack Bill', emoji: '🦆', category: 'props3d', kind: 'prop3d', fresh: true, thumb: 'assets/thumbs/quackBill.png', params: { prop: 'quackBill' }, hint: 'Open your mouth to quack' },
  { id: 'gems', name: 'Gem Orbit', emoji: '💎', category: 'props3d', kind: 'prop3d', fresh: true, thumb: 'assets/thumbs/orbitGems.png', params: { prop: 'orbitGems' }, hint: 'Gems circle behind your head' },

  { id: 'bloom', name: 'Smile Bloom', emoji: '🌸', category: 'faces', kind: 'fun', fresh: true, params: { fun: 'bloom' }, hint: 'Smile to make flowers' },
  { id: 'bubble', name: 'Bubble Pop', emoji: '🫧', category: 'faces', kind: 'fun', fresh: true, params: { fun: 'bubble' }, hint: 'Keep your mouth open to blow' },
  { id: 'wink', name: 'Wink Hearts', emoji: '😉', category: 'faces', kind: 'fun', fresh: true, params: { fun: 'wink' }, hint: 'Wink to send a heart' },
  { id: 'storm', name: 'Brainstorm', emoji: '⛈️', category: 'faces', kind: 'fun', fresh: true, params: { fun: 'storm' }, hint: 'Raise your eyebrows for thunder' },
  { id: 'snow', name: 'Snow Cap', emoji: '❄️', category: 'faces', kind: 'fun', fresh: true, params: { fun: 'snow' }, hint: 'Shake your head to clear the snow' },

  { id: 'bobble', name: 'Bobblehead', emoji: '🎎', category: 'comic', kind: 'fun', fresh: true, params: { fun: 'bobble' }, hint: 'Nod and tilt to wobble' },
  { id: 'nose', name: 'Long Nose', emoji: '👃', category: 'comic', kind: 'fun', fresh: true, params: { fun: 'nose' }, hint: 'Open your mouth to boing' },
  { id: 'jelly', name: 'Jelly Face', emoji: '🍮', category: 'comic', kind: 'fun', fresh: true, params: { fun: 'jelly' }, hint: 'Move fast to jiggle' },

  { id: 'space', name: 'Space Trip', emoji: '🪐', category: 'scenes', kind: 'portrait', tracking: 'portrait', fresh: true, params: { portrait: 'space' }, hint: 'Background swapped on this device' },
  { id: 'comicpop', name: 'Comic Pop', emoji: '💥', category: 'scenes', kind: 'portrait', tracking: 'portrait', fresh: true, params: { portrait: 'comic' }, hint: 'You are the cover star' },
  { id: 'echo', name: 'Ghost Echo', emoji: '👻', category: 'scenes', kind: 'portrait', tracking: 'portrait', fresh: true, params: { portrait: 'echo' }, hint: 'Move around to leave echoes' },

  { id: 'giant', name: 'Giant eyes', emoji: '👁️', category: 'classic', kind: 'warp', params: { eyes: 2.1 } },
  { id: 'stretch', name: 'Funhouse', emoji: '↔️', category: 'classic', kind: 'warp', params: { stretchX: 1.42 } },
  { id: 'emoji', name: 'Emoji swap', emoji: '😳', category: 'classic', kind: 'overlay' },
  { id: 'fish', name: 'Fish-eye', emoji: '🔮', category: 'classic', kind: 'warp', params: { fish: 1.15 } },
  { id: 'squash', name: 'Squash', emoji: '🫠', category: 'classic', kind: 'warp', params: { squash: true } },
  { id: 'cartoon', name: 'Cartoon', emoji: '🎨', category: 'classic', kind: 'overlay', params: { filter: 'saturate(1.35) contrast(1.18) brightness(1.02)' } },
  { id: 'swirl', name: 'Swirl', emoji: '🌀', category: 'classic', kind: 'warp', params: { swirl: 1.9 } },
  { id: 'chroma', name: 'Chromatic', emoji: '🌈', category: 'classic', kind: 'warp', params: { chroma: 0.025 } },
  { id: 'pixel', name: 'Pixelate', emoji: '🧊', category: 'classic', kind: 'warp', params: { pixel: 9 } },
  { id: 'neon', name: 'Neon', emoji: '⚡', category: 'classic', kind: 'warp', params: { filter: 'invert(1) saturate(1.9) hue-rotate(180deg) contrast(1.25)' } },

  { id: 'dog', name: 'Doggo', emoji: '🐶', category: 'animals', kind: 'overlay', params: { animal: 'dog' } },
  { id: 'cat', name: 'Kitty', emoji: '🐱', category: 'animals', kind: 'overlay', params: { animal: 'cat' } },
  { id: 'bunny', name: 'Bunny', emoji: '🐰', category: 'animals', kind: 'overlay', params: { animal: 'bunny' } },
  { id: 'frog', name: 'Frog', emoji: '🐸', category: 'animals', kind: 'overlay', params: { animal: 'frog' } },

  { id: 'alien', name: 'Alien', emoji: '👽', category: 'monsters', kind: 'overlay', params: { creature: 'alien', filter: 'hue-rotate(75deg) saturate(1.5) brightness(.92)' } },
  { id: 'zombie', name: 'Zombie', emoji: '🧟', category: 'monsters', kind: 'overlay', params: { creature: 'zombie', filter: 'sepia(.6) hue-rotate(55deg) saturate(1.6) contrast(1.15)' } },
  { id: 'robot', name: 'Robot', emoji: '🤖', category: 'monsters', kind: 'overlay', params: { creature: 'robot', filter: 'grayscale(.85) contrast(1.3) brightness(1.05)' } },
  { id: 'xray', name: 'X-ray', emoji: '💀', category: 'monsters', kind: 'warp', params: { xray: true, filter: 'grayscale(1) invert(1) contrast(1.6)' } },

  { id: 'kaleido', name: 'Kaleidoscope', emoji: '🪞', category: 'psychedelic', kind: 'warp', params: { kaleido: 6 } },
  { id: 'glitch', name: 'Glitch TV', emoji: '📺', category: 'psychedelic', kind: 'warp', params: { glitch: true, chroma: 0.035 } },
  { id: 'melting', name: 'Melting', emoji: '🫠', category: 'psychedelic', kind: 'warp', params: { melt: true } },
  { id: 'triple', name: 'Triple face', emoji: '👥', category: 'psychedelic', kind: 'warp', params: { triple: true } },

  { id: 'confetti', name: 'Confetti', emoji: '🎉', category: 'reactive', kind: 'reaction', params: { reaction: 'confetti' } },
  { id: 'sparkles', name: 'Sparkles', emoji: '✨', category: 'reactive', kind: 'reaction', params: { reaction: 'sparkles' } },
  { id: 'rainbow', name: 'Rainbow tilt', emoji: '🌈', category: 'reactive', kind: 'reaction', params: { reaction: 'rainbow' } },
  { id: 'fire', name: 'Fire mouth', emoji: '🔥', category: 'reactive', kind: 'reaction', params: { reaction: 'fire' } },

  { id: 'airdraw', name: 'Air Draw', emoji: '✍️', category: 'hands', kind: 'hands', tracking: 'hands', params: { hand: 'airdraw' } },
  { id: 'nails', name: 'Nail Art', emoji: '💅', category: 'hands', kind: 'hands', tracking: 'hands', params: { hand: 'nails' } },
  { id: 'puppet', name: 'Puppet', emoji: '🎭', category: 'hands', kind: 'hands', tracking: 'hands', params: { hand: 'puppet' } },

  { id: 'aura', name: 'Aura', emoji: '✨', category: 'scenes', kind: 'portrait', tracking: 'portrait', params: { portrait: 'aura' } },
  { id: 'softfocus', name: 'Soft focus', emoji: '🌫️', category: 'scenes', kind: 'portrait', tracking: 'portrait', params: { portrait: 'blur' } },

  { id: 'crt', name: 'CRT / VHS', emoji: '📼', category: 'retro', kind: 'warp', params: { crt: true, filter: 'saturate(1.25) contrast(1.1)' } },
  { id: 'polaroid', name: 'Polaroid', emoji: '🧾', category: 'retro', kind: 'warp', params: { polaroid: true, filter: 'sepia(.35) contrast(.9) brightness(1.08) saturate(.7)' } },
  { id: 'bit8', name: '8-bit', emoji: '👾', category: 'retro', kind: 'warp', params: { bit8: true, pixel: 16, filter: 'saturate(1.5) contrast(1.15)' } },

  { id: 'scan', name: 'Style Scan', emoji: '🔬', category: 'play', kind: 'mode', mode: 'scan', hint: 'Live face telemetry and palette' },
  { id: 'snack', name: 'Snack Attack', emoji: '🍎', category: 'play', kind: 'mode', mode: 'play', hint: 'Catch falling fruit with your mouth' }
];

export const STICKERS = [
  { id: 'glasses', emoji: '👓', name: 'Glasses' },
  { id: 'crown', emoji: '👑', name: 'Crown' },
  { id: 'moustache', emoji: '🥸', name: 'Moustache' },
  { id: 'hat', emoji: '🎩', name: 'Top hat' },
  { id: 'blush', emoji: '😊', name: 'Blush' },
  { id: 'beard', emoji: '🧔', name: 'Beard' },
  { id: 'halo', emoji: '😇', name: 'Halo' },
  { id: 'bone', emoji: '🦴', name: 'Bone' },
  { id: 'paws', emoji: '🐾', name: 'Paws' },
  { id: 'tears', emoji: '💧', name: 'Tears' },
  { id: 'shades3d', emoji: '🥽', name: '3D shades' },
  { id: 'bow', emoji: '🎀', name: 'Bow' },
  { id: 'bolt', emoji: '⚡', name: 'Lightning' },
  { id: 'cherries', emoji: '🍒', name: 'Cherries' },
  { id: 'flowers', emoji: '🌸', name: 'Flowers' }
];

/** Colour filters, one effect each (the "Original" look is "No effect"). */
const FILTER_LENSES = LOOKS.filter((look) => look.id !== 'none').map((look) => ({
  id: look.id,
  name: look.name,
  emoji: look.icon,
  category: 'filters',
  kind: 'filter',
  fresh: !!look.fresh,
  gradient: look.gradient,
  hint: look.note,
  params: { look: look.id }
}));

/** Face stickers, one effect each; they follow the face and can be dragged. */
const STICKER_LENSES = STICKERS.map((sticker) => ({
  id: sticker.id,
  name: sticker.name,
  emoji: sticker.emoji,
  category: 'stickers',
  kind: 'sticker',
  hint: 'Drag the sticker to move it',
  params: { sticker: sticker.id }
}));

LENSES.push(...FILTER_LENSES, ...STICKER_LENSES);

/** Offset normalizzato rispetto al volto, limitato per evitare sticker fuori schermo. */
export function clampOffset(dx, dy) {
  return { dx: Math.max(-0.6, Math.min(0.6, Number(dx) || 0)), dy: Math.max(-0.6, Math.min(0.6, Number(dy) || 0)) };
}

export function findLens(id) {
  return LENSES.find((lens) => lens.id === id) || LENSES[0];
}

/** The colour-filter look an effect runs ('none' unless it is a filter). */
export function lookOf(lens) {
  return lens && lens.kind === 'filter' ? lens.params.look : 'none';
}

/** Carousel order: category order, then registry order. */
export function carouselLenses() {
  const order = CATEGORIES.map((category) => category.id);
  return LENSES.slice().sort((a, b) => order.indexOf(a.category) - order.indexOf(b.category));
}

/** The tracking an effect (or the hand-game mode) runs: face, hands, portrait or none. */
export function trackingFor(lens, { handGame = false } = {}) {
  if (handGame) return 'hands';
  if (!lens || lens.kind === 'none' || lens.kind === 'filter') return 'none';
  if (lens.tracking === 'hands') return 'hands';
  if (lens.tracking === 'portrait') return 'portrait';
  return 'face';
}

/**
 * The model packs an effect needs. Effects that share a pack share one
 * download and one detector instance (see js/models.js).
 */
export function packsFor(lens, options = {}) {
  const tracking = trackingFor(lens, options);
  const packs = [];
  if (tracking === 'face') packs.push('face');
  if (tracking === 'hands') packs.push('hands');
  if (tracking === 'portrait') packs.push('segment');
  if (!options.handGame && lens && lens.kind === 'prop3d') packs.push('props');
  return packs;
}

export function lensesFor(category) {
  return LENSES.filter((lens) => lens.category === category);
}

export function findSticker(id) {
  return STICKERS.find((sticker) => sticker.id === id) || null;
}
