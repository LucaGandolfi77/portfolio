import { describe, expect, it } from 'vitest';
import { BOARD_SIZE, CHALLENGES, clearBoard, commentsFor, loadBoard, meetsChallenge, photoTags, postToBoard, readBoardLife, recordPost, weeklyChallenge, type Post } from '../src/game/borgoApp';
import { readLife } from '../src/game/life';

const memory = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), m }; };
const post = (i: number): Post => ({ id: 'p' + i, image: 'data:image/jpeg;base64,AAA', title: 'Foto ' + i, day: 3, tags: ['fog'], challenge: null });

describe('«Borgo» app', () => {
  it('reads what the photo shows from the zone, the clock and the weather', () => {
    expect(photoTags({ zone: 'piazza-duomo', hour: 18.5, mist: 0, rain: false, snow: false, train: false })).toEqual(['sunset', 'duomo']);
    expect(photoTags({ zone: 'stazione', hour: 7, mist: 1, rain: false, snow: false, train: true })).toEqual(['fog', 'train', 'station']);
  });
  it('rotates a weekly challenge and gives it once per week', () => {
    expect(weeklyChallenge(0).id).toBe(CHALLENGES[0].id);
    expect(weeklyChallenge(7).id).toBe(CHALLENGES[1].id);
    expect(weeklyChallenge(6).id).toBe(weeklyChallenge(0).id);
    const life = readBoardLife(null);
    expect(recordPost(life, 2, ['rain'])).toBeNull();
    expect(recordPost(life, 2, ['duomo', 'sunset'])!.id).toBe('duomo-tramonto');
    expect(recordPost(life, 3, ['duomo', 'sunset'])).toBeNull();
    expect(life).toEqual({ won: [0], posts: 3 });
    expect(meetsChallenge(CHALLENGES[1], ['train', 'fog', 'station'])).toBe(true);
  });
  it('comments the same way every time, in theme, from one to three neighbours', () => {
    const a = commentsFor('p42', ['fog'], 'it');
    expect(a).toEqual(commentsFor('p42', ['fog'], 'it'));
    expect(a.length).toBeGreaterThanOrEqual(1);
    expect(a.length).toBeLessThanOrEqual(3);
    for (const c of commentsFor('p42', ['fog'], 'en')) expect(c.text.length).toBeGreaterThan(5);
    const many = Array.from({ length: 30 }, (_, i) => commentsFor('x' + i, ['fog'], 'it').map(c => c.text)).flat();
    expect(many.some(t => /nebbi/i.test(t))).toBe(true);
  });
  it('keeps the newest photos on the board and drops bad entries', () => {
    const s = memory();
    for (let i = 0; i < BOARD_SIZE + 3; i++) expect(postToBoard(post(i), s)).toBe(true);
    const board = loadBoard(s);
    expect(board.length).toBe(BOARD_SIZE);
    expect(board[0].id).toBe('p' + (BOARD_SIZE + 2));
    s.setItem('borgo.board.v1', JSON.stringify([{ id: 1 }, post(1)]));
    expect(loadBoard(s).map(p => p.id)).toEqual(['p1']);
    clearBoard(s);
    expect(loadBoard(s)).toEqual([]);
  });
  it('saves challenges with the rest of life', () => {
    expect(readLife({ board: { won: [0, 0, 2, -1, 'x'], posts: 5 } } as never).board).toEqual({ won: [0, 2], posts: 5 });
  });
});
