/* I DUE LUMI — Audio procedurale Web Audio API (SFX + colonne sonore per zona) */
let actx = null;
let masterGain = null;
let muted = false;
let ambTimer = null;
let currentSong = null;
let songNote = 0;
let audioPrefsLoaded = false;

const MUTE_KEY = 'pf.dueLumi.muted';
const MASTER_VOLUME = 0.85;

function loadAudioPrefs(){
  if (audioPrefsLoaded) return;
  audioPrefsLoaded = true;
  try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch (e) { muted = false; }
}

function ensureAudio(){
  loadAudioPrefs();
  try {
    if (!actx){
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      actx = new Ctx();
      masterGain = actx.createGain();
      masterGain.gain.value = muted ? 0 : MASTER_VOLUME;
      masterGain.connect(actx.destination);
    }
    if (actx.state === 'suspended') actx.resume().catch(() => {});
  } catch (e) {
    actx = null;
    masterGain = null;
  }
  return actx;
}

function isMuted(){
  loadAudioPrefs();
  return muted;
}

function setMuted(value){
  loadAudioPrefs();
  muted = !!value;
  try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch (e) {}
  if (actx && masterGain){
    try {
      const now = actx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setTargetAtTime(muted ? 0 : MASTER_VOLUME, now, 0.03);
    } catch (e) {
      masterGain.gain.value = muted ? 0 : MASTER_VOLUME;
    }
  }
  if (typeof syncHud === 'function') syncHud();
  if (typeof updateMenu === 'function' && typeof menuOpen !== 'undefined' && menuOpen) updateMenu();
  return muted;
}

function toggleMute(){
  return setMuted(!isMuted());
}

function playTone(freq, dur, type, vol){
  if (isMuted()) return;
  const a = ensureAudio();
  if (!a || !masterGain) return;
  try {
    const now = a.currentTime;
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = type || 'triangle';
    o.frequency.setValueAtTime(freq, now);
    const peak = Math.max(0.0001, vol || 0.05);
    g.gain.setValueAtTime(peak, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    o.connect(g);
    g.connect(masterGain);
    o.start(now);
    o.stop(now + dur + 0.02);
  } catch (e) {}
}

function playNote(freq, dur, vol){
  playTone(freq, dur, 'triangle', vol || 0.03);
}

const SFX = {
  step(a){ playTone(200 + Math.random() * 60, 0.04, 'triangle', 0.02); },
  pick(){ playNote(523, 0.08, 0.04); setTimeout(() => playNote(659, 0.08, 0.04), 60); },
  hit(){ playTone(180, 0.1, 'sawtooth', 0.06); },
  open(){ playNote(330, 0.1, 0.03); setTimeout(() => playNote(440, 0.1, 0.03), 80); },
  switch(){ playNote(440, 0.08, 0.03); setTimeout(() => playNote(660, 0.1, 0.03), 60); },
  boss(){ playTone(110, 0.3, 'sawtooth', 0.05); playTone(138, 0.3, 'sawtooth', 0.04); },
  win(){ playNote(523, 0.15, 0.04); setTimeout(() => playNote(659, 0.15, 0.04), 120); setTimeout(() => playNote(784, 0.25, 0.04), 240); },
  item(){ playNote(587, 0.1, 0.04); setTimeout(() => playNote(880, 0.16, 0.04), 90); },
  stepSoft(a){ playTone(240, 0.05, 'sine', 0.015); }
};

function sfx(name){
  const fn = SFX[name];
  if (fn) fn();
}

/* Colonne sonore procedurali per zona */
const SONGS = {
  hub: { notes: [262, 330, 392, 330], bpm: 3 },
  meadow: { notes: [262, 349, 523, 392, 349, 330], bpm: 3.5 },
  forest: { notes: [196, 233, 262, 196, 174], bpm: 4 },
  coast: { notes: [220, 277, 330, 277, 220], bpm: 4.5 },
  wind: { notes: [196, 262, 220, 196], bpm: 5 },
  finale: { notes: [262, 330, 392, 523, 392, 330], bpm: 3 },
  crisis: { notes: [164, 196, 174, 164, 146], bpm: 3 }
};

function startAmb(song){
  stopAmb();
  const s = SONGS[song];
  currentSong = song || null;
  if (!s) return;
  songNote = 0;
  ambTimer = setInterval(() => {
    const note = s.notes[songNote % s.notes.length];
    playNote(note, 0.3, 0.015);
    songNote++;
  }, s.bpm * 1000);
}

function stopAmb(){
  if (ambTimer){
    clearInterval(ambTimer);
    ambTimer = null;
  }
  currentSong = null;
}

function currentAmb(){ return currentSong; }

const LumiAudio = {
  ensure: ensureAudio,
  playTone,
  playNote,
  sfx,
  startAmb,
  stopAmb,
  currentAmb,
  isMuted,
  setMuted,
  toggleMute,
  SONGS
};
if (typeof window !== 'undefined') window.LumiAudio = LumiAudio;
