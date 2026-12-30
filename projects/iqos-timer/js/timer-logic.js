/* IQOS Timer — pure slot, entry and backup logic (no DOM, testable in Node) */

export const APP_ID = 'iqos-timer';
export const STATE_KEY = 'pf.iqos.state';
export const LEGACY_KEY = 'iqos_v2';
export const LEGACY_HISTORY_KEY = 'iqosHistory';

export const DEFAULT_SETTINGS = Object.freeze({
  start: '08:00',
  end: '00:00',
  slots: 20,
  tolerance: 10,
  sound: true,
  notify: false
});

export const MIN_SLOTS = 1;
export const MAX_SLOTS = 60;
export const MAX_TOLERANCE = 60;
export const MAX_ENTRIES = 5000;
export const URGENT_MS = 10 * 60000;
export const SLOT_MATCH_TOLERANCE_MS = 2000;

const pad = n => String(n).padStart(2, '0');
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidHM(value) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(value || ''));
}

export function parseHM(value, fallback = '00:00') {
  const source = isValidHM(value) ? value : fallback;
  const [h, m] = String(source).split(':').map(Number);
  return { h: h || 0, m: m || 0 };
}

export function hmToMinutes(value, fallback = '00:00') {
  const { h, m } = parseHM(value, fallback);
  return h * 60 + m;
}

export function formatHM(date) {
  const d = date instanceof Date ? date : new Date(date);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function dayKey(value) {
  const d = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(d.getTime())) return '';
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function clampInt(value, min, max, fallback) {
  const num = Math.trunc(Number(value));
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

export function normalizeSettings(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    start: isValidHM(src.start) ? src.start : DEFAULT_SETTINGS.start,
    end: isValidHM(src.end) ? src.end : DEFAULT_SETTINGS.end,
    slots: clampInt(src.slots, MIN_SLOTS, MAX_SLOTS, DEFAULT_SETTINGS.slots),
    tolerance: clampInt(src.tolerance, 0, MAX_TOLERANCE, DEFAULT_SETTINGS.tolerance),
    sound: src.sound === undefined ? DEFAULT_SETTINGS.sound : Boolean(src.sound),
    notify: src.notify === undefined ? DEFAULT_SETTINGS.notify : Boolean(src.notify)
  };
}

/* Builds the schedule for the local calendar day containing `base`. When the
   end time is not after the start time, the window wraps past midnight. */
export function buildSchedule(base, settings) {
  const normalized = normalizeSettings(settings);
  const reference = base instanceof Date ? base : new Date(base);
  const startHM = parseHM(normalized.start, DEFAULT_SETTINGS.start);
  const endHM = parseHM(normalized.end, DEFAULT_SETTINGS.end);
  const start = new Date(reference.getFullYear(), reference.getMonth(), reference.getDate(), startHM.h, startHM.m, 0, 0);
  const end = new Date(reference.getFullYear(), reference.getMonth(), reference.getDate(), endHM.h, endHM.m, 0, 0);
  if (end <= start) end.setDate(end.getDate() + 1);
  const count = normalized.slots;
  const step = (end.getTime() - start.getTime()) / count;
  const slots = Array.from({ length: count }, (_, index) => new Date(Math.round(start.getTime() + index * step)));
  return { dayKey: dayKey(reference), start, end, slots };
}

function parseTimestamp(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  const time = Date.parse(String(value || ''));
  return Number.isFinite(time) ? time : NaN;
}

export function normalizeEntry(raw, fallbackId = 'entry') {
  if (!raw || typeof raw !== 'object') return null;
  const ts = parseTimestamp(raw.ts);
  const slotTs = parseTimestamp(raw.slotTs);
  if (!Number.isFinite(ts) || !Number.isFinite(slotTs)) return null;
  const idRaw = typeof raw.id === 'string' ? raw.id.trim().slice(0, 80) : '';
  const time = isValidHM(raw.time) ? raw.time : formatHM(new Date(ts));
  const status = ['ok', 'early', 'late'].includes(raw.status) ? raw.status : 'ok';
  return {
    id: idRaw || `${fallbackId}_${ts}`,
    ts: new Date(ts).toISOString(),
    slotTs: new Date(slotTs).toISOString(),
    time,
    status
  };
}

export function normalizeEntries(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  const seen = new Set();
  for (let i = 0; i < raw.length; i += 1) {
    const entry = normalizeEntry(raw[i], `entry${i}`);
    if (!entry || seen.has(entry.id)) continue;
    seen.add(entry.id);
    out.push(entry);
  }
  out.sort((a, b) => parseTimestamp(a.ts) - parseTimestamp(b.ts) || a.id.localeCompare(b.id));
  return out.length > MAX_ENTRIES ? out.slice(out.length - MAX_ENTRIES) : out;
}

function legacyToEntries(raw) {
  const list = typeof raw === 'string' ? (() => { try { return JSON.parse(raw); } catch (err) { return []; } })() : raw;
  if (!Array.isArray(list)) return [];
  return normalizeEntries(list.map(item => ({
    id: item && item.id,
    ts: item && (item.ts || item.timestamp),
    slotTs: item && (item.slotTs || item.scheduledTime),
    time: item && (item.time || item.actualTime),
    status: item && item.status
  })));
}

export function parseStoredState(rawState, rawLegacy) {
  let settings = normalizeSettings({});
  let entries = [];
  let lastNotifiedSlot = '';
  if (rawState) {
    try {
      const data = typeof rawState === 'string' ? JSON.parse(rawState) : rawState;
      if (data && typeof data === 'object') {
        settings = normalizeSettings(data.settings);
        entries = normalizeEntries(data.entries);
        if (typeof data.lastNotifiedSlot === 'string' && Number.isFinite(parseTimestamp(data.lastNotifiedSlot))) {
          lastNotifiedSlot = data.lastNotifiedSlot;
        }
      }
    } catch (err) { /* ignore corrupted state */ }
  }
  if (!entries.length && rawLegacy) {
    entries = legacyToEntries(rawLegacy);
  }
  return { settings, entries, lastNotifiedSlot };
}

export function serializeState(settings, entries, lastNotifiedSlot = '') {
  const clean = normalizeEntries(entries);
  return {
    app: APP_ID,
    version: 1,
    settings: normalizeSettings(settings),
    entries: clean,
    lastNotifiedSlot: typeof lastNotifiedSlot === 'string' ? lastNotifiedSlot : ''
  };
}

export function serializeBackup(settings, entries, now = Date.now()) {
  const state = serializeState(settings, entries);
  return {
    app: APP_ID,
    version: 1,
    exportedAt: new Date(now).toISOString(),
    settings: state.settings,
    entries: state.entries
  };
}

export function validateBackup(raw) {
  let data = raw;
  if (typeof raw === 'string') {
    try { data = JSON.parse(raw); } catch (err) { return { ok: false, error: 'json', data: null }; }
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return { ok: false, error: 'shape', data: null };
  if (data.app !== undefined && data.app !== APP_ID) return { ok: false, error: 'app', data: null };
  if (!Array.isArray(data.entries)) return { ok: false, error: 'entries', data: null };
  if (data.settings !== undefined && (typeof data.settings !== 'object' || Array.isArray(data.settings))) {
    return { ok: false, error: 'settings', data: null };
  }
  const entries = normalizeEntries(data.entries);
  if (data.entries.length > 0 && entries.length === 0) return { ok: false, error: 'entries', data: null };
  return {
    ok: true,
    error: '',
    data: {
      settings: normalizeSettings(data.settings),
      entries
    }
  };
}

/* An entry belongs to a slot when its stored slotTs matches that slot. A tiny
   tolerance absorbs ISO/rounding differences from old versions. */
export function slotHasEntry(slot, entries, options = {}) {
  const time = (slot instanceof Date ? slot : new Date(slot)).getTime();
  const tolerance = options.matchToleranceMs == null ? SLOT_MATCH_TOLERANCE_MS : options.matchToleranceMs;
  return (Array.isArray(entries) ? entries : []).some(entry => {
    const slotTime = parseTimestamp(entry && entry.slotTs);
    return Number.isFinite(slotTime) && Math.abs(slotTime - time) <= tolerance;
  });
}

export function entryStatus(diffMin, tolerance) {
  const tol = Number.isFinite(Number(tolerance)) ? Math.max(0, Number(tolerance)) : DEFAULT_SETTINGS.tolerance;
  if (Math.abs(diffMin) <= tol) return 'ok';
  return diffMin < 0 ? 'early' : 'late';
}

export function updateEntryTime(entry, newTime, tolerance) {
  const base = normalizeEntry(entry);
  if (!base) return null;
  if (!isValidHM(newTime)) return base;
  const slot = new Date(base.slotTs);
  let diff = hmToMinutes(newTime) - (slot.getHours() * 60 + slot.getMinutes());
  if (diff > 720) diff -= 1440;
  if (diff < -720) diff += 1440;
  return { ...base, time: newTime, status: entryStatus(diff, tolerance) };
}

function slotStates(schedule, now, settings, entries) {
  const tolMs = settings.tolerance * 60000;
  const nowMs = now.getTime();
  return schedule.slots.map((slot, index) => {
    const time = slot.getTime();
    let state = 'upcoming';
    if (slotHasEntry(slot, entries)) state = 'done';
    else if (nowMs > time + tolMs) state = 'missed';
    else if (nowMs >= time - tolMs && nowMs <= time + tolMs) state = 'now';
    return { index, time: slot, iso: slot.toISOString(), state };
  });
}

function shiftDay(date, offset) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() + offset);
  return d;
}

/* Complete timeline for the UI: today's slots, next open slot (skipping
   missed ones, wrapping across midnight/days), previous slot for ring
   progress, counts and ring state. */
export function buildTimeline(nowInput, settings, entries) {
  const now = nowInput instanceof Date ? nowInput : new Date(nowInput);
  const s = normalizeSettings(settings);
  const list = normalizeEntries(entries);
  const tolMs = s.tolerance * 60000;
  const offsets = [-1, 0, 1, 2];
  const schedules = offsets.map(offset => buildSchedule(shiftDay(now, offset), s));
  const today = schedules[1];
  const all = [];
  for (const schedule of schedules) {
    schedule.slots.forEach((slot, index) => {
      all.push({
        scheduleDayKey: schedule.dayKey,
        schedule,
        index,
        time: slot,
        iso: slot.toISOString(),
        done: slotHasEntry(slot, list)
      });
    });
  }
  all.sort((a, b) => a.time.getTime() - b.time.getTime());

  const nowMs = now.getTime();
  let next = all.find(item => !item.done && item.time.getTime() + tolMs >= nowMs);
  if (!next) next = all.find(item => item.time.getTime() >= nowMs) || all[all.length - 1];
  const nextPos = all.indexOf(next);
  const previous = nextPos > 0 ? all[nextPos - 1] : null;

  let progressPct = 0;
  if (previous) {
    const span = Math.max(60000, next.time.getTime() - previous.time.getTime());
    const elapsed = nowMs - previous.time.getTime();
    progressPct = Math.max(0, Math.min(100, (elapsed / span) * 100));
  }
  const diffMs = next.time.getTime() - nowMs;
  const windowOpen = nowMs >= next.time.getTime() - tolMs && nowMs <= next.time.getTime() + tolMs;
  const state = nowMs >= next.time.getTime() && windowOpen
    ? 'due'
    : (diffMs > 0 && diffMs <= URGENT_MS ? 'urgent' : 'waiting');

  const counts = todayCounts(list, now);
  /* The panel shows today's slots; only while a window that started yesterday
     (e.g. 22:00–06:00) is still the active one does it show that schedule. */
  const slotsSchedule = next.schedule.dayKey === schedules[0].dayKey ? schedules[0] : today;
  const slots = slotStates(slotsSchedule, now, s, list);

  return {
    now,
    nowMs,
    settings: s,
    today,
    slotsDayKey: slotsSchedule.dayKey,
    slots,
    next: {
      slot: next.time,
      index: next.index,
      dayKey: next.scheduleDayKey,
      schedule: next.schedule,
      iso: next.iso
    },
    previous: previous ? { slot: previous.time, index: previous.index, dayKey: previous.scheduleDayKey } : null,
    diffMs,
    windowOpen,
    state,
    progressPct,
    todayCount: counts,
    left: Math.max(0, s.slots - counts),
    slotNumber: next.index + 1,
    targetLists: schedules.slice(0, 2)
  };
}

export function todayCounts(entries, nowInput) {
  const today = dayKey(nowInput instanceof Date ? nowInput : new Date(nowInput));
  return (Array.isArray(entries) ? entries : []).filter(entry => {
    const ts = parseTimestamp(entry && entry.ts);
    return Number.isFinite(ts) && dayKey(new Date(ts)) === today;
  }).length;
}

export function entriesForDay(entries, dayKeyValue) {
  return normalizeEntries(entries)
    .filter(entry => dayKey(new Date(entry.ts)) === dayKeyValue)
    .sort((a, b) => parseTimestamp(b.ts) - parseTimestamp(a.ts));
}

/* Nearest slot that can be accepted now (not done and not missed), preferring
   windows from yesterday/today; falls back to the nearest slot of today. */
export function chooseMarkTarget(nowInput, settings, entries) {
  const now = nowInput instanceof Date ? nowInput : new Date(nowInput);
  const s = normalizeSettings(settings);
  const list = normalizeEntries(entries);
  const tolMs = s.tolerance * 60000;
  const nowMs = now.getTime();
  const schedules = [buildSchedule(shiftDay(now, -1), s), buildSchedule(shiftDay(now, 0), s)];
  const open = [];
  for (const schedule of schedules) {
    schedule.slots.forEach((slot, index) => {
      if (slotHasEntry(slot, list)) return;
      if (slot.getTime() + tolMs < nowMs) return;
      open.push({ schedule, dayKey: schedule.dayKey, index, slot });
    });
  }
  const todayItems = schedules[1].slots.map((slot, index) => ({
    schedule: schedules[1],
    dayKey: schedules[1].dayKey,
    index,
    slot
  }));
  const undoneToday = todayItems.filter(item => !slotHasEntry(item.slot, list));
  let pool;
  let allSlotsDone = false;
  if (open.length) {
    pool = open;
  } else if (undoneToday.length) {
    /* All remaining slots are past tolerance: still let a late record attach
       to a slot that has not been used yet. */
    pool = undoneToday;
  } else {
    pool = todayItems;
    allSlotsDone = true;
  }
  let best = pool[0];
  let bestAbs = Infinity;
  for (const item of pool) {
    const abs = Math.abs(item.slot.getTime() - nowMs);
    if (abs < bestAbs) {
      bestAbs = abs;
      best = item;
    }
  }
  const diffMin = (nowMs - best.slot.getTime()) / 60000;
  return {
    ...best,
    diffMin,
    status: entryStatus(diffMin, s.tolerance),
    allSlotsDone
  };
}

export function createEntry(nowInput, target, tolerance, id) {
  const now = nowInput instanceof Date ? nowInput : new Date(nowInput);
  const entryId = typeof id === 'string' && id.trim() ? id.trim().slice(0, 80) : `e_${now.getTime().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  return normalizeEntry({
    id: entryId,
    ts: now.toISOString(),
    slotTs: (target.slot instanceof Date ? target.slot : new Date(target.slot)).toISOString(),
    time: formatHM(now),
    status: entryStatus(target.diffMin, tolerance)
  });
}

/* Last N calendar days counts, oldest first, ending with today. */
export function weekCounts(entries, nowInput, days = 7) {
  const now = nowInput instanceof Date ? nowInput : new Date(nowInput);
  const list = normalizeEntries(entries);
  const out = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const day = shiftDay(now, -i);
    const key = dayKey(day);
    const count = list.filter(entry => dayKey(new Date(entry.ts)) === key).length;
    out.push({ date: day, key, count });
  }
  return out;
}

export function weekAverage(entries, nowInput) {
  const list = weekCounts(entries, nowInput, 7);
  return list.reduce((sum, item) => sum + item.count, 0) / (list.length || 1);
}

export function fillTemplate(template, vars) {
  let out = String(template || '');
  if (vars) for (const [key, value] of Object.entries(vars)) out = out.replaceAll(`{${key}}`, String(value));
  return out;
}
