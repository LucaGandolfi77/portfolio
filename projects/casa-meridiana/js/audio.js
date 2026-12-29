/* Casa Meridiana — tiny synthesised atelier sounds. */
export function createAudio() {
  let ctx = null;
  let enabled = true;

  function ensure() {
    if (!enabled) return null;
    try {
      if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    } catch (e) { return null; }
  }

  function tone(freq, dur, type, gain, when = 0, endFreq = null) {
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime + when;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain || 0.05, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  return {
    get enabled() { return enabled; },
    setEnabled(v) { enabled = !!v; if (!enabled && ctx) { try { ctx.suspend(); } catch (e) {} } },
    unlock() { ensure(); },
    tick() { tone(1400, 0.025, 'square', 0.018); },
    click() { tone(420, 0.05, 'triangle', 0.06, 0, 180); },
    select() { tone(660, 0.08, 'sine', 0.05); tone(880, 0.1, 'sine', 0.04, 0.05); },
    beep() { tone(1320, 0.09, 'square', 0.045); },
    alarm() { [0, 0.14, 0.28].forEach((d) => tone(1760, 0.1, 'square', 0.06, d)); },
    chime() { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.5, 'sine', 0.06, i * 0.09)); },
    wind() { tone(180, 0.22, 'triangle', 0.06, 0, 420); tone(420, 0.22, 'triangle', 0.04, 0.16, 560); },
    whoosh() { tone(120, 0.6, 'sawtooth', 0.045, 0, 900); tone(900, 0.4, 'sine', 0.03, 0.35, 180); }
  };
}
