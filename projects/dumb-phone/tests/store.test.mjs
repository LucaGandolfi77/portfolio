import test from 'node:test';
import assert from 'node:assert/strict';
import {
  seedPhone, normalizePhone, drainBattery, addMessage, addCall,
  contactById, threadForContact, formatClock, formatWhen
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
});

test('normalize repairs bad shapes and clamps values', () => {
  const phone = normalizePhone({ battery: 200, theme: 'pink', ringtone: 99, snakeBest: -4 }, NOW);
  assert.equal(phone.battery, 100);
  assert.equal(phone.theme, 'green');
  assert.equal(phone.ringtone, 2);
  assert.equal(phone.snakeBest, 0);
  assert.ok(phone.contacts.length);
  const empty = normalizePhone(null, NOW);
  assert.equal(empty.battery, 84);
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
