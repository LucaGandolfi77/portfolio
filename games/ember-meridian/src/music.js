/**
 * The score, written for this game and played live with WebAudio: one theme for flying,
 * one for fights, one for bosses. Themes are plain data on a 16-step bar; `notesAt` is pure,
 * so the composition can be tested without a sound card.
 */
import { ALIENS } from './data.js';

const HOLD = 5; // seconds a fight lingers in the music after the last shot
const LOOKAHEAD = 0.3;
/** Every company's space has its own key. */
const KEYS = { mmo: -2, eic: 3, vru: 0 };

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

/** Chords are semitones above A; patterns are 16 steps, `.` is silence. */
export const THEMES = {
  explore: {
    bpm: 76, root: 45, // A2
    chords: [[0, 3, 7, 14], [-4, 0, 3, 7], [3, 7, 10, 14], [-2, 2, 5, 12], [0, 3, 7, 10], [5, 8, 12, 15], [-4, 0, 7, 10], [-5, 0, 2, 7]],
    bells: ['0...2...1...3...', '..1...3...2.....', '0.....2...3...1.', '....3...2...0...'],
    lead: { 4: [[0, 24, 6], [8, 26, 4], [12, 27, 4]], 5: [[0, 24, 10]], 6: [[0, 22, 6], [8, 19, 6]], 7: [[0, 21, 12]] },
  },
  combat: {
    bpm: 128, root: 45,
    chords: [[0, 3, 7], [0, 3, 7], [-4, 0, 3], [-2, 2, 5], [0, 3, 7], [5, 8, 12], [-4, 0, 3], [-5, -1, 2]],
    bass: '0.00.0.70.00.3.0', arp: '0.1.2.1.0.2.1.2.',
    kick: 'x.....x.x....x..', snare: '....x.......x..x', hat: 'x.xxx.x.x.xxx.x.',
    lead: { 2: [[0, 19, 3], [4, 20, 3], [8, 19, 6]], 3: [[0, 17, 3], [4, 14, 8]], 6: [[0, 24, 3], [4, 22, 3], [8, 20, 6]], 7: [[0, 19, 4], [6, 23, 8]] },
  },
  boss: {
    bpm: 146, root: 40, // E2
    chords: [[0, 3, 7], [1, 5, 8], [0, 3, 7], [-2, 1, 6], [0, 3, 7], [1, 5, 8], [5, 8, 12], [6, 10, 13]],
    bass: '00.00.00.0.01.3.', arp: '0120120120120121',
    kick: 'x..x..x.x..x..xx', snare: '....x..x....x...', hat: '..x...x...x...x.', tom: 'x..x..x...x.x.xx',
    lead: { 0: [[0, 19, 8]], 1: [[0, 20, 8], [10, 17, 5]], 4: [[0, 24, 6], [8, 25, 6]], 5: [[0, 20, 12]], 6: [[0, 24, 4], [6, 27, 4], [12, 29, 4]], 7: [[0, 30, 14]] },
  },
};

/** Everything that sounds on one step of one bar: [voice, midi, seconds, level]. */
export function notesAt(name, bar, step, key = 0) {
  const th = THEMES[name];
  const sec = 60 / th.bpm / 4;
  const chord = th.chords[bar % th.chords.length];
  const root = th.root + key;
  const out = [];
  const at = (pattern) => pattern && pattern[step] !== '.' && pattern[step];
  if (step === 0) {
    const long = sec * 16 * (name === 'explore' ? 1.15 : 1);
    for (const n of chord) out.push(['pad', root + 12 + n, long, name === 'explore' ? 0.11 : name === 'boss' ? 0.09 : 0.06]);
    if (name === 'explore') out.push(['sub', root - 12 + chord[0], long, 0.3]);
  }
  if (name === 'explore') {
    const b = at(th.bells[bar % th.bells.length]);
    if (b) out.push(['bell', root + 24 + chord[+b], 2.2, 0.1]);
  } else {
    const b = at(th.bass);
    if (b) out.push(['bass', root - (name === 'boss' ? 0 : 12) + (chord[0] + +b), sec * 1.7, 0.26]);
    const a = at(th.arp);
    if (a) out.push(['pluck', root + 24 + chord[+a], sec * 1.6, bar % 8 >= 4 ? 0.07 : 0.045]);
    if (at(th.kick)) out.push(['kick', 0, 0.2, 0.55]);
    if (at(th.snare)) out.push(['snare', 0, 0.16, 0.2]);
    if (at(th.hat)) out.push(['hat', 0, 0.04, 0.06]);
    if (at(th.tom)) out.push(['tom', step % 4 === 0 ? 45 : 41, 0.26, 0.3]);
    if (step === 0 && bar % 8 === 0) out.push(['crash', 0, 1.6, 0.12]);
  }
  // The tune rests every other time round, so it does not wear out
  if (bar % 16 < 8 || name === 'boss') for (const [s, n, len] of th.lead[bar % 8] || []) if (s === step) out.push(['lead', root + 12 + n - 12, sec * len, 0.12]);
  return out;
}

/** Which theme fits right now. Fights far away between other pilots do not count. */
export function musicState(s) {
  const p = s.player;
  const near = (u, r) => Math.hypot(u.x - p.x, u.y - p.y) < r;
  if (!p.alive) return 'explore';
  if ((s.dreadnought?.alive && near(s.dreadnought, 900)) || (s.leviathan?.alive && near(s.leviathan, 900))
    || s.aliens.some((a) => ALIENS[a.typeId]?.isBoss && a.mode === 'fight' && near(a, 1000))) return 'boss';
  if (s.event?.type === 'jackpot' || (s.autoFire && s.targetId) || p.inCombatTimer > 0
    || s.aliens.some((a) => a.mode === 'fight' && near(a, 620))) return 'combat';
  return 'explore';
}

export class Score {
  constructor(ctx, dest) {
    this.ctx = ctx;
    this.theme = null;
    this.wanted = 'explore';
    this.key = 0;
    this.next = 0;
    this.step = 0;
    this.bar = 0;
    this.quietAt = 0;
    const c = ctx.createDynamicsCompressor();
    c.threshold.value = -20;
    c.ratio.value = 3;
    c.connect(dest);
    this.bus = ctx.createGain();
    this.bus.connect(c);
    // A soft echo gives the bells and the lead some room
    const delay = ctx.createDelay(1);
    delay.delayTime.value = 0.42;
    const back = ctx.createGain();
    back.gain.value = 0.36;
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 1900;
    this.echo = ctx.createGain();
    this.echo.gain.value = 0.4;
    this.echo.connect(delay);
    delay.connect(tone);
    tone.connect(back);
    back.connect(delay);
    tone.connect(this.bus);
    const len = ctx.sampleRate;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    let seed = 7;
    for (let i = 0; i < len; i++) { seed = (seed * 16807) % 2147483647; d[i] = seed / 1073741823.5 - 1; }
  }

  /** Asks for a theme. Threats enter on the next beat, calm waits for the fight to be really over. */
  want(name, faction = 'vru') {
    this.key = KEYS[faction] ?? 0;
    const now = this.ctx.currentTime;
    const rank = { explore: 0, combat: 1, boss: 2 };
    if (rank[name] >= rank[this.wanted]) { this.wanted = name; this.quietAt = now + HOLD; }
    else if (now > this.quietAt) { this.wanted = name; this.quietAt = now + HOLD; }
  }

  /** Books notes a moment ahead of the audio clock. After a pause it starts afresh instead of catching up. */
  schedule(until = this.ctx.currentTime + LOOKAHEAD) {
    const now = this.ctx.currentTime;
    if (!this.theme || this.next < now - 0.1) {
      this.next = now + 0.06;
      if (this.theme) { this.step = 0; }
    }
    while (this.next < until) {
      if (this.theme !== this.wanted && this.step % 4 === 0) this._enter(this.wanted, this.next);
      const th = THEMES[this.theme];
      for (const n of notesAt(this.theme, this.bar, this.step, this.key)) this._play(n, this.next);
      this.next += 60 / th.bpm / 4;
      this.step += 1;
      if (this.step === 16) { this.step = 0; this.bar += 1; }
    }
  }

  _enter(name, t) {
    // Each theme has its own fader, so long pads of the old one fade under the new one
    const old = this.fader;
    if (old) {
      old.gain.cancelScheduledValues(t);
      old.gain.setValueAtTime(1, t);
      old.gain.linearRampToValueAtTime(0, t + (name === 'explore' ? 2.6 : 0.7));
    }
    this.fader = this.ctx.createGain();
    this.fader.gain.setValueAtTime(name === 'explore' && old ? 0.001 : 1, t);
    if (name === 'explore' && old) this.fader.gain.linearRampToValueAtTime(1, t + 2.6);
    this.fader.connect(this.bus);
    this.theme = name;
    this.step = 0;
    this.bar = 0;
  }

  _env(t, dur, level, attack) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(level, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0008, t + Math.max(attack + 0.02, dur));
    g.connect(this.fader);
    return g;
  }

  _osc(type, freq, t, dur, out, detune = 0) {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.detune.value = detune;
    o.connect(out);
    o.start(t);
    o.stop(t + dur + 0.05);
    return o;
  }

  _filter(type, f, out, q = 0.7) {
    const b = this.ctx.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    b.connect(out);
    return b;
  }

  _hiss(t, dur, level, type, f) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.connect(this._filter(type, f, this._env(t, dur, level, 0.002)));
    src.start(t, (t * 7.3) % 0.5);
    src.stop(t + dur + 0.03);
  }

  _play([voice, midi, dur, level], t) {
    const f = hz(midi);
    if (voice === 'pad') {
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(level, t + dur * 0.3);
      g.gain.linearRampToValueAtTime(0.0001, t + dur);
      g.connect(this.fader);
      const lp = this._filter('lowpass', this.theme === 'explore' ? 620 : 900, g);
      lp.frequency.setValueAtTime(420, t);
      lp.frequency.linearRampToValueAtTime(this.theme === 'explore' ? 980 : 1300, t + dur * 0.55);
      this._osc('sawtooth', f, t, dur, lp, -7);
      this._osc('sawtooth', f, t, dur, lp, 7);
    } else if (voice === 'sub') this._osc('sine', f, t, dur, this._env(t, dur, level, 0.4));
    else if (voice === 'bell') {
      const g = this._env(t, dur, level, 0.006);
      g.connect(this.echo);
      this._osc('sine', f, t, dur, g);
      this._osc('sine', f * 2.76, t, dur * 0.4, this._env(t, dur * 0.35, level * 0.3, 0.004));
    } else if (voice === 'bass') {
      const lp = this._filter('lowpass', 240, this._env(t, dur, level, 0.006), 5);
      lp.frequency.setValueAtTime(880, t);
      lp.frequency.exponentialRampToValueAtTime(190, t + dur);
      this._osc('sawtooth', f, t, dur, lp);
      this._osc('square', f / 2, t, dur, lp);
    } else if (voice === 'pluck') this._osc('square', f, t, dur, this._filter('lowpass', 1700, this._env(t, dur, level, 0.003)));
    else if (voice === 'lead') {
      const g = this._env(t, dur, level, this.theme === 'explore' ? 0.12 : 0.03);
      g.connect(this.echo);
      const lp = this._filter('lowpass', this.theme === 'explore' ? 1200 : 1900, g, 1.5);
      this._osc(this.theme === 'explore' ? 'triangle' : 'sawtooth', f, t, dur, lp, 4);
      this._osc(this.theme === 'explore' ? 'triangle' : 'sawtooth', f, t, dur, lp, -5);
    } else if (voice === 'kick') this._osc('sine', 130, t, dur, this._env(t, dur, level, 0.003)).frequency.exponentialRampToValueAtTime(42, t + 0.11);
    else if (voice === 'tom') this._osc('sine', f * 1.6, t, dur, this._env(t, dur, level, 0.003)).frequency.exponentialRampToValueAtTime(f * 0.8, t + 0.2);
    else if (voice === 'snare') {
      this._hiss(t, dur, level, 'bandpass', 1900);
      this._osc('triangle', 190, t, 0.09, this._env(t, 0.09, level * 0.7, 0.002));
    } else if (voice === 'hat') this._hiss(t, dur, level, 'highpass', 7500);
    else if (voice === 'crash') this._hiss(t, dur, level, 'highpass', 3800);
  }
}
