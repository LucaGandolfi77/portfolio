import test from 'node:test';
import assert from 'node:assert/strict';
import {
  seedPhone, normalizePhone, drainBattery, addMessage, addCall,
  contactById, threadForContact, formatClock, formatWhen,
  formatDateKey, parseDateKey, addNote, deleteNote, addEvent, deleteEvent,
  eventsForDate, eventCount, formatLongDate
} from '../js/store.js';

const NOW = new Date(2026, 11, 5, 10, 0, 0).getTime();

test('seed has contacts, threads, calls and settings', () => {
  const phone = seedPhone(NOW);
  assert.ok(phone.contacts.length >= 3);
  assert.ok(phone.threads.length >= 2);
  assert.ok(phone.calls.length >= 2);
  assert.equal(phone.battery, 84);
  assert.equal(phone.theme, 'green');
  assert.equal(phone.pinEnabled, false);
  assert.equal(contactById(phone, 'mum').name, 'Mum');
  assert.ok(threadForContact(phone, 'mum'));
  assert.ok(phone.notes.length >= 1);
  assert.ok(phone.events.length >= 1);
  assert.equal(phone.speedDial['1'], 'mum');
  assert.equal(phone.airplane, false);
  assert.equal(phone.tetrisBest, 0);
});

test('notes and events can be added and removed', () => {
  const phone = seedPhone(NOW);
  const note = addNote(phone, 'Buy milk', NOW + 1000);
  assert.equal(phone.notes[0].text, 'Buy milk');
  assert.equal(deleteNote(phone, note.id), true);
  assert.equal(phone.notes.some((item) => item.id === note.id), false);

  const date = '2026-12-24';
  const event = addEvent(phone, date, 'Christmas dinner', NOW + 2000);
  assert.equal(eventsForDate(phone, date).at(-1).id, event.id);
  assert.ok(eventCount(phone) >= 3);
  assert.equal(deleteEvent(phone, event.id), true);
  assert.equal(eventsForDate(phone, date).length, 0);
});

test('date keys round-trip and format', () => {
  assert.equal(formatDateKey(new Date(2026, 11, 5)), '2026-12-05');
  assert.equal(parseDateKey('2026-12-05').getDate(), 5);
  assert.equal(parseDateKey('bad').getDate(), new Date().getDate());
  assert.match(formatLongDate('2026-12-05'), /Dec/);
});

test('normalize repairs bad shapes and clamps values', () => {
  const phone = normalizePhone({ battery: 200, theme: 'pink', ringtone: 99, snakeBest: -4, tetrisBest: -8, airplane: 'yes' }, NOW);
  assert.equal(phone.battery, 100);
  assert.equal(phone.theme, 'green');
  assert.equal(phone.ringtone, 2);
  assert.equal(phone.snakeBest, 0);
  assert.equal(phone.tetrisBest, 0);
  assert.equal(phone.airplane, true);
  assert.ok(phone.contacts.length);
  const empty = normalizePhone(null, NOW);
  assert.equal(empty.battery, 84);
});

test('normalize filters malformed notes, events and speed dial entries', () => {
  const phone = normalizePhone({
    notes: [{ id: 'n1', text: 'Keep me', at: NOW }, { id: 'n2' }, null],
    events: [
      { id: 'e1', date: '2026-12-24', title: 'Keep me' },
      { id: 'e2', date: 'nope', title: 'Drop me' },
      { id: 'e3', date: '2026-12-25' }
    ],
    speedDial: { 1: 'mum', 2: 'ghost', 0: 'alex' }
  }, NOW);
  assert.equal(phone.notes.length, 1);
  assert.equal(phone.notes[0].text, 'Keep me');
  assert.equal(phone.events.length, 1);
  assert.equal(phone.events[0].title, 'Keep me');
  assert.deepEqual(phone.speedDial, { 1: 'mum' });
});

test('battery drains roughly one point every two minutes', () => {
  const phone = seedPhone(NOW);
  phone.battery = 80;
  phone.lastBatteryAt = NOW;
  drainBattery(phone, NOW + 4 * 60000);
  assert.equal(phone.battery, 78);
  drainBattery(phone, NOW + 4 * 60000 + 59000);
  assert.equal(phone.battery, 78);
  phone.batteryDrain = false;
  drainBattery(phone, NOW + 60 * 60000);
  assert.equal(phone.battery, 78);
});

test('addMessage creates a thread and appends', () => {
  const phone = seedPhone(NOW);
  const thread = addMessage(phone, 'alex', 'me', 'Hello', NOW);
  assert.equal(thread.contactId, 'alex');
  assert.equal(thread.messages.at(-1).text, 'Hello');
  const call = addCall(phone, 'alex', 'outgoing', NOW);
  assert.equal(phone.calls[0].id, call.id);
});

test('clock and relative time formatting', () => {
  assert.equal(formatClock(NOW), '10:00');
  assert.equal(formatWhen(NOW - 30000, NOW), 'now');
  assert.equal(formatWhen(NOW - 300000, NOW), '5m');
  assert.equal(formatWhen(NOW - 3600000, NOW), '1h');
  assert.equal(formatWhen(NOW - 86400000, NOW), '1d');
});
