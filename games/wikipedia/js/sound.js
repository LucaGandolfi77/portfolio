// Short glass sounds, synthesised: nothing to download.
let ac = null, on = true;
export function setSound(v) { on = v; }
function ping(freq, at, dur, vol) {
  for (const [m, g] of [[1, 1], [2.76, 0.35], [5.4, 0.12]]) {
    const o = ac.createOscillator(), a = ac.createGain();
    o.frequency.value = freq * m; o.connect(a); a.connect(ac.destination);
    a.gain.setValueAtTime(0, at); a.gain.linearRampToValueAtTime(vol * g, at + 0.004);
    a.gain.exponentialRampToValueAtTime(0.0001, at + dur / m ** 0.4);
    o.start(at); o.stop(at + dur + 0.05);
  }
}
export function play(name) {
  if (!on) return;
  try {
    ac ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
    const t = ac.currentTime + 0.01;
    if (name === 'tap') ping(1180, t, 0.12, 0.035);
    if (name === 'good') { ping(784, t, 0.5, 0.06); ping(1175, t + 0.09, 0.7, 0.06); }
    if (name === 'bad') ping(294, t, 0.35, 0.07);
    if (name === 'end') [523, 659, 784, 1047].forEach((f, i) => ping(f, t + i * 0.1, 0.8, 0.05));
  } catch { /* no audio: fine */ }
}
