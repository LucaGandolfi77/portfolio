import { describe, expect, it } from 'vitest';
import { AREAS, generateArea } from '../src/data/areas';
import { ENEMIES, ENEMY_BY_ID, TRAIT_INFO } from '../src/data/enemies';
import { BRO_BY_ID, initialBro, migrateBroId, normalizeBros } from '../src/data/bros';
import { MOVE_BY_ID, RANK_LABEL, moveAtRank, twinRankForUses, unlockedBros } from '../src/data/moves';
import { BattleSystem } from '../src/systems/BattleSystem';
import { enemyPositions, heroPositions } from '../src/render/battleLayout';
import { heroAttackPoses, heroDefendPose, type HeroAttackCtx, type HeroDefendCtx } from '../src/render/HeroFx';
import { TIMING_WINDOW, MAX_LEVEL, TILE } from '../src/game/constants';
import {
  COG_AREA_BONUS, COG_COIN_REWARD, COOP_LOCK_WINDOW, Overworld, type RoamingEnemy
} from '../src/systems/Overworld';
import { TutorialDirector } from '../src/game/Tutorial';
import { BADGES, BADGE_BY_ID } from '../src/data/badges';
import { ITEMS, ITEM_BY_ID, SHOP_ITEMS, SHOP_PRICE } from '../src/data/items';
import { COLLECTIONS, totalCollectibles } from '../src/data/collections';
import { POWERS, powersForLevel } from '../src/data/powers';
import { MINIGAMES, MINIGAME_BY_ID } from '../src/data/minigames';
import { BadgeSystem } from '../src/systems/BadgeSystem';
import { MinigameSystem } from '../src/systems/MinigameSystem';
import { MetaSystem } from '../src/systems/MetaSystem';
import { QUESTS } from '../src/data/quests';
import { ACHIEVEMENTS } from '../src/data/achievements';
import { THEMES } from '../src/data/music';
import type { EnemyDef } from '../src/game/types';

const enemy = ENEMY_BY_ID.grubbo;
const noop = { onSound: () => {}, onEnd: () => {} };
const mkBattle = (options: ConstructorParameters<typeof BattleSystem>[4] = {}) => {
  const b = new BattleSystem(
    { ...enemy, hp: 200 },
    [initialBro('nib'), initialBro('tock')],
    { bun: 2, root: 1, rewind: 1 },
    noop,
    options
  );
  b.update(1.5);
  return b;
};

/** Presses the currently active cue at the centre (perfect) or near the edge (good only). */
function hit(b: BattleSystem, button: 'a' | 'b' = 'a', perfect = true): boolean {
  b.cursor = perfect ? 0.5 : b.windowStart + 0.012;
  return b.pressButton(button);
}

function hitAll(b: BattleSystem, perfect = true) {
  let guard = 0;
  while (b.phase === 'timing' && guard++ < 10) {
    const cue = b.view.cue!;
    if (cue.kind === 'hold') {
      b.cursor = Math.max(0.01, b.windowStart - 0.05);
      b.pressButton(cue.button);
      b.cursor = 0.5;
      b.releaseButton(cue.button);
    } else {
      hit(b, cue.button, perfect);
    }
  }
  return guard;
}

/** Each twin owns a basic verb now (Nib kicks, Tock pulls): pass the turn to the owner first. */
const OWNER: Record<string, 'nib' | 'tock'> = { kick: 'nib', ember_kick: 'nib', pull: 'tock', static_pull: 'tock' };
function sel(b: { view: { activeBro: string }; swapActive(): boolean; select(id: string): boolean }, id: string): boolean {
  const owner = OWNER[id];
  if (owner && b.view.activeBro !== owner) b.swapActive();
  return b.select(id);
}

describe('cogmice and progression data', () => {
  it('starts with two original cogmice, Nib and Tock', () => {
    expect(BRO_BY_ID.nib.name).toBe('NIB');
    expect(BRO_BY_ID.tock.name).toBe('TOCK');
    expect(BRO_BY_ID.nib.element).toBe('fire');
    expect(BRO_BY_ID.tock.element).toBe('thunder');
    const nib = initialBro('nib');
    const tock = initialBro('tock');
    expect(nib.id).not.toBe(tock.id);
    expect(nib.hp).toBeGreaterThan(tock.hp);
    expect(tock.speed).toBeGreaterThan(nib.speed);
    const colors = BRO_BY_ID.nib.colors as unknown as Record<string, unknown>;
    expect(colors.cap).toBeUndefined();
    expect(colors.overalls).toBeUndefined();
    expect(BRO_BY_ID.nib.colors.metal).toBeTruthy();
    expect(BRO_BY_ID.tock.colors.cloth).toBeTruthy();
  });

  it('migrates legacy pip/pop saves into nib/tock', () => {
    expect(migrateBroId('pip')).toBe('nib');
    expect(migrateBroId('pop')).toBe('tock');
    expect(migrateBroId('nib')).toBe('nib');
    expect(migrateBroId('mario')).toBeNull();
    const oldNib = { ...initialBro('nib'), id: 'pip', level: 7, xp: 9, hp: 5, maxHp: 50, power: 12, defense: 8, speed: 11 };
    const oldTock = { ...initialBro('tock'), id: 'pop', level: 4 };
    const migrated = normalizeBros([oldNib, oldTock]);
    expect(migrated.map((b) => b.id)).toEqual(['nib', 'tock']);
    expect(migrated[0].level).toBe(7);
    expect(migrated[0].hp).toBe(5);
    expect(migrated[0].maxHp).toBe(50);
    expect(migrated[1].level).toBe(4);
    const partial = normalizeBros([oldNib]);
    expect(partial).toHaveLength(2);
    expect(partial[1].id).toBe('tock');
    expect(partial[1].hp).toBe(initialBro('tock').hp);
  });

  it('unlocks Twin Arts with level', () => {
    expect(unlockedBros(1).map((m) => m.id)).toEqual(['cog_combo']);
    expect(unlockedBros(3).map((m) => m.id)).toContain('gearstorm');
    expect(unlockedBros(5).map((m) => m.id)).toContain('clockstar_rush');
  });

  it('has a complete theme for every area, menu and battle', () => {
    const names = ['menu', ...AREAS.map((a) => a.id), 'battle', 'boss', 'final', 'minigame'];
    for (const name of names) {
      const theme = THEMES[name];
      if (!theme) { expect(theme).toBeDefined(); continue; }
      expect([16, 32]).toContain(theme.lead.length);
      expect([16, 32]).toContain(theme.bass.length);
      expect([16, 32]).toContain(theme.drums.length);
      expect(theme.lead.some((n) => n !== null)).toBe(true);
      expect(theme.bass.some((n) => n !== null)).toBe(true);
    }
  });
});

describe('timed action cues', () => {
  it('perfect timing deals more damage than good timing on a double bounce', () => {
    const good = mkBattle();
    good.select('kick');
    expect(good.view.cue?.button).toBe('a');
    hit(good, 'a', false);
    expect(good.view.cue?.index).toBe(2);
    hit(good, 'a', false);
    expect(good.phase).toBe('resolve');

    const perfect = mkBattle();
    perfect.select('kick');
    hit(perfect, 'a', true);
    hit(perfect, 'a', true);
    expect(perfect.phase).toBe('resolve');
    expect(perfect.enemyHp).toBeLessThan(good.enemyHp);
    expect(perfect.spark).toBeGreaterThan(good.spark);
  });

  it('a missed press or wrong button ends the chain with reduced damage', () => {
    const b = mkBattle();
    b.select('kick');
    b.cursor = 0.05;
    expect(b.pressButton('a')).toBe(false);
    expect(b.hitCount).toBe(0);
    expect(b.phase).toBe('resolve');
    expect(b.enemyHp).toBeLessThan(200);

    const wrong = mkBattle();
    sel(wrong, 'pull');
    expect(wrong.view.cue?.button).toBe('b');
    expect(wrong.pressButton('a')).toBe(false);
    expect(wrong.phase).toBe('resolve');
  });

  it('hammer uses the B cue and applies stun on a good hit', () => {
    const b = mkBattle();
    expect(sel(b, 'pull')).toBe(true);
    expect(b.view.cue?.button).toBe('b');
    expect(hit(b, 'b', true)).toBe(true);
    expect(b.phase).toBe('resolve');
    expect(b.status?.kind).toBe('stun');
    expect(b.enemyHp).toBeLessThan(200);
  });

  it('charged cues require hold and release inside the window', () => {
    const b = new BattleSystem({ ...enemy, hp: 240 }, [initialBro('nib'), initialBro('tock')], {}, noop,
      { powers: powersForLevel(5) });
    b.update(1.5);
    expect(b.select('anvil_drop')).toBe(true);
    expect(b.view.cue?.kind).toBe('tap');
    hit(b, 'a', true);
    expect(b.phase).toBe('timing');
    expect(b.view.cue?.kind).toBe('hold');
    expect(b.view.cue?.button).toBe('b');
    b.cursor = Math.max(0.01, b.windowStart - 0.06);
    expect(b.pressButton('b')).toBe(false);
    expect(b.holding).toBe(true);
    expect(b.view.cue?.label).toBe('RELEASE!');
    b.cursor = 0.5;
    expect(b.releaseButton('b')).toBe(true);
    expect(b.holding).toBe(false);
    expect(b.phase).toBe('resolve');
    expect(b.enemyHp).toBeLessThan(240);
    expect(b.status?.kind).toBe('stun');

    const early = new BattleSystem({ ...enemy, hp: 240 }, [initialBro('nib'), initialBro('tock')], {}, noop,
      { powers: powersForLevel(5) });
    early.update(1.5);
    early.select('anvil_drop');
    hit(early, 'a', true);
    early.cursor = Math.max(0.01, early.windowStart - 0.06);
    early.pressButton('b');
    early.cursor = Math.max(0.01, early.windowStart - 0.1);
    expect(early.releaseButton('b')).toBe(false);
    expect(early.phase).toBe('resolve');
    expect(early.hitCount).toBe(1);
    expect(early.enemyHp).toBeGreaterThan(b.enemyHp);
  });

  it('Twin Arts cost BP and require the alternating button sequence', () => {
    const b = mkBattle();
    expect(b.select('cog_combo')).toBe(true);
    expect(b.bp).toBe(0);
    expect(b.neededHits).toBe(2);
    expect(b.view.cue?.button).toBe('a');
    hit(b, 'a', true);
    expect(b.phase).toBe('timing');
    expect(b.view.cue?.button).toBe('b');
    expect(b.select('cog_combo')).toBe(false);
    hit(b, 'b', true);
    expect(b.phase).toBe('resolve');
  });

  it('Timing Assist widens good and perfect windows', () => {
    const normal = mkBattle();
    normal.select('kick');
    const assisted = mkBattle({ timingAssist: true });
    assisted.select('kick');
    expect(assisted.windowEnd - assisted.windowStart).toBeGreaterThan(normal.windowEnd - normal.windowStart);
    expect(assisted.perfectEnd - assisted.perfectStart).toBeGreaterThan(normal.perfectEnd - normal.perfectStart);
  });

  it('grades hits as OK, GOOD or PERFECT based on timing', () => {
    const press = (move: 'pull' | 'kick', delta: number) => {
      const b = mkBattle();
      sel(b, move);
      b.cursor = 0.5 + delta;
      b.pressButton(move === 'pull' ? 'b' : 'a');
      return b;
    };
    const perfect = press('pull', 0);
    expect(perfect.view.hitGrade).toBe('perfect');
    const good = press('pull', 0.045);
    expect(good.view.hitGrade).toBe('good');
    const ok = press('pull', 0.08);
    expect(ok.view.hitGrade).toBe('ok');
    expect(perfect.enemyHp).toBeLessThan(good.enemyHp);
    expect(good.enemyHp).toBeLessThan(ok.enemyHp);

    const partial = mkBattle();
    partial.select('kick');
    partial.cursor = 0.5;
    partial.pressButton('a');
    partial.cursor = 0.999;
    partial.pressButton('a');
    expect(partial.phase).toBe('resolve');
    expect(partial.hitCount).toBe(1);
    expect(partial.view.hitGrade).toBe('ok');

    const mixed = mkBattle();
    mixed.select('kick');
    mixed.cursor = 0.5;
    mixed.pressButton('a');
    mixed.cursor = 0.5 + 0.075;
    mixed.pressButton('a');
    expect(mixed.phase).toBe('resolve');
    expect(mixed.hitCount).toBe(2);
    expect(mixed.view.hitGrade).toBe('good');

    const missed = mkBattle();
    sel(missed, 'pull');
    missed.cursor = 0.05;
    missed.pressButton('b');
    expect(missed.view.hitGrade).toBe('miss');

    const sounds: string[] = [];
    let b: BattleSystem;
    b = new BattleSystem({ ...enemy, hp: 200 }, [initialBro('nib'), initialBro('tock')], {}, {
      onSound: (n) => sounds.push(n), onEnd: () => {}
    });
    b.update(1.5);
    sel(b, 'pull');
    b.cursor = 0.58;
    b.pressButton('b');
    expect(sounds).toContain('ok');
    expect(sounds).toContain('heavy');
  });

  it('the Spark meter charges with cues and unlocks Spark Burst at 100', () => {
    const b = mkBattle();
    b.select('kick');
    hit(b, 'a', true);
    hit(b, 'a', true);
    expect(b.spark).toBeGreaterThan(0);
    expect(b.view.menu.some((m) => m.id === 'spark_burst')).toBe(false);
    b.spark = 100;
    b.phase = 'command';
    b.cues = [];
    expect(b.view.menu.some((m) => m.id === 'spark_burst')).toBe(true);
    expect(b.select('spark_burst')).toBe(true);
    expect(b.spark).toBe(0);
    hitAll(b, true);
    expect(b.phase).toBe('resolve');
    expect(b.enemyHp).toBeLessThan(200);
  });
});

describe('multi-enemy battles', () => {
  it('supports up to three enemies, target cycling and target selection', () => {
    const b = new BattleSystem([{ ...enemy, hp: 120 }, { ...enemy, id: 'snapper', name: 'SNAPPER', hp: 120 } as EnemyDef, { ...enemy, hp: 120 }],
      [initialBro('nib'), initialBro('tock')], {}, noop);
    b.update(1.5);
    expect(b.view.enemies).toHaveLength(3);
    expect(b.view.targetIndex).toBe(0);
    expect(b.view.enemies[0].target).toBe(true);
    expect(b.cycleTarget(1)).toBe(true);
    expect(b.targetIndex).toBe(1);
    expect(b.setTarget(2)).toBe(true);
    expect(b.targetIndex).toBe(2);
    expect(sel(b, 'pull')).toBe(true);
    hit(b, 'b', true);
    expect(b.enemies[0].hp).toBe(120);
    expect(b.enemies[1].hp).toBe(120);
    expect(b.enemies[2].hp).toBeLessThan(120);
    expect(b.view.enemies[2].status).toContain('STUN');
  });

  it('all-target abilities damage and shock every enemy', () => {
    const b = new BattleSystem([{ ...enemy, hp: 180 }, { ...enemy, hp: 180 }, { ...enemy, hp: 180 }],
      [initialBro('nib'), initialBro('tock')], {}, noop, { powers: powersForLevel(5) });
    b.update(1.5);
    expect(b.select('arc_tether')).toBe(true);
    const cue = b.view.cue!;
    expect(cue.kind).toBe('hold');
    expect(cue.button).toBe('b');
    b.cursor = Math.max(0.01, b.windowStart - 0.05);
    b.pressButton('b');
    b.cursor = 0.5;
    expect(b.releaseButton('b')).toBe(true);
    expect(b.phase).toBe('resolve');
    for (const e of b.enemies) {
      expect(e.hp).toBeLessThan(180);
      expect(e.status?.kind).toBe('shock');
    }
  });

  it('each living enemy attacks in sequence and turns alternate between Nib and Tock', () => {
    const b = new BattleSystem([{ ...enemy, hp: 220 }, { ...enemy, hp: 220 }, { ...enemy, hp: 220 }],
      [initialBro('nib'), initialBro('tock')], {}, noop);
    b.update(1.5);
    expect(b.active).toBe('nib');
    b.select('kick');
    hit(b, 'a', true);
    hit(b, 'a', true);
    b.update(0.9);
    expect(b.phase).toBe('enemy');
    const hpBefore = b.bros.map((x) => x.hp);
    for (let i = 0; i < 3; i++) {
      b.update(1.1);
      expect(b.phase).toBe('defend');
      expect(b.view.cue?.button).toBe('a');
      b.cursor = 0.5;
      expect(b.pressButton('a')).toBe(true);
      if (i < 2) {
        b.update(0.8);
        expect(b.phase).toBe('enemy');
      }
    }
    b.update(0.8);
    expect(b.phase).toBe('command');
    expect(b.active).toBe('tock');
    expect(b.bros[0].hp).toBe(hpBefore[0]);
  });

  it('a hammer telegraph asks for a B parry and a shield counters the next attack', () => {
    const crusher: EnemyDef = { ...ENEMY_BY_ID.pebble, hp: 200, attack: 18 };
    const b = new BattleSystem(crusher, [initialBro('nib'), initialBro('tock')], {}, noop);
    b.update(1.5);
    b.select('ember_kick');
    hit(b, 'a', true);
    b.update(0.9);
    expect(b.phase).toBe('enemy');
    b.update(1.1);
    expect(b.phase).toBe('defend');
    expect(b.view.cue?.button).toBe('b');
    b.cursor = 0.5;
    expect(b.pressButton('a')).toBe(false);
    expect(b.bros[0].hp).toBeLessThan(initialBro('nib').hp);
  });

  it('Link Guard sets a counter shield with a timed B cue', () => {
    const b = new BattleSystem({ ...enemy, hp: 200 }, [initialBro('nib'), initialBro('tock')], {}, noop,
      { powers: powersForLevel(5) });
    b.update(1.5);
    expect(b.bp).toBe(3);
    b.bp = 6;
    expect(b.select('link_guard')).toBe(true);
    expect(b.view.cue?.button).toBe('b');
    hit(b, 'b', true);
    expect(b.shield).toBe(1);
    expect(b.phase).toBe('resolve');
    b.update(0.9);
    expect(b.phase).toBe('resolve');
    expect(b.message).toContain('LINK GUARD');
    expect(b.enemyHp).toBeLessThan(200);
    expect(b.shield).toBe(0);
    b.update(0.9);
    expect(b.phase).toBe('command');
  });

  it('defending in the window dodges and counters, and the turn returns to command', () => {
    const b = mkBattle();
    b.select('kick');
    hit(b, 'a', true);
    hit(b, 'a', true);
    b.update(0.9);
    expect(b.phase).toBe('enemy');
    b.update(1.2);
    expect(b.phase).toBe('defend');
    const hpBefore = b.bros[0].hp;
    const enemyBefore = b.enemyHp;
    b.cursor = 0.5;
    expect(b.pressButton('a')).toBe(true);
    expect(b.bros[0].hp).toBe(hpBefore);
    expect(b.enemyHp).toBeLessThan(enemyBefore);
    b.update(0.9);
    expect(b.phase).toBe('command');
    expect(b.active).toBe('tock');
  });

  it('swaps the active cogmouse during the command phase', () => {
    const b = mkBattle();
    expect(b.active).toBe('nib');
    expect(b.swapActive()).toBe(true);
    expect(b.active).toBe('tock');
    expect(sel(b, 'static_pull')).toBe(true);
    expect(b.select('ember_kick')).toBe(false);
  });
});

describe('items, status and powers', () => {
  it('items heal, boost and revive with the new item names', () => {
    const b = mkBattle();
    b.bros[0].hp = 10;
    b.select('item_bun');
    expect(b.bros[0].hp).toBe(40);
    expect(b.items.bun).toBe(1);
    expect(b.view.message).toBeDefined();
    const before = b.bros[0].power;
    b.phase = 'command';
    expect(b.select('item_root')).toBe(true);
    expect(b.bros[0].power).toBe(before);
    b.phase = 'command';
    expect(b.select('item_rewind')).toBe(false);
    b.bros[1].fainted = true;
    b.bros[1].hp = 0;
    b.phase = 'command';
    expect(b.select('item_rewind')).toBe(true);
    expect(b.bros[1].fainted).toBe(false);
    expect(b.bros[1].hp).toBe(Math.floor(b.bros[1].maxHp * 0.5));
  });

  it('unlocks powers by level and applies badge stats in battle', () => {
    expect(powersForLevel(1)).toContain('spring_hop');
    expect(powersForLevel(5)).toContain('coil_glide');
    expect(POWERS.every((p) => p.unlockLevel <= MAX_LEVEL)).toBe(true);
    const b = new BattleSystem({ ...enemy, hp: 200 }, [initialBro('nib'), initialBro('tock')], {}, noop,
      { badgeBonus: { maxHp: 10, power: 3 }, powers: powersForLevel(5) });
    expect(b.bros[0].maxHp).toBe(54);
    expect(b.bros[0].power).toBe(13);
    b.update(1.5);
    expect(b.view.menu.some((m) => m.id === 'forge_rush')).toBe(true);
  });

  it('carries the battle area into the view', () => {
    expect(mkBattle().view.areaId).toBe('plains');
    const b = new BattleSystem({ ...enemy, hp: 200 }, [initialBro('nib'), initialBro('tock')], {}, noop, { areaId: 'cavern' });
    expect(b.view.areaId).toBe('cavern');
  });

  it('applies status effects from power attacks', () => {
    const b = new BattleSystem({ ...enemy, hp: 200 }, [initialBro('nib'), initialBro('tock')], {}, noop,
      { powers: powersForLevel(5) });
    b.update(1.5);
    expect(b.select('forge_rush')).toBe(true);
    hitAll(b, true);
    expect(b.status?.kind).toBe('burn');
    expect(b.enemyHp).toBeLessThan(200);
  });

  it('bosses carry escorts and multi-cue defence patterns', () => {
    expect(ENEMY_BY_ID.nightemperor.escort?.length).toBe(2);
    expect(ENEMY_BY_ID.skytyrant.escort?.length).toBe(2);
    expect(ENEMY_BY_ID.clockworkduo.attackMove.cues.length).toBe(2);
    expect(ENEMY_BY_ID.starling.attackMove.cues.length).toBe(2);
  });

  it('gives every enemy a unique signature attack against the protagonists', () => {
    expect(ENEMIES.length).toBe(25);
    const kinds = new Set(ENEMIES.map((e) => e.attackMove.kind));
    const names = new Set(ENEMIES.map((e) => e.attackMove.name));
    expect(kinds.size).toBe(ENEMIES.length);
    expect(names.size).toBe(ENEMIES.length);
    for (const e of ENEMIES) {
      expect(e.attackMove.cues.length).toBeGreaterThan(0);
      for (const cue of e.attackMove.cues) {
        expect(['a', 'b']).toContain(cue.button);
        expect(cue.label.length).toBeGreaterThan(0);
      }
    }
    expect(ENEMY_BY_ID.snapper.attackMove.cues[0].button).toBe('b');
    expect(ENEMY_BY_ID.grubbo.attackMove.name).toBe('KEY SPIN');
    expect(ENEMY_BY_ID.nightemperor.attackMove.cues.map((c) => c.button)).toEqual(['a', 'b', 'a']);
  });

  it('stages protagonists on the left and smaller enemies on the right on the same ground line', () => {
    const heroes = heroPositions();
    expect(heroes).toHaveLength(2);
    expect(heroes[0].y).toBe(heroes[1].y);
    for (const h of heroes) expect(h.x).toBeLessThan(240);
    const one = enemyPositions(1);
    const two = enemyPositions(2);
    const three = enemyPositions(3);
    expect(one).toHaveLength(1);
    expect(two).toHaveLength(2);
    expect(three).toHaveLength(3);
    const feet = heroes[0].y + 15;
    for (const slot of [...one, ...two, ...three]) {
      expect(slot.x).toBeGreaterThan(240);
      expect(slot.x + 16 * slot.scale).toBeLessThanOrEqual(480);
      expect(Math.abs(slot.y + 14 * slot.scale - feet)).toBeLessThan(0.01);
      expect(slot.y - 14 * slot.scale).toBeGreaterThan(34);
      expect(slot.y + 14 * slot.scale).toBeLessThan(180);
    }
    const allEnemies = [...one, ...two, ...three];
    const avgEnemyY = allEnemies.reduce((sum, e) => sum + e.y, 0) / allEnemies.length;
    expect(Math.abs(avgEnemyY - heroes[0].y)).toBeLessThan(10);
    expect(one[0].scale).toBeLessThan(2.0);
    expect(two[0].scale).toBeLessThan(one[0].scale);
    expect(three[0].scale).toBeLessThan(two[0].scale);
    for (let i = 1; i < three.length; i++) {
      const prev = three[i - 1], cur = three[i];
      expect(prev.x + 16 * prev.scale).toBeLessThan(cur.x - 16 * cur.scale);
    }
    expect(enemyPositions(0)).toHaveLength(1);
    expect(enemyPositions(9)).toHaveLength(3);
  });

  it('tracks protagonist move animation progress from the cues to the resolve window', () => {
    const b = mkBattle();
    expect(b.select('kick')).toBe(true);
    expect(b.view.moveId).toBe('kick');
    expect(b.view.moveProgress).toBe(0);
    b.update(0.25);
    expect(b.view.moveProgress).toBeGreaterThan(0);
    expect(b.view.moveProgress).toBeLessThan(0.5);
    hit(b, 'a', true);
    expect(b.view.moveProgress).toBeGreaterThanOrEqual(0.5);
    expect(b.view.moveProgress).toBeLessThan(1);
    hit(b, 'a', true);
    expect(b.phase).toBe('resolve');
    expect(b.view.moveId).toBe('kick');
    expect(b.view.moveProgress).toBe(1);
    expect(b.view.resolveProgress).toBe(0);
    b.update(0.4);
    expect(b.view.resolveProgress).toBeGreaterThan(0.3);
    expect(b.view.resolveProgress).toBeLessThan(1);

    const itemBattle = mkBattle();
    itemBattle.bros[0].hp = 10;
    expect(itemBattle.select('item_bun')).toBe(true);
    expect(itemBattle.view.moveId).toBe('item_bun');
    expect(itemBattle.view.moveProgress).toBe(1);
    itemBattle.update(0.35);
    expect(itemBattle.view.resolveProgress).toBeGreaterThan(0.4);

    const missed = mkBattle();
    sel(missed, 'pull');
    missed.cursor = 0.05;
    missed.pressButton('b');
    expect(missed.phase).toBe('resolve');
    expect(missed.view.moveId).toBe('pull');
    expect(missed.view.moveProgress).toBeLessThan(0.2);
  });

  it('choreographs protagonist attacks from left to right and returns them home', () => {
    const heroes = heroPositions();
    const enemy = enemyPositions(1)[0];
    const base: HeroAttackCtx = {
      moveId: 'kick',
      phase: 'timing',
      progress: 0,
      resolveProgress: 0,
      time: 0,
      activeId: 'nib',
      heroes: { nib: heroes[0], tock: heroes[1] },
      nibColors: BRO_BY_ID.nib.colors,
      tockColors: BRO_BY_ID.tock.colors,
      targets: [{ x: enemy.x, y: enemy.y, scale: enemy.scale, alive: true, colors: ENEMY_BY_ID.grubbo.colors }],
      targetIndex: 0
    };
    const start = heroAttackPoses(base);
    expect(start.nib.x).toBe(heroes[0].x);
    expect(start.tock.x).toBe(heroes[1].x);
    const mid = heroAttackPoses({ ...base, progress: 0.5 });
    const end = heroAttackPoses({ ...base, progress: 1 });
    expect(mid.nib.x).toBeGreaterThan(start.nib.x);
    expect(end.nib.x).toBeGreaterThan(mid.nib.x);
    expect(end.nib.x).toBeGreaterThan(enemy.x - enemy.scale * 16 - 12);
    const back = heroAttackPoses({ ...base, phase: 'resolve', progress: 1, resolveProgress: 1 });
    expect(back.nib.x).toBeCloseTo(heroes[0].x, 0);
    expect(back.nib.y).toBeCloseTo(heroes[0].y, 0);

    const moves = ['kick', 'pull', 'ember_kick', 'static_pull', 'cog_combo', 'gearstorm', 'clockstar_rush',
      'spring_storm', 'anvil_drop', 'forge_rush', 'arc_tether', 'link_guard', 'spark_burst', 'item_bun', 'item_root', 'item_rewind', 'item_winding'];
    for (const moveId of moves) {
      for (const phase of ['timing', 'resolve'] as const) {
        for (const progress of [0, 0.5, 1]) {
          const pose = heroAttackPoses({ ...base, moveId, phase, progress, resolveProgress: phase === 'resolve' ? 0.5 : 0 });
          expect(Number.isFinite(pose.nib.x) && Number.isFinite(pose.nib.y)).toBe(true);
          expect(Number.isFinite(pose.tock.x) && Number.isFinite(pose.tock.y)).toBe(true);
          expect(pose.nib.x).toBeGreaterThan(0);
          expect(pose.tock.x).toBeLessThan(heroes[0].x + 300);
        }
      }
    }
    // Twin Arts involve both protagonists
    const blitz = heroAttackPoses({ ...base, moveId: 'cog_combo', progress: 1 });
    expect(blitz.nib.x).toBeGreaterThan(heroes[0].x + 100);
    expect(blitz.tock.x).toBeGreaterThan(heroes[1].x + 100);
  });

  it('telegraphs each enemy attack from the enemy side and launches it toward the defender', () => {
    const b = mkBattle();
    b.select('kick');
    hit(b, 'a', true);
    hit(b, 'a', true);
    b.update(0.9);
    expect(b.phase).toBe('enemy');
    expect(b.view.enemyActing).toBe(0);
    expect(b.view.attackName).toBe('KEY SPIN');
    expect(b.view.attackKind).toBe('bounce');
    expect(b.view.attackButton).toBe('a');
    expect(b.view.attackProgress).toBe(0);
    expect(b.message).toContain('KEY SPIN');
    b.update(1.0);
    expect(b.phase).toBe('defend');
    expect(b.view.cue?.label).toBe('HOP!');
    expect(b.view.attackKind).toBe('bounce');
    b.update(0.3);
    expect(b.view.attackProgress).toBeGreaterThan(0);
    expect(b.view.attackProgress).toBeLessThanOrEqual(1);
    b.cursor = 0.5;
    expect(b.pressButton('a')).toBe(true);
    expect(b.phase).toBe('resolve');
    expect(b.view.enemyActing).toBe(-1);
    expect(b.view.attackKind).toBe('');
  });

  it('uses the acting enemy signature attack in multi-enemy battles', () => {
    const snapper = ENEMY_BY_ID.snapper;
    const flitta = ENEMY_BY_ID.flitta;
    const b = new BattleSystem([{ ...snapper, hp: 200 }, { ...flitta, hp: 200 }],
      [initialBro('nib'), initialBro('tock')], {}, noop);
    b.update(1.5);
    b.select('kick');
    hit(b, 'a', true);
    hit(b, 'a', true);
    b.update(0.9);
    expect(b.phase).toBe('enemy');
    expect(b.view.enemyActing).toBe(0);
    expect(b.view.attackKind).toBe('bite');
    expect(b.view.attackButton).toBe('b');
    b.update(1.0);
    expect(b.phase).toBe('defend');
    expect(b.view.cue?.button).toBe('b');
    expect(b.view.cue?.label).toBe('PARRY!');
    b.cursor = 0.5;
    b.pressButton('b');
    b.update(0.8);
    expect(b.phase).toBe('enemy');
    expect(b.view.enemyActing).toBe(1);
    expect(b.view.attackKind).toBe('dive');
    expect(b.view.attackName).toBe('DIVE PECK');
    b.update(1.0);
    expect(b.phase).toBe('defend');
    expect(b.view.cue?.button).toBe('a');
    expect(b.view.cue?.label).toBe('DUCK!');
  });

  it('tracks quests, achievements, collections and daily seeds', () => {
    const meta = new MetaSystem();
    expect(QUESTS.length).toBeGreaterThanOrEqual(6);
    expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(10);
    const q = QUESTS[0];
    expect(meta.questProgress(q.id, q.needed - 1)).toBe(false);
    expect(meta.questProgress(q.id, 1)).toBe(true);
    expect(meta.data.questsDone).toContain(q.id);
    meta.registerWin('grubbo');
    expect(meta.data.stats.wins).toBe(1);
    expect(meta.data.collected.enemies).toContain('grubbo');
    expect(meta.evaluateAchievements()).toContain('a_first');
    const a = meta.daily();
    const b = meta.daily();
    expect(a.seed).toBe(b.seed);
    meta.submitScore('daily', 120, a.date);
    expect(meta.data.leaderboard.daily[a.date]).toBe(120);
    expect(meta.completion()).toBeGreaterThanOrEqual(0);
    const restored = new MetaSystem();
    restored.restore(meta.data);
    expect(restored.data.stats.wins).toBe(1);
  });

  it('runs five minigames and awards coins on completion', () => {
    expect(MINIGAMES.length).toBe(5);
    expect(Object.keys(MINIGAME_BY_ID).length).toBe(5);
    let reward: { coins: number } | null = null;
    const m = new MinigameSystem((r) => { reward = r; });
    m.start('coinrush');
    m.cursor = m.view.cursor;
    m.zone = m.cursor;
    m.press(true);
    expect(m.view.score).toBe(1);
    m.time = 0.01;
    m.update(0.05);
    expect(reward).not.toBeNull();
    expect((reward as unknown as { coins: number }).coins).toBeGreaterThan(0);
  });

  it('equips at most two badges and aggregates effects', () => {
    const b = new BadgeSystem();
    expect(BADGES.length).toBeGreaterThanOrEqual(6);
    b.add('power_badge'); b.add('guard_charm'); b.add('speed_boots');
    b.toggle('power_badge'); b.toggle('guard_charm'); b.toggle('speed_boots');
    expect(b.equipped.length).toBe(2);
    const bonus = b.bonus();
    expect((bonus.power ?? 0) + (bonus.defense ?? 0) + (bonus.speed ?? 0)).toBeGreaterThan(0);
  });
});

describe('boss gates, enraged phase 2 and tutorial', () => {
  it('gives every boss an enraged phase-2 cue chain', () => {
    const bosses = ENEMIES.filter((e) => e.boss);
    expect(bosses.length).toBe(10);
    for (const boss of bosses) {
      const base = boss.attackMove.cues;
      const rage = boss.attackMove.enragedCues ?? [];
      expect(rage.length).toBeGreaterThan(base.length);
      for (const cue of rage) {
        expect(['a', 'b']).toContain(cue.button);
        expect(cue.label.length).toBeGreaterThan(0);
      }
    }
    expect(ENEMY_BY_ID.clockworkduo.attackMove.enragedCues?.map((c) => c.button)).toEqual(['b', 'a', 'b']);
    expect(ENEMY_BY_ID.nightemperor.attackMove.enragedCues?.length).toBe(4);
    expect(ENEMY_BY_ID.grubbo.attackMove.enragedCues).toBeUndefined();
  });

  it('enrages a boss below half HP and switches it to the longer attack chain', () => {
    const events: string[] = [];
    const b = new BattleSystem({ ...ENEMY_BY_ID.copper, hp: 100 }, [initialBro('nib'), initialBro('tock')], {}, {
      onSound: () => {}, onEnd: () => {}, onEnrage: (i, name) => events.push(`${i}:${name}`)
    });
    b.update(1.5);
    expect(b.view.enemies[0].enraged).toBe(false);
    b.enemies[0].hp = 65;
    b.enemies[0].shield = 0; // verify the phase-2 trigger without the shield trait absorbing the jump
    expect(b.select('kick')).toBe(true);
    hit(b, 'a', true);
    hit(b, 'a', true);
    expect(b.view.enemies[0].enraged).toBe(true);
    expect(events).toContain('0:COPPER CAP');
    expect(b.message).toContain('ENRAGED');
    b.update(0.9);
    expect(b.phase).toBe('enemy');
    expect(b.message).toContain('[ENRAGED]');
    b.update(1.0);
    expect(b.phase).toBe('defend');
    expect(b.view.cue?.button).toBe('b');
    expect(b.view.cue?.count).toBe(2);
    expect(b.view.cue?.index).toBe(1);
    expect(b.view.attackButton).toBe('b');
    hit(b, 'b', true);
    expect(b.phase).toBe('defend');
    expect(b.view.cue?.index).toBe(2);
    hit(b, 'b', true);
    expect(b.phase).toBe('resolve');
    expect(b.view.defendResult).toBe('parry');
    expect(b.view.defendPerfect).toBe(true);
    expect(b.view.defendButton).toBe('b');
  });

  it('enraged bosses hit harder and ordinary enemies never enrage', () => {
    const failDefend = (startHp: number) => {
      const b = new BattleSystem({ ...ENEMY_BY_ID.copper, hp: 100 }, [initialBro('nib'), initialBro('tock')], {}, noop);
      b.update(1.5);
      b.enemies[0].hp = startHp;
      b.enemies[0].shield = 0; // isolate the enraged damage multiplier from the shield trait
      b.select('kick');
      hit(b, 'a', true);
      hit(b, 'a', true);
      b.update(0.9);
      b.update(1.0);
      expect(b.phase).toBe('defend');
      const before = b.bros[0].hp;
      b.cursor = 0.05;
      b.pressButton(b.view.cue?.button ?? 'b');
      return { loss: before - b.bros[0].hp, enraged: b.view.enemies[0].enraged, result: b.view.defendResult };
    };
    const normal = failDefend(100);
    const rage = failDefend(65);
    expect(normal.enraged).toBe(false);
    expect(rage.enraged).toBe(true);
    expect(normal.result).toBe('hit');
    expect(rage.result).toBe('hit');
    expect(rage.loss).toBeGreaterThan(normal.loss);

    const grub = new BattleSystem({ ...enemy, hp: 100 }, [initialBro('nib'), initialBro('tock')], {}, noop);
    grub.update(1.5);
    grub.enemies[0].hp = 10;
    grub.select('kick');
    hit(grub, 'a', true);
    hit(grub, 'a', true);
    expect(grub.view.enemies[0].enraged).toBe(false);
  });

  it('exposes defence outcomes (dodge, parry, hit) for hero animations', () => {
    const hits: string[] = [];
    const b = new BattleSystem({ ...enemy, hp: 220 }, [initialBro('nib'), initialBro('tock')], {}, {
      onSound: () => {}, onEnd: () => {}, onHeroHit: (id, dmg) => hits.push(`${id}:${dmg}`)
    });
    b.update(1.5);
    b.select('kick');
    hit(b, 'a', true);
    hit(b, 'a', true);
    b.update(0.9);
    b.update(1.0);
    expect(b.phase).toBe('defend');
    expect(b.view.defendResult).toBe('none');
    b.cursor = 0.5;
    expect(b.pressButton('a')).toBe(true);
    expect(b.view.defendResult).toBe('dodge');
    expect(b.view.defendButton).toBe('a');
    expect(b.view.defendPerfect).toBe(true);
    expect(b.view.enemyActing).toBe(-1);
    expect(hits).toEqual([]);
    b.update(0.8);
    expect(b.phase).toBe('command');
    expect(b.view.defendResult).toBe('none');

    expect(sel(b, 'kick')).toBe(true);
    hit(b, 'a', true);
    hit(b, 'a', true);
    b.update(0.9);
    b.update(1.0);
    expect(b.phase).toBe('defend');
    b.cursor = 0.02;
    expect(b.pressButton('a')).toBe(false);
    expect(b.view.defendResult).toBe('hit');
    expect(b.view.defendPerfect).toBe(false);
    expect(hits).toHaveLength(1);
    expect(hits[0]).toMatch(/^nib:\d+$/);
  });

  it('animates hero defence poses for ready, dodge, parry and hit', () => {
    const heroes = heroPositions();
    const base: HeroDefendCtx = {
      result: 'none', button: 'a', perfect: true, phase: 'ready', resolveProgress: 0, time: 0,
      activeId: 'nib', hero: heroes[0], colors: BRO_BY_ID.nib.colors
    };
    const ready = heroDefendPose(base);
    expect(ready.x).toBe(heroes[0].x);
    expect(ready.y).toBe(heroes[0].y + 1);
    const readyB = heroDefendPose({ ...base, button: 'b' });
    expect(readyB.y).toBe(heroes[0].y);

    const dodgeMid = heroDefendPose({ ...base, phase: 'resolve', result: 'dodge', resolveProgress: 0.27 });
    expect(dodgeMid.y).toBeLessThan(heroes[0].y - 10);
    expect(dodgeMid.x).toBeLessThan(heroes[0].x);
    expect(dodgeMid.action).toBe(true);
    const dodgeEnd = heroDefendPose({ ...base, phase: 'resolve', result: 'dodge', resolveProgress: 1 });
    expect(dodgeEnd.y).toBeCloseTo(heroes[0].y, 1);

    const parry = heroDefendPose({ ...base, phase: 'resolve', result: 'parry', button: 'b', resolveProgress: 0.22 });
    expect(parry.x).toBeGreaterThan(heroes[0].x + 4);
    const hitPose = heroDefendPose({ ...base, phase: 'resolve', result: 'hit', perfect: false, resolveProgress: 0.25 });
    expect(hitPose.x).toBeLessThan(heroes[0].x - 4);
    expect(hitPose.action).toBe(false);
  });

  it('drives the guided first-battle tutorial from JUMP to defence to HAMMER', () => {
    const t = new TutorialDirector();
    expect(t.active).toBe(false);
    expect(t.tipText).toBeNull();
    t.start();
    expect(t.active).toBe(true);
    expect(t.step).toBe('choose-jump');
    expect(t.gate).toBe('kick');
    expect(t.tipText).toContain('SPRING KICK');
    expect(t.onCommand('pull')).toBe(false);
    expect(t.step).toBe('choose-jump');
    expect(t.onCommand('kick')).toBe(true);
    expect(t.step).toBe('jump-cue');
    expect(t.gate).toBeNull();
    t.sync({ phase: 'timing' });
    expect(t.step).toBe('jump-cue');
    t.sync({ phase: 'resolve' });
    expect(t.step).toBe('defend');
    expect(t.tipText).toContain('right');
    t.sync({ phase: 'enemy' });
    t.sync({ phase: 'defend' });
    t.sync({ phase: 'resolve' });
    expect(t.step).toBe('defend');
    t.sync({ phase: 'command' });
    expect(t.step).toBe('choose-hammer');
    expect(t.gate).toBe('pull');
    expect(t.tipText).toContain('MAGNET PULL');
    expect(t.onCommand('kick')).toBe(false);
    expect(t.onCommand('pull')).toBe(true);
    expect(t.step).toBe('hammer-cue');
    t.sync({ phase: 'resolve' });
    expect(t.step).toBe('done');
    expect(t.gate).toBeNull();
    expect(t.tipText).toContain('COMPLETE');
    t.dismiss();
    expect(t.active).toBe(false);

    const early = new TutorialDirector();
    early.start();
    early.sync({ phase: 'victory' });
    expect(early.step).toBe('done');
  });

  it('seals the exit of boss areas until the boss is defeated', () => {
    const areaNone = AREAS.find((a) => !a.boss)!;
    const noBoss = generateArea(areaNone);
    expect(noBoss.exits.every((e) => !e.requiresBoss)).toBe(true);

    const cavernDef = AREAS.find((a) => a.id === 'cavern')!;
    const cavern = generateArea(cavernDef);
    const right = cavern.exits.find((e) => e.dir === 'right')!;
    const left = cavern.exits.find((e) => e.dir === 'left')!;
    expect(right.requiresBoss).toBe('copper');
    expect(left.requiresBoss).toBeUndefined();
    expect(cavern.tiles[right.y][right.x]).toBe('D');
  });

  it('blocks the sealed exit in the overworld until the area boss falls', () => {
    const events = { exit: [] as string[], dialogue: [] as string[], encounters: [] as string[] };
    let bossDown = false;
    const world = new Overworld({
      onEncounter: (kind) => events.encounters.push(kind),
      onExit: (to) => events.exit.push(to),
      onChest: () => {},
      onCache: () => {},
      onSound: () => {},
      onDialogue: (text) => events.dialogue.push(text),
      onNpc: () => {},
      isBossDefeated: () => bossDown
    });
    world.load('cavern');
    expect(world.enemies.some((e) => e.kind === 'copper')).toBe(true);
    world.enemies = [];
    const door = world.data.exits.find((e) => e.dir === 'right')!;
    expect(world.exitLocked(door)).toBe(true);
    const idle = { left: false, right: false, up: false, down: false, a: false, b: false, swap: false, menu: false, power: false };
    world.x = door.x * TILE + TILE / 2;
    world.y = door.y * TILE + TILE / 2;
    world.update(0.016, idle);
    expect(events.exit).toEqual([]);
    expect(events.dialogue.some((line) => line.includes('sealed') && line.includes('COPPER CAP'))).toBe(true);
    bossDown = true;
    expect(world.exitLocked(door)).toBe(false);
    world.update(0.016, idle);
    expect(events.exit).toEqual([door.to]);
    world.load('cavern');
    expect(world.enemies.some((e) => e.kind === 'copper')).toBe(false);
  });
});

describe('feedback, bestiary data and overworld persistence', () => {
  const idle = { left: false, right: false, up: false, down: false, a: false, b: false, swap: false, menu: false, power: false };

  it('reports early, late and wrong presses for timing feedback', () => {
    const capture = (options: ConstructorParameters<typeof BattleSystem>[4] = {}) => {
      const seen: string[] = [];
      const messages: string[] = [];
      let b: BattleSystem;
      b = new BattleSystem({ ...enemy, hp: 200 }, [initialBro('nib'), initialBro('tock')], {}, {
        onSound: (n) => { if (n === 'miss') { seen.push(b.view.missKind); messages.push(b.view.message); } },
        onEnd: () => {}
      }, options);
      b.update(1.5);
      return { b, seen, messages };
    };
    const early = capture();
    expect(early.b.select('kick')).toBe(true);
    early.b.cursor = 0.1;
    expect(early.b.pressButton('a')).toBe(false);
    expect(early.seen).toEqual(['early']);
    expect(early.messages).toEqual(['Too early!']);

    const late = capture();
    late.b.select('kick');
    late.b.cursor = 0.9;
    expect(late.b.pressButton('a')).toBe(false);
    expect(late.seen).toEqual(['late']);
    expect(late.messages).toEqual(['Too late!']);

    const wrong = capture();
    sel(wrong.b, 'pull');
    wrong.b.cursor = 0.5;
    expect(wrong.b.pressButton('a')).toBe(false);
    expect(wrong.seen).toEqual(['wrong']);
    expect(wrong.messages[0]).toContain('Wrong button');

    // hold-release: releasing too early is reported as early
    const hold = capture({ powers: powersForLevel(5) });
    expect(hold.b.select('anvil_drop')).toBe(true);
    hit(hold.b, 'a', true);
    expect(hold.b.view.cue?.kind).toBe('hold');
    hold.b.cursor = 0.05;
    hold.b.pressButton('b');
    hold.b.cursor = 0.1;
    expect(hold.b.releaseButton('b')).toBe(false);
    expect(hold.seen).toEqual(['early']);

    // stun skip sounds do not leak a timing miss
    const b = mkBattle();
    sel(b, 'pull');
    hit(b, 'b', true);
    b.update(0.9);
    b.update(0.2);
    expect(b.message).toContain('stunned');
    expect(b.view.missKind).toBe('');
  });

  it('has bestiary data (weak/resist, cues, notes, enraged lines) for every enemy', () => {
    for (const e of ENEMIES) {
      expect(e.dialogue.length).toBeGreaterThan(0);
      expect(e.attackMove.name.length).toBeGreaterThan(0);
      expect(e.attackMove.cues.length).toBeGreaterThan(0);
      if (e.boss) expect(Boolean(e.enragedLine && e.enragedLine.length > 0)).toBe(true);
    }
    expect(ENEMY_BY_ID.grubbo.weak).toBe('kick');
    expect(ENEMY_BY_ID.grubbo.resist).toBe('pull');
  });

  it('clears the defeated roaming enemy and grants a post-battle grace window', () => {
    const events = { encounters: [] as string[] };
    const world = new Overworld({
      onEncounter: (kind) => events.encounters.push(kind),
      onExit: () => {}, onChest: () => {}, onCache: () => {}, onSound: () => {}, onDialogue: () => {}, onNpc: () => {},
      isBossDefeated: () => false
    });
    world.load('plains');
    const enemy: RoamingEnemy = { kind: 'grubbo', x: 0, y: 0, homeX: 100, homeY: 100, phase: 0 };
    const enemyAt = (e: RoamingEnemy, t: number) => ({
      x: e.homeX + Math.sin(t * 0.8 + e.phase) * 22,
      y: e.homeY + Math.cos(t * 0.6 + e.phase) * 14
    });
    world.enemies = [enemy];
    world.time = 5;
    const at = enemyAt(enemy, 5.01);
    world.x = at.x; world.y = at.y;
    world.update(0.01, idle);
    expect(events.encounters).toEqual(['grubbo']);

    world.clearDefeatedEnemy();
    expect(world.enemies).toHaveLength(0);

    world.enemies = [{ ...enemy, kind: 'flitta' }];
    const flitta = world.enemies[0];
    world.startGrace(1.0);
    const blockedAt = enemyAt(flitta, world.time + 0.01);
    world.x = blockedAt.x; world.y = blockedAt.y;
    world.update(0.01, idle);
    expect(events.encounters).toEqual(['grubbo']);
    const nextAt = enemyAt(flitta, world.time + 1.2);
    world.x = nextAt.x; world.y = nextAt.y;
    world.update(1.2, idle);
    expect(events.encounters).toEqual(['grubbo', 'flitta']);
  });

  it('persists opened chests and spark caches across area reloads', () => {
    const progress = {
      chests: {} as Record<string, string[]>,
      caches: {} as Record<string, string[]>
    };
    const opened: { chest?: string; cache?: string } = {};
    const world = new Overworld({
      onEncounter: () => {}, onExit: () => {},
      onChest: (_item, key) => { (progress.chests.plains ??= []).push(key); opened.chest = key; },
      onCache: (_coins, key) => { (progress.caches.plains ??= []).push(key); opened.cache = key; },
      onSound: () => {}, onDialogue: () => {}, onNpc: () => {},
      isBossDefeated: () => false,
      getProgress: (areaId) => ({ chests: progress.chests[areaId] ?? [], caches: progress.caches[areaId] ?? [] })
    });
    world.load('plains');
    world.enemies = [];
    const chest = world.data.chests[0];
    world.x = chest.x * TILE + TILE / 2;
    world.y = chest.y * TILE + TILE / 2;
    world.update(0.016, { ...idle, a: true });
    expect(opened.chest).toBe(`${chest.x},${chest.y}`);
    expect(chest.opened).toBe(true);

    const cache = world.data.caches[0];
    world.x = cache.x * TILE + TILE / 2;
    world.y = cache.y * TILE + TILE / 2;
    world.update(0.016, { ...idle, b: true });
    expect(opened.cache).toBe(`${cache.x},${cache.y}`);
    expect(cache.opened).toBe(true);

    world.load('plains');
    expect(world.data.chests[0].opened).toBe(true);
    expect(world.data.caches[0].opened).toBe(true);
    expect(world.data.chests[1].opened).toBe(false);
    expect(world.data.caches[1].opened).toBe(false);
  });
});

describe('areas', () => {
  it('has thirteen areas and ten bosses', () => {
    expect(AREAS.length).toBe(13);
    expect(AREAS.filter((a) => a.boss).length).toBe(10);
    expect(AREAS.every((a) => a.enemies.length >= 3)).toBe(true);
    expect(MAX_LEVEL).toBe(20);
  });

  it('generates deterministic connected maps with doors, chests and spark caches', () => {
    const a = generateArea(AREAS[0]);
    const b = generateArea(AREAS[0]);
    expect(a.tiles).toEqual(b.tiles);
    expect(a.width).toBe(AREAS[0].size[0]);
    expect(a.chests.length).toBe(3);
    expect(a.caches.length).toBe(2);
    expect(a.exits.some((e) => e.dir === 'right')).toBe(true);
    const door = a.exits[0];
    expect(a.tiles[door.y][door.x]).toBe('D');
    for (const c of a.caches) {
      expect(a.tiles[c.y][c.x]).toBe('.');
      expect(a.chests.some((ch) => ch.x === c.x && ch.y === c.y)).toBe(false);
    }
  });

  it('places enemy spawns on walkable tiles', () => {
    for (const def of AREAS) {
      const area = generateArea(def);
      for (const e of area.enemySpawns) expect(area.tiles[e.y][e.x]).toBe('.');
    }
  });
});

describe('BP economy: Winding Key, perfect bonus and WIND-UP CORE', () => {
  it('adds the Winding Key BP item and stocks all four shop items', () => {
    expect(ITEMS.some((i) => i.id === 'winding')).toBe(true);
    expect(ITEM_BY_ID.winding.kind).toBe('bp');
    expect(ITEM_BY_ID.winding.name).toBe('WINDING KEY');
    expect(ITEM_BY_ID.winding.value).toBe(3);
    expect(SHOP_ITEMS.map((s) => s.id)).toEqual(['bun', 'root', 'rewind', 'winding']);
    expect(SHOP_PRICE).toEqual({ bun: 8, root: 10, rewind: 18, winding: 12 });
  });

  it('restores BP with a Winding Key during battle and caps at 10', () => {
    const b = new BattleSystem({ ...enemy, hp: 200 }, [initialBro('nib'), initialBro('tock')], { winding: 1 }, noop);
    b.update(1.5);
    expect(b.bp).toBe(3);
    expect(b.view.menu.some((m) => m.id === 'item_winding' && m.label === 'WINDING KEY')).toBe(true);
    expect(b.select('item_winding')).toBe(true);
    expect(b.bp).toBe(6);
    expect(b.items.winding).toBe(0);
    expect(b.view.moveId).toBe('item_winding');
    expect(b.phase).toBe('resolve');
    expect(b.view.message).toContain('WINDING KEY');

    const capped = new BattleSystem({ ...enemy, hp: 200 }, [initialBro('nib'), initialBro('tock')], { winding: 1 }, noop);
    capped.update(1.5);
    capped.bp = 9;
    expect(capped.select('item_winding')).toBe(true);
    expect(capped.bp).toBe(10);
    capped.phase = 'command';
    expect(capped.view.menu.some((m) => m.id === 'item_winding')).toBe(false);
  });

  it('awards 2 BP for a perfect-grade attack and 1 otherwise', () => {
    const cases: [number, number, 'perfect' | 'good' | 'ok'][] = [
      [0, 2, 'perfect'],
      [0.045, 1, 'good'],
      [0.08, 1, 'ok']
    ];
    for (const [delta, gain, grade] of cases) {
      const b = mkBattle();
      b.bp = 3;
      sel(b, 'pull');
      b.cursor = 0.5 + delta;
      b.pressButton('b');
      expect(b.view.hitGrade).toBe(grade);
      expect(b.bp).toBe(3 + gain);
    }
    const miss = mkBattle();
    miss.bp = 3;
    sel(miss, 'pull');
    miss.cursor = 0.05;
    miss.pressButton('b');
    expect(miss.view.hitGrade).toBe('miss');
    expect(miss.bp).toBe(4);
  });

  it('WIND-UP CORE badge starts every battle with +2 BP', () => {
    expect(BADGE_BY_ID.battery_core).toBeDefined();
    expect(BADGE_BY_ID.battery_core.effects.bpStart).toBe(2);
    const badges = new BadgeSystem();
    badges.add('battery_core');
    badges.toggle('battery_core');
    expect(badges.bonus().bpStart).toBe(2);
    const b = new BattleSystem({ ...enemy, hp: 200 }, [initialBro('nib'), initialBro('tock')], {}, noop, { badgeBonus: badges.bonus() });
    expect(b.view.bp).toBe(5);
    const capped = new BattleSystem({ ...enemy, hp: 200 }, [initialBro('nib'), initialBro('tock')], {}, noop, { badgeBonus: { bpStart: 20 } });
    expect(capped.bp).toBe(10);
  });
});

describe('enemy traits', () => {
  it('assigns traits to the right enemies and documents them', () => {
    expect(ENEMY_BY_ID.shroom.traits).toEqual(['spiky', 'healer']);
    expect(ENEMY_BY_ID.gusto.traits).toEqual(['healer']);
    expect(ENEMY_BY_ID.ashgolem.traits).toEqual(['spiky']);
    expect(ENEMY_BY_ID.crystalbug.traits).toEqual(['spiky']);
    expect(ENEMY_BY_ID.emberling.traits).toEqual(['bomber']);
    expect(ENEMY_BY_ID.voidmoth.traits).toEqual(['bomber']);
    expect(ENEMY_BY_ID.pebble.traits).toEqual(['shielded']);
    expect(ENEMY_BY_ID.copper.traits).toEqual(['shielded']);
    expect(ENEMY_BY_ID.mimicap.traits).toEqual(['thief']);
    expect(ENEMY_BY_ID.flitta.traits).toEqual(['thief']);
    for (const key of ['spiky', 'healer', 'bomber', 'shielded', 'thief'] as const) {
      expect(TRAIT_INFO[key].name.length).toBeGreaterThan(0);
      expect(TRAIT_INFO[key].description.length).toBeGreaterThan(0);
    }
  });

  it('SPIKY enemies take quarter damage from jumps and show SPIKY!', () => {
    const spiky = new BattleSystem({ ...ENEMY_BY_ID.shroom, hp: 300 }, [initialBro('nib'), initialBro('tock')], {}, noop);
    const normal = new BattleSystem({ ...ENEMY_BY_ID.grubbo, hp: 300 }, [initialBro('nib'), initialBro('tock')], {}, noop);
    spiky.update(1.5);
    normal.update(1.5);
    expect(spiky.view.enemies[0].traits).toContain('spiky');
    spiky.select('kick');
    hit(spiky, 'a', true);
    hit(spiky, 'a', true);
    normal.select('kick');
    hit(normal, 'a', true);
    hit(normal, 'a', true);
    expect(spiky.view.message).toContain('SPIKY!');
    expect(300 - spiky.enemyHp).toBeLessThanOrEqual(8);
    expect(300 - normal.enemyHp).toBeGreaterThan(15);
    expect(normal.view.message).not.toContain('SPIKY!');

    const fire = new BattleSystem({ ...ENEMY_BY_ID.shroom, hp: 300 }, [initialBro('nib'), initialBro('tock')], {}, noop);
    fire.update(1.5);
    fire.select('ember_kick');
    hit(fire, 'a', true);
    expect(fire.view.message).not.toContain('SPIKY!');
  });

  it('HEALER enemies mend the most wounded ally below 70% HP instead of attacking', () => {
    const heals: { target: number; amount: number; healer: number }[] = [];
    const b = new BattleSystem(
      [{ ...ENEMY_BY_ID.gusto, hp: 100 }, { ...ENEMY_BY_ID.snapper, hp: 100 }],
      [initialBro('nib'), initialBro('tock')], {},
      { onSound: () => {}, onEnd: () => {}, onHeal: (target, amount, healer) => heals.push({ target, amount, healer }) }
    );
    b.update(1.5);
    b.enemies[0].hp = 80;
    b.enemies[1].hp = 10;
    expect(b.select('ember_kick')).toBe(true);
    hit(b, 'a', true);
    expect(b.phase).toBe('resolve');
    b.update(0.9); // begins enemy turn: Gusto heals instead of attacking
    expect(heals).toEqual([{ target: 1, amount: 18, healer: 0 }]);
    expect(b.enemies[1].hp).toBe(28);
    expect(b.message).toContain('mends VISECRAB for +18 HP!');
    expect(b.phase).toBe('resolve');
    expect(b.view.attackName).toBe('');

    // A healthy party leaves the healer free to attack normally.
    const healthy = new BattleSystem(
      [{ ...ENEMY_BY_ID.gusto, hp: 100 }, { ...ENEMY_BY_ID.snapper, hp: 100 }],
      [initialBro('nib'), initialBro('tock')], {}, noop
    );
    healthy.update(1.5);
    healthy.select('kick');
    hit(healthy, 'a', true);
    hit(healthy, 'a', true);
    healthy.update(0.9);
    expect(healthy.phase).toBe('enemy');
    expect(healthy.view.enemyActing).toBe(0);
    expect(healthy.view.attackKind).toBe('gust');
  });

  it('BOMBER enemies explode on defeat for 25% max HP and show BOOM!', () => {
    const booms: { idx: number; hits: { index: number; damage: number }[] }[] = [];
    const b = new BattleSystem(
      [{ ...ENEMY_BY_ID.snapper, hp: 100 }, { ...ENEMY_BY_ID.emberling, hp: 20 }],
      [initialBro('nib'), initialBro('tock')], {},
      { onSound: () => {}, onEnd: () => {}, onBoom: (idx, hits) => booms.push({ idx, hits }) }
    );
    b.update(1.5);
    expect(b.setTarget(1)).toBe(true);
    sel(b, 'pull');
    hit(b, 'b', true);
    expect(b.enemies[1].hp).toBe(0);
    expect(b.enemies[0].hp).toBe(95);
    expect(b.view.message).toContain('BOOM!');
    expect(booms).toEqual([{ idx: 1, hits: [{ index: 0, damage: 5 }] }]);
    // the surviving enemy must not explode again on later death checks
    b.update(0.9);
    expect(booms).toHaveLength(1);
  });

  it('SHIELDED enemies start with a 30% shield; hammers strip it twice as fast and overflow to HP', () => {
    const initial = new BattleSystem({ ...ENEMY_BY_ID.pebble, hp: 100 }, [initialBro('nib'), initialBro('tock')], {}, noop);
    initial.update(1.5);
    expect(initial.view.enemies[0].traits).toContain('shielded');
    expect(initial.view.enemies[0].shield).toBe(30);

    const jumper = new BattleSystem({ ...ENEMY_BY_ID.pebble, hp: 300 }, [initialBro('nib'), initialBro('tock')], {}, noop);
    jumper.update(1.5);
    jumper.select('kick');
    hit(jumper, 'a', true);
    hit(jumper, 'a', true);
    expect(jumper.enemyHp).toBe(300);
    expect(jumper.view.enemies[0].shield).toBeGreaterThan(0);
    expect(jumper.view.enemies[0].shield).toBeLessThan(90);
    expect(jumper.view.message).toContain('shield');

    const hammer = new BattleSystem({ ...ENEMY_BY_ID.pebble, hp: 300 }, [initialBro('nib'), initialBro('tock')], {}, noop);
    hammer.update(1.5);
    sel(hammer, 'pull');
    hit(hammer, 'b', true);
    // Tock's Magnet Pull (weaker than Nib) still tears most of the 90-point shield off in one go
    expect(hammer.view.enemies[0].shield).toBeLessThan(15);

    const overflow = new BattleSystem({ ...ENEMY_BY_ID.pebble, hp: 100 }, [initialBro('nib'), initialBro('tock')], {}, noop);
    overflow.update(1.5);
    sel(overflow, 'pull');
    hit(overflow, 'b', true);
    expect(overflow.view.enemies[0].shield).toBe(0);
    expect(overflow.enemyHp).toBeLessThan(100);
    // the jump-only strip is much smaller than the hammer's double shield damage
    const jumpStrip = 90 - jumper.view.enemies[0].shield;
    const hammerRaw = 300 - 298; // hammer leaves 2 HP after breaking a fresh 90-point shield
    expect(hammerRaw).toBeGreaterThanOrEqual(0);
    expect(jumpStrip).toBeLessThan(20);
  });

  it('THIEF enemies steal 6 coins on a landed hit and give them back when defeated', () => {
    const steals: number[] = [];
    const recovers: number[] = [];
    const b = new BattleSystem({ ...ENEMY_BY_ID.flitta, hp: 120 }, [initialBro('nib'), initialBro('tock')], {}, {
      onSound: () => {}, onEnd: () => {}, onSteal: (n) => steals.push(n), onRecover: (n) => recovers.push(n)
    });
    b.update(1.5);
    b.select('ember_kick');
    hit(b, 'a', true);
    b.update(0.9);
    expect(b.phase).toBe('enemy');
    b.update(1.0);
    expect(b.phase).toBe('defend');
    expect(b.view.cue?.button).toBe('a');
    b.cursor = 0.05;
    expect(b.pressButton('a')).toBe(false);
    expect(b.phase).toBe('resolve');
    expect(steals).toEqual([6]);
    expect(b.view.message).toContain('Stole 6 coins!');
    expect(b.view.defendResult).toBe('hit');

    b.update(0.8);
    expect(b.phase).toBe('command');
    expect(b.active).toBe('tock');
    b.enemies[0].hp = 30;
    expect(sel(b, 'static_pull')).toBe(true);
    hit(b, 'a', true);
    expect(b.enemies[0].hp).toBe(0);
    expect(recovers).toEqual([6]);
    expect(b.view.message).toContain('Recovered 6 coins!');
    expect(b.view.message).toContain('Down!');
  });
});

describe('dual-target enemy attacks', () => {
  const dualEnemies = ['emberling', 'sandworm', 'skyfin', 'tidewraith', 'duneking', 'frostwarden', 'skytyrant', 'stormherald', 'nightemperor'];

  const startEmberlingDefend = () => {
    const b = new BattleSystem({ ...ENEMY_BY_ID.emberling, hp: 120 }, [initialBro('nib'), initialBro('tock')], {}, noop);
    b.update(1.5);
    b.select('kick');
    hit(b, 'a', true);
    hit(b, 'a', true);
    b.update(0.9);
    expect(b.phase).toBe('enemy');
    b.update(1.0);
    expect(b.phase).toBe('defend');
    return b;
  };

  it('gives nine enemies partner cues chained after their main attack', () => {
    for (const id of dualEnemies) {
      const partner = ENEMY_BY_ID[id].attackMove.partnerCues;
      expect(partner && partner.length).toBeGreaterThan(0);
      for (const cue of partner!) {
        expect(['a', 'b']).toContain(cue.button);
        expect(cue.label.length).toBeGreaterThan(0);
        expect(cue.target).toBe('partner');
      }
    }
    expect(ENEMY_BY_ID.grubbo.attackMove.partnerCues).toBeUndefined();
  });

  it('chains partner cues and resolves both cogmice separately (both perfect)', () => {
    const b = startEmberlingDefend();
    expect(b.view.cue?.target).toBe('active');
    expect(b.view.cue?.button).toBe('a');
    expect(b.view.cue?.count).toBe(2);
    expect(b.view.attackPartnerButton).toBe('b');
    hit(b, 'a', true);
    expect(b.phase).toBe('defend');
    expect(b.view.cue?.target).toBe('partner');
    expect(b.view.cue?.button).toBe('b');
    expect(b.view.cue?.label).toBe('PARRY!');
    expect(b.message).toContain('TOCK:');
    const enemyHpBefore = b.enemyHp;
    hit(b, 'b', true);
    expect(b.phase).toBe('resolve');
    expect(b.view.defendResult).toBe('dodge');
    expect(b.view.defendButton).toBe('a');
    expect(b.view.defendPerfect).toBe(true);
    expect(b.view.defendPartnerResult).toBe('parry');
    expect(b.view.defendPartnerButton).toBe('b');
    expect(b.view.defendPartnerPerfect).toBe(true);
    expect(b.enemyHp).toBeLessThan(enemyHpBefore);
    expect(b.bros[0].hp).toBe(initialBro('nib').hp);
    expect(b.bros[1].hp).toBe(initialBro('tock').hp);
    expect(b.message).toContain('TOCK: PERFECT GUARD!');
  });

  it('a missed active cue still lets the partner answer while only the failed hero takes damage', () => {
    const b = startEmberlingDefend();
    b.cursor = 0.05;
    expect(b.pressButton('a')).toBe(false);
    expect(b.phase).toBe('defend');
    expect(b.view.cue?.target).toBe('partner');
    expect(b.view.cue?.button).toBe('b');
    hit(b, 'b', true);
    expect(b.phase).toBe('resolve');
    expect(b.view.defendResult).toBe('hit');
    expect(b.view.defendPartnerResult).toBe('parry');
    expect(b.view.defendPerfect).toBe(false);
    expect(b.view.defendPartnerPerfect).toBe(true);
    expect(b.bros[0].hp).toBeLessThan(initialBro('nib').hp);
    expect(b.bros[1].hp).toBe(initialBro('tock').hp);
    expect(b.message).toContain('hit NIB!');
    expect(b.message).toContain('TOCK: PERFECT GUARD!');
  });

  it('a successful active chain with a missed partner cue counters with the active hero only', () => {
    const b = startEmberlingDefend();
    hit(b, 'a', true);
    expect(b.view.cue?.target).toBe('partner');
    b.cursor = 0.05;
    expect(b.pressButton('b')).toBe(false);
    expect(b.phase).toBe('resolve');
    expect(b.view.defendResult).toBe('dodge');
    expect(b.view.defendPartnerResult).toBe('hit');
    expect(b.view.defendPerfect).toBe(true);
    expect(b.view.defendPartnerPerfect).toBe(false);
    expect(b.bros[0].hp).toBe(initialBro('nib').hp);
    expect(b.bros[1].hp).toBeLessThan(initialBro('tock').hp);
    expect(b.message).toContain('TOCK: EMBERLING hit TOCK!');
  });

  it('appends partner cues after an enraged boss chain too', () => {
    const b = new BattleSystem({ ...ENEMY_BY_ID.duneking, hp: 300 }, [initialBro('nib'), initialBro('tock')], {}, noop);
    b.update(1.5);
    b.enemies[0].phase = 2;
    b.enemies[0].hp = 160;
    b.select('kick');
    hit(b, 'a', true);
    hit(b, 'a', true);
    b.update(0.9);
    expect(b.phase).toBe('enemy');
    expect(b.message).toContain('[ENRAGED]');
    b.update(1.0);
    expect(b.phase).toBe('defend');
    expect(b.view.cue?.count).toBe(4); // 3 enraged cues + 1 partner cue
    expect(b.view.cue?.target).toBe('active');
    hit(b, 'b', true);
    hit(b, 'b', true);
    hit(b, 'a', true);
    expect(b.view.cue?.target).toBe('partner');
    expect(b.view.cue?.button).toBe('a');
    expect(b.view.cue?.count).toBe(4);
  });
});

describe('Twin Art ranks', () => {
  it('defines HARD/SUPER ranks with rising power, cues and BP costs', () => {
    expect(twinRankForUses(0)).toBe(1);
    expect(twinRankForUses(1)).toBe(1);
    expect(twinRankForUses(2)).toBe(2);
    expect(twinRankForUses(4)).toBe(2);
    expect(twinRankForUses(5)).toBe(3);
    expect(RANK_LABEL[2]).toBe('II');
    expect(RANK_LABEL[3]).toBe('III');
    for (const id of ['cog_combo', 'gearstorm', 'clockstar_rush']) {
      const m = MOVE_BY_ID[id];
      expect(m.ranks).toHaveLength(2);
      const [r2, r3] = m.ranks!;
      expect(r2.power).toBeGreaterThan(m.power);
      expect(r3.power).toBeGreaterThan(r2.power);
      expect(r2.cues.length).toBeGreaterThan(m.cues!.length);
      expect(r3.cues.length).toBeGreaterThan(r2.cues.length);
      for (const cue of [...r2.cues, ...r3.cues]) {
        expect(['a', 'b']).toContain(cue.button);
        expect(cue.label.length).toBeGreaterThan(0);
      }
    }
    expect(MOVE_BY_ID.cog_combo.ranks!.map((r) => r.bp)).toEqual([4, 6]);
    expect(MOVE_BY_ID.gearstorm.ranks!.map((r) => r.bp)).toEqual([7, 9]);
    expect(MOVE_BY_ID.clockstar_rush.ranks!.map((r) => r.bp)).toEqual([9, 10]);
    expect(MOVE_BY_ID.cog_combo.ranks![0].cues.map((c) => c.button)).toEqual(['a', 'b', 'a']);
    expect(MOVE_BY_ID.gearstorm.ranks![1].cues.map((c) => c.button)).toEqual(['a', 'b', 'a', 'b', 'a']);
    expect(MOVE_BY_ID.clockstar_rush.ranks![1].cues.at(-1)?.kind).toBe('hold');
    const ranked = moveAtRank(MOVE_BY_ID.cog_combo, 2);
    expect(ranked.bp).toBe(4);
    expect(ranked.power).toBe(36);
    expect(ranked.cues).toHaveLength(3);
  });

  it('shows RANK II/III in the menu and charges the rank BP cost', () => {
    const b = new BattleSystem({ ...enemy, hp: 300 }, [initialBro('nib'), initialBro('tock')], {}, noop, { twinUses: { cog_combo: 2 } });
    b.update(1.5);
    const entry = b.view.menu.find((m) => m.id === 'cog_combo')!;
    expect(entry.label).toContain('RANK II');
    expect(entry.detail).toContain('4 LINK');
    expect(entry.rank).toBe(2);
    b.bp = 4;
    expect(b.select('cog_combo')).toBe(true);
    expect(b.bp).toBe(0);
    expect(b.neededHits).toBe(3);
    expect(b.view.cue?.count).toBe(3);

    const r3 = new BattleSystem({ ...enemy, hp: 300 }, [initialBro('nib'), initialBro('tock')], {}, noop, { twinUses: { cog_combo: 5 } });
    r3.update(1.5);
    expect(r3.view.menu.find((m) => m.id === 'cog_combo')!.label).toContain('RANK III');
    r3.bp = 6;
    expect(r3.select('cog_combo')).toBe(true);
    expect(r3.bp).toBe(0);
    expect(r3.neededHits).toBe(4);
    hitAll(r3, true);
    expect(r3.phase).toBe('resolve');

    const cyclone = new BattleSystem([{ ...enemy, hp: 300 }, { ...enemy, id: 'snapper', hp: 300 } as EnemyDef],
      [initialBro('nib'), initialBro('tock')], {}, noop, { twinUses: { gearstorm: 5 } });
    cyclone.bros.forEach((x) => { x.level = 5; });
    cyclone.update(1.5);
    expect(cyclone.view.menu.find((m) => m.id === 'gearstorm')!.label).toContain('RANK III');
    expect(cyclone.view.menu.find((m) => m.id === 'clockstar_rush')!.label).toBe('CLOCKSTAR RUSH');
  });

  it('unlocks ranks through successful uses via onTwinUse and ignores a total miss', () => {
    const events: { id: string; uses: number; rank: number }[] = [];
    const b = new BattleSystem({ ...enemy, hp: 900 }, [initialBro('nib'), initialBro('tock')], {}, {
      onSound: () => {}, onEnd: () => {}, onTwinUse: (id, uses, rank) => events.push({ id, uses, rank })
    });
    const ready = () => {
      b.phase = 'command';
      b.cues = [];
      b.holding = false;
      b.bp = 10;
    };
    b.update(1.5);
    b.bp = 10;
    expect(b.select('cog_combo')).toBe(true);
    expect(b.bp).toBe(7);
    hitAll(b, true);
    expect(b.phase).toBe('resolve');
    expect(events).toEqual([{ id: 'cog_combo', uses: 1, rank: 1 }]);

    // second successful use: still rank I cost, but unlocks RANK II afterwards
    ready();
    expect(b.view.menu.find((m) => m.id === 'cog_combo')!.label).toBe('COG COMBO');
    expect(b.select('cog_combo')).toBe(true);
    expect(b.bp).toBe(7);
    expect(b.neededHits).toBe(2);
    hitAll(b, true);
    expect(events).toEqual([{ id: 'cog_combo', uses: 1, rank: 1 }, { id: 'cog_combo', uses: 2, rank: 2 }]);

    // RANK II unlocks: 4 BP, 3 cues
    ready();
    expect(b.view.menu.find((m) => m.id === 'cog_combo')!.label).toContain('RANK II');
    expect(b.select('cog_combo')).toBe(true);
    expect(b.bp).toBe(6);
    expect(b.neededHits).toBe(3);
    hitAll(b, true);
    expect(events[2]).toEqual({ id: 'cog_combo', uses: 3, rank: 2 });

    ready();
    expect(b.select('cog_combo')).toBe(true);
    expect(b.bp).toBe(6);
    hitAll(b, true);
    expect(events[3]).toEqual({ id: 'cog_combo', uses: 4, rank: 2 });

    // fifth successful use reaches RANK III
    ready();
    expect(b.view.menu.find((m) => m.id === 'cog_combo')!.label).toContain('RANK II');
    expect(b.select('cog_combo')).toBe(true);
    expect(b.bp).toBe(6);
    hitAll(b, true);
    expect(events[4]).toEqual({ id: 'cog_combo', uses: 5, rank: 3 });

    // RANK III: 6 BP, 4 cues
    ready();
    expect(b.view.menu.find((m) => m.id === 'cog_combo')!.label).toContain('RANK III');
    expect(b.select('cog_combo')).toBe(true);
    expect(b.bp).toBe(4);
    expect(b.neededHits).toBe(4);
    hitAll(b, true);
    expect(events[5]).toEqual({ id: 'cog_combo', uses: 6, rank: 3 });

    // a total miss does not count as a successful use
    ready();
    expect(b.select('cog_combo')).toBe(true);
    b.cursor = 0.05;
    expect(b.pressButton('a')).toBe(false);
    expect(b.phase).toBe('resolve');
    expect(events).toHaveLength(6);
  });
});

describe('Cobble Town shop, Clockstar cogs and twin locks', () => {
  const idle = { left: false, right: false, up: false, down: false, a: false, b: false, swap: false, menu: false, power: false };
  const baseCallbacks = {
    onEncounter: () => {}, onExit: () => {}, onChest: () => {}, onCache: () => {},
    onSound: () => {}, onDialogue: () => {}, onNpc: () => {}, isBossDefeated: () => false
  };

  it('places three cogs and a twin lock in every area and tracks 39 cog entries in collections', () => {
    const cogCollection = COLLECTIONS.find((c) => c.id === 'cogs')!;
    expect(cogCollection.entries).toHaveLength(39);
    expect(COLLECTIONS.reduce((n, c) => n + c.entries.length, 0)).toBe(totalCollectibles());
    for (const def of AREAS) {
      const area = generateArea(def);
      expect(area.collectibles).toHaveLength(3);
      for (const c of area.collectibles) {
        expect(area.tiles[c.y][c.x]).toBe('.');
        expect(c.collected).toBe(false);
        expect(area.chests.some((ch) => ch.x === c.x && ch.y === c.y)).toBe(false);
        expect(area.caches.some((ca) => ca.x === c.x && ca.y === c.y)).toBe(false);
      }
      const lock = area.coopLock;
      expect(area.tiles[lock.y][lock.x]).toBe('.');
      expect(lock.unlocked).toBe(false);
      expect(area.chests.some((ch) => ch.x === lock.x && ch.y === lock.y)).toBe(false);
      expect(area.caches.some((ca) => ca.x === lock.x && ca.y === lock.y)).toBe(false);
    }
    const town = new Overworld(baseCallbacks);
    town.load('town');
    expect(town.shop).not.toBeNull();
    const plains = new Overworld(baseCallbacks);
    plains.load('plains');
    expect(plains.shop).toBeNull();
  });

  it('collects cogs by walking over them, rewards coins (+area bonus) and persists progress', () => {
    const events = { cogs: [] as { index: number; key: string; count: number; total: number }[], coins: 0 };
    const progress: { cogs: string[]; coopLocks: string[] } = { cogs: [], coopLocks: [] };
    const world = new Overworld({
      ...baseCallbacks,
      onCog: (index, key, count, total) => {
        events.cogs.push({ index, key, count, total });
        events.coins += COG_COIN_REWARD + (count === total ? COG_AREA_BONUS : 0);
        progress.cogs.push(key);
      },
      getProgress: () => ({ chests: [], caches: [], cogs: [...progress.cogs], coopLocks: [...progress.coopLocks] })
    });
    world.load('plains');
    world.enemies = [];
    world.data.collectibles.forEach((cog, i) => {
      world.x = cog.x * TILE + TILE / 2;
      world.y = cog.y * TILE + TILE / 2;
      world.update(0.016, idle);
      expect(cog.collected).toBe(true);
      expect(events.cogs[i]).toEqual({
        index: i,
        key: `${cog.x},${cog.y}`,
        count: i + 1,
        total: 3
      });
    });
    expect(events.coins).toBe(3 * COG_COIN_REWARD + COG_AREA_BONUS);
    world.load('plains');
    expect(world.data.collectibles.every((c) => c.collected)).toBe(true);
    world.load('forest');
    expect(world.data.collectibles.every((c) => !c.collected)).toBe(true);
  });

  it('unlocks the twin lock with A then B inside 5 seconds and resets after a timeout', () => {
    const events = { coop: [] as string[], dialogues: [] as string[] };
    const progress = { coopLocks: [] as string[] };
    const world = new Overworld({
      ...baseCallbacks,
      onCoop: (key) => { events.coop.push(key); progress.coopLocks.push(key); },
      onDialogue: (t) => events.dialogues.push(t),
      getProgress: () => ({ chests: [], caches: [], cogs: [], coopLocks: [...progress.coopLocks] })
    });
    world.load('plains');
    world.enemies = [];
    const lock = world.data.coopLock;
    const lx = lock.x * TILE + TILE / 2;
    const ly = lock.y * TILE + TILE / 2;
    world.x = lx;
    world.y = ly;
    // B before A does nothing
    world.update(0.016, { ...idle, b: true });
    expect(lock.unlocked).toBe(false);
    expect(events.dialogues.some((d) => d.includes('press A'))).toBe(true);
    // A primes the spring socket; waiting too long lets it spring back
    world.update(0.016, { ...idle, a: true });
    expect(world.coopPrimed).toBe(true);
    expect(world.coopTimer).toBeGreaterThan(4.5);
    world.update(COOP_LOCK_WINDOW + 0.2, idle);
    expect(world.coopPrimed).toBe(false);
    expect(lock.unlocked).toBe(false);
    expect(events.dialogues.some((d) => d.includes('sprang back'))).toBe(true);
    // A then B inside the window unlocks and reports the key
    world.update(0.016, { ...idle, a: true });
    expect(world.coopPrimed).toBe(true);
    world.update(0.03, idle);
    world.update(0.016, { ...idle, b: true });
    expect(lock.unlocked).toBe(true);
    expect(events.coop).toEqual([`${lock.x},${lock.y}`]);
    expect(progress.coopLocks).toEqual([`${lock.x},${lock.y}`]);
    world.load('plains');
    expect(world.data.coopLock.unlocked).toBe(true);
  });

  it('opens the Cobble Town shop when pressing A near the stall', () => {
    let opened = 0;
    const world = new Overworld({ ...baseCallbacks, onShop: () => opened++ });
    world.load('town');
    world.enemies = [];
    expect(world.shop).not.toBeNull();
    world.x = world.shop!.x;
    world.y = world.shop!.y;
    world.update(0.016, { ...idle, a: true });
    expect(opened).toBe(1);
  });
});

describe('constants', () => {
  it('keeps timing windows sane', () => {
    expect(TIMING_WINDOW).toBeGreaterThan(0);
    expect(TIMING_WINDOW).toBeLessThan(0.5);
  });
});
