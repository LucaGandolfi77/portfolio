/* Casa Meridiana — multi-button chords for the Quarzo 84 digital watch. */
export const CHORDS = [
  {
    id: 'wormhole',
    buttons: ['BtnMode', 'BtnLight', 'BtnStart', 'BtnReset'],
    windowMs: 700,
    secret: true,
    titleKey: 'chord.wormhole'
  },
  {
    id: 'rainbow',
    buttons: ['BtnLight', 'BtnStart'],
    windowMs: 240,
    titleKey: 'chord.rainbow'
  },
  {
    id: 'pixel-rain',
    buttons: ['BtnMode', 'BtnReset'],
    windowMs: 240,
    titleKey: 'chord.pixel-rain'
  },
  {
    id: 'glitch',
    buttons: ['BtnStart', 'BtnReset'],
    windowMs: 240,
    titleKey: 'chord.glitch'
  }
];

export function chordById(id) {
  return CHORDS.find((c) => c.id === id) || null;
}

export function allChordButtons() {
  return CHORDS.map((c) => c.buttons.slice());
}

export function matchChord(held, times, now) {
  const pressed = Array.from(held).sort();
  for (const chord of CHORDS) {
    const want = chord.buttons.slice().sort();
    if (pressed.length !== want.length) continue;
    if (!pressed.every((id, i) => id === want[i])) continue;
    let earliest = Infinity;
    let latest = -Infinity;
    for (const id of pressed) {
      const t = typeof times.get === 'function' ? times.get(id) : times[id];
      if (t === undefined) return null;
      earliest = Math.min(earliest, t);
      latest = Math.max(latest, t);
    }
    if (latest - earliest > chord.windowMs) continue;
    void now;
    return chord;
  }
  return null;
}

export class ChordDetector {
  constructor() {
    this.held = new Set();
    this.times = new Map();
    this.last = null;
  }

  press(id, now) {
    if (this.held.has(id)) return null;
    this.held.add(id);
    this.times.set(id, now);
    const chord = matchChord(this.held, this.times, now);
    if (chord && this.last !== chord.id) {
      this.last = chord.id;
      return chord;
    }
    return null;
  }

  release(id) {
    this.held.delete(id);
    this.times.delete(id);
    if (!this.held.size) this.last = null;
    else if (this.last) {
      const current = matchChord(this.held, this.times, 0);
      if (!current || current.id !== this.last) this.last = null;
    }
  }

  reset() {
    this.held.clear();
    this.times.clear();
    this.last = null;
  }
}
