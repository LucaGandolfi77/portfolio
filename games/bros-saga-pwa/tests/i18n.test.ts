import { describe, expect, it } from 'vitest';
import { L, setLanguage, missing } from '../src/i18n';
import { ENEMIES, TRAIT_INFO } from '../src/data/enemies';
import { MOVES } from '../src/data/moves';
import { ITEMS } from '../src/data/items';
import { BADGES } from '../src/data/badges';
import { AREAS } from '../src/data/areas';
import { QUESTS } from '../src/data/quests';
import { ACHIEVEMENTS } from '../src/data/achievements';
import { MINIGAMES } from '../src/data/minigames';
import { CHALLENGE_MODES } from '../src/data/challenges';
import { POWERS } from '../src/data/powers';

/** Every visible string in the content data must have an Italian translation. */
function texts(): string[] {
  const out: unknown[] = [];
  const grab = (o: Record<string, unknown>, keys: string[]) => { for (const k of keys) if (typeof o[k] === 'string') out.push(o[k]); };
  for (const e of ENEMIES as unknown as Record<string, unknown>[]) {
    grab(e, ['name', 'dialogue', 'enragedLine']);
    const am = e.attackMove as Record<string, unknown> | undefined;
    if (am) { grab(am, ['name']); for (const c of (am.cues as Record<string, unknown>[]) ?? []) grab(c, ['label']); }
  }
  for (const t of Object.values(TRAIT_INFO) as unknown as Record<string, unknown>[]) grab(t, ['name', 'description']);
  for (const list of [MOVES, ITEMS, BADGES, AREAS, QUESTS, ACHIEVEMENTS, MINIGAMES, CHALLENGE_MODES, POWERS] as unknown as Record<string, unknown>[][]) {
    for (const o of list) grab(o, ['name', 'title', 'subtitle', 'description', 'npc', 'intro', 'help', 'hint']);
  }
  return [...new Set(out as string[])].filter((s) => /[A-Za-z]{2}/.test(s));
}

describe('Italian translation', () => {
  it('covers all content names and descriptions', () => {
    setLanguage('it');
    missing.clear();
    const all = texts();
    expect(all.length).toBeGreaterThan(150);
    for (const s of all) L(s);
    expect([...missing]).toEqual([]);
    setLanguage('en');
  });

  it('translates dynamic battle lines through patterns', () => {
    setLanguage('it');
    expect(L('SPRING KICK dealt 45 damage to BOLTBUG! WEAK! Down!')).toBe('CALCIO A MOLLA infligge 45 danni a BOLTBUG! DEBOLE! A terra!');
    expect(L('PEBBLE, LUMOSS and EMBERLING block the way!')).toBe('PEBBLE, LUMOSS e EMBERLING sbarrano la strada!');
    expect(L('LINK 4/10')).toBe('LINK 4/10');
    expect(L('English text with no entry')).toBe('English text with no entry');
    setLanguage('en');
    expect(L('SPRING KICK')).toBe('SPRING KICK');
  });
});
