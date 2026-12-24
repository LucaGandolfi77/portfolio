import { describe, expect, it } from 'vitest';
import { BattleSystem, DIFFICULTY, LINK_MULT } from '../src/systems/BattleSystem';
import { ENEMY_BY_ID } from '../src/data/enemies';
import { initialBro } from '../src/data/bros';

const noop = { onSound: () => {}, onEnd: () => {} };
const perfect = (b: BattleSystem, button: 'a' | 'b') => { b.cursor = 0.5; b.pressButton(button); };
/** Plays one full player action with perfect timing, then skips the enemy turn. */
function act(b: BattleSystem, id: 'kick' | 'pull') {
  const owner = id === 'kick' ? 'nib' : 'tock';
  if (b.view.activeBro !== owner) b.swapActive();
  expect(b.select(id)).toBe(true);
  const cues = id === 'kick' ? ['a', 'a'] : ['b'];
  for (const c of cues) perfect(b, c as 'a' | 'b');
}
const fresh = (hp = 400, difficulty: 'relaxed' | 'normal' | 'hard' = 'normal') => {
  const links: string[] = [];
  const b = new BattleSystem({ ...ENEMY_BY_ID.gusto, hp }, [initialBro('nib'), initialBro('tock')], {}, { ...noop, onLink: (i, by) => links.push(`${i}:${by}`) }, { difficulty });
  b.update(1.5);
  return { b, links };
};

describe('Twin Link', () => {
  it('each twin owns a basic verb: Nib kicks, Tock pulls', () => {
    const { b } = fresh();
    const ids = () => b.view.menu.map((m) => m.id);
    expect(b.view.activeBro).toBe('nib');
    expect(ids()).toContain('kick');
    expect(ids()).not.toContain('pull');
    b.swapActive();
    expect(ids()).toContain('pull');
    expect(ids()).not.toContain('kick');
  });

  it('a kick leaves the target STAGGERED; Tock pulling it triggers LINK for bonus damage and Link meter', () => {
    const { b, links } = fresh();
    act(b, 'kick');
    expect(b.view.enemies[0].mark).toBe('staggered');
    const hpBefore = b.enemyHp;
    const bpBefore = b.view.bp;
    // finish resolve + enemy turn without defending
    for (let i = 0; i < 40 && b.phase !== 'command'; i++) b.update(0.25);
    act(b, 'pull');
    expect(links).toEqual(['0:tock']);
    expect(b.links).toBe(1);
    expect(b.view.enemies[0].mark).toBeNull();
    expect(b.view.message).toContain('LINK!');
    expect(b.view.bp).toBeGreaterThanOrEqual(Math.min(10, bpBefore + 2));
    expect(hpBefore - b.enemyHp).toBeGreaterThan(0);
  });

  it('LINK pull hits harder than the same pull on an unmarked target', () => {
    const plain = fresh();
    plain.b.swapActive();
    act(plain.b, 'pull');
    const plainDmg = 400 - plain.b.enemyHp;

    const linked = fresh();
    act(linked.b, 'kick');
    const afterKick = linked.b.enemyHp;
    for (let i = 0; i < 40 && linked.b.phase !== 'command'; i++) linked.b.update(0.25);
    const beforePull = linked.b.enemyHp;
    act(linked.b, 'pull');
    const linkDmg = beforePull - linked.b.enemyHp;
    expect(afterKick).toBeLessThan(400);
    expect(linkDmg).toBeGreaterThanOrEqual(Math.floor(plainDmg * LINK_MULT) - 1);
  });

  it('the same twin hitting twice does not link (it refreshes its own mark)', () => {
    const { b, links } = fresh();
    act(b, 'kick');
    for (let i = 0; i < 40 && b.phase !== 'command'; i++) b.update(0.25);
    act(b, 'kick');
    expect(links).toEqual([]);
    expect(b.view.enemies[0].mark).toBe('staggered');
  });
});

describe('difficulty', () => {
  it('relaxed widens and hard narrows the timing window', () => {
    const width = (d: 'relaxed' | 'normal' | 'hard') => {
      const { b } = fresh(400, d);
      b.select('kick');
      return b.view.windowEnd - b.view.windowStart;
    };
    expect(width('relaxed')).toBeGreaterThan(width('normal'));
    expect(width('hard')).toBeLessThan(width('normal'));
    expect(DIFFICULTY.relaxed.enemyDamage).toBeLessThan(DIFFICULTY.hard.enemyDamage);
  });
});
