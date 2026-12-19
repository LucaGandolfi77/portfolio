import test from 'node:test';
import assert from 'node:assert/strict';
import { news } from '../config.js';
import { move, start, valid, verdict } from '../game.js';
import { decode } from '../storage.js';

test('catalogo con ID univoci e almeno trenta titoli', () => {
  assert.ok(news.length >= 30);
  assert.equal(new Set(news.map(n => n.id)).size, news.length);
  assert.ok(news.every(n => n.category && n.title && n.comment));
});

test('nessuna chiusura vuota, doppio voto o modifica a urna chiusa', () => {
  const s = start();
  assert.equal(move(s, 'close'), s);
  const pass = move(s, 'vote', 1);
  assert.equal(move(pass, 'vote', 1), pass);
  const closed = move(pass, 'close');
  assert.equal(move(closed, 'vote', 2), closed);
  assert.equal(verdict(closed).winners[0].id, s.ids[1]);
  assert.ok(move(closed, 'next').ids.every(id => !s.ids.includes(id)));
});

test('migrazione della vecchia scheda e rifiuto dati incoerenti', () => {
  const legacy = { phase: 'pass', counts: [1, 0, 0] };
  assert.deepEqual(decode(JSON.stringify(legacy), true).ids, ['giacca', 'giro', 'conto']);
  for (const phase of ['closed', 'pass', 'other']) assert.throws(() => decode(JSON.stringify({phase, counts:[0,0,0]}), true));
  for (const counts of [[1,0], [1,0,null], [-1,0,1], [1,1.2,0]]) {
    assert.throws(() => decode(JSON.stringify({ ...legacy, counts }), true));
  }
  assert.equal(valid({ ...start(), ids:['giro','giro','conto'] }), false);
});

for (const n of [1,2,3]) test('cinque edizioni con ' + n + ' vincitori ciascuna e finale', () => {
  let s = move(start(), 'mode');
  const expected = [];
  for (let round = 1; round <= 5; round++) {
    assert.equal(s.round, round);
    expected.push(...s.ids.slice(0, n));
    for (let i = 0; i < n; i++) s = move(move(s, 'vote', i), 'pass');
    s = move(s, 'close');
    assert.equal(verdict(s).winners.length, n);
    s = decode(JSON.stringify(move(s, 'next')));
  }
  assert.deepEqual(s.ids, expected);
  assert.equal(new Set(s.past).size, 15);
  assert.equal(s.round, 6);
  assert.equal(valid({ ...s, ids:s.ids.slice(1) }), false);
  s = move(move(s, 'vote', s.ids.length - 1), 'close');
  assert.equal(move(s, 'next'), s);
  assert.equal(verdict(s).winners[0].percent, 100);
});
