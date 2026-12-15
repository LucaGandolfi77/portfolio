/**
 * models.js — original DUMB//PHONE handset models (pure, testable in Node).
 *
 * Each model declares its own shell family, input layout and keyboard
 * mapping. The renderer and the keyboard dispatcher read this registry, so a
 * model switch only changes data attributes and CSS, not the phone logic.
 */

export const MODELS = [
  {
    id: 'brick',
    name: 'Brick Classic',
    form: 'brick',
    nav: 'dpad',
    keys: 'keypad',
    home: 'classic',
    side: false,
    trackpad: false,
    menuRow: false,
    tagline: 'Full 12-key pad, D-pad and two soft keys.',
    jingle: [660, 880, 660]
  },
  {
    id: 'slide',
    name: 'Slide Side',
    form: 'slider',
    nav: 'dpad',
    keys: 'keypad',
    home: 'classic',
    side: true,
    trackpad: false,
    menuRow: false,
    tagline: 'Keypad slides under the screen. A side rocker is Back.',
    jingle: [392, 523, 659]
  },
  {
    id: 'clam',
    name: 'Clam Slim',
    form: 'flip',
    nav: 'dpad',
    keys: 'keypad',
    home: 'classic',
    side: false,
    trackpad: false,
    menuRow: false,
    tagline: 'Slim clamshell with a small outer display. Open to answer.',
    jingle: [523, 659, 784]
  },
  {
    id: 'joy',
    name: 'Joy Mini',
    form: 'brick',
    nav: 'joystick',
    keys: 'keypad',
    home: 'classic',
    side: false,
    trackpad: false,
    menuRow: false,
    tagline: 'Compact body with a round joystick cap in the middle.',
    jingle: [587, 740, 880]
  },
  {
    id: 'keys',
    name: 'Keys Pro',
    form: 'brick',
    nav: 'dpad',
    keys: 'qwerty',
    home: 'inbox',
    side: false,
    trackpad: true,
    menuRow: true,
    tagline: 'Wide body, full QWERTY, trackpad and a menu row. Business inbox.',
    jingle: [440, 554, 659]
  }
];

/** Physical rows of the QWERTY layout. Each cell is the key label/char. */
export const QWERTY_ROWS = [
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'DEL'],
  ['SHIFT', 'z', 'x', 'c', 'v', 'b', 'n', 'm', '.', 'ENTER'],
  ['*', 'SPACE', '#', ',', '?']
];

/** Screens where typed characters go into a text field. */
export const TEXT_SCREENS = ['compose', 'noteEdit', 'calCompose'];

const NAV_KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };

export function findModel(id) {
  return MODELS.find((model) => model.id === id) || MODELS[0];
}

/** Number of pre-rendered turntable frames per handset (one full turn). */
export const TURN_FRAMES = 12;

/** Path of one turntable frame for a handset; the turn index wraps around. */
export function modelFrame(modelId, turn = 0) {
  const model = findModel(modelId);
  const n = ((Math.round(turn) % TURN_FRAMES) + TURN_FRAMES) % TURN_FRAMES;
  return `models3d/frames/${model.id}-${String(n).padStart(2, '0')}.png`;
}

/** Model that best matches a legacy form (used when migrating old saves). */
export function modelForForm(form) {
  if (form === 'flip') return 'clam';
  if (form === 'slider') return 'slide';
  return 'brick';
}

export function isTextScreen(screen) {
  return TEXT_SCREENS.includes(screen);
}

/**
 * The full set of controls a model exposes. Every model must include the base
 * set, so no app is unreachable on any handset (checked by tests).
 */
export function modelControls(model) {
  const m = typeof model === 'string' ? findModel(model) : model;
  const controls = [
    'softLeft', 'softRight', 'center', 'up', 'down', 'left', 'right',
    'call', 'end', 'star', 'hash'
  ];
  for (let digit = 0; digit <= 9; digit += 1) controls.push('digit:' + digit);
  if (m.form !== 'brick') controls.push('shell');
  if (m.side) controls.push('side:back');
  if (m.trackpad) controls.push('trackpad');
  if (m.menuRow) controls.push('menu', 'home');
  if (m.keys === 'qwerty') controls.push('qwerty');
  return controls;
}

/** The base set every model must cover. */
export const REQUIRED_CONTROLS = modelControls('brick').filter((control) => control !== 'shell');

/**
 * Map a keyboard key to an action for the given model.
 * Returns null when the key does nothing on that model and screen.
 * `textScreen` is true on SMS, note and event composers.
 */
export function keyboardAction(modelId, key, textScreen = false) {
  if (NAV_KEYS[key]) return NAV_KEYS[key];
  if (key === 'Enter') return 'center';
  if (key === 'Escape') return 'back';
  if (key === 'Backspace') return 'softRight';
  const model = findModel(modelId);
  const qwerty = model.keys === 'qwerty';
  if (textScreen && qwerty) {
    if (key.length === 1) return 'text:' + key;
    return null;
  }
  if (key === 'f') return 'shell';
  if (key === 'c') return 'call';
  if (key === 'x') return 'end';
  if (key === 'm' && model.menuRow) return 'menu';
  if (/^[0-9]$/.test(key)) return 'digit:' + key;
  if (key === '*') return 'star';
  if (key === '#') return 'hash';
  return null;
}

/**
 * On-screen QWERTY key → the key value it sends (before dispatch).
 * Returns null for keys that are not characters.
 */
export function qwertyKeyValue(label, shift = false) {
  if (label === 'DEL') return 'Backspace';
  if (label === 'ENTER') return 'Enter';
  if (label === 'SPACE') return ' ';
  if (label === 'SHIFT') return null;
  if (label.length !== 1) return null;
  return shift ? label.toUpperCase() : label;
}
