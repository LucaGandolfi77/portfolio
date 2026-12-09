/* Procedural Web Audio: no sample files. Pneumatic hiss, cannon boom, Tesla snap, piston chug and propeller hum that follow the
 * throttle, a steam whistle at Redline and a deep ship's bell for citadel hits. */
export class Audio {
  constructor() { this.ctx = null; this.muted = false; this.vol = 0.8; this.engine = null; this.pos = null; }

  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : this.vol; this.master.connect(c.destination);
    const comp = c.createDynamicsCompressor(); comp.connect(this.master); this.bus = comp;
    const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = buf;
    this.buildEngine();
  }

  setMuted(m) { this.muted = m; if (this.master) this.master.gain.value = m ? 0 : this.vol; }

  buildEngine() {
    const c = this.ctx;
    // piston chug: noisy square gated by an LFO
    const chug = c.createOscillator(); chug.type = 'square'; chug.frequency.value = 38;
    const chugF = c.createBiquadFilter(); chugF.type = 'lowpass'; chugF.frequency.value = 160;
    const chugG = c.createGain(); chugG.gain.value = 0;
    const lfo = c.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = 3;
    const lfoG = c.createGain(); lfoG.gain.value = 0.5; lfo.connect(lfoG); lfoG.connect(chugG.gain);
    chug.connect(chugF); chugF.connect(chugG); chugG.connect(this.bus);
    // propeller hum
    const prop = c.createOscillator(); prop.type = 'sawtooth'; prop.frequency.value = 60;
    const propF = c.createBiquadFilter(); propF.type = 'lowpass'; propF.frequency.value = 300;
    const propG = c.createGain(); propG.gain.value = 0; prop.connect(propF); propF.connect(propG); propG.connect(this.bus);
    // whistle
    const wh = c.createOscillator(); wh.type = 'sine'; wh.frequency.value = 1320;
    const whL = c.createOscillator(); whL.frequency.value = 7; const whLG = c.createGain(); whLG.gain.value = 24; whL.connect(whLG); whLG.connect(wh.frequency);
    const whG = c.createGain(); whG.gain.value = 0; wh.connect(whG); whG.connect(this.bus);
    // wind / steam bed
    const ns = c.createBufferSource(); ns.buffer = this.noise; ns.loop = true;
    const nF = c.createBiquadFilter(); nF.type = 'bandpass'; nF.frequency.value = 900; nF.Q.value = 0.5;
    const nG = c.createGain(); nG.gain.value = 0; ns.connect(nF); nF.connect(nG); nG.connect(this.bus);
    for (const o of [chug, lfo, prop, wh, whL, ns]) o.start();
    this.engine = { chug, lfo, chugG, propG, prop, propF, wh, whG, nG, nF };
  }

  /* called every frame with the player's ship (or null) */
  update(s, playing) {
    const e = this.engine, c = this.ctx; if (!e) return;
    const t = c.currentTime;
    if (!s || !playing || !s.alive) { e.chugG.gain.setTargetAtTime(0, t, 0.1); e.propG.gain.setTargetAtTime(0, t, 0.1); e.whG.gain.setTargetAtTime(0, t, 0.05); e.nG.gain.setTargetAtTime(0, t, 0.2); return; }
    const f = Math.abs(s.speed) / s.st.maxSpeed, stalled = s.stall > 0;
    e.lfo.frequency.setTargetAtTime(2 + 12 * f, t, 0.2);
    e.chug.frequency.setTargetAtTime(32 + 20 * f, t, 0.2);
    e.chugG.gain.setTargetAtTime(stalled ? 0.02 : 0.12 + 0.1 * f, t, 0.15);
    e.prop.frequency.setTargetAtTime(48 + 150 * f, t, 0.25);
    e.propF.frequency.setTargetAtTime(220 + 700 * f, t, 0.25);
    e.propG.gain.setTargetAtTime(stalled ? 0.02 : 0.05 + 0.07 * f, t, 0.2);
    e.whG.gain.setTargetAtTime(s.redline ? 0.05 : 0, t, 0.08);
    e.wh.frequency.setTargetAtTime(1150 + 5 * s.pressure, t, 0.1);
    e.nG.gain.setTargetAtTime(0.03 + 0.05 * f + (s.vent > 0 || s.leak > 0 ? 0.08 : 0), t, 0.15);
  }

  tone(freq, dur, type, gain, attack = 0.005, slideTo = null, when = 0) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime + when, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.bus); o.start(t); o.stop(t + dur + 0.05);
  }
  burst(dur, f0, f1, gain, type = 'lowpass', q = 0.7, when = 0) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime + when, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.bus); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }

  boom(big, vol = 1) { this.burst(big ? 1.3 : 0.7, big ? 600 : 1200, 60, 0.7 * vol); this.tone(big ? 70 : 100, big ? 0.9 : 0.5, 'sine', 0.7 * vol, 0.003, 28); }
  hiss(dur = 0.8, vol = 0.3) { this.burst(dur, 6000, 2500, vol, 'highpass', 0.5); }
  clang(vol = 0.3) { this.tone(420 + Math.random() * 200, 0.25, 'square', vol * 0.4, 0.002, 180); this.burst(0.15, 4000, 800, vol * 0.5, 'bandpass', 2); }
  snap() { for (let i = 0; i < 6; i++) this.burst(0.05, 7000, 1500, 0.35, 'highpass', 1, i * 0.045); this.tone(900, 0.25, 'sawtooth', 0.2, 0.002, 140); }
  bell() { const base = 196; [1, 2.0, 2.76, 5.4, 8.9].forEach((m, i) => this.tone(base * m, 3.2 - i * 0.4, 'sine', 0.38 / (1 + i * 0.7), 0.003)); }
  ric() { this.tone(2400, 0.3, 'triangle', 0.18, 0.002, 900); }
  whistle() { this.tone(1100, 0.9, 'sine', 0.15, 0.05, 1500); }
  ribbon() { this.tone(660, 0.18, 'triangle', 0.12, 0.003, 990); this.tone(990, 0.3, 'triangle', 0.1, 0.003, 1320, 0.09); }
  ui() { this.tone(520, 0.08, 'triangle', 0.1, 0.002, 700); }
  win() { [0, 4, 7, 12].forEach((s, i) => this.tone(262 * Math.pow(2, s / 12), 0.7, 'triangle', 0.18, 0.01, null, i * 0.16)); }
  lose() { [0, -3, -7].forEach((s, i) => this.tone(262 * Math.pow(2, s / 12), 0.9, 'sawtooth', 0.12, 0.01, null, i * 0.25)); }

  /* map a sim event to sound; `near` is the distance factor 0..1 (1 = at the player) */
  event(e, near, mine) {
    if (!this.ctx || near < 0.04) return;
    switch (e.t) {
      case 'shot': this.boom(e.big, near * (mine ? 1 : 0.6)); break;
      case 'hit': if (e.kind === 'citadel') { this.bell(); this.boom(true, near); } else if (e.kind === 'ric') this.ric(); else this.clang(near); break;
      case 'arc': this.snap(); break;
      case 'torpfire': this.hiss(0.6, 0.25 * near); break;
      case 'torphit': this.boom(true, near); break;
      case 'blowout': this.hiss(1.6, 0.5); this.whistle(); this.boom(false, 0.5); break;
      case 'vent': this.hiss(1.4, 0.4); break;
      case 'downed': this.boom(true, near); this.burst(1.6, 900, 80, 0.5); break;
      case 'crash': this.boom(true, near); break;
      case 'strike': this.burst(1.8, 3000, 90, 0.8 * near, 'lowpass', 0.5); this.boom(true, near); this.tone(55, 1.2, 'sine', 0.6 * near, 0.01, 30); break;
      case 'warn': this.tone(e.k === 'bolt' ? 1400 : 300, 0.5, 'triangle', 0.08 * near, 0.02, e.k === 'bolt' ? 2200 : 180); break;
      case 'dc': this.tone(300, 0.25, 'square', 0.1, 0.005, 600); break;
      case 'util': this.hiss(0.5, 0.2); break;
      case 'captured': this.ribbon(); break;
      case 'fire': this.burst(0.5, 2000, 400, 0.15 * near); break;
    }
  }
}
