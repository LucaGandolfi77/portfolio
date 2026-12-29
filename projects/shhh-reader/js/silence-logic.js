/* SHHH — pure silence state machine (threshold / fade, hysteresis, grace, calibration). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ShhhSilence = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var DEFAULTS = {
    mode: 'threshold',
    threshold: -20,
    hysteresis: 3,
    gracePeriod: 1.5,
    floor: -40,
    ceiling: -15
  };

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function smoothLevel(prev, dB, factor) {
    var f = factor === undefined ? 0.85 : factor;
    if (!Number.isFinite(prev) || prev <= -59.9) return Number.isFinite(dB) ? dB : -60;
    return prev * f + (Number.isFinite(dB) ? dB : -60) * (1 - f);
  }

  function dbToNorm(dB, minDb, maxDb) {
    var lo = minDb === undefined ? -55 : minDb;
    var hi = maxDb === undefined ? -5 : maxDb;
    return clamp((Number(dB) + Math.abs(lo)) / (hi - lo), 0, 1);
  }

  function computeFadeOpacity(dB, floor, ceiling) {
    if (!(ceiling > floor)) return 1;
    var t = clamp((Number(dB) - floor) / (ceiling - floor), 0, 1);
    return 1 - t;
  }

  function calibrate(levels, margin) {
    var list = (levels || []).filter(function (v) { return Number.isFinite(v); }).slice().sort(function (a, b) { return a - b; });
    if (!list.length) return -20;
    var idx = Math.min(list.length - 1, Math.floor(list.length * 0.75));
    return Math.round(clamp(list[idx] + (margin === undefined ? 8 : margin), -50, -5));
  }

  function SilenceEngine(initial) {
    this.settings = Object.assign({}, DEFAULTS, initial || {});
    this.overlay = false;
    this.graceUntil = 0;
    this.opacity = 1;
    this.levelDb = -60;
    this.state = 'quiet';
  }

  SilenceEngine.prototype.configure = function (patch) {
    this.settings = Object.assign({}, this.settings, patch || {});
    if (this.settings.mode === 'fade') {
      this.overlay = false;
      this.graceUntil = 0;
    }
    return this;
  };

  SilenceEngine.prototype.update = function (dB, nowMs) {
    var s = this.settings;
    var level = Number.isFinite(dB) ? dB : -60;
    var t = Number.isFinite(nowMs) ? nowMs : 0;
    this.levelDb = level;
    if (s.mode === 'fade') {
      this.overlay = false;
      this.graceUntil = 0;
      var k = clamp((level - s.floor) / Math.max(1e-6, s.ceiling - s.floor), 0, 1);
      this.opacity = 1 - k;
      this.state = k >= 0.7 ? 'loud' : (k >= 0.35 ? 'warn' : 'quiet');
      return { mode: 'fade', overlay: false, opacity: this.opacity, veil: k, state: this.state, graceRemaining: 0 };
    }
    if (level > s.threshold) {
      this.overlay = true;
      this.graceUntil = 0;
    } else if (this.overlay) {
      if (level < s.threshold - s.hysteresis) {
        if (!this.graceUntil) this.graceUntil = t + s.gracePeriod * 1000;
        if (t >= this.graceUntil) {
          this.overlay = false;
          this.graceUntil = 0;
        }
      } else {
        this.graceUntil = 0;
      }
    }
    this.opacity = 1;
    this.state = level > s.threshold ? 'loud' : (level > s.threshold - s.hysteresis ? 'warn' : 'quiet');
    return {
      mode: 'threshold',
      overlay: this.overlay,
      opacity: 1,
      veil: this.overlay ? 1 : 0,
      state: this.state,
      graceRemaining: this.graceUntil ? Math.max(0, this.graceUntil - t) : 0
    };
  };

  return {
    DEFAULTS: DEFAULTS,
    clamp: clamp,
    smoothLevel: smoothLevel,
    dbToNorm: dbToNorm,
    computeFadeOpacity: computeFadeOpacity,
    calibrate: calibrate,
    SilenceEngine: SilenceEngine
  };
});
