/* Dietro il Banco — small sounds made on the spot (no files) */
export function createAudio() {
  let ctx = null, on = true, pourNode = null, shakeT = 0;
  const ac = () => {
    if (!on) return null;
    try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); } catch (e) { return null; }
    return ctx;
  };
  function noise(seconds) {
    const a = ac(); if (!a) return null;
    const buf = a.createBuffer(1, Math.ceil(a.sampleRate * seconds), a.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = a.createBufferSource(); src.buffer = buf;
    return src;
  }
  function tone(f, d = 0.12, type = 'sine', vol = 0.08, when = 0) {
    const a = ac(); if (!a) return;
    const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + when;
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + d);
  }
  return {
    set enabled(v) { on = v; if (!v) this.pour(false); },
    unlock: ac,
    clink() { tone(2400, 0.08, 'triangle', 0.05); tone(3200, 0.06, 'triangle', 0.04, 0.05); },
    tap() { tone(520, 0.05, 'square', 0.025); },
    pour(active, fizzy = false) {
      const a = ac();
      if (!active || !a) { if (pourNode) { try { pourNode.src.stop(); } catch (e) { /* stopped */ } pourNode = null; } return; }
      if (pourNode) return;
      const src = noise(2); if (!src) return;
      src.loop = true;
      const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = fizzy ? 2600 : 900; f.Q.value = 0.8;
      const g = a.createGain(); g.gain.value = fizzy ? 0.07 : 0.05;
      src.connect(f); f.connect(g); g.connect(a.destination); src.start();
      pourNode = { src };
    },
    shake(dt) {
      shakeT -= dt;
      if (shakeT > 0) return;
      shakeT = 0.12;
      const a = ac(), src = noise(0.07); if (!a || !src) return;
      const f = a.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 3000;
      const g = a.createGain(); g.gain.value = 0.06;
      src.connect(f); f.connect(g); g.connect(a.destination); src.start();
    },
    good() { [660, 880, 1320].forEach((f, i) => tone(f, 0.25, 'sine', 0.06, i * 0.08)); },
    bad() { tone(220, 0.3, 'sawtooth', 0.04); tone(165, 0.4, 'sawtooth', 0.04, 0.12); },
  };
}
