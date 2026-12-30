import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildEntryPayload, clamp, decryptRows, entryCountKey, excerpt, filterEntries, formatEntryDate,
  isTextValid, isValidEntryId, parseEntryPayload, sanitizeText, sanitizeTitle, sortEntries, statusFor,
  tabFromKey, validatePassphrase, visibleCrystals
} from '../js/model.js';
import { MAX_TEXT, MAX_TITLE, MAX_CRYSTALS, MIN_PASSPHRASE } from '../js/config.js';

test('model: constants guard entry limits', () => {
  assert.equal(MIN_PASSPHRASE, 8);
  assert.equal(MAX_TITLE, 120);
  assert.equal(MAX_TEXT, 20000);
  assert.equal(MAX_CRYSTALS, 6);
});

test('model: passphrase validation for create and unlock', () => {
  assert.equal(validatePassphrase('', '', 'unlock'), 'errPassShort');
  assert.equal(validatePassphrase('1234567', '1234567', 'create'), 'errPassShort');
  assert.equal(validatePassphrase('12345678', '12345679', 'create'), 'errPassMismatch');
  assert.equal(validatePassphrase('12345678', '12345678', 'create'), null);
  assert.equal(validatePassphrase('12345678', '', 'unlock'), null);
  assert.equal(validatePassphrase('12345678', 'different', 'unlock'), null);
  assert.equal(validatePassphrase(null, null, 'unlock'), 'errPassShort');
  assert.equal(validatePassphrase('12345678', null, 'create'), 'errPassMismatch');
  assert.equal(clamp(9, 0, 5), 5);
  assert.equal(clamp(-2, 0, 5), 0);
  assert.equal(clamp(3, 0, 5), 3);
});

test('model: title and text sanitization preserve content within limits', () => {
  assert.equal(sanitizeTitle('  My   quiet\n night  '), 'My quiet night');
  assert.equal(sanitizeTitle('', 'Untitled entry'), 'Untitled entry');
  assert.equal(sanitizeTitle(null, 'Fallback'), 'Fallback');
  assert.equal(sanitizeTitle('x'.repeat(200)).length, MAX_TITLE);
  assert.equal(sanitizeText('  line 1\r\nline 2\rline 3  '), 'line 1\nline 2\nline 3');
  assert.equal(sanitizeText(null), '');
  assert.equal(sanitizeText('y'.repeat(MAX_TEXT + 50)).length, MAX_TEXT);
  assert.equal(isTextValid('   '), false);
  assert.equal(isTextValid('hello'), true);
});

test('model: entry payload uses the legacy {title, text} JSON shape', () => {
  const payload = buildEntryPayload('  Title  ', ' Body\r\ntext ', 'Untitled');
  assert.equal(payload, JSON.stringify({ title: 'Title', text: 'Body\ntext' }));
  assert.deepEqual(parseEntryPayload(payload), { title: 'Title', text: 'Body\ntext' });
  assert.deepEqual(parseEntryPayload(JSON.stringify({ title: '', text: 'old' }), 'Fallback'), { title: 'Fallback', text: 'old' });
  assert.deepEqual(parseEntryPayload(JSON.stringify({ title: 'Legacy' }), 'Fallback'), { title: 'Legacy', text: '' });
  assert.equal(parseEntryPayload('not json'), null);
  assert.equal(parseEntryPayload('[]'), null);
  assert.equal(parseEntryPayload('null'), null);
  assert.equal(parseEntryPayload('"string"'), null);
});

test('model: sorting orders newest first and is stable by id', () => {
  const entries = [
    { id: 1, saved: '2026-12-30T09:00:00.000Z', title: 'a' },
    { id: 3, saved: '2026-12-30T11:00:00.000Z', title: 'c' },
    { id: 2, saved: '2026-12-30T11:00:00.000Z', title: 'b' },
    { id: 4, saved: '', title: 'd' }
  ];
  const sorted = sortEntries(entries);
  assert.deepEqual(sorted.map((e) => e.id), [3, 2, 1, 4]);
  assert.deepEqual(sortEntries(null), []);
  assert.deepEqual(entries.map((e) => e.id), [1, 3, 2, 4], 'does not mutate input');
});

test('model: decryptRows separates decrypted entries from failures', async () => {
  const rows = [
    { id: 1, encrypted: 'c1', saved: '2026-12-30T10:00:00.000Z' },
    { id: 2, encrypted: 'bad', saved: 'not-a-date' },
    { id: 3, encrypted: 'c3', saved: '2026-12-30T12:00:00.000Z' },
    null
  ];
  const map = {
    c1: JSON.stringify({ title: 'First', text: 'one' }),
    c3: JSON.stringify({ title: 'Third', text: 'three' })
  };
  const { entries, failed } = await decryptRows(rows, async (cipher) => {
    if (!map[cipher]) throw new Error('bad');
    return map[cipher];
  }, 'Untitled');
  assert.deepEqual(entries.map((e) => e.id), [3, 1]);
  assert.deepEqual(entries[0], { id: 3, saved: '2026-12-30T12:00:00.000Z', title: 'Third', text: 'three' });
  assert.equal(failed.length, 1);
  assert.equal(failed[0].id, 2);
  assert.equal(failed[0].saved, '');
  assert.equal(failed[0].failed, true);
  const empty = await decryptRows(null, async () => '');
  assert.deepEqual(empty, { entries: [], failed: [] });
  // Valid ciphertext with malformed JSON counts as a failure.
  const badPayload = await decryptRows([{ id: 9, encrypted: 'x', saved: '2026-12-30T10:00:00.000Z' }], async () => '{"broken"');
  assert.equal(badPayload.entries.length, 0);
  assert.equal(badPayload.failed.length, 1);
});

test('model: archive filtering, excerpts and date formatting', () => {
  const entries = [
    { id: 1, title: 'Morning walk', text: 'Cold air by the river', saved: '2026-12-30T10:00:00.000Z' },
    { id: 2, title: 'Dream', text: 'A glass library and a FOX', saved: '2026-12-29T22:00:00.000Z' }
  ];
  assert.equal(filterEntries(entries, '').length, 2);
  assert.equal(filterEntries(entries, null).length, 2);
  assert.deepEqual(filterEntries(entries, 'RIVER').map((e) => e.id), [1]);
  assert.deepEqual(filterEntries(entries, 'fox').map((e) => e.id), [2]);
  assert.deepEqual(filterEntries(entries, 'morning').map((e) => e.id), [1]);
  assert.deepEqual(filterEntries(entries, 'nothing'), []);
  assert.deepEqual(filterEntries(null, 'x'), []);
  assert.equal(excerpt('  hello\n  world  '), 'hello world');
  assert.equal(excerpt('abcdefghijklmnopqrstuvwxyz', 10), 'abcdefghi…');
  assert.equal(excerpt('short', 20), 'short');
  assert.equal(excerpt('', 20), '');
  const date = formatEntryDate('2026-12-30T10:05:00.000Z', 'en-GB', 'UTC');
  assert.match(date, /2026/);
  assert.match(date, /10:05/);
  assert.equal(formatEntryDate('invalid', 'en-GB'), '');
  assert.equal(formatEntryDate('', 'en-GB'), '');
  const it = formatEntryDate('2026-12-30T10:05:00.000Z', 'it-IT', 'UTC');
  assert.match(it, /dic/);
});

test('model: vault status, crystal counts and helpers', () => {
  assert.equal(statusFor(false, false), 'setup');
  assert.equal(statusFor(false, true), 'setup');
  assert.equal(statusFor(true, false), 'locked');
  assert.equal(statusFor(true, true), 'unlocked');
  assert.equal(visibleCrystals(0), 0);
  assert.equal(visibleCrystals(-4), 0);
  assert.equal(visibleCrystals(3), 3);
  assert.equal(visibleCrystals(6), 6);
  assert.equal(visibleCrystals(99), 6);
  assert.equal(visibleCrystals('2'), 2);
  assert.equal(isValidEntryId(1), true);
  assert.equal(isValidEntryId(0), false);
  assert.equal(isValidEntryId(-1), false);
  assert.equal(isValidEntryId(1.5), false);
  assert.equal(isValidEntryId('1'), false);
  assert.equal(tabFromKey(1), 'write');
  assert.equal(tabFromKey('2'), 'archive');
  assert.equal(tabFromKey(3), 'security');
  assert.equal(tabFromKey('4'), null);
  assert.equal(entryCountKey(1), 'entriesCountOne');
  assert.equal(entryCountKey(0), 'entriesCount');
  assert.equal(entryCountKey(4), 'entriesCount');
});
