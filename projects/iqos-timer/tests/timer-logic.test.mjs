import test from 'node:test';
import assert from 'node:assert/strict';

import {
  APP_ID,
  DEFAULT_SETTINGS,
  MAX_ENTRIES,
  buildSchedule,
  buildTimeline,
  chooseMarkTarget,
  createEntry,
  dayKey,
  entriesForDay,
  entryStatus,
  fillTemplate,
  formatHM,
  hmToMinutes,
  isValidHM,
  normalizeEntries,
  normalizeEntry,
  normalizeSettings,
  parseHM,
  parseStoredState,
  serializeBackup,
  serializeState,
  slotHasEntry,
  updateEntryTime,
  validateBackup,
  weekAverage,
  weekCounts
} from '../js/timer-logic.js';

const DAY = (h, m = 0, d = 29) => new Date(2026, 11, d, h, m, 0, 0);

test('orari: validazione, parsing, formattazione e dayKey', () => {
  assert.equal(isValidHM('00:00'), true);
  assert.equal(isValidHM('23:59'), true);
  assert.equal(isValidHM('24:00'), false);
  assert.equal(isValidHM('8:00'), false);
  assert.equal(isValidHM(''), false);
  assert.deepEqual(parseHM('07:45'), { h: 7, m: 45 });
  assert.deepEqual(parseHM('bad', '09:30'), { h: 9, m: 30 });
  assert.equal(hmToMinutes('01:15'), 75);
  assert.equal(formatHM(DAY(8, 5)), '08:05');
  assert.equal(dayKey(DAY(23, 55)), '2026-12-29');
  assert.equal(dayKey('not-a-date'), '');
  assert.equal(fillTemplate('Slot {n} · ±{tol} min', { n: 3, tol: 10 }), 'Slot 3 · ±10 min');
  assert.equal(fillTemplate('no vars', null), 'no vars');
});

test('normalizeSettings: default, limiti e tipi', () => {
  assert.deepEqual(normalizeSettings(undefined), { ...DEFAULT_SETTINGS });
  assert.deepEqual(normalizeSettings(null), { ...DEFAULT_SETTINGS });
  assert.deepEqual(normalizeSettings({ start: '99:99', end: 'nope' }), {
    ...DEFAULT_SETTINGS
  });
  const clamped = normalizeSettings({
    start: '06:30', end: '23:15', slots: 999, tolerance: -4, sound: 0, notify: 1
  });
  assert.deepEqual(clamped, {
    start: '06:30', end: '23:15', slots: 60, tolerance: 0, sound: false, notify: true
  });
  const low = normalizeSettings({ slots: 0, tolerance: 500 });
  assert.equal(low.slots, 1);
  assert.equal(low.tolerance, 60);
  const fallback = normalizeSettings({ slots: 'abc', tolerance: 'abc' });
  assert.equal(fallback.slots, 20);
  assert.equal(fallback.tolerance, 10);
});

test('buildSchedule: griglia giornaliera e finestra oltre mezzanotte', () => {
  const s = normalizeSettings({ start: '08:00', end: '00:00', slots: 20 });
  const schedule = buildSchedule(DAY(9), s);
  assert.equal(schedule.slots.length, 20);
  assert.equal(formatHM(schedule.start), '08:00');
  assert.equal(dayKey(schedule.end), '2026-12-30');
  assert.equal(formatHM(schedule.end), '00:00');
  assert.equal(formatHM(schedule.slots[0]), '08:00');
  assert.equal(formatHM(schedule.slots[1]), '08:48');
  assert.equal(formatHM(schedule.slots[19]), '23:12');
  for (let i = 1; i < schedule.slots.length; i += 1) {
    assert.ok(schedule.slots[i] > schedule.slots[i - 1], 'slot strettamente crescenti');
  }
  assert.ok(schedule.slots.at(-1) < schedule.end);

  const wrap = buildSchedule(DAY(9), { start: '22:00', end: '06:00', slots: 4 });
  assert.deepEqual(wrap.slots.map(formatHM), ['22:00', '00:00', '02:00', '04:00']);
  assert.equal(dayKey(wrap.end), '2026-12-30');

  const even = buildSchedule(DAY(9), { start: '09:00', end: '09:00', slots: 2 });
  assert.equal(dayKey(even.end), '2026-12-30');
  assert.equal(formatHM(even.slots[0]), '09:00');
  assert.equal(formatHM(even.slots[1]), '21:00');
});

test('normalizeEntry/Entries: scarta dati invalidi, deduplica e ordina', () => {
  assert.equal(normalizeEntry(null), null);
  assert.equal(normalizeEntry({ ts: 'x', slotTs: 'y' }), null);
  const slot = DAY(10);
  const normalized = normalizeEntry({
    id: '  abc  ',
    ts: DAY(10, 2).getTime(),
    slotTs: slot.getTime(),
    time: 'bad',
    status: 'weird'
  });
  assert.equal(normalized.id, 'abc');
  assert.equal(normalized.time, '10:02');
  assert.equal(normalized.status, 'ok');
  assert.equal(normalized.ts, DAY(10, 2).toISOString());

  const longId = normalizeEntry({ id: 'x'.repeat(120), ts: slot.getTime(), slotTs: slot.getTime() });
  assert.equal(longId.id.length, 80);

  const list = normalizeEntries([
    { id: 'b', ts: DAY(11).toISOString(), slotTs: DAY(11).toISOString(), time: '11:00', status: 'late' },
    { id: 'a', ts: DAY(10).toISOString(), slotTs: DAY(10).toISOString(), time: '10:00', status: 'ok' },
    { id: 'a', ts: DAY(12).toISOString(), slotTs: DAY(12).toISOString(), time: '12:00', status: 'ok' },
    { id: 'bad', ts: 'nope', slotTs: DAY(10).toISOString() }
  ]);
  assert.deepEqual(list.map((entry) => entry.id), ['a', 'b']);
  assert.equal(list[0].time, '10:00');

  const base = DAY(10).getTime();
  const many = Array.from({ length: MAX_ENTRIES + 5 }, (_, index) => ({
    id: `m${index}`,
    ts: new Date(base + index * 1000).toISOString(),
    slotTs: new Date(base + index * 1000).toISOString(),
    time: '10:00',
    status: 'ok'
  }));
  const trimmed = normalizeEntries(many);
  assert.equal(trimmed.length, MAX_ENTRIES);
  assert.equal(trimmed[0].id, 'm5');
  assert.equal(normalizeEntries('nope').length, 0);
});

test('slotHasEntry e entryStatus: tolleranza coerente', () => {
  const slot = DAY(10);
  const entry = normalizeEntry({ id: 'e', ts: slot.getTime() + 60000, slotTs: slot.getTime() + 1500 });
  assert.equal(slotHasEntry(slot, [entry]), true);
  assert.equal(slotHasEntry(slot, [entry], { matchToleranceMs: 100 }), false);
  assert.equal(slotHasEntry(slot, [entry], { matchToleranceMs: 5000 }), true);
  const other = normalizeEntry({ id: 'o', ts: slot.getTime(), slotTs: slot.getTime() + 2500 });
  assert.equal(slotHasEntry(slot, [other]), false);
  assert.equal(slotHasEntry(slot, []), false);

  assert.equal(entryStatus(0, 10), 'ok');
  assert.equal(entryStatus(-10, 10), 'ok');
  assert.equal(entryStatus(10, 10), 'ok');
  assert.equal(entryStatus(-11, 10), 'early');
  assert.equal(entryStatus(11, 10), 'late');
  assert.equal(entryStatus(-1, 0), 'early');
  assert.equal(entryStatus(0, 0), 'ok');
});

test('updateEntryTime: ricalcola lo stato e gestisce la mezzanotte', () => {
  const slot = DAY(10);
  const entry = normalizeEntry({
    id: 'e', ts: slot.getTime(), slotTs: slot.getTime(), time: '10:00', status: 'ok'
  });
  assert.equal(updateEntryTime(entry, '10:12', 10).status, 'late');
  assert.equal(updateEntryTime(entry, '09:55', 10).status, 'ok');
  assert.equal(updateEntryTime(entry, '09:40', 10).status, 'early');
  assert.equal(updateEntryTime(entry, 'not-a-time', 10).time, '10:00');
  assert.equal(updateEntryTime(null, '10:00', 10), null);

  const lateSlot = DAY(23, 50);
  const lateEntry = normalizeEntry({
    id: 'n', ts: lateSlot.getTime(), slotTs: lateSlot.getTime(), time: '23:50', status: 'ok'
  });
  const updated = updateEntryTime(lateEntry, '00:05', 10);
  assert.equal(updated.time, '00:05');
  assert.equal(updated.status, 'late');
  assert.equal(updateEntryTime(lateEntry, '23:45', 10).status, 'ok');
});

test('parseStoredState: stato nuovo, legacy iqos_v2 e iqosHistory', () => {
  const fresh = parseStoredState(null);
  assert.deepEqual(fresh.settings, { ...DEFAULT_SETTINGS });
  assert.deepEqual(fresh.entries, []);
  assert.equal(fresh.lastNotifiedSlot, '');

  const corrupted = parseStoredState('{broken json');
  assert.deepEqual(corrupted.settings, { ...DEFAULT_SETTINGS });
  assert.deepEqual(corrupted.entries, []);

  const slotIso = DAY(10).toISOString();
  const stateRaw = JSON.stringify({
    settings: { start: '07:00', end: '21:00', slots: 14, tolerance: 5, sound: false, notify: true },
    entries: [{ id: 'a', ts: DAY(10, 1).toISOString(), slotTs: slotIso, time: '10:01', status: 'ok' }],
    lastNotifiedSlot: slotIso
  });
  const parsed = parseStoredState(stateRaw);
  assert.equal(parsed.settings.slots, 14);
  assert.equal(parsed.settings.start, '07:00');
  assert.equal(parsed.entries.length, 1);
  assert.equal(parsed.lastNotifiedSlot, slotIso);

  const badNotified = parseStoredState(JSON.stringify({ entries: [], lastNotifiedSlot: 'never' }));
  assert.equal(badNotified.lastNotifiedSlot, '');

  const legacyState = JSON.stringify({
    settings: { start: '07:30', end: '23:00', slots: 12, tolerance: 15, theme: 'light', sound: false },
    entries: []
  });
  const legacyHistory = JSON.stringify([
    { timestamp: DAY(10, 2).toISOString(), scheduledTime: slotIso, actualTime: '10:02', status: 'late' }
  ]);
  const migrated = parseStoredState(legacyState, legacyHistory);
  assert.equal(migrated.settings.start, '07:30');
  assert.equal(migrated.settings.slots, 12);
  assert.equal(migrated.settings.tolerance, 15);
  assert.equal(migrated.settings.sound, false);
  assert.equal(migrated.settings.notify, false);
  assert.equal(migrated.entries.length, 1);
  assert.equal(migrated.entries[0].time, '10:02');
  assert.equal(migrated.entries[0].slotTs, slotIso);
  assert.equal(migrated.entries[0].status, 'late');

  const historyOnly = parseStoredState(null, legacyHistory);
  assert.equal(historyOnly.entries.length, 1);
  assert.equal(parseStoredState(null, '{bad').entries.length, 0);
});

test('serializzazione, backup e validazione con sanificazione', () => {
  const settings = normalizeSettings({ start: '09:00', end: '18:00', slots: 9, tolerance: 7 });
  const entries = [
    { id: 'a', ts: DAY(10, 1).toISOString(), slotTs: DAY(10).toISOString(), time: '10:01', status: 'ok' },
    { id: 'b', ts: DAY(11, 1).toISOString(), slotTs: DAY(11).toISOString(), time: '11:01', status: 'early' }
  ];
  const state = serializeState(settings, entries, DAY(10).toISOString());
  assert.equal(state.app, APP_ID);
  assert.equal(state.version, 1);
  assert.equal(state.settings.notify, false);
  assert.equal(state.entries.length, 2);
  assert.equal(state.lastNotifiedSlot, DAY(10).toISOString());

  const backup = serializeBackup(settings, entries, DAY(12).getTime());
  assert.equal(backup.app, APP_ID);
  assert.equal(backup.exportedAt, DAY(12).toISOString());
  assert.equal(backup.settings.start, '09:00');
  assert.equal(backup.entries.length, 2);
  assert.equal('lastNotifiedSlot' in backup, false);

  assert.deepEqual(validateBackup('{oops'), { ok: false, error: 'json', data: null });
  assert.equal(validateBackup('[]').error, 'shape');
  assert.equal(validateBackup({ app: 'other', entries: [] }).error, 'app');
  assert.equal(validateBackup({}).error, 'entries');
  assert.equal(validateBackup({ entries: [], settings: [] }).error, 'settings');
  assert.equal(validateBackup({ entries: [{ id: 'x', ts: 'bad', slotTs: 'bad' }] }).error, 'entries');

  const roundTrip = validateBackup(JSON.stringify(backup));
  assert.equal(roundTrip.ok, true);
  assert.equal(roundTrip.data.settings.slots, 9);
  assert.deepEqual(roundTrip.data.entries.map((entry) => entry.id), ['a', 'b']);

  const hostile = validateBackup(JSON.stringify({
    app: APP_ID,
    settings: { start: '00:00', end: '23:59', slots: 500, tolerance: -50, sound: 'yes' },
    entries: [{
      id: '<img src=x onerror=alert(1)>',
      ts: DAY(10, 1).toISOString(),
      slotTs: DAY(10).toISOString(),
      time: '10:01',
      status: '"><script>'
    }]
  }));
  assert.equal(hostile.ok, true);
  assert.equal(hostile.data.settings.slots, 60);
  assert.equal(hostile.data.settings.tolerance, 0);
  assert.equal(hostile.data.entries[0].status, 'ok');
  assert.equal(hostile.data.entries[0].id, '<img src=x onerror=alert(1)>');
  assert.equal(hostile.data.entries.length, 1);
  assert.equal(validateBackup({ app: APP_ID, entries: [] }).ok, true);
});

test('buildTimeline: prossimo slot, saltati, tolleranza, progresso e conteggi', () => {
  const settings = { start: '08:00', end: '00:00', slots: 20, tolerance: 10 };
  const waiting = buildTimeline(DAY(9, 20), settings, []);
  assert.equal(formatHM(waiting.next.slot), '09:36');
  assert.equal(waiting.next.index, 2);
  assert.equal(waiting.slotNumber, 3);
  assert.equal(waiting.state, 'waiting');
  assert.equal(waiting.diffMs, 16 * 60000);
  assert.equal(waiting.slots[0].state, 'missed');
  assert.equal(waiting.slots[1].state, 'missed');
  assert.equal(waiting.slots[2].state, 'upcoming');
  assert.equal(waiting.todayCount, 0);
  assert.equal(waiting.left, 20);
  assert.ok(Math.abs(waiting.progressPct - (32 / 48) * 100) < 0.01);

  const urgent = buildTimeline(DAY(9, 30), settings, []);
  assert.equal(urgent.state, 'urgent');
  assert.equal(urgent.diffMs, 6 * 60000);
  assert.equal(urgent.slots[2].state, 'now');

  const due = buildTimeline(DAY(9, 36), settings, []);
  assert.equal(due.state, 'due');
  assert.equal(due.windowOpen, true);
  assert.equal(formatHM(due.next.slot), '09:36');

  // Dopo la tolleranza lo slot mancato viene saltato, non mostrato come attuale.
  const missed = buildTimeline(DAY(9, 47), settings, []);
  assert.equal(missed.slots[2].state, 'missed');
  assert.equal(formatHM(missed.next.slot), '10:24');
  assert.equal(missed.state, 'waiting');
  assert.equal(missed.windowOpen, false);

  const slot936 = DAY(9, 36);
  const entry = normalizeEntry({
    id: 'e1', ts: DAY(9, 38).getTime(), slotTs: slot936.getTime(), time: '09:38', status: 'ok'
  });
  const done = buildTimeline(new Date(DAY(9, 36).getTime() + 30 * 1000), settings, [entry]);
  assert.equal(done.slots[2].state, 'done');
  assert.equal(formatHM(done.next.slot), '10:24');
  assert.equal(done.todayCount, 1);
  assert.equal(done.left, 19);
  assert.equal(formatHM(done.previous.slot), '09:36');
});

test('buildTimeline: finestra oltre la mezzanotte e cambio giorno', () => {
  const wrap = { start: '22:00', end: '06:00', slots: 4, tolerance: 10 };
  const late = buildTimeline(DAY(23), wrap, []);
  assert.equal(late.slots.length, 4);
  assert.deepEqual(late.slots.map((slot) => formatHM(slot.time)), ['22:00', '00:00', '02:00', '04:00']);
  assert.equal(formatHM(late.next.slot), '00:00');
  assert.equal(late.next.dayKey, '2026-12-29');
  assert.ok(Math.abs(late.progressPct - 50) < 0.01);

  const afterMidnight = buildTimeline(DAY(0, 30, 30), wrap, []);
  assert.equal(formatHM(afterMidnight.next.slot), '02:00');
  assert.equal(afterMidnight.next.dayKey, '2026-12-29');
  assert.equal(afterMidnight.slots[1].state, 'missed');
  assert.equal(afterMidnight.slotNumber, 3);
});

test('chooseMarkTarget: slot piu vicino, salta usati e mancati, protegge i doppi usi', () => {
  const settings = { start: '08:00', end: '00:00', slots: 20, tolerance: 10 };
  const now = DAY(10);
  const target = chooseMarkTarget(now, settings, []);
  assert.equal(formatHM(target.slot), '10:24');
  assert.equal(target.status, 'early');
  assert.equal(target.allSlotsDone, false);

  const entry = createEntry(now, target, settings.tolerance, 'fixed-id');
  assert.equal(entry.id, 'fixed-id');
  assert.equal(entry.status, 'early');
  assert.equal(entry.ts, now.toISOString());
  assert.equal(entry.slotTs, DAY(10, 24).toISOString());
  assert.equal(entry.time, '10:00');

  const next = chooseMarkTarget(now, settings, [entry]);
  assert.equal(formatHM(next.slot), '11:12');
  assert.notEqual(formatHM(next.slot), '10:24');

  const generated = createEntry(now, target, settings.tolerance);
  assert.match(generated.id, /^e_/);

  const s2 = { start: '08:00', end: '10:00', slots: 2, tolerance: 10 };
  const schedule = buildSchedule(DAY(10), s2);
  const allEntries = schedule.slots.map((slot, index) => normalizeEntry({
    id: `d${index}`, ts: slot.getTime(), slotTs: slot.getTime(), time: formatHM(slot), status: 'ok'
  }));
  const allDone = chooseMarkTarget(DAY(9, 30), s2, allEntries);
  assert.equal(allDone.allSlotsDone, true);

  const lateTarget = chooseMarkTarget(DAY(12), s2, []);
  assert.equal(lateTarget.allSlotsDone, false);
  assert.equal(formatHM(lateTarget.slot), '09:00');
  assert.equal(lateTarget.status, 'late');
});

test('statistiche: entriesForDay, weekCounts e media 7 giorni', () => {
  const make = (dayOffset, hour) => {
    const d = DAY(hour, 0, 29 + dayOffset);
    return { id: `w${dayOffset}_${hour}`, ts: d.toISOString(), slotTs: d.toISOString(), time: formatHM(d), status: 'ok' };
  };
  const entries = [make(0, 9), make(0, 11), make(-1, 10), make(-6, 10), make(-7, 10)];
  const base = DAY(12);

  const today = entriesForDay(entries, dayKey(base));
  assert.deepEqual(today.map((entry) => entry.time), ['11:00', '09:00']);

  const week = weekCounts(entries, base, 7);
  assert.equal(week.length, 7);
  assert.equal(week[0].key, dayKey(DAY(10, 0, 23)));
  assert.equal(week[0].count, 1);
  assert.equal(week[5].count, 1);
  assert.equal(week[6].key, dayKey(base));
  assert.equal(week[6].count, 2);
  assert.equal(week[1].count, 0);
  assert.equal(weekAverage(entries, base), 4 / 7);
  assert.equal(weekCounts([], base, 7).every((item) => item.count === 0), true);
});
