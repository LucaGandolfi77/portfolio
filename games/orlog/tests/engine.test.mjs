import test from 'node:test';
import assert from 'node:assert/strict';
import { FACES, FAVORS, RELICS, TALENTS, BOSSES, MODES, MUTATORS, BOSS_ART, bossArtId, findFavor, findBoss } from '../js/config.js';
import { mulberry32, dailySeed, createMatch, rollDice, countFaces, bestCombo, resolve, chooseAI, clamp } from '../js/engine.js';
import { dailyBoss, isBossUnlocked, nextBoss, campaignStars, endlessOpponent, chaosMutators, modeSetup } from '../js/modes.js';
import { emptyProgress, normalizeProgress, awardStars, canBuyTalent, buyTalent, unlockedRelics, toggleRelic, updateStreak, talentSummary } from '../js/progression.js';

test('registry: facce, favour, boss e modalità', () => {
  assert.equal(FACES.length, 6);
  assert.equal(FAVORS.length, 13);
  assert.equal(BOSSES.length, 15);
  assert.equal(MODES.length, 6);
  assert.ok(RELICS.length >= 7 && TALENTS.length >= 7 && MUTATORS.length >= 5);
  FAVORS.forEach((favor) => assert.ok(favor.cost > 0 && favor.kind));
  assert.equal(findFavor('unknown').id, 'thor');
  assert.equal(findBoss('unknown').id, 'b1');
  assert.equal(findBoss('b11').id, 'b11');
});

test('new cozy favors heal, gain and block ranged', () => {
  const match = createMatch({ seed: 2, hp: 20, enemyTokens: 9 });
  assert.equal(match.enemy.tokens, 9);
  match.player.tokens = 8;
  const healGain = resolve(match, { playerFavor: 'frigg' });
  assert.ok(healGain.some((event) => event.type === 'heal'));
  assert.ok(healGain.some((event) => event.type === 'gain'));
  const match2 = createMatch({ seed: 4, hp: 20 });
  match2.player.tokens = 8;
  match2.player.dice = ['token', 'token', 'token', 'block', 'shield', 'melee'];
  match2.enemy.dice = ['ranged', 'ranged', 'ranged', 'token', 'shield', 'block'];
  const blocked = resolve(match2, { playerFavor: 'njord' });
  assert.ok(blocked.some((event) => event.type === 'block' && event.kind === 'ranged'));
  assert.equal(match2.player.hp, 20);
});

test('RNG, seed e dadi', () => {
  const a = mulberry32(9), b = mulberry32(9);
  assert.equal(a(), b());
  assert.equal(dailySeed(new Date(2026, 0, 3)), 20260103);
  assert.equal(dailyBoss(new Date(2026, 0, 3)).id, BOSSES[20260103 % BOSSES.length].id);
  const match = createMatch({ seed: 5 });
  const dice = rollDice(match, 6);
  assert.equal(dice.length, 6);
  assert.deepEqual(rollDice(createMatch({ seed: 5 }), 6), dice);
  const counts = countFaces(dice);
  assert.equal(Object.values(counts).reduce((sum, value) => sum + value, 0), 6);
  assert.ok(bestCombo(dice) >= 1);
  assert.equal(clamp(5, 0, 1), 1);
});

test('risoluzione turno e danni', () => {
  const match = createMatch({ seed: 11, hp: 10 });
  match.player.dice = ['melee', 'melee', 'token', 'block', 'ranged', 'shield'];
  match.enemy.dice = ['melee', 'steal', 'token', 'block', 'shield', 'ranged'];
  match.player.tokens = 6;
  const events = resolve(match, { playerFavor: 'thor' });
  assert.ok(events.some((event) => event.type === 'favor'));
  assert.ok(events.some((event) => event.type === 'damage'));
  assert.ok(match.enemy.hp < 10);
  assert.ok(match.player.tokens >= 0 && match.enemy.tokens >= 0);
  assert.equal(match.round, 2);
  match.enemy.hp = 0;
  match.player.dice = ['melee']; match.enemy.dice = ['token'];
  const endEvents = resolve(match);
  assert.ok(endEvents.some((event) => event.type === 'end' && event.winner === 'player'));
});

test('AI e modalità', () => {
  const match = createMatch({ seed: 3 });
  match.enemy.tokens = 8;
  const choice = chooseAI(match);
  assert.ok(choice === null || FAVORS.some((favor) => favor.id === choice));
  assert.equal(isBossUnlocked('b1', {}), true);
  assert.equal(isBossUnlocked('b2', {}), false);
  assert.equal(isBossUnlocked('b2', { stars: { b1: 2 } }), true);
  assert.equal(nextBoss('b10'), 'b11');
  assert.equal(nextBoss('b15'), null);
  assert.equal(isBossUnlocked('b11', {}), false);
  assert.equal(isBossUnlocked('b11', { stars: { b10: 1 } }), true);
  assert.equal(campaignStars({ stars: { b1: 3 } }), 3);
  assert.ok(endlessOpponent(4).hp > BOSSES[0].hp);
  assert.ok(chaosMutators(mulberry32(3)).length >= 1);
  assert.equal(modeSetup('daily').seed, dailySeed());
  const saga = modeSetup('campaign', { lastBoss: 'b11', stars: { b1: 1, b10: 1 } });
  assert.equal(saga.bossId, 'b11');
  assert.equal(saga.hp, BOSSES[10].hp);
});

test('La Saga del Gelo: blockAll, Bragi, Draupnir, Skald e arte riusata', () => {
  // Forseti's Verdict blocks both melee and ranged for the round.
  const blocked = createMatch({ seed: 7, hp: 20 });
  blocked.player.tokens = 8;
  blocked.player.dice = ['melee', 'block', 'shield', 'block', 'shield', 'token'];
  blocked.enemy.dice = ['melee', 'melee', 'ranged', 'ranged', 'block', 'shield'];
  const events = resolve(blocked, { playerFavor: 'forseti' });
  assert.ok(events.some((event) => event.type === 'block' && event.kind === 'melee'));
  assert.ok(events.some((event) => event.type === 'block' && event.kind === 'ranged'));
  assert.equal(blocked.player.hp, 20);
  assert.equal(blocked.player.tokens, 8 - 3 + 1, 'paid 3, gained 1 token die');
  assert.equal(findFavor('forseti').kind, 'blockAll');

  // Enemy Forseti blocks the player's melee and ranged.
  const guarded = createMatch({ seed: 8, hp: 20 });
  guarded.enemy.tokens = 9;
  guarded.player.dice = ['melee', 'melee', 'ranged', 'ranged', 'block', 'shield'];
  guarded.enemy.dice = ['block', 'shield', 'token', 'block', 'shield', 'token'];
  const blockedPlayer = resolve(guarded, { aiFavor: 'forseti' });
  assert.ok(blockedPlayer.some((event) => event.type === 'block' && event.side === 'enemy'));
  assert.equal(guarded.enemy.hp, 20);

  // Bragi: heal 1 and gain 3.
  const verse = createMatch({ seed: 9, hp: 20 });
  verse.player.hp = 10;
  verse.player.tokens = 4;
  verse.player.dice = ['block', 'shield', 'block', 'shield', 'block', 'shield'];
  verse.enemy.dice = ['block', 'shield', 'block', 'shield', 'block', 'shield'];
  const song = resolve(verse, { playerFavor: 'bragi' });
  assert.ok(song.some((event) => event.type === 'heal' && event.amount === 1));
  assert.equal(verse.player.hp, 11);
  assert.equal(verse.player.tokens, 4 - 2 + 3, 'paid 2 and gained 3');

  // Draupnir: +1 token on Steal.
  const ring = createMatch({ seed: 10, hp: 20, relics: ['ring'] });
  ring.enemy.tokens = 8;
  ring.player.dice = ['steal', 'steal', 'block', 'shield', 'block', 'shield'];
  ring.enemy.dice = ['block', 'shield', 'block', 'shield', 'block', 'shield'];
  const stolen = resolve(ring, {});
  assert.ok(stolen.some((event) => event.type === 'steal' && event.side === 'player' && event.amount === 3));
  assert.equal(ring.enemy.tokens, 5);
  assert.equal(ring.player.tokens, 3);

  // Skald: invoking any favor heals 1 HP.
  const skald = createMatch({ seed: 11, hp: 20, talents: ['skald'] });
  skald.player.hp = 10;
  skald.player.tokens = 4;
  skald.player.dice = ['melee', 'block', 'shield', 'block', 'shield', 'block'];
  skald.enemy.dice = ['block', 'shield', 'block', 'shield', 'block', 'shield'];
  const poem = resolve(skald, { playerFavor: 'thor' });
  assert.ok(poem.some((event) => event.type === 'heal' && event.side === 'player' && event.amount === 1));
  assert.equal(skald.player.hp, 11);
  assert.equal(skald.enemy.hp, 17);

  // Saga guests exist and reuse existing art until dedicated renders arrive.
  assert.equal(BOSSES.length, 15);
  for (const id of ['b11', 'b12', 'b13', 'b14', 'b15']) {
    const boss = BOSSES.find((item) => item.id === id);
    assert.ok(boss && boss.hp >= 30 && boss.tokens >= 8, id);
    assert.ok(BOSS_ART[id] && BOSSES.some((item) => item.id === BOSS_ART[id]), `${id}: art alias`);
    assert.equal(bossArtId(id), BOSS_ART[id]);
  }
  assert.equal(bossArtId('b1'), 'b1');
});

test('progressione, talenti e reliquie', () => {
  const base = emptyProgress();
  assert.equal(normalizeProgress({ stars: null }).stars.w1 === undefined, true);
  const earned = awardStars(base, 'b1', 3, 120);
  assert.equal(earned.stars.b1, 3);
  assert.equal(earned.xp > 0, true);
  assert.equal(canBuyTalent({ stars: { b1: 3 } }, 'warrior'), true);
  const after = buyTalent({ stars: { b1: 3 } }, 'warrior');
  assert.ok(after.talents.includes('warrior'));
  assert.ok(unlockedRelics({ stars: { b1: 3, b2: 3 } }).length >= 1);
  const toggled = toggleRelic({ stars: { b1: 3 } }, 'hammer');
  assert.ok(toggled.relics.includes('hammer'));
  const streak = updateStreak(base, 20260101);
  assert.equal(streak.streak.count, 1);
  assert.equal(talentSummary(earned).wins, 1);
});

test('campaign resumes from the saved last boss', () => {
  const setup = modeSetup('campaign', { lastBoss: 'b3', stars: { b1: 2, b2: 1 } });
  assert.equal(setup.bossId, 'b3');
  assert.ok(setup.hp >= BOSSES[2].hp);
});
