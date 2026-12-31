/* Sunlit Wilds — Procedural Web Audio Engine */
'use strict';

const AudioSys = (() => {
  let ctx = null, master = null, music = null, sfx = null;
  let muted = false, ready = false, timer = null;

  function ensure() {
    if (ready) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);

    music = ctx.createGain();
    music.gain.value = 0.24;
    music.connect(master);

    sfx = ctx.createGain();
    sfx.gain.value = 0.65;
    sfx.connect(master);
    ready = true;
    return true;
  }

  function resume() { if (ctx && ctx.state === 'suspended') ctx.resume(); }
  function setMuted(m) { muted = !!m; if (master) master.gain.value = muted ? 0 : 0.5; }
  function isMuted() { return muted; }

  function tone(type, f0, f1, dur, vol = 0.22, delay = 0, bus = null) {
    if (muted || !ensure()) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(20, f0), t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.015, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); g.connect(bus || sfx);
    o.start(t); o.stop(t + dur + 0.04);
  }

  function noise(dur, vol = 0.16, fq = 1600, filterType = 'lowpass') {
    if (muted || !ensure()) return;
    const t = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = filterType; f.frequency.value = fq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(sfx);
    src.start(t);
  }

  function footstep(inWater) {
    if (inWater) {
      noise(0.11, 0.14, 2400, 'bandpass');
      tone('sine', 380, 220, 0.09, 0.08);
    } else {
      noise(0.05, 0.06, 950, 'lowpass');
    }
  }

  function jump(isDouble) {
    tone('sine', isDouble ? 360 : 240, isDouble ? 720 : 480, 0.18, 0.16);
    noise(0.09, 0.10, 2800, 'bandpass');
  }

  function dash() {
    noise(0.18, 0.22, 3400, 'bandpass');
    tone('triangle', 520, 180, 0.20, 0.18);
  }

  function pulse(charged = false) {
    tone('sine', charged ? 180 : 220, 52, charged ? 0.58 : 0.40, charged ? 0.40 : 0.32);
    tone('triangle', charged ? 520 : 440, charged ? 1180 : 880, 0.32, 0.22, 0.02);
    tone('sine', 659, 1318, 0.38, 0.16, 0.06);
    noise(charged ? 0.32 : 0.22, charged ? 0.30 : 0.22, 2400, 'lowpass');
  }

  function reflect() {
    tone('triangle', 1480, 2200, 0.16, 0.32);
    tone('sine', 980, 1960, 0.20, 0.26, 0.04);
    noise(0.06, 0.20, 4800, 'bandpass');
  }

  function shard() {
    [587, 740, 880, 1175].forEach((f, i) => tone('sine', f, f * 1.01, 0.36, 0.18, i * 0.06));
  }

  function perk() {
    [440, 554, 659, 880, 1108].forEach((f, i) => tone('triangle', f, f * 1.02, 0.45, 0.18, i * 0.07));
  }

  function shrine() {
    [220, 330, 440, 554, 659, 880].forEach((f, i) => {
      tone('triangle', f, f * 1.005, 1.3, 0.16, i * 0.09);
      tone('sine', f * 2, f * 2, 0.8, 0.06, i * 0.09);
    });
  }

  function bossAwaken() {
    tone('sawtooth', 92, 42, 1.6, 0.32);
    tone('sine', 138, 110, 2.2, 0.26, 0.1);
    noise(0.9, 0.28, 900, 'lowpass');
  }

  function bossSlam() {
    tone('sawtooth', 120, 34, 0.52, 0.38);
    noise(0.35, 0.34, 1100, 'lowpass');
  }

  function bossStagger() {
    tone('triangle', 880, 1320, 0.35, 0.28);
    tone('sine', 1320, 1760, 0.45, 0.24, 0.08);
    tone('sawtooth', 140, 40, 0.42, 0.26);
  }

  function banish() {
    tone('sawtooth', 180, 55, 0.28, 0.22);
    tone('sine', 880, 1320, 0.24, 0.18, 0.04);
    noise(0.18, 0.26, 3600, 'bandpass');
  }

  function hit() {
    tone('sawtooth', 140, 46, 0.24, 0.30);
    noise(0.16, 0.32, 1200, 'lowpass');
  }

  function victory() {
    [293.7, 370, 440, 587.3, 740, 880, 1174.7].forEach((f, i) => {
      tone('sine', f, f, 1.1, 0.18, i * 0.11);
      tone('triangle', f * 0.5, f * 0.5, 1.3, 0.10, i * 0.11);
    });
  }

  function click() { tone('sine', 760, 960, 0.05, 0.10); }

  function startAmbience() {
    if (timer) return;
    const chords = [
      [293.7, 370.0, 440.0, 587.3],
      [246.9, 329.6, 370.0, 493.9],
      [196.0, 293.7, 370.0, 440.0],
      [220.0, 329.6, 440.0, 554.4]
    ];
    let step = 0;
    const tick = () => {
      if (muted || !ensure()) return;
      const ch = chords[Math.floor(step / 4) % chords.length];
      const b = step % 4;
      if (b === 0) tone('triangle', ch[0] * 0.5, ch[0] * 0.5, 3.8, 0.10, 0, music);
      tone('sine', ch[b], ch[b], 2.2, 0.075, 0, music);
      if (b === 2) tone('sine', ch[3] * 1.5, ch[3] * 1.5, 1.5, 0.035, 0.25, music);
      step++;
    };
    tick();
    timer = setInterval(tick, 1350);
  }

  return {
    ensure, resume, setMuted, isMuted,
    footstep, jump, dash, pulse, reflect, shard, perk, shrine,
    bossAwaken, bossSlam, bossStagger, banish, hit, victory, click,
    startAmbience
  };
})();

export default AudioSys;
