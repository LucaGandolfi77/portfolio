import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadGame, saveGame, migrateV1, KEY_V1, KEY_V2, KEY_PREV } from '../js/sim/save.js';
import { freshState } from '../js/sim/state.js';
import { Game } from '../js/sim/game.js';
import { playToEnd, runScene } from '../js/sim/autoplay.js';
import { encodeRoom, decodeRoom } from '../js/sim/sharecode.js';
import { SD } from '../js/content/story-data.js';
import { CHAPTERS } from '../js/content/chapters.js';
import { WISHES } from '../js/content/wishes.js';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const fixture = (n) => JSON.parse(fs.readFileSync(path.join(DIR, 'fixtures', n), 'utf8'));
class Mem { constructor(o = {}) { this.m = new Map(Object.entries(o)); } getItem(k) { return this.m.has(k) ? this.m.get(k) : null; } setItem(k, v) { this.m.set(k, String(v)); } removeItem(k) { this.m.delete(k); } }
function mkGame(state) { let day = 0; const G = new Game(state, { today: () => 'd' + day }); G._nextDay = () => day++; return G; }

test('all scenes referenced by chapters and wishes exist', () => {
  for (const ch of CHAPTERS) {
    assert.ok(SD.scenes[ch.intro], 'intro ' + ch.intro);
    for (const b of ch.beats) assert.ok(SD.scenes[b.scene], 'beat ' + b.scene);
  }
  for (const w of WISHES) {
    if (w.done) assert.ok(SD.scenes[w.done], 'done ' + w.done);
    if (!w.auto && !w.silent) assert.ok(SD.scenes['ask_' + w.id], 'ask ' + w.id);
  }
});

for (const name of ['fresh', 'mid-ch3', 'ending']) {
  test('migrates the real 0.1.0 save: ' + name, () => {
    const fx = fixture('save-0.1.0-' + name + '.json');
    const v1raw = fx.miraggio_save_v1;
    const v1 = JSON.parse(v1raw);
    const store = new Mem(fx);
    const { state, source } = loadGame(store);
    assert.equal(source, 'v1');
    assert.equal(state.v, 2);
    assert.equal(state.nick, v1.nick.replace(/[\u0000-\u001f]/g, '').trim().slice(0, 16));
    assert.ok(state.coins >= v1.coins, 'coins kept');
    assert.equal(state.story.chapter, Math.min(8, v1.story ? v1.story.chapter || 1 : 1));
    assert.equal(state.look.top, v1.outfit.top);
    assert.equal(store.getItem(KEY_V1), v1raw, 'v1 untouched');
    if (Array.isArray(v1.placed) && v1.placed.length) assert.ok(state.camera.length > 1, 'placed furniture back in the room');
    if (v1.story && v1.story.ending) { assert.equal(state.story.ending, v1.story.ending); assert.ok(state.story.flags.unlock_registro); }
    if (v1.story && v1.story.chapter >= 3) { assert.ok(state.wishes.pino_lampada && state.wishes.pino_lampada.state === 'done'); assert.ok(state.changes.atrio_lampada); }
    saveGame(store, state);
    const again = loadGame(store);
    assert.equal(again.source, 'v2');
    assert.equal(again.state.legacy.confirmed, true);
    assert.equal(store.getItem(KEY_V1), v1raw, 'v1 still untouched after save');
    const G = mkGame(again.state);
    assert.ok(G.objective().text.length > 3);
  });
}

test('migrated mid-chapter save can still reach the ending', () => {
  const st = migrateV1(JSON.parse(fixture('save-0.1.0-mid-ch3.json').miraggio_save_v1));
  const G = mkGame(st);
  const r = playToEnd(G);
  assert.ok(r.ending, 'ending reached from chapter 3');
});

test('corrupted v2 falls back to the previous good copy', () => {
  const st = freshState(); st.nick = 'Ada'; st.coins = 77;
  const store = new Mem();
  saveGame(store, st);
  loadGame(store);
  store.setItem(KEY_V2, '{broken');
  const { state, source } = loadGame(store);
  assert.equal(source, 'prev');
  assert.equal(state.coins, 77);
  assert.ok(store.getItem(KEY_PREV));
});

test('0.1.0 room codes still open, hostile ones are inert', () => {
  const c = fixture('sharecodes-0.1.0.json');
  const n = decodeRoom(c.normal);
  assert.equal(n.legacy, true);
  assert.equal(n.name, 'La mia suite');
  const ids = n.items.map((i) => i.id);
  for (const id of ['pianta', 'divano', 'pianola', 'cabinato', 'lampada']) assert.ok(ids.includes(id), id);
  const u = decodeRoom(c.unicode);
  assert.equal(u.name, 'Caffè ☕ Notte');
  const h = decodeRoom(c.hostile);
  assert.ok(h);
  assert.ok(!/[<>]/.test(h.name + h.desc));
  assert.ok(h.items.every((i) => typeof i.id === 'string' && /^[a-z_]+$/.test(i.id)));
  assert.equal(decodeRoom(c.garbage), null);
  assert.ok(decodeRoom(c.empty));
  const code = encodeRoom('Notte <b>', 'x', [{ id: 'letto', c: 0, r: 0, dir: 0 }, { id: 'pianta', c: 4, r: 4, dir: 0 }, { id: 'nope', c: 1, r: 1 }]);
  const back = decodeRoom(code);
  assert.ok(code.startsWith('MH2.'));
  assert.equal(back.name, 'Notte b');
  assert.deepEqual(back.items.map((i) => i.id), ['letto', 'pianta']);
});

test('new game: the story reaches every ending and post-game wishes', () => {
  for (const ending of [0, 1, 2]) {
    const G = mkGame(freshState());
    G.state.nick = 'Test';
    const r = playToEnd(G, { ending, post: ending === 0 });
    assert.equal(r.ending, ['stay', 'leave', 'open'][ending]);
    for (const ch of CHAPTERS) assert.ok(G.state.story.flags[ch.reward.flag], ch.reward.flag);
    assert.ok(G.state.story.flags.unlock_registro);
    if (ending === 0) {
      const done = WISHES.filter((w) => G.state.wishes[w.id] && G.state.wishes[w.id].state === 'done').length;
      assert.equal(done, WISHES.length, 'all wishes done in free play');
    }
  }
});

test('first ten minutes: Pino changes the lobby right away', () => {
  const G = mkGame(freshState());
  const changes = [];
  G.on('change', (c) => changes.push(c.id));
  runScene(G.startScene('c1_intro', null));
  const p0 = G.guestPlace('pino');
  assert.equal(p0.room, 'atrio', 'Pino waits in the lobby on the first evening');
  G.setPlayerTile(p0.c + 1, p0.r);
  const r = G.talk('pino');
  runScene(r.runner);
  assert.equal(G.state.wishes.pino_lampada.state, 'active');
  G.setPlayerTile(p0.c, p0.r + 1);
  G.sit();
  const p = G.takePending();
  assert.equal(p.wish, 'pino_lampada');
  runScene(G.finishWish(p.wish));
  assert.deepEqual(changes, ['atrio_lampada']);
  assert.ok(G.state.guests.pino.hearts >= 1);
});

test('economy: coins only from play, gifts once a day, prices sane', () => {
  const G = mkGame(freshState());
  const start = G.state.coins;
  const lp = G.guestPlace('lola');
  G.enterRoom(lp.room); G.setPlayerTile(lp.c + 1, lp.r);
  G.talk('lola'); G.talk('lola');
  assert.equal(G.state.coins, start + 2, 'daily chat bonus once');
  const g = G.gameResult('gabbiani', 30);
  assert.ok(g.coins > 0 && g.coins <= 30);
  G.state.coins = 100;
  assert.ok(G.buy('gift', 'caffe').ok);
  assert.ok(G.buy('gift', 'caffe').ok);
  assert.equal(G.gift('lola', 'caffe').ok, true);
  assert.equal(G.gift('lola', 'caffe').reason, 'today');
  G._nextDay();
  assert.equal(G.gift('lola', 'caffe').ok, true);
  assert.equal(G.buy('acc', 'crown').reason, 'locked');
  G.state.coins = 0;
  assert.equal(G.buy('hair', 'puff').reason, 'coins');
});

test('pacing: chapters 1-2 on the first day, then one chapter per day you come back', () => {
  const G = mkGame(freshState());
  const opened = [];
  G.on('chapter-open', (id) => opened.push(id));
  const r = playToEnd(G);
  assert.equal(r.ending, 'stay');
  assert.ok(r.days >= 6 && r.days <= 12, 'story spans about a week of play days, got ' + r.days);
  assert.deepEqual(opened, ['c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8']);
  // resting never blocks: a new day always opens the next chapter, however many days were skipped
  const H = mkGame(freshState());
  H.state.story.chapter = 3; H.state.story.resting = 'd0';
  H.checkGoalsAndWishes();
  assert.equal(H.state.story.chapter, 3);
  assert.ok(H.objective().resting);
  H._nextDay(); H._nextDay(); H._nextDay();
  H.checkGoalsAndWishes();
  assert.equal(H.state.story.chapter, 4);
  assert.equal(H.takePending().scene, 'c4_intro');
});

test('the outdoor wishes can be asked, done and leave their mark', () => {
  const G = mkGame(freshState());
  playToEnd(G, { post: true });
  for (const id of ['lola_insegna', 'rigo_conchiglie', 'stella_faro']) assert.equal(G.state.wishes[id] && G.state.wishes[id].state, 'done', id);
  for (const c of ['insegna', 'spiaggia_falo', 'faro_acceso']) assert.ok(G.state.changes[c], c);
});
