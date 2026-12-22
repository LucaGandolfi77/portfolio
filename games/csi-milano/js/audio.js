/* Original music and sound, synthesised in the browser (no files).
   Each case has its own slow theme: electric-piano chords over a walking double bass, with a weather
   bed (fog hum, rain, a quiet sunny room, snow hush). Chord progressions are written here, not taken
   from any existing piece. */
const THEMES = {
  // [root midi, chord intervals] per bar; bpm; bass pattern
  ripa:   { bpm: 64, bars: [[50, [0, 3, 7, 10]], [55, [0, 3, 7, 10]], [48, [0, 4, 7, 11]], [53, [0, 4, 7, 9]]], bed: 'fog' },
  isola:  { bpm: 72, bars: [[45, [0, 3, 7, 10]], [50, [0, 3, 7, 10]], [43, [0, 4, 7, 10]], [48, [0, 4, 7, 11]]], bed: 'rain' },
  studi:  { bpm: 80, bars: [[52, [0, 4, 7, 11]], [57, [0, 4, 7, 9]], [54, [0, 3, 7, 10]], [47, [0, 4, 7, 10]]], bed: 'room' },
  brera:  { bpm: 58, bars: [[48, [0, 3, 7, 10]], [44, [0, 4, 7, 11]], [46, [0, 4, 7, 10]], [43, [0, 3, 7, 10]]], bed: 'snow' },
  title:  { bpm: 60, bars: [[50, [0, 3, 7, 10, 14]], [46, [0, 4, 7, 11]], [43, [0, 3, 7, 10]], [45, [0, 4, 7, 10]]], bed: 'fog' }
};
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

export function createAudio() {
  let ac = null, master, musicBus, sfxBus, bedNode = null, timer = null, theme = null, bar = 0;
  let vol = { music: 0.6, sfx: 0.8 };
  function ensure() {
    if (!ac) {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AC) return false;
      ac = new AC(); master = ac.createGain(); master.gain.value = 0.9; master.connect(ac.destination);
      musicBus = ac.createGain(); musicBus.gain.value = vol.music * 0.5; musicBus.connect(master);
      sfxBus = ac.createGain(); sfxBus.gain.value = vol.sfx * 0.6; sfxBus.connect(master);
    }
    if (ac.state === 'suspended') ac.resume();
    return true;
  }
  function setVolumes(v) {
    vol = { ...vol, ...v };
    if (musicBus) musicBus.gain.setTargetAtTime(vol.music * 0.5, ac.currentTime, 0.1);
    if (sfxBus) sfxBus.gain.setTargetAtTime(vol.sfx * 0.6, ac.currentTime, 0.05);
  }
  function epiano(m, t, dur, gain, bus = musicBus) {
    const o1 = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter();
    o1.type = 'sine'; o2.type = 'triangle'; o1.frequency.value = hz(m); o2.frequency.value = hz(m) * 2.001;
    const g2 = ac.createGain(); g2.gain.value = 0.18;
    f.type = 'lowpass'; f.frequency.value = 1800;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o1.connect(g); o2.connect(g2); g2.connect(g); g.connect(f); f.connect(bus);
    o1.start(t); o2.start(t); o1.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
  }
  function bass(m, t, dur) {
    const o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter();
    o.type = 'triangle'; o.frequency.value = hz(m); f.type = 'lowpass'; f.frequency.value = 400;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.95);
    o.connect(f); f.connect(g); g.connect(musicBus); o.start(t); o.stop(t + dur);
  }
  function noiseBuffer(sec = 2) {
    const b = ac.createBuffer(1, ac.sampleRate * sec, ac.sampleRate), d = b.getChannelData(0);
    let last = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5 + w * 0.02; }
    return b;
  }
  function startBed(kind) {
    stopBed();
    const src = ac.createBufferSource(); src.buffer = noiseBuffer(3); src.loop = true;
    const f = ac.createBiquadFilter(), g = ac.createGain();
    const cfg = { fog: ['lowpass', 220, 0.25], rain: ['bandpass', 1400, 0.5], room: ['lowpass', 500, 0.08], snow: ['lowpass', 160, 0.18] }[kind] || ['lowpass', 300, 0.1];
    f.type = cfg[0]; f.frequency.value = cfg[1]; g.gain.value = cfg[2];
    if (kind === 'rain') { const w = ac.createBufferSource(); w.buffer = noiseBuffer(1); w.loop = true; const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 3000; const gw = ac.createGain(); gw.gain.value = 0.12; w.connect(hp); hp.connect(gw); gw.connect(musicBus); w.start(); bedNode = [src, w]; }
    else bedNode = [src];
    src.connect(f); f.connect(g); g.connect(musicBus); src.start();
  }
  function stopBed() { (bedNode || []).forEach((n) => { try { n.stop(); } catch (e) { /* ignore */ } }); bedNode = null; }
  function scheduleBar() {
    if (!theme || !ac) return;
    const th = THEMES[theme]; const beat = 60 / th.bpm; const t = ac.currentTime + 0.05;
    const [root, iv] = th.bars[bar % th.bars.length];
    // chord: voiced an octave up, arpeggiated softly on beats 1 and 3
    iv.forEach((x, i) => epiano(root + 12 + x, t + i * 0.03, beat * 3.6, 0.06));
    if (bar % 2 === 1) epiano(root + 24 + iv[(bar >> 1) % iv.length], t + beat * 2.5, beat * 1.4, 0.05);
    // walking bass: root, fifth, approach note
    const walk = [0, 7, 5, iv[1] === 3 ? 10 : 11];
    walk.forEach((x, i) => bass(root - 12 + x, t + i * beat, beat * 0.9));
    bar++;
    timer = setTimeout(scheduleBar, beat * 4 * 1000 - 30);
  }
  function music(name) {
    if (!ensure()) return;
    if (theme === name) return;
    stopMusic(); theme = name; bar = 0;
    if (!THEMES[name]) return;
    startBed(THEMES[name].bed); scheduleBar();
  }
  function stopMusic() { clearTimeout(timer); timer = null; theme = null; stopBed(); }
  function sfx(kind) {
    if (!ensure()) return;
    const t = ac.currentTime;
    const blip = (f0, f1, dur, type = 'sine', g0 = 0.3, delay = 0) => {
      const o = ac.createOscillator(), g = ac.createGain(); o.type = type;
      o.frequency.setValueAtTime(f0, t + delay); o.frequency.exponentialRampToValueAtTime(f1, t + delay + dur);
      g.gain.setValueAtTime(g0, t + delay); g.gain.exponentialRampToValueAtTime(0.0001, t + delay + dur);
      o.connect(g); g.connect(sfxBus); o.start(t + delay); o.stop(t + delay + dur + 0.02);
    };
    const hiss = (dur, freq, g0 = 0.2) => {
      const s = ac.createBufferSource(); s.buffer = noiseBuffer(dur + 0.1); const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
      const g = ac.createGain(); g.gain.setValueAtTime(g0, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(f); f.connect(g); g.connect(sfxBus); s.start(t); s.stop(t + dur);
    };
    switch (kind) {
      case 'tap': blip(900, 700, 0.05, 'sine', 0.12); break;
      case 'bag': hiss(0.25, 2500, 0.25); blip(500, 380, 0.12, 'triangle', 0.15, 0.08); break;
      case 'fact': epiano(76, t, 0.6, 0.12, sfxBus); epiano(83, t + 0.09, 0.8, 0.1, sfxBus); break;
      case 'wrong': blip(220, 160, 0.3, 'square', 0.08); break;
      case 'break': epiano(62, t, 0.5, 0.14, sfxBus); epiano(65, t + 0.12, 0.5, 0.12, sfxBus); epiano(69, t + 0.24, 0.9, 0.12, sfxBus); break;
      case 'brush': hiss(0.12, 4000, 0.05); break;
      case 'solved': [0, 4, 7, 11, 14].forEach((x, i) => epiano(62 + x, t + i * 0.12, 1.6, 0.11, sfxBus)); break;
      case 'archived': [0, 3, 6].forEach((x, i) => epiano(50 + x, t + i * 0.2, 1.4, 0.12, sfxBus)); break;
      case 'page': hiss(0.18, 1800, 0.12); break;
      default: break;
    }
  }
  return { ensure, music, stopMusic, sfx, setVolumes, get theme() { return theme; } };
}
