/* SHHH — microphone loudness monitor (RMS → dB). The stream is never recorded. */
export class AudioMonitor {
  constructor({ onLevel, onError } = {}) {
    this.onLevel = onLevel || (() => {});
    this.onError = onError || (() => {});
    this.running = false;
    this.stream = null;
    this.ctx = null;
    this.analyser = null;
    this.buffer = null;
    this._raf = 0;
    this._last = 0;
    this.smoothed = -60;
    this.minInterval = 55;
  }

  async start() {
    if (this.running) return true;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      this.onError(new Error('getUserMedia unavailable'));
      return false;
    }
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
      });
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      if (this.ctx.state === 'suspended') {
        try { await this.ctx.resume(); } catch (e) { /* resume on gesture */ }
      }
      const source = this.ctx.createMediaStreamSource(this.stream);
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 1024;
      this.analyser.smoothingTimeConstant = 0;
      this.buffer = new Uint8Array(this.analyser.fftSize);
      source.connect(this.analyser);
      this.running = true;
      this.smoothed = -60;
      this._loop(performance.now());
      return true;
    } catch (err) {
      this.stop();
      this.onError(err);
      return false;
    }
  }

  _loop(now) {
    if (!this.running) return;
    this._raf = requestAnimationFrame((t) => this._loop(t));
    if (now - this._last < this.minInterval) return;
    this._last = now;
    this.analyser.getByteTimeDomainData(this.buffer);
    let sum = 0;
    for (let i = 0; i < this.buffer.length; i += 1) {
      const v = this.buffer[i] / 128 - 1;
      sum += v * v;
    }
    const rms = Math.sqrt(sum / this.buffer.length);
    const db = 20 * Math.log10(rms + 1e-10);
    const finiteDb = Math.max(-60, Math.min(0, db));
    this.smoothed = this.smoothed * 0.82 + finiteDb * 0.18;
    this.onLevel(Math.round(this.smoothed * 10) / 10);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this._raf);
    this._raf = 0;
    if (this.stream) this.stream.getTracks().forEach((track) => track.stop());
    if (this.ctx) { try { this.ctx.close(); } catch (e) { /* ignore */ } }
    this.stream = null;
    this.ctx = null;
    this.analyser = null;
    this.buffer = null;
  }
}
