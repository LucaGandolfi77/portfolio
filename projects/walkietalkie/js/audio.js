/* Walkie Talkie — microphone, VU meters and radio effects */

export class AudioEngine {
  constructor(settings) {
    this.settings = settings;
    this.stream = null;
    this.ctx = null;
    this.analyser = null;
    this.data = null;
    this.source = null;
    this.remote = new Map();
  }

  constraints(deviceId) {
    const s = this.settings;
    const audio = {
      echoCancellation: !!s.echoCancel,
      noiseSuppression: !!s.noiseSuppression,
      autoGainControl: !!s.autoGain
    };
    const id = deviceId ?? s.deviceId;
    if (id) audio.deviceId = { exact: id };
    return { audio };
  }

  async listDevices() {
    if (!navigator.mediaDevices?.enumerateDevices) return [];
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      const seen = new Set();
      return all.filter(d => {
        if (d.kind !== 'audioinput') return false;
        const key = d.deviceId || d.label || String(seen.size);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    } catch (e) { return []; }
  }

  async ensureContext() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!this.ctx) this.ctx = new Ctx();
    if (this.ctx.state === 'suspended') await this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  async resume() {
    if (this.ctx?.state === 'suspended') await this.ctx.resume().catch(() => {});
  }

  async _openStream(deviceId) {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('getUserMedia unavailable');
    const stream = await navigator.mediaDevices.getUserMedia(this.constraints(deviceId));
    let source = null, analyser = null, data = null;
    try {
      const ctx = await this.ensureContext();
      if (ctx) {
        source = ctx.createMediaStreamSource(stream);
        analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        analyser.smoothingTimeConstant = 0.75;
        data = new Uint8Array(analyser.fftSize);
        source.connect(analyser);
      }
    } catch (e) {
      // A missing Web Audio implementation must not break voice capture.
      source = null; analyser = null; data = null;
    }
    return { stream, source, analyser, data };
  }

  _install(opened, enable) {
    const old = this.stream;
    const oldSource = this.source;
    this.stream = opened.stream;
    this.source = opened.source;
    this.analyser = opened.analyser;
    this.data = opened.data;
    this.stream.getAudioTracks().forEach(t => { t.enabled = !!enable; });
    try { oldSource?.disconnect?.(); } catch (e) {}
    old?.getTracks().forEach(t => { try { t.stop(); } catch (e) {} });
  }

  async init() {
    if (this.stream) return this.stream;
    const opened = await this._openStream();
    this._install(opened, false);
    return this.stream;
  }

  /* Re-opens the microphone with the current settings. The previous stream is
     kept alive until the new one is ready, so a denied request never leaves
     the session without audio. */
  async reconfigure(keepEnabled = false) {
    if (!this.stream) return null;
    const wasEnabled = keepEnabled || this.stream.getAudioTracks().some(t => t.enabled);
    const opened = await this._openStream();
    this._install(opened, wasEnabled);
    return this.stream;
  }

  async switchDevice(id) {
    this.settings.deviceId = id;
    return this.reconfigure();
  }

  /* 0…1 RMS of the local microphone while its track is enabled. */
  level() {
    const track = this.stream?.getAudioTracks()[0];
    if (!this.analyser || !track?.enabled) return 0;
    this.analyser.getByteTimeDomainData(this.data);
    let sum = 0;
    for (let i = 0; i < this.data.length; i++) {
      const v = (this.data[i] - 128) / 128;
      sum += v * v;
    }
    return Math.min(1, Math.sqrt(sum / this.data.length) * 4);
  }

  /* Attach a passive analyser to a remote stream (no double playback: the
     <audio> element remains the only path to the speakers). */
  trackRemote(id, stream) {
    this.untrackRemote(id);
    if (!this.ctx || !stream) return false;
    try {
      const source = this.ctx.createMediaStreamSource(stream);
      const analyser = this.ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.75;
      const data = new Uint8Array(analyser.fftSize);
      source.connect(analyser);
      this.remote.set(id, { source, analyser, data });
      return true;
    } catch (e) { return false; }
  }

  untrackRemote(id) {
    const rec = this.remote.get(id);
    if (!rec) return;
    try { rec.source.disconnect(); } catch (e) {}
    this.remote.delete(id);
  }

  remoteLevel(id) {
    const rec = this.remote.get(id);
    if (!rec) return 0;
    rec.analyser.getByteTimeDomainData(rec.data);
    let sum = 0;
    for (let i = 0; i < rec.data.length; i++) {
      const v = (rec.data[i] - 128) / 128;
      sum += v * v;
    }
    return Math.min(1, Math.sqrt(sum / rec.data.length) * 4);
  }

  async playNoise(duration = 0.16, gain = 0.09) {
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') await this.ctx.resume().catch(() => {});
    const n = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const out = buffer.getChannelData(0);
    for (let i = 0; i < n; i++) out[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = this.ctx.createBufferSource();
    const vol = this.ctx.createGain();
    vol.gain.value = gain;
    src.buffer = buffer;
    src.connect(vol).connect(this.ctx.destination);
    src.start();
  }

  async beep(freq = 880, duration = 0.07, gain = 0.05) {
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') await this.ctx.resume().catch(() => {});
    const osc = this.ctx.createOscillator();
    const vol = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    vol.gain.setValueAtTime(gain, this.ctx.currentTime);
    vol.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + duration);
    osc.connect(vol).connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + duration);
  }

  applyVolume(container, value) {
    container.querySelectorAll('audio').forEach(el => { el.volume = Math.max(0, Math.min(1, value)); });
  }

  muteRemote(container, muted) {
    container.querySelectorAll('audio').forEach(el => { el.muted = !!muted; });
  }

  dispose() {
    for (const id of [...this.remote.keys()]) this.untrackRemote(id);
    this.stream?.getTracks().forEach(t => { try { t.stop(); } catch (e) {} });
    try { this.source?.disconnect?.(); } catch (e) {}
    if (this.ctx) { try { this.ctx.close(); } catch (e) {} }
    this.ctx = null;
    this.stream = null; this.source = null; this.analyser = null; this.data = null;
  }
}
