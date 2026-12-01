/* ===== EMICICLO · WebAudio Campanello Presidenziale & Esito Voto ===== */
let ac = null;
let soundEnabled = true;

export function setSoundEnabled(flag) {
  soundEnabled = !!flag;
}

export function isSoundEnabled() {
  return soundEnabled;
}

export function haptic(pattern = 18) {
  try {
    if (navigator && typeof navigator.vibrate === "function") {
      navigator.vibrate(pattern);
    }
  } catch (e) {}
}

function ctx() {
  if (!soundEnabled) return null;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!ac) ac = new AC();
    if (ac.state === "suspended") ac.resume();
    return ac;
  } catch {
    return null;
  }
}

/* Campanello d'argento della Presidenza della Camera */
export function sfxBell() {
  const c = ctx();
  if (!c) return;
  try {
    const now = c.currentTime;
    [0, 0.14].forEach((offset) => {
      const t = now + offset;
      const o1 = c.createOscillator();
      const o2 = c.createOscillator();
      const g = c.createGain();
      o1.type = "sine";
      o2.type = "triangle";
      o1.frequency.setValueAtTime(1480, t);
      o2.frequency.setValueAtTime(2960, t);
      g.gain.setValueAtTime(0.11, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      o1.connect(g);
      o2.connect(g);
      g.connect(c.destination);
      o1.start(t);
      o2.start(t);
      o1.stop(t + 0.46);
      o2.stop(t + 0.46);
    });
    haptic(20);
  } catch (e) {}
}

/* Esito voto: Approvato vs Respinto */
export function sfxVoteOutcome(passed) {
  const c = ctx();
  if (!c) return;
  try {
    const now = c.currentTime;
    const notes = passed ? [392.00, 493.88, 587.33] : [261.63, 233.08, 196.00];
    notes.forEach((f, idx) => {
      const t = now + idx * 0.09;
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = "triangle";
      o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.10, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      o.connect(g);
      g.connect(c.destination);
      o.start(t);
      o.stop(t + 0.40);
    });
    haptic(passed ? [25, 20, 40] : [45, 30, 45]);
  } catch (e) {}
}
