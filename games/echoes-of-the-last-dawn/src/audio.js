/* Echoes of the Last Dawn — Procedural Web Audio Engine
   Dark-fantasy atmospheric synthesis: cathedral bells, combat Foley,
   parry cues, unison chords, and adaptive exploration/boss music. */
'use strict';

const AudioSys = (() => {
  let ctx = null;
  let masterGain = null;
  let musicGain = null;
  let sfxGain = null;
  let muted = false;
  let initialized = false;

  function ensure() {
    if (initialized) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    masterGain = ctx.createGain();
    masterGain.gain.value = muted ? 0 : 0.55;
    masterGain.connect(ctx.destination);

    musicGain = ctx.createGain();
    musicGain.gain.value = 0.28;
    musicGain.connect(masterGain);

    sfxGain = ctx.createGain();
    sfxGain.gain.value = 0.65;
    sfxGain.connect(masterGain);

    initialized = true;
    return true;
  }

  function resume() {
    if (ctx && ctx.state === 'suspended') ctx.resume();
  }

  function setMuted(m) {
    muted = !!m;
    if (masterGain) masterGain.gain.value = muted ? 0 : 0.55;
  }

  function isMuted() { return muted; }

  // ── Synth Primitives ──

  function tone(type, f0, f1, dur, vol = 0.25, delay = 0, bus = null) {
    if (muted || !ensure()) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, f0), t);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.015, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    osc.connect(g);
    g.connect(bus || sfxGain);
    osc.start(t);
    osc.stop(t + dur + 0.04);
  }

  function noise(dur, vol = 0.2, fq = 2000, delay = 0, filterType = 'lowpass') {
    if (muted || !ensure()) return;
    const t = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = filterType;
    f.frequency.value = fq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(sfxGain);
    src.start(t);
  }

  // ── Signature Sound Effects ──

  function bellToll(pitch = 220) {
    if (muted || !ensure()) return;
    // Cathedral bell: fundamental + minor third + fifth + bright shimmer
    tone('sine', pitch, pitch * 0.996, 3.2, 0.38, 0);
    tone('sine', pitch * 1.189, pitch * 1.186, 2.6, 0.16, 0);
    tone('triangle', pitch * 2.0, pitch * 1.99, 1.8, 0.10, 0);
    tone('sine', pitch * 2.997, pitch * 2.98, 1.1, 0.06, 0.01);
    noise(0.07, 0.22, 3400);
  }

  function slash() {
    noise(0.14, 0.24, 3200, 0, 'bandpass');
    tone('triangle', 680, 220, 0.13, 0.16);
  }

  function hit() {
    noise(0.10, 0.34, 2200);
    tone('sawtooth', 190, 58, 0.14, 0.26);
    tone('sine', 110, 42, 0.16, 0.28);
  }

  function playerHit() {
    noise(0.16, 0.38, 1400);
    tone('sawtooth', 145, 48, 0.22, 0.30);
    tone('square', 260, 85, 0.11, 0.15, 0.02);
  }

  function telegraph() {
    tone('sine', 330, 247, 0.32, 0.18);
    tone('triangle', 495, 370, 0.25, 0.10, 0.06);
  }

  function parryCue() {
    tone('sine', 1480, 1760, 0.07, 0.15);
  }

  function parry() {
    tone('triangle', 1650, 820, 0.16, 0.32);
    tone('square', 2200, 1100, 0.08, 0.14, 0.01);
    noise(0.06, 0.22, 4200);
  }

  function parryPerfect() {
    // Crisp metallic bell ring + ascending golden harmonic chime
    tone('triangle', 1960, 1480, 0.22, 0.32);
    tone('sine', 880, 1320, 0.16, 0.28, 0.02);
    tone('sine', 1320, 1760, 0.18, 0.24, 0.07);
    tone('sine', 1760, 2640, 0.22, 0.18, 0.12);
    noise(0.05, 0.20, 5200);
  }

  function staggerBreak() {
    bellToll(165);
    tone('sawtooth', 130, 38, 0.45, 0.32);
    tone('sine', 1046, 1568, 0.30, 0.22, 0.08);
    noise(0.22, 0.36, 4800);
  }

  function shield() {
    tone('triangle', 260, 390, 0.25, 0.24);
    tone('sine', 520, 659, 0.28, 0.18, 0.06);
  }

  function buff() {
    [440, 554, 659, 880].forEach((f, i) => {
      tone('sine', f, f * 1.02, 0.32, 0.16, i * 0.06);
    });
  }

  function heal() {
    [523, 659, 784, 1046].forEach((f, i) => {
      tone('sine', f, f * 1.01, 0.28, 0.18, i * 0.07);
    });
  }

  function unison() {
    bellToll(220);
    [220, 330, 440, 554, 659, 880].forEach((f, i) => {
      tone('triangle', f, f * 1.01, 0.9, 0.15, i * 0.08);
    });
  }

  function shardPickup() {
    [587, 740, 880, 1175, 1480].forEach((f, i) => {
      tone('sine', f, f * 1.01, 0.38, 0.17, i * 0.07);
    });
  }

  function victory() {
    [440, 554, 659, 880, 1108].forEach((f, i) => {
      tone('sine', f, f, 0.42, 0.22, i * 0.11);
      tone('triangle', f * 0.5, f * 0.5, 0.5, 0.10, i * 0.11);
    });
  }

  function defeat() {
    [392, 349, 293, 220].forEach((f, i) => {
      tone('sine', f, f * 0.78, 0.55, 0.22, i * 0.22);
    });
    noise(0.8, 0.14, 700, 0.45);
  }

  function menuClick() { tone('sine', 760, 980, 0.06, 0.12); }
  function menuHover() { tone('sine', 580, 680, 0.04, 0.06); }
  function footstep() { noise(0.045, 0.07, 1150); }

  // ── Adaptive Atmospheric Music Engine ──

  let musicTimer = null;
  let musicPlaying = false;
  let stepIdx = 0;

  // Melancholic dark-fantasy minor chord progressions per zone
  const SCORES = {
    soglia:   [[220, 261.6, 329.6], [174.6, 220, 261.6], [196, 246.9, 293.7], [164.8, 196, 246.9]],
    sala:     [[196, 233.1, 293.7], [155.6, 196, 233.1], [174.6, 220, 261.6], [146.8, 174.6, 220]],
    galleria: [[220, 261.6, 329.6], [207.7, 246.9, 329.6], [196, 246.9, 293.7], [174.6, 220, 261.6]],
    cripta:   [[164.8, 196, 246.9], [146.8, 174.6, 220], [130.8, 164.8, 196], [123.5, 146.8, 185]],
    vetta:    [[261.6, 311.1, 392], [233.1, 293.7, 349.2], [207.7, 261.6, 311.1], [196, 246.9, 293.7]]
  };

  function startMusic(theme, battle = false) {
    stopMusic();
    musicPlaying = true;
    stepIdx = 0;
    const prog = SCORES[theme] || SCORES.soglia;
    const intervalMs = battle ? 620 : 1450;

    function tick() {
      if (!musicPlaying || muted || !ensure()) return;
      const chord = prog[Math.floor(stepIdx / 4) % prog.length];
      const beat = stepIdx % 4;

      // Deep resonant bass pad on downbeat
      if (beat === 0) {
        tone('triangle', chord[0] * 0.5, chord[0] * 0.5, battle ? 1.8 : 4.2, battle ? 0.14 : 0.11, 0, musicGain);
        tone('sine', chord[1], chord[1], battle ? 1.4 : 3.6, 0.06, 0.05, musicGain);
      }

      // Arpeggiated harp / lute voice
      const note = chord[beat % chord.length] * (beat === 3 ? 2 : 1);
      tone('sine', note, note, battle ? 0.55 : 1.8, battle ? 0.09 : 0.075, 0, musicGain);

      // Battle rhythmic heartbeat pulse
      if (battle && (beat === 0 || beat === 2)) {
        tone('sine', 78, 42, 0.18, 0.16, 0, musicGain);
      }

      stepIdx++;
    }

    tick();
    musicTimer = setInterval(tick, intervalMs);
  }

  function stopMusic() {
    musicPlaying = false;
    if (musicTimer) {
      clearInterval(musicTimer);
      musicTimer = null;
    }
  }

  function playTheme(theme, battle = false) {
    startMusic(theme, battle);
  }

  return {
    ensure, resume, setMuted, isMuted,
    bellToll, slash, hit, playerHit, telegraph, parryCue,
    parry, parryPerfect, staggerBreak, shield, buff, heal, unison, shardPickup,
    victory, defeat, menuClick, menuHover, footstep,
    playTheme, stopMusic
  };
})();

export default AudioSys;
