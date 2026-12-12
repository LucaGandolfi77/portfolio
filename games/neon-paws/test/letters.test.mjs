import test from 'node:test';
import assert from 'node:assert/strict';
import { TOPICS, TONES, MAX_OUT, MAX_INBOX, REPLY_MS, REPLY_SPREAD_MS, PS_COUNT, emptyLetters, cleanLetters, pendingTo, recipients, send, collect, unreadReplies, markRepliesRead, keyFor, psIndex } from '../js/letters.js';
import { wordsOwned } from '../js/poetry.js';
import { STRINGS } from '../js/strings.js';

const T0 = 1_800_000_000_000, MIN = 60000, snap = { friends: { luma: 30, cosmo: 12, fig: 8, dune: 0.1 } };
test('every piece of every letter and reply is written in both languages', () => {
  for (const l of ['en', 'it']) {
    for (const tone of TONES) { for (const k of [keyFor.greet(tone), keyFor.close(tone), 'letter.tone.' + tone]) assert.ok(STRINGS[l][k], `${l} ${k}`); assert.ok(STRINGS[l][keyFor.greet(tone)].includes('{friend}')); }
    for (const topic of TOPICS) { for (const k of [keyFor.topic(topic), 'letter.topic.name.' + topic]) assert.ok(STRINGS[l][k], `${l} ${k}`); for (const tone of TONES) assert.ok(STRINGS[l][keyFor.reply(topic, tone)].length > 40, `${l} ${topic} ${tone}`); }
    for (let i = 0; i < PS_COUNT; i++) assert.ok(STRINGS[l]['letter.ps.' + i].startsWith('P.S.'), `${l} ps ${i}`);
    for (const k of ['title', 'intro', 'write', 'to', 'about', 'tone', 'preview', 'send', 'sent', 'none', 'waiting', 'reply', 'words']) assert.ok(STRINGS[l]['letter.' + k], `${l} ${k}`);
  }
});
test('who you can write to: friends with a heart, one letter each, at most three on the way', () => {
  assert.deepEqual(recipients(emptyLetters(), snap), ['luma', 'cosmo', 'fig']); assert.deepEqual(recipients(null, {}), []);
  let l = emptyLetters(); const a = send(l, snap, 'luma', 'flower', 'warm', T0); assert.ok(a.ok && a.letters.out[0].due >= T0 + REPLY_MS && a.letters.out[0].due < T0 + REPLY_MS + REPLY_SPREAD_MS); assert.deepEqual(l, emptyLetters(), 'never mutates');
  assert.ok(pendingTo(a.letters, 'luma') && !send(a.letters, snap, 'luma', 'rain', 'shy', T0).ok, 'one at a time to a friend'); assert.ok(!send(a.letters, snap, 'dune', 'rain', 'shy', T0).ok, 'no heart yet');
  assert.ok(!send(l, snap, 'luma', 'nope', 'warm', T0).ok && !send(l, snap, 'luma', 'rain', 'nope', T0).ok);
  const b = send(a.letters, snap, 'cosmo', 'dream', 'silly', T0).letters, c = send(b, snap, 'fig', 'song', 'shy', T0).letters; assert.equal(c.out.length, 3);
  assert.deepEqual(recipients(c, { friends: { ...snap.friends, pom: 9, wren: 9 } }), [], 'the post is full'); assert.equal(MAX_OUT, 3);
});
test('replies arrive when due, once, wait in the inbox until read, and reading counts', () => {
  let l = send(send(emptyLetters(), snap, 'luma', 'flower', 'warm', T0).letters, snap, 'cosmo', 'rain', 'shy', T0 + 1).letters;
  assert.deepEqual(collect(l, T0 + MIN).fresh, []); assert.equal(unreadReplies(l), 0);
  const q = collect(l, T0 + 30 * MIN); assert.deepEqual(q.fresh.sort(), ['cosmo', 'luma']); assert.equal(q.letters.out.length, 0); assert.equal(unreadReplies(q.letters), 2); assert.deepEqual(collect(q.letters, T0 + 99 * MIN).fresh, [], 'only once');
  const r = markRepliesRead(q.letters); assert.equal(unreadReplies(r), 0); assert.equal(r.total, 2); assert.equal(markRepliesRead(r).total, 2, 'reading twice counts once'); assert.equal(q.letters.total, 0);
  assert.ok(!wordsOwned({ letters: 2 }).includes('stamp') && wordsOwned({ letters: 3 }).includes('stamp') && wordsOwned({ letters: 3 }).includes('letter'));
  assert.ok(psIndex('luma') >= 0 && psIndex('luma') < PS_COUNT && psIndex('luma') === psIndex('luma'));
});
test('the letters are repaired from storage', () => {
  const c = cleanLetters({ out: [{ to: 'luma', topic: 'rain', tone: 'shy', sent: 5, due: 9 }, { to: 'luma', topic: 'rain', tone: 'shy' }, { to: 'ghost', topic: 'rain', tone: 'shy' }, { to: 'fig', topic: 'x', tone: 'shy' }, 5], inbox: [{ from: 'luma', topic: 'song', tone: 'warm', at: 1, read: 1 }, { from: 'nobody' }], total: -4 });
  assert.equal(c.out.length, 1); assert.equal(c.inbox.length, 1); assert.equal(c.inbox[0].read, true); assert.equal(c.total, 0); assert.deepEqual(cleanLetters('x'), emptyLetters());
  const many = cleanLetters({ inbox: Array.from({ length: 80 }, (_, i) => ({ from: 'luma', topic: 'song', tone: 'warm', at: i })) }); assert.equal(many.inbox.length, MAX_INBOX); assert.equal(many.inbox.at(-1).at, 79);
});
