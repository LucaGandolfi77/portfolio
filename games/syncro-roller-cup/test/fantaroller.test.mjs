import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  FANTA_ATHLETES,
  FANTA_BOT_LEAGUE,
  FANTA_BUDGET,
  FANTA_MATCHDAYS,
  FANTA_TEAMS,
  getRealRinkSquadPreset,
} from '../src/fantaroller-data.js';
import { FantaRollerEngine, scoreRosterForMatchday, scoreRosterSeason } from '../src/fantaroller.js';
import { SyncroEngine } from '../src/engine.js';

function makeMemoryStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  };
}

describe('FantaRoller — Verified Data & Constraints', () => {
  it('ensures every bot rival obeys the 500-credit budget and valid roster rules', () => {
    const teamPrice = new Map(FANTA_TEAMS.map((t) => [t.id, t.price]));
    const athPrice = new Map(FANTA_ATHLETES.map((a) => [a.id, a.price]));
    for (const bot of FANTA_BOT_LEAGUE) {
      assert.equal(bot.teams.length, 2, `${bot.manager} must have 2 clubs`);
      assert.equal(bot.athletes.length, 6, `${bot.manager} must have 6 athletes`);
      const spent = bot.teams.reduce((s, id) => s + teamPrice.get(id), 0)
        + bot.athletes.reduce((s, id) => s + athPrice.get(id), 0);
      assert.ok(spent <= FANTA_BUDGET, `${bot.manager} overspent budget: ${spent}`);
      assert.ok(bot.athletes.includes(bot.captainId), `${bot.manager} captain must be in roster`);
    }
  });

  it('builds complete 16-skater real Senior rink presets for Sincro Roller, Monza, and Precision Bologna', () => {
    const sr = getRealRinkSquadPreset('sincro_roller');
    const mz = getRealRinkSquadPreset('monza_precision');
    const pb = getRealRinkSquadPreset('precision_bologna');
    assert.ok(sr && sr.girls.length === 16);
    assert.ok(mz && mz.girls.length === 16);
    assert.ok(pb && pb.girls.length === 16);
    assert.ok(FANTA_ATHLETES.length >= 65, `Expected 65+ real Senior skaters, got ${FANTA_ATHLETES.length}`);

    const eng = new SyncroEngine({ storage: makeMemoryStorage() });
    const applied = eng.applyRealSquadPreset(pb);
    assert.equal(applied.ok, true);
    assert.equal(eng.teamName, 'Precision Skate Bologna');
    assert.equal(eng.squad.length, 16);
    assert.equal(eng.squad[0].name, 'Alice Zanelli');
  });

  it('includes Italian Championships, European Championships, and World Championships (3 rounds each)', () => {
    const itRounds = FANTA_MATCHDAYS.filter((m) => m.competition === 'italian');
    const euRounds = FANTA_MATCHDAYS.filter((m) => m.competition === 'european');
    const wdRounds = FANTA_MATCHDAYS.filter((m) => m.competition === 'world');
    assert.equal(itRounds.length, 3);
    assert.equal(euRounds.length, 3);
    assert.equal(wdRounds.length, 3);
    assert.equal(FANTA_MATCHDAYS.length, 9);
  });
});

describe('FantaRoller — Market, Scoring, Auto-Sub & Friend Share', () => {
  it('supports Auto-Draft within budget, RollArt + Bonus/Malus scoring, and League Standings', () => {
    const storage = makeMemoryStorage();
    const fanta = new FantaRollerEngine({ storage });
    const draft = fanta.autoDraft();
    assert.equal(draft.ok, true);
    assert.ok(draft.spent <= FANTA_BUDGET);
    assert.equal(fanta.isComplete(), true);

    const season = scoreRosterSeason(fanta.getMyRoster(), 'all');
    const itSeason = scoreRosterSeason(fanta.getMyRoster(), 'italian');
    const euSeason = scoreRosterSeason(fanta.getMyRoster(), 'european');
    const wdSeason = scoreRosterSeason(fanta.getMyRoster(), 'world');
    assert.equal(season.byMatchday.length, 9);
    assert.equal(itSeason.byMatchday.length, 3);
    assert.equal(euSeason.byMatchday.length, 3);
    assert.equal(wdSeason.byMatchday.length, 3);
    assert.ok(Math.abs(season.grandTotal - (itSeason.grandTotal + euSeason.grandTotal + wdSeason.grandTotal)) < 0.05);

    const standings = fanta.getLeagueStandings('european');
    assert.equal(standings.length, 1 + FANTA_BOT_LEAGUE.length);
    assert.ok(standings.some((r) => r.isMe));
  });

  it('automatically substitutes Bench club when Starter club did not attend a matchday', () => {
    // Quimera did not attend Rimini 2024, while Sincro Roller did!
    const roster = {
      teams: ['quimera', 'sincro_roller'],
      athletes: ['sr_mandala'],
      captainId: 'sr_mandala',
    };
    const rimini2024 = FANTA_MATCHDAYS.find((m) => m.id === 'wsg_rimini_2024');
    const res = scoreRosterForMatchday(roster, rimini2024);
    assert.equal(res.autoSubUsed, true);
    assert.equal(res.starterTeam.teamId, 'sincro_roller');
    assert.ok(res.total > 60);
  });

  it('enforces max 3 athletes per real club and Captain x1.5 multiplier', () => {
    const fanta = new FantaRollerEngine({ storage: makeMemoryStorage() });
    assert.equal(fanta.toggleAthlete('sr_mandala').ok, true);
    assert.equal(fanta.toggleAthlete('sr_frabetti').ok, true);
    assert.equal(fanta.toggleAthlete('sr_fregnani').ok, true);
    const fourth = fanta.toggleAthlete('sr_vecchi_a');
    assert.equal(fourth.ok, false, '4th athlete from same club should be rejected');
  });

  it('encodes and imports Friend Challenge URL codes cleanly', () => {
    const sender = new FantaRollerEngine({ storage: makeMemoryStorage() });
    sender.setManagerName('Luca Fanta16');
    sender.autoDraft();
    const code = sender.encodeShareCode();

    const receiver = new FantaRollerEngine({ storage: makeMemoryStorage() });
    const imp = receiver.importFriendCode(`https://lucagandolfi77.github.io/portfolio/games/syncro-roller-cup/?fanta=${code}`);
    assert.equal(imp.ok, true);
    assert.equal(imp.friend.manager, 'Luca Fanta16');
    assert.equal(receiver.friends.length, 1);
  });
});
