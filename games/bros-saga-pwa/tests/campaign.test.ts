import { describe, expect, it } from 'vitest';
import { BattleSystem, type Difficulty } from '../src/systems/BattleSystem';
import { ENEMY_BY_ID } from '../src/data/enemies';
import { AREAS } from '../src/data/areas';
import { initialBro } from '../src/data/bros';
import { mulberry32 } from '../src/game/rng';
import type { BroState } from '../src/game/types';

/**
 * Automated campaign run: a bot plays every area in order (two regular fights,
 * then the area boss with its escort), carrying XP and levels forward, up to
 * the final boss. Simulation only, at a fixed 60 Hz step, deterministic.
 *
 * Bot skill: `accuracy` is the share of cues it lands in the PERFECT core; the
 * rest land at the edge of the window (OK), and `missRate` are pressed late.
 */
interface Bot { accuracy: number; missRate: number }
const DT = 1 / 60;

function fight(enemies: string[], bros: BroState[], items: Record<string, number>, difficulty: Difficulty, bot: Bot, seed: number) {
  const rnd = mulberry32(seed);
  let result: { won: boolean; levelUps: number } | null = null;
  const b = new BattleSystem(enemies.map((id) => ENEMY_BY_ID[id]), bros, items, {
    onSound: () => {},
    onEnd: (r) => { result = r; }
  }, { difficulty, areaId: 'plains' });
  let aim: 'perfect' | 'ok' | 'late' = 'perfect';
  let cueKey = '';
  for (let t = 0; t < 60 * 60 * 6 && !result; t++) {
    const v = b.view;
    if (b.phase === 'command') {
      const menu = v.menu.filter((m) => !m.disabled);
      const ids = menu.map((m) => m.id);
      const hurt = v.bros.find((x) => x.id === v.activeBro)!;
      const pick =
        (v.bros.some((x) => x.fainted) && ids.includes('item_rewind') && 'item_rewind') ||
        (hurt.hp / hurt.maxHp < 0.3 && ids.includes('item_bun') && 'item_bun') ||
        (ids.includes('spark_burst') && 'spark_burst') ||
        (v.bp >= 5 && ids.includes('gearstorm') && 'gearstorm') ||
        (v.bp >= 3 && ids.includes('cog_combo') && 'cog_combo') ||
        (ids.includes('kick') ? 'kick' : 'pull');
      b.select(pick);
      continue;
    }
    if ((b.phase === 'timing' || b.phase === 'defend') && v.cue) {
      const key = `${b.phase}:${v.cue.index}:${v.cue.label}:${t > 0 ? '' : ''}`;
      if (key !== cueKey) {
        cueKey = key;
        const r = rnd();
        aim = r < bot.missRate ? 'late' : r < bot.missRate + bot.accuracy ? 'perfect' : 'ok';
      }
      const c = b.cursor;
      const inPerfect = c >= v.perfectStart && c <= v.perfectEnd;
      const inOk = c >= v.windowStart && c <= v.windowEnd && c > 0.5;
      const pastLate = c > v.windowEnd + 0.02;
      const ready = aim === 'perfect' ? inPerfect : aim === 'ok' ? inOk && c >= v.windowEnd - 0.01 : pastLate;
      const holding = (b as unknown as { holding: boolean }).holding;
      if (v.cue.kind === 'hold') {
        if (!holding) b.pressButton(v.cue.button);
        else if (ready) b.releaseButton(v.cue.button);
      } else if (ready) {
        b.pressButton(v.cue.button);
      }
    }
    b.update(DT);
  }
  const after = (b as unknown as { bros: BroState[] }).bros;
  return { result: result as { won: boolean; levelUps: number } | null, bros: after };
}

function campaign(difficulty: Difficulty, bot: Bot) {
  let bros: BroState[] = [initialBro('nib'), initialBro('tock')];
  const items: Record<string, number> = { bun: 2, root: 1, rewind: 1, winding: 1 };
  const log: string[] = [];
  let seed = 7;
  const heal = () => bros.forEach((x) => { x.fainted = false; x.hp = x.maxHp; });
  for (const area of AREAS) {
    const pool = area.enemies;
    for (let i = 0; i < 2; i++) {
      const group = [pool[i % pool.length], ...(i === 1 ? [pool[(i + 1) % pool.length]] : [])];
      const r = fight(group, bros, items, difficulty, bot, seed++);
      if (!r.result) return { ok: false, log: [...log, `${area.id}: fight timed out`] };
      if (r.result.won) bros = r.bros; else log.push(`${area.id}: lost a regular fight (retry)`);
      heal();
      items.bun = Math.min(4, (items.bun ?? 0) + 1);
    }
    if (!area.boss) continue;
    const boss = ENEMY_BY_ID[area.boss];
    let won = false;
    for (let attempt = 0; attempt < 3 && !won; attempt++) {
      const r = fight([area.boss, ...(boss.escort ?? [])], bros, { ...items }, difficulty, bot, seed++);
      if (!r.result) return { ok: false, log: [...log, `${area.id}: boss fight timed out`] };
      won = r.result.won;
      if (won) bros = r.bros; else log.push(`${area.id}: lost to ${area.boss} (attempt ${attempt + 1})`);
      heal();
    }
    if (!won) return { ok: false, log: [...log, `${area.id}: stuck at ${area.boss}`], level: bros[0].level };
    log.push(`${area.id}: beat ${area.boss} at Lv${bros[0].level}`);
  }
  return { ok: true, log, level: bros[0].level };
}

describe('automated campaign run', () => {
  it('a good player clears every boss up to the NIGHT EMPEROR on Normal', () => {
    const run = campaign('normal', { accuracy: 0.6, missRate: 0.08 });
    expect(run.log.join('\n'), run.log.join('\n')).toContain('nightgate: beat nightemperor');
    expect(run.ok).toBe(true);
    if ((globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.CAMPAIGN_LOG) console.log(run.log.join('\n'));
  }, 60_000);

  it('a casual player clears the campaign on Relaxed', () => {
    const run = campaign('relaxed', { accuracy: 0.3, missRate: 0.2 });
    expect(run.ok, run.log.join('\n')).toBe(true);
  }, 60_000);

  it('Hard is harder: a casual player does not breeze through it', () => {
    const relaxed = campaign('relaxed', { accuracy: 0.3, missRate: 0.2 });
    const hard = campaign('hard', { accuracy: 0.3, missRate: 0.2 });
    const losses = (l: string[]) => l.filter((x) => x.includes('lost')).length;
    if ((globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.CAMPAIGN_LOG) console.log('relaxed', losses(relaxed.log), relaxed.level, 'hard', losses(hard.log), hard.ok, hard.log.slice(-3));
    expect(losses(hard.log) + (hard.ok ? 0 : 5)).toBeGreaterThan(losses(relaxed.log));
  }, 60_000);
});

describe('story ending', () => {
  it('only the last area boss ends the story (mid-campaign bosses do not)', async () => {
    const { isFinalVictory, FINAL_BOSS } = await import('../src/data/areas');
    expect(FINAL_BOSS).toBe('nightemperor');
    expect(isFinalVictory(['nightemperor'])).toBe(true);
    expect(isFinalVictory(['starling'])).toBe(false);
    expect(isFinalVictory(['skytyrant', 'skyfin'])).toBe(false);
  });
});
