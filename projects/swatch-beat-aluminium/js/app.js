/* Beat Aluminium — interface controller (LCD segments, clock modes, alarm,
   chrono, timer, backlight, audio, settings, install prompt). */
(function () {
  'use strict';

  var Core = window.BeatCore;
  if (!Core) return;

  var STORAGE_KEY = 'pf.swatchBeatAluminium.v1';
  var ALARM_KEY_STORAGE = 'pf.swatchBeatAluminium.alarmKey';
  var SNOOZE_STORAGE = 'pf.swatchBeatAluminium.snooze';
  var PUBLIC_MODES = ['beat', 'time', 'alarm', 'chrono', 'timer', 'world', 'date', 'metronome', 'calc'];
  var SECRET_MODES = ['run'];
  var KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
  var MODE_LABEL = {
    beat: 'BEAT',
    time: 'ORA',
    alarm: 'SVEGLIA',
    chrono: 'CHRONO',
    timer: 'TIMER',
    world: 'WORLD',
    date: 'DATA',
    metronome: 'BPM',
    calc: 'CALC',
    run: 'RUN'
  };
  var MODE_NAME = {
    beat: 'Internet Time',
    time: 'Ora locale',
    alarm: 'Sveglia',
    chrono: 'Cronometro',
    timer: 'Timer',
    world: 'Fusi orari',
    date: 'Calendario',
    metronome: 'Metronomo',
    calc: 'Calcolatrice',
    run: 'Beat Run'
  };

  var SEGMENTS = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
  var SEG_SHAPES = {
    a: '12,4 48,4 42,12 18,12',
    f: '6,11 13,18 13,42 6,49 1,43 1,17',
    b: '54,11 59,17 59,43 54,49 47,42 47,18',
    g: '13,50 19,44 41,44 47,50 41,56 19,56',
    e: '6,55 13,62 13,81 6,88 1,82 1,60',
    c: '54,55 59,60 59,82 54,88 47,81 47,62',
    d: '12,95 48,95 42,87 18,87'
  };
  var AT_GLYPH = [
    '01110',
    '10001',
    '10111',
    '10101',
    '10111',
    '10000',
    '01111'
  ];

  function $(id) {
    return document.getElementById(id);
  }

  var els = {
    watch: $('watch'),
    stage: document.querySelector('.watch-stage'),
    caseEl: $('case'),
    lcd: $('lcd'),
    lcdMain: $('lcdMain'),
    lcdGame: $('lcdGame'),
    lcdSub: $('lcdSub'),
    annMode: $('annMode'),
    annRun: $('annRun'),
    annPm: $('annPm'),
    annBell: $('annBell'),
    bezelTicks: $('bezelTicks'),
    readBeat: $('readBeat'),
    readBmt: $('readBmt'),
    readLocal: $('readLocal'),
    readDate: $('readDate'),
    readBeatFraction: $('readBeatFraction'),
    beatProgress: $('beatProgress'),
    beatFill: $('beatFill'),
    beatMarker: $('beatMarker'),
    dockMode: $('dockMode'),
    hintMode: $('hintMode'),
    hintLight: $('hintLight'),
    hintStart: $('hintStart'),
    hintReset: $('hintReset'),
    contextRow: $('contextRow'),
    contextLabel: $('contextLabel'),
    ctxMinus: $('ctxMinus'),
    ctxPlus: $('ctxPlus'),
    btnInstall: $('btnInstall'),
    btnInstallSheet: $('btnInstallSheet'),
    btnStudioTop: $('btnStudioTop'),
    btnStudio: $('btnStudio'),
    offlinePill: $('offlinePill'),
    offlineText: $('offlineText'),
    sheet: $('sheet'),
    sheetBackdrop: $('sheetBackdrop'),
    btnHeaderSound: $('btnHeaderSound'),
    btnHeaderSettings: $('btnHeaderSettings'),
    btnCloseSheet: $('btnCloseSheet'),
    calcPad: $('calcPad'),
    studio: $('studio'),
    studioBackdrop: $('studioBackdrop'),
    btnCloseStudio: $('btnCloseStudio'),
    studioStage: $('studioStage'),
    studioFrame: $('studioFrame'),
    studioBadge: $('studioBadge'),
    studioTitle: $('studioTitle'),
    studioDesc: $('studioDesc'),
    studioHint: $('studioHint'),
    btnStudioPrev: $('btnStudioPrev'),
    btnStudioSpin: $('btnStudioSpin'),
    btnStudioNext: $('btnStudioNext'),
    setUse24h: $('setUse24h'),
    setSound: $('setSound'),
    setHaptics: $('setHaptics'),
    setTilt: $('setTilt'),
    toast: $('toast'),
    appVersion: $('appVersion')
  };

  function loadSaved() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return Core.sanitizeSaved(null);
      return Core.sanitizeSaved(JSON.parse(raw));
    } catch (error) {
      return Core.sanitizeSaved(null);
    }
  }

  function loadAlarmKey() {
    try {
      return window.sessionStorage.getItem(ALARM_KEY_STORAGE) || '';
    } catch (error) {
      return '';
    }
  }

  function storeAlarmKey(key) {
    try {
      window.sessionStorage.setItem(ALARM_KEY_STORAGE, key);
    } catch (error) {
      /* ignore storage failures */
    }
  }

  function loadSnoozeUntil() {
    try {
      var raw = Number(window.sessionStorage.getItem(SNOOZE_STORAGE));
      if (!Number.isFinite(raw) || raw <= 0) return 0;
      // Keep a pending snooze across reloads, but ignore stale values.
      return raw + 5 * 60000 >= Date.now() ? raw : 0;
    } catch (error) {
      return 0;
    }
  }

  function storeSnoozeUntil(ms) {
    try {
      if (ms > 0) window.sessionStorage.setItem(SNOOZE_STORAGE, String(ms));
      else window.sessionStorage.removeItem(SNOOZE_STORAGE);
    } catch (error) {
      /* ignore storage failures */
    }
  }

  var saved = loadSaved();
  var state = {
    mode: saved.mode,
    lightOn: false,
    lightTimer: 0,
    ringing: null,
    ringingTimer: 0,
    alarmEdit: null,
    lastAlarmKey: loadAlarmKey(),
    snoozeUntil: loadSnoozeUntil(),
    settings: saved,
    dateDetail: false,
    calc: Core.calcClear(),
    metronome: { running: false, nextAt: 0, beat: 0, last: 0 },
    run: { over: false, score: 0, jumpH: 0, vy: 0, obstacles: [], spawnAt: 0, lastPerf: 0, frame: 0 },
    studio: {
      open: false,
      frame: 0,
      spinning: true,
      ufo: false,
      taps: 0,
      lastTap: 0,
      dragging: false,
      dragMoved: false,
      dragX: 0,
      dragFrame: 0,
      lastStep: 0
    },
    partyTimer: 0,
    bezelTaps: 0,
    bezelTapAt: 0,
    konami: [],
    chrono: { running: false, elapsed: 0, startedAt: 0 },
    timer: {
      running: false,
      durationMs: Core.timerDurationFromMinutes(saved.timerMinutes),
      remaining: Core.timerDurationFromMinutes(saved.timerMinutes),
      startedAt: 0
    },
    audioCtx: null,
    deferredInstall: null,
    toastTimer: 0,
    switchTimer: 0,
    displayKey: '',
    displayUnits: [],
    hintKey: '',
    readKey: '',
    ariaKey: '',
    lastProgressKey: ''
  };

  function saveSettings() {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          use24h: state.settings.use24h,
          sound: state.settings.sound,
          haptics: state.settings.haptics,
          tilt: state.settings.tilt,
          mode: state.settings.mode,
          alarm: state.settings.alarm,
          timerMinutes: state.settings.timerMinutes,
          metronomeBpm: state.settings.metronomeBpm,
          worldCity: state.settings.worldCity,
          runUnlocked: state.settings.runUnlocked,
          runBest: state.settings.runBest
        })
      );
    } catch (error) {
      /* storage may be disabled: the watch keeps working in memory */
    }
  }

  function setText(node, text) {
    if (node && node.textContent !== text) node.textContent = text;
  }

  function toast(message, duration) {
    if (!els.toast) return;
    els.toast.textContent = message;
    els.toast.classList.add('is-visible');
    window.clearTimeout(state.toastTimer);
    state.toastTimer = window.setTimeout(function () {
      els.toast.classList.remove('is-visible');
    }, duration || 1500);
  }

  /* ------------------------------------------------------------ bezel ticks */

  function buildBezelTicks() {
    if (!els.bezelTicks) return;
    var ns = 'http://www.w3.org/2000/svg';
    for (var i = 0; i < 12; i += 1) {
      var angle = (i / 12) * Math.PI * 2 - Math.PI / 2;
      var main = i % 3 === 0;
      var r1 = main ? 149 : 151;
      var r2 = 157;
      var line = document.createElementNS(ns, 'line');
      line.setAttribute('x1', (200 + Math.cos(angle) * r1).toFixed(1));
      line.setAttribute('y1', (200 + Math.sin(angle) * r1).toFixed(1));
      line.setAttribute('x2', (200 + Math.cos(angle) * r2).toFixed(1));
      line.setAttribute('y2', (200 + Math.sin(angle) * r2).toFixed(1));
      if (main) line.setAttribute('stroke-width', '2');
      line.setAttribute('opacity', main ? '0.75' : '0.42');
      els.bezelTicks.appendChild(line);
    }
  }

  /* ------------------------------------------------------------ LCD display */

  function svgEl(tag, attrs) {
    var node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        node.setAttribute(key, attrs[key]);
      });
    }
    return node;
  }

  function makeDigit() {
    var svg = svgEl('svg', {
      viewBox: '0 0 60 100',
      class: 'seg-digit',
      'aria-hidden': 'true',
      focusable: 'false'
    });
    var polys = {};
    SEGMENTS.forEach(function (seg) {
      var poly = svgEl('polygon', { points: SEG_SHAPES[seg], 'data-seg': seg });
      svg.appendChild(poly);
      polys[seg] = poly;
    });
    return { type: 'digit', node: svg, polys: polys, mask: '' };
  }

  function makeAt() {
    var svg = svgEl('svg', {
      viewBox: '0 0 30 70',
      class: 'seg-at',
      'aria-hidden': 'true',
      focusable: 'false'
    });
    AT_GLYPH.forEach(function (row, y) {
      for (var x = 0; x < row.length; x += 1) {
        if (row.charAt(x) !== '1') continue;
        svg.appendChild(
          svgEl('rect', {
            x: (x * 6).toString(),
            y: (y * 10).toString(),
            width: '5.6',
            height: '9.3',
            rx: '0.9'
          })
        );
      }
    });
    return { type: 'at', node: svg };
  }

  function makeColon() {
    var span = document.createElement('span');
    span.className = 'seg-sep';
    span.setAttribute('aria-hidden', 'true');
    span.appendChild(document.createElement('i'));
    span.appendChild(document.createElement('i'));
    return { type: 'colon', node: span };
  }

  function makeDot() {
    var span = document.createElement('span');
    span.className = 'seg-dot';
    span.setAttribute('aria-hidden', 'true');
    return { type: 'dot', node: span };
  }

  function makeDash() {
    var span = document.createElement('span');
    span.className = 'seg-dash';
    span.setAttribute('aria-hidden', 'true');
    return { type: 'dash', node: span };
  }

  function makeBlank() {
    var span = document.createElement('span');
    span.className = 'seg-blank';
    span.setAttribute('aria-hidden', 'true');
    return { type: 'blank', node: span };
  }

  function rebuildDisplay(tokens) {
    els.lcdMain.textContent = '';
    state.displayUnits = [];
    for (var i = 0; i < tokens.length; i += 1) {
      var ch = tokens.charAt(i);
      var unit;
      if (ch >= '0' && ch <= '9') {
        unit = makeDigit();
        unit.digitIndex = state.displayUnits.filter(function (u) { return u.type === 'digit'; }).length;
      } else if (ch === '@') {
        unit = makeAt();
      } else if (ch === ':') {
        unit = makeColon();
      } else if (ch === '.') {
        unit = makeDot();
      } else if (ch === '-') {
        unit = makeDash();
      } else {
        unit = makeBlank();
      }
      els.lcdMain.appendChild(unit.node);
      state.displayUnits.push(unit);
    }
    state.displayKey = tokens.replace(/[0-9]/g, '#');
  }

  function renderDisplay(tokens, opts) {
    var key = tokens.replace(/[0-9]/g, '#');
    if (key !== state.displayKey) rebuildDisplay(tokens);
    var digitCursor = 0;
    for (var i = 0; i < state.displayUnits.length; i += 1) {
      var unit = state.displayUnits[i];
      var ch = tokens.charAt(Math.min(i, tokens.length - 1));
      if (unit.type === 'digit') {
        var mask = Core.SEGMENTS[ch] || [];
        var maskKey = mask.join('');
        if (unit.mask !== maskKey) {
          unit.mask = maskKey;
          SEGMENTS.forEach(function (seg) {
            unit.polys[seg].classList.toggle('on', mask.indexOf(seg) !== -1);
          });
        }
        var blinkThis = opts && opts.blinkAll && opts.blinkOff;
        if (opts && opts.blinkIndexes && opts.blinkIndexes.indexOf(digitCursor) !== -1 && opts.blinkOff) {
          blinkThis = true;
        }
        unit.node.classList.toggle('is-blink-off', Boolean(blinkThis));
        unit.node.classList.toggle('is-dim', Boolean(opts && opts.dimAll && !blinkThis));
        digitCursor += 1;
      } else if (unit.type === 'colon') {
        unit.node.classList.toggle('is-off', Boolean(opts && opts.colonOn === false));
      } else if (unit.type === 'dash') {
        unit.node.classList.toggle('is-blink-off', Boolean(opts && opts.blinkAll && opts.blinkOff));
      }
    }
  }

  /* ------------------------------------------------------------ audio */

  function ensureAudio() {
    if (!state.audioCtx) {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      try {
        state.audioCtx = new Ctx();
      } catch (error) {
        return null;
      }
    }
    if (state.audioCtx.state === 'suspended') {
      state.audioCtx.resume().catch(function () {});
    }
    return state.audioCtx;
  }

  function tone(ctx, freq, start, duration, volume, type) {
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.006);
    gain.gain.setValueAtTime(volume, start + duration - 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  function pulse(pattern) {
    if (!state.settings.haptics) return;
    if (typeof navigator.vibrate !== 'function') return;
    try {
      navigator.vibrate(pattern);
    } catch (error) {
      /* haptics are best-effort */
    }
  }

  function beep(kind) {
    switch (kind) {
      case 'start':
        pulse([12, 26, 12]);
        break;
      case 'stop':
        pulse(18);
        break;
      case 'error':
        pulse([28, 36, 28]);
        break;
      case 'jump':
        pulse(10);
        break;
      case 'tick':
        pulse(5);
        break;
      default:
        pulse(7);
        break;
    }
    if (!state.settings.sound) return;
    var ctx = ensureAudio();
    if (!ctx) return;
    var now = ctx.currentTime + 0.01;
    switch (kind) {
      case 'start':
        tone(ctx, 1568, now, 0.055, 0.055);
        tone(ctx, 1568, now, 0.055, 0.02, 'triangle');
        tone(ctx, 2093, now + 0.065, 0.075, 0.05);
        tone(ctx, 3136, now + 0.065, 0.06, 0.018, 'triangle');
        break;
      case 'stop':
        tone(ctx, 1318, now, 0.05, 0.05);
        tone(ctx, 1046, now + 0.055, 0.07, 0.045);
        break;
      case 'jump':
        tone(ctx, 1760, now, 0.05, 0.045);
        tone(ctx, 2637, now + 0.05, 0.06, 0.03, 'triangle');
        break;
      case 'tick':
        tone(ctx, 1760, now, 0.028, 0.035);
        break;
      case 'error':
        tone(ctx, 330, now, 0.09, 0.06);
        tone(ctx, 262, now + 0.1, 0.11, 0.055);
        break;
      default:
        tone(ctx, 1480, now, 0.035, 0.045);
        tone(ctx, 2960, now, 0.025, 0.014, 'triangle');
        break;
    }
  }

  function beepMetronome(accent) {
    pulse(accent ? [16, 20, 16] : 8);
    if (!state.settings.sound) return;
    var ctx = ensureAudio();
    if (!ctx) return;
    var now = ctx.currentTime + 0.005;
    tone(ctx, accent ? 2093 : 1568, now, accent ? 0.055 : 0.035, accent ? 0.08 : 0.05);
    if (accent) tone(ctx, 4186, now, 0.035, 0.02, 'triangle');
  }

  function playJingle() {
    if (!state.settings.sound) return;
    var ctx = ensureAudio();
    if (!ctx) return;
    var now = ctx.currentTime + 0.01;
    var notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568, 2093];
    notes.forEach(function (freq, i) {
      tone(ctx, freq, now + i * 0.09, 0.11, 0.055);
      tone(ctx, freq * 2, now + i * 0.09, 0.08, 0.018, 'triangle');
    });
  }

  function beepRing(kind) {
    pulse(kind === 'alarm' ? [220, 110, 220] : [110, 70, 110, 70, 160]);
    if (!state.settings.sound) return;
    var ctx = ensureAudio();
    if (!ctx) return;
    var now = ctx.currentTime + 0.01;
    if (kind === 'alarm') {
      // Classic digital-watch alarm: two groups of four alternating beeps.
      for (var g = 0; g < 2; g += 1) {
        for (var i = 0; i < 4; i += 1) {
          var t = now + g * 0.54 + i * 0.115;
          tone(ctx, i % 2 ? 2093 : 2637, t, 0.072, 0.07);
          tone(ctx, i % 2 ? 4186 : 5274, t, 0.05, 0.02, 'triangle');
        }
      }
    } else {
      // Timer expiry: bright triple rising chirp.
      for (var j = 0; j < 3; j += 1) {
        var start = now + j * 0.19;
        tone(ctx, 2637, start, 0.08, 0.065);
        tone(ctx, 3520, start + 0.09, 0.065, 0.045, 'triangle');
      }
    }
  }

  /* ------------------------------------------------------------ lighting */

  function syncLight() {
    els.watch.dataset.light = state.lightOn ? 'on' : 'off';
  }

  function triggerLight() {
    state.lightOn = true;
    syncLight();
    window.clearTimeout(state.lightTimer);
    state.lightTimer = window.setTimeout(function () {
      state.lightOn = false;
      syncLight();
      forceHintRefresh();
    }, 5200);
  }

  function toggleLight() {
    if (state.lightOn) {
      state.lightOn = false;
      window.clearTimeout(state.lightTimer);
      syncLight();
    } else {
      triggerLight();
    }
    beep('click');
    forceHintRefresh();
  }

  /* ------------------------------------------------------------ chrono & timer */

  function chronoElapsed(perf) {
    return state.chrono.elapsed + (state.chrono.running ? Math.max(0, perf - state.chrono.startedAt) : 0);
  }

  function toggleChrono(perf) {
    if (state.chrono.running) {
      state.chrono.elapsed = chronoElapsed(perf);
      state.chrono.running = false;
      beep('stop');
      toast('Chrono in pausa');
    } else {
      if (state.chrono.elapsed >= 99 * 60000 + 59999) state.chrono.elapsed = 0;
      state.chrono.startedAt = perf;
      state.chrono.running = true;
      beep('start');
      toast('Chrono avviato');
    }
    forceHintRefresh();
  }

  function resetChrono() {
    if (state.chrono.running) {
      beep('error');
      toast('Ferma prima il chrono');
      return;
    }
    if (state.chrono.elapsed === 0) {
      beep('click');
      return;
    }
    state.chrono.elapsed = 0;
    beep('click');
    toast('Chrono azzerato');
  }

  function timerRemaining(perf) {
    if (!state.timer.running) return state.timer.remaining;
    return Math.max(0, state.timer.remaining - Math.max(0, perf - state.timer.startedAt));
  }

  function toggleTimer(perf) {
    if (state.timer.running) {
      state.timer.remaining = timerRemaining(perf);
      state.timer.running = false;
      beep('stop');
      toast('Timer in pausa');
    } else {
      if (state.timer.remaining <= 0) state.timer.remaining = state.timer.durationMs;
      state.timer.startedAt = perf;
      state.timer.running = true;
      beep('start');
      toast('Timer avviato');
    }
    forceHintRefresh();
  }

  function resetTimer() {
    state.timer.running = false;
    state.timer.remaining = state.timer.durationMs;
    beep('click');
    toast('Timer reimpostato');
    forceHintRefresh();
  }

  function setTimerMinutes(minutes) {
    state.settings.timerMinutes = Core.clamp(Math.round(minutes), 1, 99);
    state.timer.durationMs = Core.timerDurationFromMinutes(state.settings.timerMinutes);
    state.timer.remaining = state.timer.durationMs;
    state.timer.running = false;
    saveSettings();
  }

  /* ------------------------------------------------------------ extra modes */

  function activeModes() {
    return state.settings.runUnlocked ? PUBLIC_MODES.concat(SECRET_MODES) : PUBLIC_MODES;
  }

  function activeCity() {
    return Core.WORLD_CITIES[state.settings.worldCity] || Core.WORLD_CITIES[0];
  }

  function cycleCity(delta) {
    state.settings.worldCity = Core.adjustCityIndex(state.settings.worldCity, delta);
    saveSettings();
    beep('tick');
    forceHintRefresh();
  }

  function metronomeInterval() {
    return Core.metronomeIntervalMs(state.settings.metronomeBpm);
  }

  function toggleMetronome(perf) {
    if (state.metronome.running) {
      state.metronome.running = false;
      state.metronome.beat = 0;
      beep('stop');
      toast('Metronomo fermo');
    } else {
      state.metronome.running = true;
      state.metronome.beat = 0;
      state.metronome.last = 0;
      state.metronome.nextAt = perf + 50;
      beep('start');
      toast('Metronomo avviato');
    }
    forceHintRefresh();
  }

  function stopMetronome(silent) {
    if (!state.metronome.running) return;
    state.metronome.running = false;
    state.metronome.beat = 0;
    if (!silent) beep('stop');
    forceHintRefresh();
  }

  function adjustMetronomeBpm(delta, perf) {
    var next = Core.adjustBpm(state.settings.metronomeBpm, delta);
    if (next === state.settings.metronomeBpm) return;
    state.settings.metronomeBpm = next;
    if (state.metronome.running) state.metronome.nextAt = perf + metronomeInterval();
    saveSettings();
    beep('tick');
    forceHintRefresh();
  }

  function updateMetronome(perf) {
    if (!state.metronome.running) return;
    var interval = metronomeInterval();
    if (!state.metronome.nextAt) state.metronome.nextAt = perf + 50;
    if (perf >= state.metronome.nextAt) {
      var accent = state.metronome.beat === 0;
      beepMetronome(accent);
      state.metronome.last = state.metronome.beat;
      state.metronome.beat = (state.metronome.beat + 1) % 4;
      state.metronome.nextAt += interval;
      if (state.metronome.nextAt < perf) state.metronome.nextAt = perf + interval;
    }
  }

  function calcSymbol(op) {
    if (op === '*') return '×';
    if (op === '/') return '÷';
    if (op === '-') return '−';
    return '+';
  }

  function calcSubline() {
    var c = state.calc;
    if (c.error) return 'ERRORE · PREMI C';
    if (c.op !== null && c.previous !== null) {
      var left = Core.calcFormat(c.previous);
      if (left === null) left = '?';
      var right = c.overwrite ? '' : ' ' + c.current;
      return ('CALCOLO · ' + left + ' ' + calcSymbol(c.op) + right).slice(0, 28);
    }
    return 'CALCOLATRICE · MAX 8 CIFRE';
  }

  function calcInput(key) {
    if (state.ringing) {
      stopRinging();
      return;
    }
    state.calc = Core.calcPress(state.calc, key);
    beep(key === 'C' ? 'stop' : key === '=' ? 'start' : 'tick');
    if (key === '=' || key === 'C') flashDisplay();
    forceHintRefresh();
  }

  /* ------------------------------------------------------------ Beat Run (secret) */

  var RUN_PLAYER_X = 14;
  var RUN_PLAYER_W = 9;
  var RUN_PLAYER_H = 12;

  function resetRun() {
    state.run = {
      over: false,
      score: 0,
      jumpH: 0,
      vy: 0,
      obstacles: [],
      spawnAt: 0,
      lastPerf: 0,
      frame: 0
    };
    forceHintRefresh();
  }

  function runJumpOrRestart() {
    if (state.mode !== 'run') return;
    if (state.run.over) {
      resetRun();
      beep('start');
      flashDisplay();
      return;
    }
    if (state.run.jumpH <= 0 && state.run.vy <= 0) {
      state.run.jumpH = 0.1;
      state.run.vy = 118;
      beep('jump');
    }
  }

  function drawRun(perf, color) {
    var canvas = els.lcdGame;
    if (!canvas) return;
    if (!canvas.ctx) {
      try {
        canvas.ctx = canvas.getContext('2d');
      } catch (error) {
        canvas.ctx = null;
      }
    }
    var ctx = canvas.ctx;
    if (!ctx) return;
    var w = canvas.width;
    var h = canvas.height;
    if (!color) color = getComputedStyle(els.lcd).color || '#172226';
    var groundY = h - 10;
    var r = state.run;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = color;

    // ground dots
    for (var gx = 0; gx < w; gx += 5) ctx.fillRect(gx, groundY, 3, 1);
    // sky dust
    ctx.globalAlpha = 0.34;
    ctx.fillRect(18, 10, 2, 2);
    ctx.fillRect(72, 7, 2, 2);
    ctx.fillRect(104, 12, 2, 2);
    ctx.globalAlpha = 1;

    // player
    var top = groundY - RUN_PLAYER_H - r.jumpH;
    ctx.fillRect(RUN_PLAYER_X + 1, top, RUN_PLAYER_W - 2, 5);
    ctx.fillRect(RUN_PLAYER_X, top + 4, RUN_PLAYER_W, 5);
    if (r.over) {
      ctx.clearRect(RUN_PLAYER_X + 2, top + 1, 2, 2);
      ctx.clearRect(RUN_PLAYER_X + 6, top + 1, 2, 2);
      ctx.fillRect(RUN_PLAYER_X + 1, top + 9, 3, 3);
      ctx.fillRect(RUN_PLAYER_X + 5, top + 9, 3, 3);
    } else {
      var stride = Math.floor((r.frame / 6) % 2);
      ctx.fillRect(RUN_PLAYER_X + 1 + stride, top + 9, 3, 3);
      ctx.fillRect(RUN_PLAYER_X + 5 - stride, top + 9, 3, 3);
    }

    // obstacles
    for (var i = 0; i < r.obstacles.length; i += 1) {
      var o = r.obstacles[i];
      var bx = Math.round(o.x);
      var by = groundY - o.h;
      ctx.fillRect(bx, by, o.w, o.h);
      ctx.fillRect(bx + 1, by - 2, 2, 2);
      ctx.fillRect(bx + o.w - 3, by - 3, 2, 3);
    }

    // subtle score bar at top right
    var points = Math.min(24, r.score);
    ctx.globalAlpha = 0.45;
    ctx.fillRect(w - 28, 5, 20, 1);
    if (points > 0) ctx.fillRect(w - 28, 5, Math.max(1, Math.round((points / 24) * 20)), 1);
    ctx.globalAlpha = 1;
    void perf;
  }

  function updateRun(perf) {
    if (state.mode !== 'run' || !els.lcdGame) return;
    var r = state.run;
    var color = getComputedStyle(els.lcd).color || '#172226';
    if (r.over || state.ringing) {
      r.lastPerf = perf;
      drawRun(perf, color);
      return;
    }
    if (!r.lastPerf) {
      r.lastPerf = perf;
      r.spawnAt = perf + 900;
      drawRun(perf, color);
      return;
    }
    var dt = Math.min(0.05, (perf - r.lastPerf) / 1000);
    r.lastPerf = perf;
    var w = els.lcdGame.width;
    var h = els.lcdGame.height;
    var groundY = h - 10;
    var speed = 48 + Math.min(42, r.score * 2.2);

    if (r.jumpH > 0 || r.vy > 0) {
      r.jumpH += r.vy * dt;
      r.vy -= 430 * dt;
      if (r.jumpH <= 0) {
        r.jumpH = 0;
        r.vy = 0;
      }
    }

    if (perf >= r.spawnAt) {
      var oh = 9 + Math.floor(Math.random() * 8);
      var ow = 5 + Math.floor(Math.random() * 5);
      r.obstacles.push({ x: w + 2, w: ow, h: oh, passed: false });
      r.spawnAt = perf + ((54 + Math.random() * 30) / speed) * 1000;
    }

    var playerTop = groundY - RUN_PLAYER_H - r.jumpH;
    for (var i = r.obstacles.length - 1; i >= 0; i -= 1) {
      var o = r.obstacles[i];
      o.x -= speed * dt;
      if (!o.passed && o.x + o.w < RUN_PLAYER_X) {
        o.passed = true;
        r.score += 1;
        beep('tick');
      }
      var hitX = o.x + o.w > RUN_PLAYER_X && o.x < RUN_PLAYER_X + RUN_PLAYER_W;
      var hitY = groundY - o.h < playerTop + RUN_PLAYER_H && groundY > playerTop;
      if (hitX && hitY) {
        r.over = true;
        r.vy = 0;
        beep('error');
        if (r.score > state.settings.runBest) {
          state.settings.runBest = r.score;
          saveSettings();
          toast('Nuovo record · ' + Core.pad(r.score, 3) + ' PT');
        } else {
          toast('Game Over · ' + Core.pad(r.score, 3) + ' PT');
        }
        flashDisplay();
        forceHintRefresh();
        break;
      }
      if (o.x + o.w < -4) r.obstacles.splice(i, 1);
    }
    r.frame += 1;
    drawRun(perf, color);
  }

  /* ------------------------------------------------------------ 3D studio */

  function pad2(value) {
    return String(value).padStart(2, '0');
  }

  function studioCount() {
    return state.studio.ufo ? 16 : 24;
  }

  function studioSrc(frame) {
    return state.studio.ufo
      ? './models3d/frames/ufo-' + pad2(frame) + '.png'
      : './models3d/frames/beat-' + pad2(frame) + '.png';
  }

  function syncStudio() {
    var count = studioCount();
    state.studio.frame = ((state.studio.frame % count) + count) % count;
    var src = studioSrc(state.studio.frame);
    if (els.studioFrame.getAttribute('src') !== src) els.studioFrame.setAttribute('src', src);
    els.studioStage.setAttribute('aria-valuemax', String(count - 1));
    els.studioStage.setAttribute('aria-valuenow', String(state.studio.frame));
    els.studioFrame.alt = state.studio.ufo
      ? 'Y2K UFO, modello 3D easter egg renderizzato con Blender'
      : 'Modello 3D dello Swatch Beat Aluminium renderizzato con Blender';
    els.studioBadge.textContent = state.studio.ufo ? 'EASTER EGG · Y2K UFO' : 'BLENDER · 24 FRAME';
    els.studioTitle.textContent = state.studio.ufo ? 'Y2K UFO' : 'Beat Aluminium';
    els.studioDesc.textContent = state.studio.ufo
      ? 'Trasmissione dall’anno 2000: il disco volante segreto generato con Blender 5.3. Sono 16 frame, ma il tempo di Internet non si ferma.'
      : 'Cassa in alluminio, lunetta incisa, bracciale a maglie e LCD: modello procedurale generato con Blender 5.3 e renderizzato in 24 frame. Trascina per ruotarlo.';
    els.studioHint.textContent = state.studio.ufo
      ? 'Segreto sbloccato: altri 5 tocchi per tornare all’orologio'
      : 'Trascina o usa ← → per ruotare · tocca 5 volte il modello per un segreto';
    els.btnStudioSpin.setAttribute('aria-pressed', state.studio.spinning ? 'true' : 'false');
    els.btnStudioSpin.textContent = state.studio.spinning ? 'Auto-rotazione' : 'Auto spenta';
  }

  function openStudio() {
    if (state.studio.open) return;
    if (els.sheet.classList.contains('is-open')) closeSheet();
    ensureAudio();
    state.studio.open = true;
    state.studio.lastStep = performance.now() + 320;
    els.studio.hidden = false;
    document.body.classList.add('modal-open');
    syncStudio();
    els.studioStage.focus({ preventScroll: true });
    beep('click');
  }

  function closeStudio() {
    if (!state.studio.open) return;
    state.studio.open = false;
    state.studio.dragging = false;
    els.studio.hidden = true;
    document.body.classList.remove('modal-open');
    beep('click');
    if (document.activeElement && typeof document.activeElement.blur === 'function') {
      document.activeElement.blur();
    }
  }

  function stepStudio(delta) {
    state.studio.spinning = false;
    state.studio.frame += delta;
    syncStudio();
    pulse(6);
  }

  function toggleStudioSpin() {
    state.studio.spinning = !state.studio.spinning;
    state.studio.lastStep = performance.now();
    syncStudio();
    pulse(8);
  }

  function updateStudio(perf) {
    if (!state.studio.open || !state.studio.spinning || state.studio.dragging || reducedMotion) return;
    if (!state.studio.lastStep) state.studio.lastStep = perf;
    if (perf - state.studio.lastStep >= 115) {
      state.studio.lastStep = perf;
      state.studio.frame = (state.studio.frame + 1) % studioCount();
      syncStudio();
    }
  }

  function studioTap() {
    var now = performance.now();
    if (now - state.studio.lastTap > 2400) state.studio.taps = 0;
    state.studio.lastTap = now;
    state.studio.taps += 1;
    if (state.studio.taps < 5) return;
    state.studio.taps = 0;
    state.studio.ufo = !state.studio.ufo;
    state.studio.frame = 0;
    syncStudio();
    if (state.studio.ufo) {
      toast('EASTER EGG · Y2K UFO');
      playJingle();
      pulse([30, 30, 30, 30, 120]);
      beep('start');
    } else {
      toast('Bentornato, Beat Aluminium');
      beep('stop');
    }
  }

  /* ------------------------------------------------------------ easter eggs */

  function startParty(duration) {
    els.watch.dataset.party = 'on';
    window.clearTimeout(state.partyTimer);
    state.partyTimer = window.setTimeout(function () {
      els.watch.dataset.party = 'off';
    }, duration || 6500);
    toast('EASTER EGG · PARTY BEAT');
    playJingle();
    pulse([40, 40, 40, 40, 80]);
  }

  function registerBezelTap() {
    var now = performance.now();
    if (now - state.bezelTapAt > 1600) state.bezelTaps = 0;
    state.bezelTapAt = now;
    state.bezelTaps += 1;
    if (state.bezelTaps >= 7) {
      state.bezelTaps = 0;
      ensureAudio();
      startParty(6500);
    }
  }

  function handleKonamiKey(key) {
    var norm = key && key.length === 1 ? key.toLowerCase() : key;
    state.konami.push(norm);
    if (state.konami.length > KONAMI.length) state.konami.shift();
    if (state.konami.length === KONAMI.length && state.konami.every(function (k, i) { return k === KONAMI[i]; })) {
      state.konami = [];
      unlockSecret();
    }
  }

  function unlockSecret() {
    ensureAudio();
    if (!state.settings.runUnlocked) {
      state.settings.runUnlocked = true;
      state.settings.mode = 'run';
      state.mode = 'run';
      state.alarmEdit = null;
      saveSettings();
      resetRun();
      flashDisplay();
      startParty(4200);
      toast('SEGRETO SBLOCCATO · BEAT RUN');
      pulse([40, 30, 40, 30, 120]);
    } else {
      startParty(6000);
    }
    forceHintRefresh();
  }

  /* ------------------------------------------------------------ ringing */

  function startRinging(kind) {
    if (state.ringing) return;
    state.ringing = kind;
    beepRing(kind);
    window.clearInterval(state.ringingTimer);
    state.ringingTimer = window.setInterval(function () {
      beepRing(kind);
    }, kind === 'alarm' ? 1500 : 1100);
    forceHintRefresh();
  }

  function stopRinging() {
    if (!state.ringing) return null;
    var was = state.ringing;
    state.ringing = null;
    window.clearInterval(state.ringingTimer);
    state.ringingTimer = 0;
    beep('stop');
    toast(was === 'alarm' ? 'Sveglia fermata' : 'Timer fermato');
    forceHintRefresh();
    return was;
  }

  function clearSnooze() {
    state.snoozeUntil = 0;
    storeSnoozeUntil(0);
  }

  function snoozeAlarm() {
    if (state.ringing !== 'alarm') return;
    var now = new Date();
    state.ringing = null;
    window.clearInterval(state.ringingTimer);
    state.ringingTimer = 0;
    state.snoozeUntil = Core.snoozeUntil(now.getTime(), Core.SNOOZE_MINUTES);
    storeSnoozeUntil(state.snoozeUntil);
    state.lastAlarmKey = Core.alarmOccurrenceKey(now);
    storeAlarmKey(state.lastAlarmKey);
    toast('Sveglia rinviata · ' + Core.formatSnoozeTime(state.snoozeUntil));
    beep('tick');
    forceHintRefresh();
  }

  function maybeTriggerAlarm(now) {
    if (state.ringing) return;
    var ms = now.getTime();
    if (state.snoozeUntil) {
      if (Core.isSnoozeDue(ms, state.snoozeUntil)) {
        state.snoozeUntil = 0;
        storeSnoozeUntil(0);
        state.lastAlarmKey = 'snooze:' + Core.alarmOccurrenceKey(now);
        storeAlarmKey(state.lastAlarmKey);
        startRinging('alarm');
      }
      return;
    }
    if (!Core.isAlarmDue(now, state.settings.alarm)) return;
    var key = Core.alarmOccurrenceKey(now);
    if (key === state.lastAlarmKey) return;
    state.lastAlarmKey = key;
    storeAlarmKey(key);
    startRinging('alarm');
  }

  /* ------------------------------------------------------------ actions */

  function flashDisplay() {
    if (!els.lcdMain) return;
    els.lcdMain.classList.remove('is-switching');
    void els.lcdMain.offsetWidth;
    els.lcdMain.classList.add('is-switching');
    window.clearTimeout(state.switchTimer);
    state.switchTimer = window.setTimeout(function () {
      els.lcdMain.classList.remove('is-switching');
    }, 320);
  }

  function cycleMode() {
    var modes = activeModes();
    var index = modes.indexOf(state.mode);
    var next = modes[(index + 1) % modes.length];
    if (state.mode === 'metronome' && next !== 'metronome') stopMetronome(true);
    state.mode = next;
    state.settings.mode = state.mode;
    state.alarmEdit = null;
    if (next === 'run') resetRun();
    saveSettings();
    flashDisplay();
    beep('click');
    forceHintRefresh();
  }

  function adjustAlarm(delta) {
    if (!state.alarmEdit) return;
    state.settings.alarm = Core.adjustAlarmField(state.settings.alarm, state.alarmEdit, delta);
    saveSettings();
    beep('tick');
    if (state.settings.alarm.hour === 4 && state.settings.alarm.minute === 20) {
      toast('NICE · 04:20 ✓');
    }
    forceHintRefresh();
  }

  function adjustTimer(delta) {
    if (state.timer.running) return;
    setTimerMinutes(Core.adjustTimerMinutes(state.settings.timerMinutes, delta));
    beep('tick');
    forceHintRefresh();
  }

  function adjust(delta) {
    if (state.ringing) return;
    if (state.mode === 'alarm' && state.alarmEdit) adjustAlarm(delta);
    else if (state.mode === 'timer' && !state.timer.running) adjustTimer(delta);
    else if (state.mode === 'world') cycleCity(delta);
    else if (state.mode === 'metronome') adjustMetronomeBpm(delta, performance.now());
  }

  function handleStart(perf) {
    if (state.mode === 'beat' || state.mode === 'time' || state.mode === 'chrono') {
      toggleChrono(perf);
      return;
    }
    if (state.mode === 'alarm') {
      if (state.alarmEdit) {
        adjustAlarm(1);
      } else {
        state.settings.alarm = {
          hour: state.settings.alarm.hour,
          minute: state.settings.alarm.minute,
          enabled: !state.settings.alarm.enabled
        };
        if (!state.settings.alarm.enabled) clearSnooze();
        saveSettings();
        beep(state.settings.alarm.enabled ? 'start' : 'stop');
        toast(state.settings.alarm.enabled ? 'Sveglia accesa' : 'Sveglia spenta');
        forceHintRefresh();
      }
      return;
    }
    if (state.mode === 'timer') {
      toggleTimer(perf);
      return;
    }
    if (state.mode === 'world') {
      cycleCity(1);
      return;
    }
    if (state.mode === 'date') {
      state.dateDetail = !state.dateDetail;
      flashDisplay();
      beep('click');
      forceHintRefresh();
      return;
    }
    if (state.mode === 'metronome') {
      toggleMetronome(perf);
      return;
    }
    if (state.mode === 'calc') {
      calcInput('=');
      return;
    }
    if (state.mode === 'run') {
      runJumpOrRestart();
    }
  }

  function handleReset(perf) {
    if (state.mode === 'beat' || state.mode === 'time' || state.mode === 'chrono') {
      resetChrono();
      return;
    }
    if (state.mode === 'alarm') {
      if (state.alarmEdit === null) state.alarmEdit = 'hour';
      else if (state.alarmEdit === 'hour') state.alarmEdit = 'minute';
      else state.alarmEdit = null;
      beep('click');
      forceHintRefresh();
      return;
    }
    if (state.mode === 'timer') {
      resetTimer(perf);
      return;
    }
    if (state.mode === 'world') {
      state.settings.worldCity = 0;
      saveSettings();
      beep('click');
      toast('Roma · UTC+1');
      forceHintRefresh();
      return;
    }
    if (state.mode === 'date') {
      state.dateDetail = false;
      flashDisplay();
      beep('click');
      forceHintRefresh();
      return;
    }
    if (state.mode === 'metronome') {
      stopMetronome(true);
      state.settings.metronomeBpm = Core.BPM_DEFAULT;
      saveSettings();
      beep('click');
      forceHintRefresh();
      return;
    }
    if (state.mode === 'calc') {
      calcInput('C');
      return;
    }
    if (state.mode === 'run') {
      resetRun();
      beep('click');
      flashDisplay();
      forceHintRefresh();
    }
  }

  function handleAction(action) {
    ensureAudio();
    if (state.ringing) {
      if (state.ringing === 'alarm' && action === 'start') snoozeAlarm();
      else stopRinging();
      return;
    }
    var perf = performance.now();
    switch (action) {
      case 'mode':
        cycleMode();
        break;
      case 'light':
        toggleLight();
        break;
      case 'start':
        handleStart(perf);
        break;
      case 'reset':
        handleReset(perf);
        break;
      default:
        break;
    }
    forceHintRefresh();
  }

  function flashPressed(action) {
    var nodes = document.querySelectorAll('[data-action="' + action + '"]');
    nodes.forEach(function (node) {
      node.classList.add('is-pressed');
      window.setTimeout(function () {
        node.classList.remove('is-pressed');
      }, 140);
    });
  }

  /* ------------------------------------------------------------ sound toggle & sheet */

  function syncSoundUi() {
    els.setSound.checked = state.settings.sound;
    els.btnHeaderSound.setAttribute('aria-pressed', state.settings.sound ? 'true' : 'false');
    els.btnHeaderSound.setAttribute('aria-label', state.settings.sound ? 'Disattiva i suoni' : 'Attiva i suoni');
    els.btnHeaderSound.title = 'Suoni — S';
  }

  function toggleSound() {
    state.settings.sound = !state.settings.sound;
    saveSettings();
    syncSoundUi();
    if (state.settings.sound) beep('start');
    else pulse(14);
    toast(state.settings.sound ? 'Suoni attivati' : 'Suoni disattivati');
  }

  function openSheet() {
    els.sheetBackdrop.hidden = false;
    els.sheet.classList.add('is-open');
    els.sheet.setAttribute('aria-hidden', 'false');
    els.btnCloseSheet.focus({ preventScroll: true });
  }

  function closeSheet() {
    if (!els.sheet.classList.contains('is-open')) return;
    els.sheet.classList.remove('is-open');
    els.sheet.setAttribute('aria-hidden', 'true');
    window.setTimeout(function () {
      if (!els.sheet.classList.contains('is-open')) els.sheetBackdrop.hidden = true;
    }, 270);
    if (document.activeElement && typeof document.activeElement.blur === 'function') {
      document.activeElement.blur();
    }
  }

  function syncSettingsUi() {
    els.setUse24h.checked = state.settings.use24h;
    els.setHaptics.checked = state.settings.haptics;
    els.setTilt.checked = state.settings.tilt;
    syncSoundUi();
    if (!state.settings.tilt) resetTilt();
  }

  function showInstallButtons(visible) {
    els.btnInstall.hidden = !visible;
    els.btnInstallSheet.hidden = !visible;
  }

  function installApp() {
    if (!state.deferredInstall) {
      toast('Usa il menu del browser per installare l’app');
      return;
    }
    var promptEvent = state.deferredInstall;
    state.deferredInstall = null;
    showInstallButtons(false);
    promptEvent.prompt();
    promptEvent.userChoice
      .then(function (choice) {
        if (choice && choice.outcome === 'accepted') toast('Installazione avviata');
        else toast('Installazione annullata');
      })
      .catch(function () {});
  }

  function syncOfflineUi() {
    var standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true;
    var offline = window.navigator.onLine === false;
    els.offlinePill.classList.toggle('is-offline', offline);
    if (offline) setText(els.offlineText, 'Modalità offline');
    else if (standalone) setText(els.offlineText, 'Installata · offline pronta');
    else setText(els.offlineText, 'Offline pronta');
  }

  /* ------------------------------------------------------------ tilt */

  var reducedMotion =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function resetTilt() {
    els.watch.style.setProperty('--rx', '0deg');
    els.watch.style.setProperty('--ry', '0deg');
    els.watch.style.setProperty('--glare-x', '0%');
  }

  function onPointerMove(event) {
    if (!state.settings.tilt || reducedMotion || event.pointerType === 'touch') return;
    var rect = els.watch.getBoundingClientRect();
    var nx = Core.clamp((event.clientX - (rect.left + rect.width / 2)) / (rect.width / 2), -1, 1);
    var ny = Core.clamp((event.clientY - (rect.top + rect.height / 2)) / (rect.height / 2), -1, 1);
    els.watch.style.setProperty('--ry', (nx * 5.2).toFixed(2) + 'deg');
    els.watch.style.setProperty('--rx', (-ny * 4.2).toFixed(2) + 'deg');
    els.watch.style.setProperty('--glare-x', (nx * 16).toFixed(1) + '%');
  }

  /* ------------------------------------------------------------ render */

  function forceHintRefresh() {
    state.hintKey = '';
  }

  function updateHints() {
    var startHint;
    var resetHint;
    var contextVisible = false;
    var contextLabel = '';
    var contextDisabled = false;

    els.calcPad.hidden = state.mode !== 'calc' || Boolean(state.ringing);

    if (state.ringing) {
      startHint = state.ringing === 'alarm' ? 'snooze +5 min' : 'ferma suoneria';
      resetHint = 'ferma suoneria';
    } else if (state.mode === 'beat' || state.mode === 'time' || state.mode === 'chrono') {
      startHint = state.chrono.running ? 'ferma chrono' : 'avvia chrono';
      resetHint = 'azzera chrono';
    } else if (state.mode === 'alarm') {
      if (state.alarmEdit === 'hour') {
        startHint = '+1 ora';
        resetHint = 'passa ai minuti';
        contextVisible = true;
        contextLabel = 'MODIFICA ORE';
      } else if (state.alarmEdit === 'minute') {
        startHint = '+1 minuto';
        resetHint = 'fine modifica';
        contextVisible = true;
        contextLabel = 'MODIFICA MINUTI';
      } else {
        startHint = state.settings.alarm.enabled ? 'spegni sveglia' : 'accendi sveglia';
        resetHint = 'modifica ora';
        if (state.snoozeUntil) {
          contextVisible = true;
          contextLabel = 'SNOOZE · ' + Core.formatSnoozeTime(state.snoozeUntil);
          contextDisabled = true;
        }
      }
    } else if (state.mode === 'world') {
      startHint = 'prossima città';
      resetHint = 'torna a Roma';
      contextVisible = true;
      contextLabel = 'CITTÀ · ' + activeCity().name;
    } else if (state.mode === 'date') {
      startHint = state.dateDetail ? 'vista data' : 'giorno dell’anno';
      resetHint = 'vista data';
    } else if (state.mode === 'metronome') {
      startHint = state.metronome.running ? 'ferma metronomo' : 'avvia metronomo';
      resetHint = Core.BPM_DEFAULT + ' BPM';
      contextVisible = true;
      contextLabel = 'TEMPO · ' + state.settings.metronomeBpm + ' BPM';
    } else if (state.mode === 'calc') {
      startHint = 'calcola (=)';
      resetHint = 'cancella (C)';
    } else if (state.mode === 'run') {
      startHint = state.run.over ? 'ricomincia' : 'salta';
      resetHint = 'ricomincia';
    } else {
      if (state.timer.running) {
        startHint = 'pausa timer';
        resetHint = 'reimposta';
        contextVisible = true;
        contextLabel = 'TIMER IN CORSO';
        contextDisabled = true;
      } else {
        startHint = 'avvia timer';
        resetHint = 'reimposta';
        contextVisible = true;
        contextLabel = 'DURATA · ' + state.settings.timerMinutes + ' MIN';
      }
    }

    var key = [
      state.mode,
      state.chrono.running ? '1' : '0',
      state.alarmEdit || '-',
      state.settings.alarm.enabled ? '1' : '0',
      state.timer.running ? '1' : '0',
      state.settings.timerMinutes,
      state.lightOn ? '1' : '0',
      state.ringing || '-',
      state.snoozeUntil ? '1' : '0',
      state.dateDetail ? '1' : '0',
      state.settings.worldCity,
      state.settings.metronomeBpm,
      state.metronome.running ? '1' : '0',
      state.run.over ? '1' : '0'
    ].join('|');
    if (key === state.hintKey) return;
    state.hintKey = key;

    setText(els.dockMode, MODE_LABEL[state.mode]);
    setText(els.hintMode, 'cambia schermata');
    setText(els.hintLight, state.lightOn ? 'luce accesa' : 'retroilluminazione');
    setText(els.hintStart, startHint);
    setText(els.hintReset, resetHint);
    els.contextRow.hidden = !contextVisible;
    if (contextVisible) {
      setText(els.contextLabel, contextLabel);
      els.ctxMinus.disabled = contextDisabled;
      els.ctxPlus.disabled = contextDisabled;
    }
  }

  function updateLcd(now, perf) {
    var mode = state.mode;
    var tokens = '';
    var sub = '';
    var annMode = '';
    var bellOn = state.settings.alarm.enabled;
    var pmOn = false;
    var runOn = state.chrono.running;
    var colonOn = true;
    var blinkIndexes = null;
    var blinkAll = false;
    var dimAll = false;
    var blinkOff = Math.floor(perf / 430) % 2 === 1;

    if (mode === 'beat') {
      var beatFloat = Core.beatFloat(now);
      var beatNumber = Core.beatFromDate(now);
      var bmtParts = Core.bmtClock(now);
      var bDate = Core.bmtDateParts(now);
      tokens = '@' + Core.formatBeat(beatNumber);
      annMode = beatNumber === 420 ? 'NICE TIME' : 'INTERNET TIME';
      sub = 'BMT ' + Core.pad(bmtParts.hours) + ':' + Core.pad(bmtParts.minutes) + ':' + Core.pad(bmtParts.seconds) +
        ' · ' + Core.weekdayShort(bDate.weekday) + ' ' + Core.formatDateShort(bDate);
      pmOn = false;
      void beatFloat;
    } else if (mode === 'time') {
      var lp = Core.localParts(now, state.settings.use24h);
      tokens = Core.pad(lp.hours) + ':' + Core.pad(lp.minutes);
      annMode = 'LOCAL TIME';
      sub = Core.weekdayShort(lp.weekday) + ' ' + Core.formatDateShort(lp) + ' · ' + Core.utcOffsetLabel(now);
      pmOn = !state.settings.use24h && lp.suffix === 'PM';
      colonOn = lp.seconds % 2 === 0;
    } else if (mode === 'alarm') {
      var alarm = state.settings.alarm;
      tokens = Core.pad(alarm.hour) + ':' + Core.pad(alarm.minute);
      annMode = 'ALARM';
      bellOn = alarm.enabled || Boolean(state.ringing) || Boolean(state.snoozeUntil);
      if (state.ringing === 'alarm') {
        sub = 'SVEGLIA · START +5';
        blinkAll = true;
      } else if (state.alarmEdit === 'hour') {
        sub = 'MODIFICA ORE · +1';
        blinkIndexes = [0, 1];
      } else if (state.alarmEdit === 'minute') {
        sub = 'MODIFICA MINUTI · +1';
        blinkIndexes = [3, 4];
      } else if (state.snoozeUntil) {
        sub = 'SNOOZE · ' + Core.formatSnoozeTime(state.snoozeUntil);
      } else if (alarm.enabled && alarm.hour === 4 && alarm.minute === 20) {
        sub = 'NICE · 04:20';
      } else {
        sub = alarm.enabled ? 'ACCESA · 24H' : 'SPENTA · 24H';
        dimAll = !alarm.enabled;
      }
    } else if (mode === 'chrono') {
      var chronoText = Core.formatChrono(chronoElapsed(perf));
      tokens = chronoText;
      annMode = 'CHRONO';
      sub = state.chrono.running ? 'IN CORSO · 1/100 SEC' : 'FERMO · RESET AZZERA';
      runOn = state.chrono.running;
    } else if (mode === 'timer') {
      var remaining = timerRemaining(perf);
      var tParts = Core.timerParts(remaining);
      tokens = tParts.text;
      annMode = 'TIMER';
      if (state.ringing === 'timer') {
        sub = 'TEMPO SCADUTO · STOP';
        blinkAll = true;
      } else if (tParts.done) {
        sub = 'TEMPO SCADUTO';
      } else if (state.timer.running) {
        sub = 'CONTO ALLA ROVESCIA';
      } else if (state.timer.remaining === state.timer.durationMs) {
        sub = 'PRONTO · DURATA ' + state.settings.timerMinutes + ' MIN';
      } else {
        sub = 'IN PAUSA';
      }
      runOn = state.timer.running;
      colonOn = true;
    } else if (mode === 'world') {
      var city = activeCity();
      var cc = Core.cityClock(now, city.offset);
      tokens = Core.pad(cc.hours) + ':' + Core.pad(cc.minutes);
      annMode = 'WORLD TIME';
      sub = city.name + ' · ' + Core.weekdayShort(cc.weekday) + ' ' + Core.formatDateShort(cc) + ' · ' + Core.formatUtcOffset(city.offset);
      colonOn = cc.seconds % 2 === 0;
    } else if (mode === 'date') {
      var dlp = Core.localParts(now, true);
      var week = Core.isoWeek(now);
      var doy = Core.dayOfYear(now);
      annMode = 'CALENDARIO';
      if (state.dateDetail) {
        tokens = Core.pad(doy, 3);
        sub = 'GIORNO ' + doy + ' · ' + dlp.year + ' · SETT ' + week.week;
      } else {
        tokens = Core.pad(dlp.day) + '.' + Core.pad(dlp.month);
        sub = Core.weekdayShort(dlp.weekday) + ' ' + Core.formatDateLong(dlp) + ' · SETT ' + week.week;
      }
    } else if (mode === 'metronome') {
      var bpm = state.settings.metronomeBpm;
      tokens = String(bpm);
      annMode = 'METRONOMO';
      sub = state.metronome.running
        ? 'BATTERE ' + (state.metronome.last + 1) + '/4 · ' + bpm + ' BPM'
        : 'BPM · START PER AVVIARE';
      runOn = state.metronome.running;
    } else if (mode === 'calc') {
      tokens = Core.calcTokens(state.calc);
      annMode = 'CALC';
      sub = calcSubline();
      blinkAll = state.calc.error;
    } else if (mode === 'run') {
      tokens = '';
      annMode = 'BEAT RUN';
      sub = state.run.over
        ? 'GAME OVER · ' + Core.pad(state.run.score, 3) + ' PT · START'
        : 'SCORE ' + Core.pad(state.run.score, 3) + ' · BEST ' + Core.pad(state.settings.runBest, 3);
      runOn = !state.run.over;
    }

    els.watch.dataset.mode = mode;
    els.watch.dataset.ringing = state.ringing ? 'on' : 'off';
    els.watch.dataset.edit = state.alarmEdit || 'none';
    var isGame = mode === 'run';
    els.lcd.classList.toggle('is-game', isGame);
    els.lcdGame.hidden = !isGame;

    setText(els.annMode, annMode);
    els.annMode.classList.add('is-on');
    els.annRun.classList.toggle('is-on', runOn);
    els.annPm.classList.toggle('is-on', Boolean(pmOn));
    els.annBell.classList.toggle('is-on', Boolean(bellOn) && !(state.ringing && blinkOff));
    setText(els.lcdSub, sub);

    renderDisplay(tokens, {
      colonOn: colonOn,
      blinkIndexes: blinkIndexes,
      blinkAll: blinkAll,
      blinkOff: blinkOff,
      dimAll: dimAll
    });

    if (state.ringing === 'alarm') els.annBell.classList.add('is-on');
  }

  function updatePanel(now, perf) {
    var beatFloat = Core.beatFloat(now);
    var beat = Core.beatFromDate(now);
    var lp = Core.localParts(now, state.settings.use24h);
    var bDate = Core.bmtDateParts(now);
    var localStr = Core.formatLocalClockSeconds(now, state.settings.use24h);
    if (!state.settings.use24h) localStr += ' ' + lp.suffix;

    var key = [
      Core.formatBeat(beat),
      Core.pad(bDate.day) + Core.pad(bDate.month),
      localStr,
      Core.weekdayShort(lp.weekday) + lp.day,
      beatFloat.toFixed(1)
    ].join('|');
    if (key !== state.readKey) {
      state.readKey = key;
      setText(els.readBeat, '@' + Core.formatBeat(beat));
      setText(els.readBmt, Core.formatBmtClock(now));
      setText(els.readLocal, localStr);
      setText(els.readDate, Core.weekdayShort(lp.weekday) + ' ' + Core.formatDateLong(lp));
      els.readDate.title = Core.weekdayLong(lp.weekday) + ' ' + Core.formatDateLong(lp);
      setText(els.readBeatFraction, beatFloat.toFixed(1));
    }

    var pct = Core.clamp(beatFloat / 10, 0, 100);
    var pctKey = pct.toFixed(2);
    if (pctKey !== state.lastProgressKey) {
      state.lastProgressKey = pctKey;
      els.beatFill.style.width = pct.toFixed(2) + '%';
      els.beatMarker.style.left = pct.toFixed(2) + '%';
      els.beatProgress.setAttribute('aria-valuenow', String(Math.round(beatFloat)));
    }

    var aria = 'Display ' + MODE_NAME[state.mode] + ': ' + els.lcdMain.textContent;
    var ariaKey = state.mode + '|' + key + '|' + els.lcdSub.textContent + '|' + (state.ringing || '');
    if (ariaKey !== state.ariaKey) {
      state.ariaKey = ariaKey;
      els.lcd.setAttribute(
        'aria-label',
        'Display ' + state.mode + ': ' + els.lcdSub.textContent + ' — ' + Core.formatBeatTag(beat)
      );
      void aria;
      void perf;
    }
  }

  function tick() {
    var now = new Date();
    var perf = performance.now();

    maybeTriggerAlarm(now);

    if (state.timer.running && timerRemaining(perf) <= 0) {
      state.timer.remaining = 0;
      state.timer.running = false;
      startRinging('timer');
    }

    updateMetronome(perf);
    if (state.mode === 'run') updateRun(perf);
    updateStudio(perf);
    updateLcd(now, perf);
    updatePanel(now, perf);
    updateHints();

    window.requestAnimationFrame(tick);
  }

  /* ------------------------------------------------------------ wiring */

  function bind() {
    document.querySelectorAll('[data-action]').forEach(function (button) {
      button.addEventListener('click', function () {
        var action = button.getAttribute('data-action');
        flashPressed(action);
        handleAction(action);
      });
    });

    els.ctxMinus.addEventListener('click', function () {
      adjust(-1);
      flashPressed('reset');
    });

    els.ctxPlus.addEventListener('click', function () {
      adjust(1);
      flashPressed('reset');
    });

    els.btnHeaderSound.addEventListener('click', toggleSound);
    els.btnHeaderSettings.addEventListener('click', openSheet);
    els.btnCloseSheet.addEventListener('click', closeSheet);
    els.sheetBackdrop.addEventListener('click', closeSheet);

    document.querySelectorAll('[data-calc]').forEach(function (button) {
      button.addEventListener('click', function () {
        calcInput(button.getAttribute('data-calc'));
      });
    });

    if (els.lcdGame) {
      els.lcdGame.addEventListener('click', function () {
        if (state.mode !== 'run') return;
        if (state.ringing) {
          handleAction('start');
          return;
        }
        runJumpOrRestart();
      });
    }

    els.caseEl.addEventListener('click', function (event) {
      var target = event.target;
      if (target === els.lcdGame) return;
      if (target && target.closest && target.closest('.side-btn')) return;
      registerBezelTap();
    });

    els.btnStudioTop.addEventListener('click', openStudio);
    els.btnStudio.addEventListener('click', openStudio);
    els.btnCloseStudio.addEventListener('click', closeStudio);
    els.studioBackdrop.addEventListener('click', closeStudio);
    els.btnStudioPrev.addEventListener('click', function () {
      stepStudio(-1);
    });
    els.btnStudioNext.addEventListener('click', function () {
      stepStudio(1);
    });
    els.btnStudioSpin.addEventListener('click', toggleStudioSpin);

    els.studioStage.addEventListener('pointerdown', function (event) {
      if (event.button !== undefined && event.button !== 0) return;
      state.studio.dragging = true;
      state.studio.dragMoved = false;
      state.studio.dragX = event.clientX;
      state.studio.dragFrame = state.studio.frame;
      state.studio.spinning = false;
      syncStudio();
      try {
        els.studioStage.setPointerCapture(event.pointerId);
      } catch (error) {
        /* pointer capture is optional */
      }
    });

    els.studioStage.addEventListener('pointermove', function (event) {
      if (!state.studio.dragging) return;
      var dx = event.clientX - state.studio.dragX;
      if (Math.abs(dx) > 4) state.studio.dragMoved = true;
      var count = studioCount();
      var delta = Math.round(dx / 14);
      state.studio.frame = (((state.studio.dragFrame + delta) % count) + count) % count;
      syncStudio();
    });

    function endStudioDrag() {
      if (!state.studio.dragging) return;
      state.studio.dragging = false;
      state.studio.lastStep = performance.now();
      syncStudio();
    }

    els.studioStage.addEventListener('pointerup', endStudioDrag);
    els.studioStage.addEventListener('pointercancel', endStudioDrag);

    els.studioStage.addEventListener('click', function () {
      if (state.studio.dragMoved) {
        state.studio.dragMoved = false;
        return;
      }
      studioTap();
    });

    els.setUse24h.addEventListener('change', function () {
      state.settings.use24h = els.setUse24h.checked;
      saveSettings();
      beep('click');
      state.readKey = '';
      state.ariaKey = '';
    });

    els.setSound.addEventListener('change', function () {
      state.settings.sound = els.setSound.checked;
      saveSettings();
      syncSoundUi();
      if (state.settings.sound) beep('start');
      else pulse(14);
    });

    els.setHaptics.addEventListener('change', function () {
      state.settings.haptics = els.setHaptics.checked;
      saveSettings();
      beep('click');
    });

    els.setTilt.addEventListener('change', function () {
      state.settings.tilt = els.setTilt.checked;
      saveSettings();
      if (!state.settings.tilt) resetTilt();
      beep('click');
    });

    els.btnInstall.addEventListener('click', installApp);
    els.btnInstallSheet.addEventListener('click', installApp);

    els.stage.addEventListener('pointermove', onPointerMove);
    els.stage.addEventListener('pointerleave', resetTilt);

    document.addEventListener('keydown', function (event) {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      var target = event.target;
      var tag = target && target.tagName ? target.tagName : '';
      var sheetOpen = els.sheet.classList.contains('is-open');

      if (state.studio.open) {
        if (event.key === 'Escape' || event.key === 'v' || event.key === 'V') {
          event.preventDefault();
          closeStudio();
        } else if (event.key === 'ArrowLeft') {
          event.preventDefault();
          stepStudio(-1);
        } else if (event.key === 'ArrowRight') {
          event.preventDefault();
          stepStudio(1);
        } else if (event.key === ' ' || event.code === 'Space') {
          event.preventDefault();
          toggleStudioSpin();
        }
        return;
      }

      if (event.key === 'Escape') {
        if (sheetOpen) closeSheet();
        return;
      }
      if (sheetOpen) return;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      handleKonamiKey(event.key);

      if (state.mode === 'calc' && !state.ringing) {
        var calcKey = event.key;
        var mappedCalc = null;
        if (/^[0-9]$/.test(calcKey)) mappedCalc = calcKey;
        else if (calcKey === '.' || calcKey === ',') mappedCalc = '.';
        else if (calcKey === '+' || calcKey === '-' || calcKey === '*' || calcKey === '/') mappedCalc = calcKey;
        else if (calcKey === 'x' || calcKey === 'X') mappedCalc = '*';
        else if (calcKey === '=' || calcKey === 'Enter') mappedCalc = '=';
        else if (calcKey === 'c' || calcKey === 'C' || calcKey === 'Backspace' || calcKey === 'Delete') mappedCalc = 'C';
        if (mappedCalc) {
          event.preventDefault();
          calcInput(mappedCalc);
          return;
        }
      }

      if (event.key === 'm' || event.key === 'M') {
        event.preventDefault();
        flashPressed('mode');
        handleAction('mode');
      } else if (event.key === 'l' || event.key === 'L') {
        event.preventDefault();
        flashPressed('light');
        handleAction('light');
      } else if (event.key === 'r' || event.key === 'R') {
        event.preventDefault();
        flashPressed('reset');
        handleAction('reset');
      } else if (event.key === 's' || event.key === 'S') {
        event.preventDefault();
        toggleSound();
      } else if (event.key === 'v' || event.key === 'V') {
        event.preventDefault();
        openStudio();
      } else if (event.key === ' ' || event.code === 'Space') {
        if (tag === 'BUTTON') return;
        event.preventDefault();
        flashPressed('start');
        handleAction('start');
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        if (state.mode === 'run') {
          flashPressed('start');
          handleAction('start');
        } else {
          adjust(1);
        }
      } else if (event.key === 'ArrowDown') {
        event.preventDefault();
        adjust(-1);
      }
    });

    window.addEventListener('online', syncOfflineUi);
    window.addEventListener('offline', syncOfflineUi);

    window.addEventListener('beforeinstallprompt', function (event) {
      event.preventDefault();
      state.deferredInstall = event;
      showInstallButtons(true);
    });

    window.addEventListener('appinstalled', function () {
      state.deferredInstall = null;
      showInstallButtons(false);
      syncOfflineUi();
      toast('Beat Aluminium installata');
    });

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.ready
        .then(function () {
          syncOfflineUi();
        })
        .catch(function () {});
    }
  }

  function init() {
    buildBezelTicks();
    syncSettingsUi();
    syncOfflineUi();
    showInstallButtons(false);
    els.setUse24h.checked = state.settings.use24h;
    els.setSound.checked = state.settings.sound;
    els.setHaptics.checked = state.settings.haptics;
    els.setTilt.checked = state.settings.tilt;
    syncSoundUi();
    bind();
    if (state.mode === 'run') resetRun();
    updateLcd(new Date(), performance.now());
    updatePanel(new Date(), performance.now());
    updateHints();
    window.requestAnimationFrame(tick);
  }

  window.__BEAT_ALUMINIUM__ = {
    getState: function () {
      return {
        mode: state.mode,
        light: state.lightOn,
        ringing: state.ringing,
        snoozeUntil: state.snoozeUntil,
        alarmEdit: state.alarmEdit,
        settings: JSON.parse(JSON.stringify(state.settings)),
        chronoRunning: state.chrono.running,
        timerRunning: state.timer.running,
        metronomeRunning: state.metronome.running,
        calc: JSON.parse(JSON.stringify(state.calc)),
        dateDetail: state.dateDetail,
        runOver: state.run.over,
        runScore: state.run.score,
        studioOpen: state.studio.open,
        studioUfo: state.studio.ufo,
        party: els.watch.dataset.party === 'on'
      };
    },
    action: handleAction,
    adjust: adjust,
    openStudio: openStudio,
    calcInput: calcInput
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
