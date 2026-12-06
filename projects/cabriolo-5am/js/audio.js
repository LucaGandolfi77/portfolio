/* =============================================
   Cabriolo, 5:00 — audio.js
   Colonna sonora generativa (Web Audio), tutta sintetizzata qui:
   pad, piano elettrico con lo stiramento del nastro, basso, carillon,
   e i suoni della collina (grilli, uccelli, pioggia, vento, brina).
   Il tema «Le 5:07» è una frase originale: La — (pausa) — Do# → Re,
   poi Si La Fa#. Torna nei momenti in cui qualcuno preme play.
   ============================================= */
"use strict";

const CabrioloAudio = (() => {
  const KEY_MUTE = "cabriolo-5am-muted";
  let ctx = null, master = null, musicBus = null, ambBus = null, sfxBus = null, verb = null, verbSend = null, wow = null;
  let started = false;
  let muted = false;
  try { muted = localStorage.getItem(KEY_MUTE) === "1"; } catch (e) { /* privato */ }

  // ------------------------------------------------------------ armonia
  const N = (name) => {
    const m = /^([A-G])(#|b)?(\d)$/.exec(name);
    const base = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
    return 440 * Math.pow(2, (base + (+m[3] + 1) * 12 - 69) / 12);
  };

  // Ogni umore: accordi (voce di pad), basso, scala per la melodia, tempo, densità.
  const MOODS = {
    summer: {
      bpm: 68, density: 0.55, bright: 1800,
      chords: [
        { pad: ["D3", "A3", "C#4", "E4", "F#4"], bass: "D2" },
        { pad: ["B2", "F#3", "A3", "D4", "E4"], bass: "B1" },
        { pad: ["G2", "D3", "F#3", "B3", "E4"], bass: "G1" },
        { pad: ["A2", "E3", "G3", "B3", "E4"], bass: "A1" }
      ],
      scale: ["A4", "B4", "C#5", "D5", "E5", "F#5", "A5"]
    },
    autumn: {
      bpm: 60, density: 0.42, bright: 1300,
      chords: [
        { pad: ["B2", "F#3", "A3", "D4", "C#5"], bass: "B1" },
        { pad: ["G2", "D3", "F#3", "B3", "A4"], bass: "G1" },
        { pad: ["F#2", "D3", "A3", "C#4", "E4"], bass: "F#1" },
        { pad: ["E2", "B2", "D3", "G3", "F#4"], bass: "E1" }
      ],
      scale: ["F#4", "A4", "B4", "C#5", "D5", "E5", "F#5"]
    },
    winter: {
      bpm: 52, density: 0.25, bright: 900,
      chords: [
        { pad: ["B2", "F#3", "C#4", "D4"], bass: null },
        { pad: ["G2", "D3", "F#3", "C#4"], bass: null },
        { pad: ["E2", "B2", "D3", "F#3", "G3"], bass: null },
        { pad: ["F#2", "C#3", "E3", "B3"], bass: null }
      ],
      scale: ["F#4", "B4", "C#5", "D5", "F#5"]
    },
    title: {
      bpm: 56, density: 0.3, bright: 1100,
      chords: [
        { pad: ["D3", "A3", "E4", "F#4"], bass: "D2" },
        { pad: ["B2", "F#3", "D4", "E4"], bass: "B1" },
        { pad: ["G2", "D3", "A3", "B3"], bass: "G1" },
        { pad: ["G2", "D3", "A3", "C#4"], bass: "A1" }
      ],
      scale: ["A4", "C#5", "D5", "E5", "F#5"]
    }
  };
  const MOTIF = [["A4", 0, 1.5], ["C#5", 2, 0.5], ["D5", 2.5, 1.5], ["B4", 4, 0.5], ["A4", 4.5, 0.5], ["F#4", 5, 2]];

  let mood = "title";
  let ambience = { season: "summer", weather: "clear", dawn: 0 };
  let nextBarTime = 0, bar = 0, timer = 0;

  // ------------------------------------------------------------ grafo audio
  function init() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.ratio.value = 3;
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.8;
    master.connect(comp); comp.connect(ctx.destination);

    verb = ctx.createConvolver();
    verb.buffer = impulse(3.2, 2.6);
    verbSend = ctx.createGain(); verbSend.gain.value = 0.9;
    verbSend.connect(verb); verb.connect(master);

    musicBus = ctx.createGain(); musicBus.gain.value = 0.55; musicBus.connect(master);
    ambBus = ctx.createGain(); ambBus.gain.value = 0.5; ambBus.connect(master);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.7; sfxBus.connect(master);
    const mSend = ctx.createGain(); mSend.gain.value = 0.45; musicBus.connect(mSend); mSend.connect(verbSend);
    const aSend = ctx.createGain(); aSend.gain.value = 0.25; ambBus.connect(aSend); aSend.connect(verbSend);

    // lo stiramento del nastro: un LFO lento che fa oscillare l'intonazione di pochi cent
    wow = ctx.createOscillator(); wow.frequency.value = 0.33;
    const wowAmt = ctx.createGain(); wowAmt.gain.value = 7;
    wow.connect(wowAmt); wow.start();
    wow.amount = wowAmt;

    startHiss();
    startAmbience();
  }

  function impulse(sec, decay) {
    const len = Math.floor(ctx.sampleRate * sec);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  let noiseBuf = null;
  function noise() {
    if (noiseBuf) return noiseBuf;
    const len = ctx.sampleRate * 3;
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    let b = 0;
    for (let i = 0; i < len; i++) { b = 0.97 * b + 0.03 * (Math.random() * 2 - 1); d[i] = b * 4 + (Math.random() * 2 - 1) * 0.3; }
    return noiseBuf;
  }

  function startHiss() {
    // fruscio di nastro e qualche crepitio, appena sotto la soglia
    const src = ctx.createBufferSource(); src.buffer = noise(); src.loop = true;
    const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 3500;
    const g = ctx.createGain(); g.gain.value = 0.018;
    src.connect(hp); hp.connect(g); g.connect(musicBus); src.start();
  }

  // ------------------------------------------------------------ strumenti
  function env(g, t, a, peak, d) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }

  function wobble(o) {
    // collega lo stiramento del nastro e lo stacca quando la nota finisce, per non accumulare nodi
    wow.amount.connect(o.detune);
    o.addEventListener("ended", () => { try { wow.amount.disconnect(o.detune); } catch (e) { /* già staccato */ } });
  }

  function pad(freqs, t, dur, bright) {
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.linearRampToValueAtTime(0.05, t + 2.2);
    out.gain.setValueAtTime(0.05, t + dur - 1.2);
    out.gain.linearRampToValueAtTime(0.0001, t + dur + 2.5);
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.Q.value = 0.4;
    lp.frequency.setValueAtTime(bright * 0.5, t);
    lp.frequency.linearRampToValueAtTime(bright, t + dur * 0.5);
    lp.frequency.linearRampToValueAtTime(bright * 0.6, t + dur + 2);
    lp.connect(out); out.connect(musicBus);
    freqs.forEach((f, i) => {
      for (const det of [-6, 6]) {
        const o = ctx.createOscillator();
        o.type = i === 0 ? "triangle" : "sawtooth";
        o.frequency.value = f;
        o.detune.value = det;
        wobble(o);
        const g = ctx.createGain(); g.gain.value = i === 0 ? 0.6 : 0.22;
        o.connect(g); g.connect(lp);
        o.start(t); o.stop(t + dur + 3);
      }
    });
  }

  function epiano(f, t, vel = 0.5, len = 2.6) {
    // FM: una portante e un modulatore che si spegne, come un rebbio colpito
    const car = ctx.createOscillator(); car.frequency.value = f;
    const mod = ctx.createOscillator(); mod.frequency.value = f * 1.0;
    const mg = ctx.createGain();
    mg.gain.setValueAtTime(f * 1.6 * vel, t);
    mg.gain.exponentialRampToValueAtTime(f * 0.05, t + 0.6);
    mod.connect(mg); mg.connect(car.frequency);
    wobble(car);
    const g = ctx.createGain();
    env(g, t, 0.008, 0.13 * vel, len);
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    car.connect(g);
    if (pan) { pan.pan.value = (Math.random() - 0.5) * 0.6; g.connect(pan); pan.connect(musicBus); } else g.connect(musicBus);
    car.start(t); mod.start(t); car.stop(t + len + 0.2); mod.stop(t + len + 0.2);
  }

  function bass(f, t, dur) {
    const o = ctx.createOscillator(); o.type = "sine"; o.frequency.value = f;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.12, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.03, t + dur * 0.8);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(musicBus);
    o.start(t); o.stop(t + dur + 0.1);
  }

  function bell(f, t, vel = 0.5, len = 3.2) {
    // carillon: fondamentale e armoniche inarmoniche, per il tema
    [[1, 1], [2.76, 0.35], [5.4, 0.12]].forEach(([r, a]) => {
      const o = ctx.createOscillator(); o.frequency.value = f * r;
      const g = ctx.createGain();
      env(g, t, 0.004, 0.09 * vel * a, len / r);
      o.connect(g); g.connect(musicBus);
      o.start(t); o.stop(t + len + 0.1);
    });
  }

  // ------------------------------------------------------------ sequencer
  function scheduleBar(t) {
    const m = MOODS[mood] || MOODS.summer;
    const beat = 60 / m.bpm;
    const barDur = beat * 4;
    const chord = m.chords[Math.floor(bar / 2) % m.chords.length];
    if (bar % 2 === 0) {
      pad(chord.pad.map(N), t, barDur * 2, m.bright);
      if (chord.bass) bass(N(chord.bass), t, barDur * 1.6);
    }
    // arpeggi radi del piano elettrico
    const tones = chord.pad.slice(1).map(N);
    for (let i = 0; i < 8; i++) {
      if (Math.random() < m.density * (i % 2 ? 0.35 : 0.7)) {
        const swing = i % 2 ? beat * 0.08 : 0;
        epiano(tones[(i * 3 + bar) % tones.length] * 2, t + i * beat / 2 + swing, 0.25 + Math.random() * 0.3);
      }
    }
    // ogni otto battute, a volte, il tema; altrimenti una frase breve sulla scala
    if (bar % 8 === 4 && Math.random() < 0.7) {
      MOTIF.forEach(([n, at, d]) => epiano(N(n), t + at * beat / 2, 0.55, d * beat + 1.2));
    } else if (Math.random() < m.density) {
      let idx = Math.floor(Math.random() * m.scale.length);
      const notes = 2 + Math.floor(Math.random() * 3);
      for (let k = 0; k < notes; k++) {
        idx = Math.max(0, Math.min(m.scale.length - 1, idx + (Math.random() < 0.6 ? -1 : 1)));
        epiano(N(m.scale[idx]), t + beat * (1 + k * 1.5) + Math.random() * 0.05, 0.4, 2.4);
      }
    }
    bar++;
    return barDur;
  }

  function tick() {
    if (!ctx) return;
    while (nextBarTime < ctx.currentTime + 0.6) {
      nextBarTime += scheduleBar(nextBarTime);
    }
    scheduleAmbience();
  }

  // ------------------------------------------------------------ suoni della collina
  let rainNode = null, windNode = null, ambT = 0;

  function loopNoise(type, freq, q, gain) {
    const src = ctx.createBufferSource(); src.buffer = noise(); src.loop = true;
    src.playbackRate.value = 0.7 + Math.random() * 0.3;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.value = 0;
    src.connect(f); f.connect(g); g.connect(ambBus); src.start();
    return { src, f, g, target: gain };
  }

  function startAmbience() {
    rainNode = loopNoise("lowpass", 2200, 0.3, 0.32);
    windNode = loopNoise("bandpass", 420, 0.8, 0.14);
    ambT = ctx.currentTime;
  }

  function cricket(t) {
    const o = ctx.createOscillator(); o.type = "sine"; o.frequency.value = 4300 + Math.random() * 500;
    const g = ctx.createGain(); g.gain.value = 0;
    const pulses = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < pulses; i++) {
      const s = t + i * 0.045;
      g.gain.setValueAtTime(0, s);
      g.gain.linearRampToValueAtTime(0.012, s + 0.008);
      g.gain.linearRampToValueAtTime(0, s + 0.03);
    }
    const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    o.connect(g);
    if (p) { p.pan.value = Math.random() * 2 - 1; g.connect(p); p.connect(ambBus); } else g.connect(ambBus);
    o.start(t); o.stop(t + pulses * 0.05 + 0.05);
  }

  function bird(t) {
    const o = ctx.createOscillator(); o.type = "sine";
    const g = ctx.createGain();
    const base = 2400 + Math.random() * 1600;
    const n = 2 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) {
      const s = t + i * (0.09 + Math.random() * 0.06);
      o.frequency.setValueAtTime(base * (1 + Math.random() * 0.2), s);
      o.frequency.exponentialRampToValueAtTime(base * (0.7 + Math.random() * 0.5), s + 0.07);
      g.gain.setValueAtTime(0, s);
      g.gain.linearRampToValueAtTime(0.02, s + 0.01);
      g.gain.linearRampToValueAtTime(0, s + 0.07);
    }
    const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    o.connect(g);
    if (p) { p.pan.value = Math.random() * 1.6 - 0.8; g.connect(p); p.connect(ambBus); } else g.connect(ambBus);
    o.start(t); o.stop(t + n * 0.16 + 0.1);
  }

  function scheduleAmbience() {
    const now = ctx.currentTime;
    const a = ambience;
    const rainOn = a.weather === "rain";
    const windy = a.season !== "summer" || a.weather === "frost";
    rainNode.g.gain.setTargetAtTime(rainOn ? rainNode.target : 0, now, 1.5);
    windNode.g.gain.setTargetAtTime(windy ? windNode.target : 0.03, now, 2);
    windNode.f.frequency.setTargetAtTime(300 + Math.sin(now * 0.13) * 160 + Math.sin(now * 0.31) * 80, now, 0.8);
    while (ambT < now + 0.6) {
      ambT += 0.25;
      if (a.season === "summer" && a.dawn < 0.6 && !rainOn && Math.random() < 0.35) cricket(ambT);
      if (a.season !== "winter" && a.dawn > 0.45 && !rainOn && Math.random() < 0.05 + a.dawn * 0.06) bird(ambT);
      if (rainOn && Math.random() < 0.5) drop(ambT);
    }
  }

  function drop(t) {
    const o = ctx.createOscillator(); o.type = "sine";
    o.frequency.setValueAtTime(1800 + Math.random() * 1500, t);
    o.frequency.exponentialRampToValueAtTime(500, t + 0.04);
    const g = ctx.createGain(); env(g, t, 0.002, 0.012, 0.05);
    o.connect(g); g.connect(ambBus); o.start(t); o.stop(t + 0.08);
  }

  // ------------------------------------------------------------ effetti
  const SFX = {
    phone(t) {
      // due vibrazioni sul legno del comodino
      for (const s of [0, 0.42]) {
        const o = ctx.createOscillator(); o.type = "square"; o.frequency.value = 150;
        const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 420;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, t + s);
        g.gain.linearRampToValueAtTime(0.07, t + s + 0.02);
        g.gain.setValueAtTime(0.07, t + s + 0.26);
        g.gain.linearRampToValueAtTime(0, t + s + 0.3);
        o.connect(lp); lp.connect(g); g.connect(sfxBus);
        o.start(t + s); o.stop(t + s + 0.32);
      }
    },
    stone(t) {
      // un sasso che tocca l'acqua: tonfo che scende e uno schizzo
      const o = ctx.createOscillator(); o.type = "sine";
      o.frequency.setValueAtTime(900, t);
      o.frequency.exponentialRampToValueAtTime(180, t + 0.12);
      const g = ctx.createGain(); env(g, t, 0.003, 0.12, 0.18);
      o.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + 0.25);
      const n = ctx.createBufferSource(); n.buffer = noise();
      const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 2500; bp.Q.value = 0.8;
      const ng = ctx.createGain(); env(ng, t + 0.01, 0.005, 0.08, 0.25);
      n.connect(bp); bp.connect(ng); ng.connect(sfxBus); n.start(t, Math.random()); n.stop(t + 0.4);
    },
    play(t) { motif(t); },
    wind(t) {
      const n = ctx.createBufferSource(); n.buffer = noise();
      const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.Q.value = 1.2;
      bp.frequency.setValueAtTime(250, t);
      bp.frequency.linearRampToValueAtTime(700, t + 1.8);
      bp.frequency.linearRampToValueAtTime(300, t + 3.6);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.2, t + 1.6);
      g.gain.linearRampToValueAtTime(0, t + 3.8);
      n.connect(bp); bp.connect(g); g.connect(sfxBus); n.start(t); n.stop(t + 4);
    },
    rain() { /* la pioggia la fa l'ambiente */ },
    door() { /* riservato */ }
  };

  function motif(t) {
    const beat = 60 / 64;
    MOTIF.forEach(([n, at, d]) => bell(N(n), t + at * beat / 2, 0.8, d * beat + 2.4));
  }

  // ------------------------------------------------------------ API
  function start() {
    init();
    if (!ctx) return;
    if (ctx.state === "suspended") ctx.resume();
    if (started) return;
    started = true;
    nextBarTime = ctx.currentTime + 0.2;
    clearInterval(timer);
    timer = setInterval(tick, 120);
    document.addEventListener("visibilitychange", () => {
      if (!ctx) return;
      if (document.hidden) ctx.suspend(); else if (!muted) ctx.resume();
    });
  }

  function setMood(name, amb) {
    if (MOODS[name]) mood = name;
    if (amb) Object.assign(ambience, amb);
  }

  function setDawn(p) { ambience.dawn = p; }

  function toggleMute() {
    muted = !muted;
    try { localStorage.setItem(KEY_MUTE, muted ? "1" : "0"); } catch (e) { /* privato */ }
    if (ctx) {
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(muted ? 0 : 0.8, ctx.currentTime, 0.15);
      if (!muted && ctx.state === "suspended") ctx.resume();
    }
    return muted;
  }

  function isMuted() { return muted; }

  function sfx(name) {
    if (!ctx || muted || !SFX[name]) return;
    SFX[name](ctx.currentTime + 0.02);
  }

  // una nota sulla scala del momento: per i minigiochi, così chi gioca suona la canzone
  function note(i = 0, vel = 0.6) {
    if (!ctx || muted) return;
    const m = MOODS[mood] || MOODS.summer;
    const n = m.scale[((i % m.scale.length) + m.scale.length) % m.scale.length];
    epiano(N(n), ctx.currentTime + 0.01, vel, 1.8);
  }

  function ding() { note(Math.floor(Math.random() * 5), 0.5); }

  function miss() {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = "triangle";
    o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(150, t + 0.2);
    const g = ctx.createGain(); env(g, t, 0.005, 0.05, 0.25);
    o.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + 0.3);
  }

  return { start, setMood, setDawn, toggleMute, isMuted, sfx, note, ding, miss, playMotif: () => sfx("play") };
})();
