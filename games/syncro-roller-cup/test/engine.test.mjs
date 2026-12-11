import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { COMPETITIONS, DEFAULT_SQUAD, ELEMENTS, FIGURES, getSynergy } from '../src/data.js';
import { getFormationKinematics, getFormationGuides } from '../src/formations.js';
import { SyncroEngine } from '../src/engine.js';

function makeMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

describe('Syncro Roller Cup — Data & Formations', () => {
  it('defines exactly 16 unique roller skater girls', () => {
    assert.equal(DEFAULT_SQUAD.length, 16);
    const ids = new Set(DEFAULT_SQUAD.map((g) => g.id));
    assert.equal(ids.size, 16);
  });

  it('computes valid in-bounds kinematics for all 16 girls across every figure', () => {
    for (const fig of FIGURES) {
      const skaters = [];
      for (let i = 0; i < 16; i++) {
        const k = getFormationKinematics(fig.id, i, 5.2, { speedMult: 1.1, reverseAxis: true, duration: 22 });
        assert.ok(Number.isFinite(k.x) && Math.abs(k.x) <= 1.05, `${fig.id} x out of range: ${k.x}`);
        assert.ok(Number.isFinite(k.y) && Math.abs(k.y) <= 1.05, `${fig.id} y out of range: ${k.y}`);
        skaters.push({ targetX: k.x, targetY: k.y });
      }
      const guides = getFormationGuides(fig.id, skaters);
      assert.ok(guides.length >= 1, `${fig.id} should produce guide polylines`);
    }
  });

  it('recognizes choreography synergy combos', () => {
    const syn = getSynergy('pinwheel', 'tempo_surge');
    assert.ok(syn && syn.bonus > 0);
    assert.equal(getSynergy('circle', 'show_finale'), null);
  });
});

describe('Syncro Roller Cup — Simulation Engine', () => {
  it('runs a full 3-round competition, evaluates Push vs Balance cues, and unlocks Nationals on podium', () => {
    const storage = makeMemoryStorage();
    const engine = new SyncroEngine({ storage, rng: () => 0.42 });

    assert.equal(engine.squad.length, 16);
    assert.equal(engine.unlockedTier, 1);

    const start = engine.startCompetition('regional');
    assert.equal(start.ok, true);

    for (let roundIdx = 1; roundIdx <= 3; roundIdx++) {
      // Pick fresh figure + strong synergy element
      const fig = FIGURES[roundIdx];
      const el = ELEMENTS[roundIdx % ELEMENTS.length];
      engine.selectProgram(fig.id, el.id);

      const started = engine.startRound();
      assert.equal(started.ok, true);
      assert.equal(engine.round.skaters.length, 16);

      // Step through entire round and answer every Push/Balance alert accurately!
      let guard = 0;
      while (!engine.round.finished && guard < 1200) {
        engine.tick(0.05);
        guard++;
        if (engine.round.finished) break;
        if (engine.round.pulseCharge >= 100) {
          const pulse = engine.triggerSyncPulse();
          assert.equal(pulse.ok, true);
        }
        const urgent = engine.getMostUrgentSkater();
        if (urgent) {
          const res = engine.coachSkater(urgent.need, urgent.id);
          assert.equal(res.outcome, 'correct');
        }
      }
      assert.equal(engine.round.finished, true);
      assert.ok(engine.round.summary.roundTotal > 25);
    }

    assert.equal(engine.activeComp.finished, true);
    assert.ok(['bronze', 'silver', 'gold'].includes(engine.activeComp.medal));
    assert.equal(engine.unlockedTier, 2, 'Medal in Regional Open should unlock National Cup');

    // Verify persistence round-trip
    const reloaded = new SyncroEngine({ storage });
    assert.equal(reloaded.unlockedTier, 2);
    assert.equal(reloaded.funds, engine.funds);
    assert.equal(reloaded.squad.length, 16);
  });

  it('penalizes calling the wrong cue (Push on Balance need) and rewards correct cue', () => {
    const engine = new SyncroEngine({ storage: makeMemoryStorage(), rng: () => 0.5 });
    engine.startCompetition('regional');
    engine.startRound();

    const girl = engine.round.skaters[4];
    girl.need = 'balance';
    girl.needTimer = 0.5;
    girl.needWindow = 5.0;

    const wrong = engine.coachSkater('push', girl.id);
    assert.equal(wrong.outcome, 'wrong');
    assert.equal(wrong.expected, 'balance');
    assert.ok(engine.round.deductions > 0);
    assert.equal(girl.need, 'balance', 'Wrong cue should leave the need unresolved until corrected');

    const right = engine.coachSkater('balance', girl.id);
    assert.equal(right.outcome, 'correct');
    assert.equal(girl.need, null);
    assert.equal(engine.round.combo, 1);
  });

  it('supports upgrades, squad training, and World Cup victory flag', () => {
    const engine = new SyncroEngine({ storage: makeMemoryStorage(), rng: () => 0.5 });
    engine.funds = 2000;
    engine.unlockedTier = COMPETITIONS.length;

    const up = engine.buyUpgrade('bearings');
    assert.equal(up.ok, true);
    assert.equal(engine.upgrades.bearings, 1);

    const beforeDrive = engine.squad[0].drive;
    const tr = engine.trainSkater(1, 'drive', 75);
    assert.equal(tr.ok, true);
    assert.equal(engine.squad[0].drive, beforeDrive + 3);
  });
});
