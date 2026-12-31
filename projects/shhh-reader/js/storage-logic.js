/* SHHH — pure persistence/stats helpers (defaults, legacy migration, streaks, weekly series). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ShhhStorage = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var SETTINGS_KEY = 'pf.shhh.v2';
  var STATS_KEY = 'pf.shhh.stats.v2';
  var GOAL_SECONDS = 300;

  var DEFAULT_SETTINGS = {
    mode: 'threshold',
    threshold: -20,
    hysteresis: 3,
    gracePeriod: 1.5,
    floor: -40,
    ceiling: -15,
    micChoice: null,
    sound: true
  };

  var DEFAULT_STATS = {
    today: 0,
    total: 0,
    streak: 0,
    bestStreak: 0,
    pages: 0,
    focusMinutes: 0,
    lastGoalDay: null,
    day: null,
    history: {}
  };

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function pad(n) { return String(n).padStart(2, '0'); }
  function dayKey(date) { return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate()); }
  function yesterdayKey(date) { var d = new Date(date.getTime()); d.setDate(d.getDate() - 1); return dayKey(d); }
  function legacyDayKey(date) { return date.getFullYear() + '-' + (date.getMonth() + 1) + '-' + date.getDate(); }
  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  function finite(v, fallback) { var n = Number(v); return Number.isFinite(n) ? n : fallback; }

  function sanitizeSettings(raw) {
    var s = Object.assign({}, DEFAULT_SETTINGS);
    if (!raw || typeof raw !== 'object') return s;
    if (raw.mode === 'fade' || raw.mode === 'threshold') s.mode = raw.mode;
    s.threshold = Math.round(clamp(finite(raw.threshold, s.threshold), -50, -5));
    s.hysteresis = Math.round(clamp(finite(raw.hysteresis, s.hysteresis), 1, 8));
    s.gracePeriod = Math.round(clamp(finite(raw.gracePeriod, s.gracePeriod), 0.5, 5) * 10) / 10;
    s.floor = Math.round(clamp(finite(raw.floor, s.floor), -55, -10));
    s.ceiling = Math.round(clamp(finite(raw.ceiling, s.ceiling), -40, 0));
    if (s.ceiling <= s.floor + 4) s.ceiling = Math.min(0, s.floor + 10);
    if (['granted', 'denied', 'skipped'].includes(raw.micChoice)) s.micChoice = raw.micChoice;
    if (typeof raw.sound === 'boolean') s.sound = raw.sound;
    return s;
  }

  function emptyStats(now) {
    var out = clone(DEFAULT_STATS);
    out.day = dayKey(now || new Date());
    return out;
  }

  function sanitizeStats(raw, now) {
    var date = now || new Date();
    var today = dayKey(date);
    var out = emptyStats(date);
    if (!raw || typeof raw !== 'object') return out;
    out.total = Math.max(0, Math.round(finite(raw.total, 0)));
    out.streak = Math.max(0, Math.round(finite(raw.streak, 0)));
    out.bestStreak = Math.max(out.streak, Math.round(finite(raw.bestStreak, out.streak)));
    out.pages = Math.max(0, Math.round(finite(raw.pages, 0)));
    out.focusMinutes = Math.max(0, Math.round(finite(raw.focusMinutes, 0)));
    out.day = today;
    out.today = raw.day === today ? Math.max(0, Math.round(finite(raw.today, 0))) : 0;
    if (typeof raw.lastGoalDay === 'string') out.lastGoalDay = raw.lastGoalDay;
    var hist = {};
    if (raw.history && typeof raw.history === 'object') {
      var keys = Object.keys(raw.history).sort().slice(-21);
      keys.forEach(function (k) {
        var v = Math.max(0, Math.round(finite(raw.history[k], 0)));
        hist[k] = v;
      });
    }
    if (out.today > 0) hist[today] = out.today;
    out.history = hist;
    return out;
  }

  function migrateLegacy(legacy, now) {
    var date = now || new Date();
    var src = legacy || {};
    var oldSettings = src.settings || {};
    var settings = sanitizeSettings({
      mode: src.mode || 'threshold',
      threshold: oldSettings.threshold,
      hysteresis: oldSettings.hysteresis,
      gracePeriod: oldSettings.gracePeriod,
      floor: oldSettings.floor,
      ceiling: oldSettings.ceiling,
      micChoice: src.micChoice
    });
    var oldStats = src.stats || {};
    var stats = emptyStats(date);
    var oldDay = oldStats.day;
    var todayKey = dayKey(date);
    var legacyToday = legacyDayKey(date);
    stats.total = Math.max(0, Math.round(finite(oldStats.total, 0)));
    stats.pages = Math.max(0, Math.round(finite(oldStats.pages, 0)));
    stats.today = (oldDay === legacyToday || oldDay === todayKey) ? Math.max(0, Math.round(finite(oldStats.today, 0))) : 0;
    stats.streak = Math.max(0, Math.round(finite(oldStats.streak, 0)));
    stats.bestStreak = stats.streak;
    stats.lastGoalDay = src.lastSuccessDay || null;
    if (stats.today > 0) stats.history[todayKey] = stats.today;
    return { settings: settings, stats: sanitizeStats(stats, date) };
  }

  function addQuiet(rawStats, seconds, now) {
    var date = now || new Date();
    var stats = sanitizeStats(rawStats, date);
    var amount = Math.max(0, finite(seconds, 0));
    if (!amount) return stats;
    var today = dayKey(date);
    stats.today += amount;
    stats.total += amount;
    stats.history[today] = Math.round(stats.today);
    if (Math.round(stats.today) >= GOAL_SECONDS && stats.lastGoalDay !== today) {
      stats.streak = stats.lastGoalDay === yesterdayKey(date) ? stats.streak + 1 : 1;
      stats.bestStreak = Math.max(stats.bestStreak, stats.streak);
      stats.lastGoalDay = today;
    }
    return stats;
  }

  function addPage(rawStats, now, n) {
    var stats = sanitizeStats(rawStats, now || new Date());
    stats.pages += Math.max(1, Math.round(finite(n, 1)));
    return stats;
  }

  function addFocus(rawStats, minutes, now) {
    var stats = sanitizeStats(rawStats, now || new Date());
    stats.focusMinutes += Math.max(0, Math.round(finite(minutes, 0)));
    return stats;
  }

  function resetStats(now) {
    return emptyStats(now || new Date());
  }

  function weekSeries(rawStats, now) {
    var date = now || new Date();
    var stats = sanitizeStats(rawStats, date);
    var out = [];
    for (var i = 6; i >= 0; i -= 1) {
      var d = new Date(date.getFullYear(), date.getMonth(), date.getDate() - i, 12, 0, 0);
      var key = dayKey(d);
      var secs = i === 0 ? stats.today : (stats.history[key] || 0);
      out.push({ key: key, weekday: d.getDay(), seconds: Math.round(secs), goal: Math.round(secs) >= GOAL_SECONDS });
    }
    return out;
  }

  function goalProgress(rawStats, now) {
    var stats = sanitizeStats(rawStats, now || new Date());
    return clamp(stats.today / GOAL_SECONDS, 0, 1);
  }

  function formatClock(totalSeconds) {
    var s = Math.max(0, Math.floor(finite(totalSeconds, 0)));
    var m = Math.floor(s / 60);
    var sec = s % 60;
    if (m >= 60) return Math.floor(m / 60) + ':' + pad(m % 60) + ':' + pad(sec);
    return pad(m) + ':' + pad(sec);
  }

  function formatCompact(seconds) {
    var s = Math.max(0, Math.round(finite(seconds, 0)));
    if (s < 60) return s + 's';
    var m = Math.floor(s / 60);
    if (m < 60) return m + 'm ' + pad(s % 60) + 's';
    var h = Math.floor(m / 60);
    return h + 'h ' + pad(m % 60) + 'm';
  }

  return {
    SETTINGS_KEY: SETTINGS_KEY,
    STATS_KEY: STATS_KEY,
    GOAL_SECONDS: GOAL_SECONDS,
    DEFAULT_SETTINGS: DEFAULT_SETTINGS,
    DEFAULT_STATS: DEFAULT_STATS,
    dayKey: dayKey,
    yesterdayKey: yesterdayKey,
    sanitizeSettings: sanitizeSettings,
    sanitizeStats: sanitizeStats,
    emptyStats: emptyStats,
    migrateLegacy: migrateLegacy,
    addQuiet: addQuiet,
    addPage: addPage,
    addFocus: addFocus,
    resetStats: resetStats,
    weekSeries: weekSeries,
    goalProgress: goalProgress,
    formatClock: formatClock,
    formatCompact: formatCompact,
    clamp: clamp
  };
});
