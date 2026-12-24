/* All sound is synthesised with WebAudio: original effects and three short original music loops.
   Nothing plays until the first tap (browsers require it); everything pauses when the page is hidden. */
let ctx = null, master = null, sfxBus = null, musicBus = null, noiseBuf = null;
const vol = { sfx: 0.8, music: 0.5 };
let pendingSong = null, musicTimer = 0, musicSong = null, musicStep = 0, nextNoteTime = 0, suspendedByHide = false;

export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.gain.value = vol.sfx; sfxBus.connect(master);
    musicBus = ctx.createGain(); musicBus.gain.value = vol.music * 0.6; musicBus.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { if (ctx.state === 'running') { ctx.suspend(); suspendedByHide = true; } }
      else if (suspendedByHide) { ctx.resume(); suspendedByHide = false; }
    });
  }
  if (ctx.state === 'suspended' && !document.hidden) ctx.resume();
  if (pendingSong) { const s = pendingSong; pendingSong = null; music(s); }
  return true;
}
export const ready = () => !!ctx && ctx.state === 'running';
export function setVolume(kind, v) { vol[kind] = v; if (kind === 'sfx' && sfxBus) sfxBus.gain.value = v; if (kind === 'music' && musicBus) musicBus.gain.value = v * 0.6; }

function env(g, t, a, peak, d, end = 0.0001) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(end, t + a + d); }
function tone(freq, dur, { type = 'sine', peak = 0.3, to = null, at = 0, bus = sfxBus, attack = 0.005 } = {}) {
  if (!ctx) return; const t = ctx.currentTime + at;
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  env(g, t, attack, peak, dur); o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.05);
}
function noise(dur, { peak = 0.3, freq = 1200, q = 1, type = 'bandpass', at = 0, to = null, bus = sfxBus } = {}) {
  if (!ctx) return; const t = ctx.currentTime + at;
  const s = ctx.createBufferSource(); s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
  if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = ctx.createGain(); env(g, t, 0.004, peak, dur);
  s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
}

export const SFX = {
  jab: () => { noise(0.08, { freq: 900, peak: 0.35 }); tone(180, 0.08, { type: 'triangle', to: 90, peak: 0.3 }); },
  heavy: () => { noise(0.18, { freq: 500, peak: 0.45 }); tone(110, 0.22, { type: 'sine', to: 45, peak: 0.6 }); },
  whoosh: () => noise(0.18, { freq: 600, to: 2400, peak: 0.18, q: 2 }),
  block: () => { tone(420, 0.06, { type: 'square', peak: 0.12, to: 300 }); noise(0.05, { freq: 2500, peak: 0.2 }); },
  counter: () => { [880, 1320, 1760].forEach((f, i) => tone(f, 0.25, { type: 'triangle', peak: 0.18, at: i * 0.05 })); },
  ko: () => { tone(1400, 0.7, { type: 'sine', to: 160, peak: 0.25 }); tone(90, 0.3, { type: 'sine', to: 40, peak: 0.6, at: 0.65 }); noise(0.25, { freq: 300, peak: 0.4, at: 0.65 }); },
  bell: () => { [1, 2.76, 5.4].forEach((m, i) => tone(660 * m, 1.2 / (i + 1), { type: 'sine', peak: 0.2 / (i + 1) })); },
  crowd: (k = 1) => noise(1.2, { freq: 1100, q: 0.6, peak: 0.12 * k, to: 700 }),
  tele: (kind) => { const f = { light: 1200, heavy: 260, special: 520, unblockable: 200 }[kind] || 600; tone(f, kind === 'light' ? 0.05 : 0.14, { type: kind === 'light' ? 'square' : 'sawtooth', peak: 0.07 }); if (kind === 'special' || kind === 'unblockable') tone(f * 1.5, 0.12, { type: 'sawtooth', peak: 0.06, at: 0.08 }); },
  crow: () => { tone(500, 0.12, { type: 'sawtooth', to: 900, peak: 0.12 }); tone(900, 0.45, { type: 'sawtooth', to: 620, peak: 0.12, at: 0.12 }); tone(620, 0.25, { type: 'sawtooth', to: 300, peak: 0.08, at: 0.55 }); },
  cluck: () => { tone(700, 0.05, { type: 'square', to: 400, peak: 0.1 }); tone(650, 0.05, { type: 'square', to: 380, peak: 0.08, at: 0.09 }); },
  ui: () => tone(660, 0.05, { type: 'triangle', peak: 0.12 }),
  coin: () => { tone(988, 0.08, { type: 'square', peak: 0.08 }); tone(1319, 0.2, { type: 'square', peak: 0.08, at: 0.08 }); },
  good: () => [523, 659, 784].forEach((f, i) => tone(f, 0.18, { type: 'triangle', peak: 0.15, at: i * 0.07 })),
  bad: () => tone(220, 0.3, { type: 'triangle', to: 150, peak: 0.15 }),
  special: () => { for (let i = 0; i < 6; i++) tone(300 + i * 120, 0.1, { type: 'sawtooth', peak: 0.08, at: i * 0.03 }); },
};
export function play(name, ...args) { if (ctx && ctx.state === 'running') SFX[name]?.(...args); }

/* ---------- music: tiny step sequencer, three original loops ---------- */
const N = (n) => 440 * Math.pow(2, (n - 69) / 12);
// note numbers; 0 = rest. 16 steps per bar.
const SONGS = {
  menu: { bpm: 96, bars: 4, swing: 0.12,
    bass: [45, 0, 0, 45, 0, 0, 52, 0, 50, 0, 0, 50, 0, 0, 48, 0,  41, 0, 0, 41, 0, 0, 48, 0, 43, 0, 0, 43, 0, 47, 0, 0],
    lead: [69, 0, 72, 0, 74, 0, 72, 69, 0, 0, 67, 0, 69, 0, 0, 0,  65, 0, 69, 0, 72, 0, 69, 65, 67, 0, 71, 0, 74, 0, 0, 0],
    drums: 'k...h.s.k.k.h.s.' },
  fight: { bpm: 128, bars: 4, swing: 0,
    bass: [40, 40, 0, 40, 52, 0, 40, 0, 43, 43, 0, 43, 55, 0, 45, 47,  40, 40, 0, 40, 52, 0, 40, 0, 38, 38, 0, 38, 50, 0, 47, 45],
    lead: [64, 0, 67, 0, 69, 0, 71, 0, 72, 0, 71, 69, 67, 0, 0, 0,  64, 0, 67, 0, 69, 0, 67, 64, 62, 0, 64, 0, 0, 0, 59, 0],
    drums: 'k.h.s.h.k.k.s.hh' },
  win: { bpm: 140, bars: 2, swing: 0, once: true,
    bass: [48, 0, 48, 0, 53, 0, 55, 0, 60, 0, 0, 0, 60, 0, 0, 0],
    lead: [72, 76, 79, 0, 77, 0, 79, 0, 84, 0, 0, 0, 84, 0, 0, 0],
    drums: 'k.s.k.s.k.s.ksks' },
};

function scheduleStep(song, step, t) {
  const sixteenth = 60 / song.bpm / 4;
  const len = song.bass.length;
  const i = step % len;
  const b = song.bass[i], l = song.lead[i], d = song.drums[step % song.drums.length];
  const at = t - ctx.currentTime;
  if (b) tone(N(b), sixteenth * 1.6, { type: 'triangle', peak: 0.22, at, bus: musicBus });
  if (l) { tone(N(l), sixteenth * 1.8, { type: 'square', peak: 0.05, at, bus: musicBus }); tone(N(l + 12), sixteenth, { type: 'sine', peak: 0.03, at, bus: musicBus }); }
  if (d === 'k') tone(120, 0.12, { type: 'sine', to: 45, peak: 0.45, at, bus: musicBus });
  if (d === 's') noise(0.1, { freq: 1800, peak: 0.18, at, bus: musicBus });
  if (d === 'h') noise(0.03, { freq: 8000, type: 'highpass', peak: 0.06, at, bus: musicBus });
}

export function music(name) {
  if (!ctx) { pendingSong = name; return; }
  if (musicSong === name) return;
  clearInterval(musicTimer); musicSong = name; musicStep = 0;
  if (!name) return;
  const song = SONGS[name];
  nextNoteTime = ctx.currentTime + 0.08;
  musicTimer = setInterval(() => {
    if (!ctx || ctx.state !== 'running') return;
    const sixteenth = 60 / song.bpm / 4;
    while (nextNoteTime < ctx.currentTime + 0.15) {
      if (song.once && musicStep >= song.bass.length) { clearInterval(musicTimer); musicSong = null; return; }
      const sw = musicStep % 2 ? sixteenth * song.swing : 0;
      scheduleStep(song, musicStep, nextNoteTime + sw);
      nextNoteTime += sixteenth; musicStep++;
    }
  }, 40);
}
