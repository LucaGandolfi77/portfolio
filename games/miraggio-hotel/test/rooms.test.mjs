import test from 'node:test';
import assert from 'node:assert/strict';
import { ROOMS, PROPS, ROOM_ORDER, MAP_LAYOUT, footprint, blockedTiles, isPond } from '../js/content/rooms.js';
import { GUEST_ORDER } from '../js/content/guests.js';
import { WISHES } from '../js/content/wishes.js';
import { findPath } from '../js/sim/path.js';
import { Game } from '../js/sim/game.js';
import { freshState } from '../js/sim/state.js';

const entries = Object.entries(ROOMS);

test('every place is listed, on the map, and linked both ways', () => {
  assert.deepEqual([...ROOM_ORDER].sort(), Object.keys(ROOMS).sort());
  assert.equal(new Set(ROOM_ORDER.map((id) => String(MAP_LAYOUT[id]))).size, ROOM_ORDER.length);
  for (const [id, R] of entries) for (const d of R.doors) {
    assert.ok(ROOMS[d.to], id + ' -> ' + d.to);
    assert.ok(ROOMS[d.to].doors.some((x) => x.to === id), d.to + ' leads back to ' + id);
    if (ROOMS[d.to].unlock) assert.equal(d.lock, ROOMS[d.to].unlock, id + ' -> ' + d.to + ' shows its lock');
  }
});

test('props stay inside and never overlap; every door, spot and glint can be reached', () => {
  for (const [id, R] of entries) {
    const [W, H] = R.size;
    const used = new Map();
    for (const p of R.props) {
      assert.ok(PROPS[p.id], id + ': ' + p.id);
      if (PROPS[p.id].flat) continue;
      for (const [c, r] of footprint(p)) {
        assert.ok(c >= 0 && r >= 0 && c < W && r < H, `${id}: ${p.id} outside at ${c},${r}`);
        assert.ok(!used.has(c + ',' + r), `${id}: ${p.id} over ${used.get(c + ',' + r)} at ${c},${r}`);
        assert.ok(!isPond(R, c, r), `${id}: ${p.id} in the pond`);
        used.set(c + ',' + r, p.id);
      }
    }
    const blocked = blockedTiles(R);
    const free = ([c, r]) => !blocked.has(r * W + c);
    const start = R.playerStart;
    assert.ok(free(start), id + ': start');
    // il giocatore arriva sulla casella, o accanto se è un posto a sedere / dietro un bancone
    const near = ([c, r]) => {
      for (let dc = -1; dc <= 1; dc++) for (let dr = -1; dr <= 1; dr++) {
        const t = [c + dc, r + dr];
        if (t[0] < 0 || t[1] < 0 || t[0] >= W || t[1] >= H || !free(t)) continue;
        if (String(t) === String(start) || findPath(W, H, blocked, start, t)) return true;
      }
      return false;
    };
    const exact = (t) => free(t) && (String(t) === String(start) || !!findPath(W, H, blocked, start, t));
    for (const d of R.doors) {
      assert.ok(exact(d.spawn), id + ': door to ' + d.to);
      if (d.wall === 'R') assert.ok(free([d.at, 0]), id + ': door to ' + d.to + ' is covered');
      if (d.wall === 'L') assert.ok(free([0, d.at]), id + ': door to ' + d.to + ' is covered');
    }
    for (const [name, s] of Object.entries(R.spots)) assert.ok(near([s.c, s.r]), id + ': spot ' + name);
    for (const p of R.props) if (PROPS[p.id].solid) assert.ok(footprint(p).some(near), id + ': ' + p.id + ' ' + p.c + ',' + p.r);
    for (const w of WISHES) for (const st of w.steps) for (const it of st.items || []) if (it.room === id) assert.ok(exact([it.c, it.r]), id + ': glint ' + it.id);
  }
});

test('the beds of the garden are still four, as the story says', () => {
  assert.equal(ROOMS.giardino.props.filter((p) => p.id === 'aiuola').length, 4);
});

test('two guests never share a place, before and after the rooms open', () => {
  for (const chapter of [1, 2, 3, 4, 8]) for (let phase = 0; phase < 4; phase++) {
    const G = new Game(freshState());
    G.state.story.chapter = chapter;
    G.state.clock.phase = phase;
    if (chapter >= 3) G.state.story.flags.unlock_terrazza = true;
    if (chapter >= 4) G.state.story.flags.unlock_cucina = true;
    const seen = new Map();
    for (const id of GUEST_ORDER) {
      const p = G.guestPlace(id);
      assert.ok(ROOMS[p.room].spots[p.spot], id + ': ' + p.room + '/' + p.spot);
      const k = p.room + ' ' + p.c + ',' + p.r;
      assert.ok(!seen.has(k), `${id} and ${seen.get(k)} at ${k} (chapter ${chapter}, phase ${phase})`);
      seen.set(k, id);
    }
  }
});

test('big rooms: at least twice the old floor, and six places are outdoors', () => {
  const area = (id) => ROOMS[id].size[0] * ROOMS[id].size[1];
  for (const [id, old] of Object.entries({ atrio: 64, sala_giochi: 56, piscina: 72, discoteca: 64, giardino: 81, bar: 49, terrazza: 56, cucina: 42, camera: 36, registro: 36 })) assert.ok(area(id) >= old * 2, id);
  assert.equal(entries.filter(([, R]) => R.outdoor).length, 6);
});
