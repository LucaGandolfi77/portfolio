/* ============================================================
   MIRAGGIO HOTEL — audio.js
   Procedural Web Audio API ambient soundscapes + Habbo SFX.
   Zero external audio files; respects user sound toggle.
   ============================================================ */
(function () {
  'use strict';
  let ac = null;
  let enabled = true;
  let curRoom = null;
  let ambTimer = null;
  let stepTick = 0;

  function ctx() {
    if (!enabled) return null;
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ac = new AC();
    }
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    return ac;
  }

  function tone(freq, dur, type, vol, slideTo) {
    const a = ctx();
    if (!a) return;
    const now = a.currentTime;
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, now);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + dur);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol || 0.05, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    o.connect(g);
    g.connect(a.destination);
    o.start(now);
    o.stop(now + dur + 0.02);
  }

  const ROOM_SCALES = {
    atrio:          { notes: [261.6, 329.6, 392.0, 493.9], type: 'sine',     ms: 2600, vol: 0.018 },
    sala_giochi:    { notes: [330.0, 440.0, 523.3, 659.3], type: 'triangle', ms: 1600, vol: 0.016 },
    piscina:        { notes: [293.7, 370.0, 440.0, 587.3], type: 'sine',     ms: 2200, vol: 0.018 },
    discoteca:      { notes: [130.8, 196.0, 261.6, 311.1], type: 'triangle', ms: 650,  vol: 0.022 },
    giardino:       { notes: [392.0, 493.9, 587.3, 784.0], type: 'sine',     ms: 2800, vol: 0.014 },
    bar:            { notes: [220.0, 277.2, 329.6, 415.3], type: 'sine',     ms: 2100, vol: 0.018 },
    terrazza:       { notes: [246.9, 311.1, 370.0, 493.9], type: 'sine',     ms: 3000, vol: 0.015 },
    cucina:         { notes: [293.7, 349.2, 440.0, 523.3], type: 'triangle', ms: 2000, vol: 0.015 },
    camera:         { notes: [261.6, 329.6, 392.0, 523.3], type: 'sine',     ms: 2900, vol: 0.014 },
    stanza_segreta: { notes: [146.8, 174.6, 220.0, 261.6], type: 'sine',     ms: 3200, vol: 0.020 },
    sotterraneo:    { notes: [110.0, 130.8, 164.8, 196.0], type: 'sine',     ms: 3400, vol: 0.022 }
  };

  function scheduleAmbient() {
    if (ambTimer) { clearInterval(ambTimer); ambTimer = null; }
    if (!enabled || !curRoom) return;
    const cfg = ROOM_SCALES[curRoom] || ROOM_SCALES.atrio;
    ambTimer = setInterval(() => {
      if (!enabled || document.hidden) return;
      if (!ac || ac.state !== 'running') return;
      const n = cfg.notes[Math.floor(Math.random() * cfg.notes.length)];
      tone(n, 0.9, cfg.type, cfg.vol);
    }, cfg.ms);
  }

  window.MIRAGGIO_AUDIO = {
    setEnabled(on) {
      enabled = !!on;
      if (!enabled && ambTimer) { clearInterval(ambTimer); ambTimer = null; }
      else if (enabled && curRoom) scheduleAmbient();
    },
    setRoom(roomId) {
      if (curRoom === roomId) return;
      curRoom = roomId;
      scheduleAmbient();
    },
    unlock() { ctx(); },
    sfx(name) {
      if (!enabled) return;
      switch (name) {
        case 'step':
          stepTick++;
          if (stepTick % 2 === 0) tone(190 + (stepTick % 4) * 18, 0.04, 'triangle', 0.014, 120);
          break;
        case 'sit':
          tone(340, 0.09, 'sine', 0.04, 480);
          break;
        case 'door':
          tone(320, 0.14, 'triangle', 0.045, 560);
          setTimeout(() => tone(520, 0.16, 'sine', 0.04, 680), 80);
          break;
        case 'dice':
          for (let i = 0; i < 4; i++) {
            setTimeout(() => tone(420 + i * 90, 0.05, 'square', 0.025), i * 55);
          }
          break;
        case 'chat':
          tone(640, 0.06, 'sine', 0.03, 760);
          break;
        case 'respect':
          tone(523, 0.1, 'triangle', 0.045);
          setTimeout(() => tone(659, 0.1, 'triangle', 0.045), 75);
          setTimeout(() => tone(784, 0.18, 'triangle', 0.05), 150);
          break;
      }
    }
  };
})();
