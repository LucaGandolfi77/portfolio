import { CARD_MAP, type CardDef } from '../data/cards.ts';
import { LOCATIONS, type LocationRuleId } from '../data/locations.ts';
import {
  applyPowerChange,
  drawCardFor,
  getLanePower,
  resolveCardOnReveal,
  resolveEndOfTurnEffects,
  sacrificeCard,
} from './abilities.ts';
import type {
  BattleState,
  CardInstance,
  LaneState,
  PlayerId,
  StagedPlay,
} from './battle-types.ts';
import { createRng } from './rng.ts';

export * from './battle-types.ts';
export { getCardCurrentPower, getLanePower } from './abilities.ts';

function buildDeckDefs(deckIds: string[]): CardDef[] {
  return deckIds.map((id) => CARD_MAP[id]).filter(Boolean);
}

export function createBattleState(params: {
  playerDeckIds: string[];
  aiDeckIds: string[];
  seed?: string | number;
  fixedLocations?: LocationRuleId[];
}): BattleState {
  const seed = params.seed ?? Date.now();
  const rng = createRng(seed);

  const playerDeck = rng.shuffle(buildDeckDefs(params.playerDeckIds));
  const aiDeck = rng.shuffle(buildDeckDefs(params.aiDeckIds));

  const chosenLocs: LocationRuleId[] = params.fixedLocations && params.fixedLocations.length === 3
    ? params.fixedLocations
    : rng.shuffle(LOCATIONS.map((l) => l.id)).slice(0, 3);

  const lanes = [0, 1, 2].map((idx): LaneState => ({
    index: idx,
    locationId: chosenLocs[idx],
    effectiveLocationId: chosenLocs[idx],
    revealed: idx === 0,
    pillarsUsed: false,
    firstPlayedThisTurn: { player: false, ai: false },
    playedThisTurnCount: { player: 0, ai: 0 },
    cards: { player: [], ai: [] },
  })) as [LaneState, LaneState, LaneState];

  const state: BattleState = {
    seed,
    rng,
    turn: 1,
    maxTurns: 6,
    phase: 'planning',
    stakes: 1,
    pendingSurgeBy: null,
    initiative: rng.next() < 0.5 ? 'player' : 'ai',
    nextUid: 1,
    nextPlayOrder: 1,
    lanes,
    players: {
      player: {
        id: 'player',
        deck: playerDeck,
        hand: [],
        energy: 1,
        bonusEnergyNextTurn: 0,
        nextCardBuff: 0,
        sacrificedCount: 0,
        movedCount: 0,
        hasSurged: false,
      },
      ai: {
        id: 'ai',
        deck: aiDeck,
        hand: [],
        energy: 1,
        bonusEnergyNextTurn: 0,
        nextCardBuff: 0,
        sacrificedCount: 0,
        movedCount: 0,
        hasSurged: false,
      },
    },
    staged: { player: [], ai: [] },
    log: [{ turn: 1, key: 'turnReveal', vars: { turn: 1, location: chosenLocs[0] } }],
    result: null,
  };

  // Opening hand = 3 cards
  drawCardFor(state, 'player', 3);
  drawCardFor(state, 'ai', 3);

  // If turn 1 location is Library of Alexandria, draw 1 each
  if (lanes[0].effectiveLocationId === 'library_alexandria') {
    drawCardFor(state, 'player', 1);
    drawCardFor(state, 'ai', 1);
  }

  return state;
}

export function canStageCard(
  state: BattleState,
  playerId: PlayerId,
  cardId: string,
  laneIndex: number
): { ok: boolean; reason?: string } {
  if (state.phase !== 'planning') return { ok: false, reason: 'Not in planning phase' };
  if (laneIndex < 0 || laneIndex > 2) return { ok: false, reason: 'Invalid lane' };

  const ps = state.players[playerId];
  const card = ps.hand.find((c) => c.id === cardId);
  if (!card) return { ok: false, reason: 'Card not in hand' };

  const alreadyStagedHere = state.staged[playerId].filter((s) => s.lane === laneIndex).length;
  const lane = state.lanes[laneIndex];

  if (lane.revealed && lane.effectiveLocationId === 'sunken_atlantis' && state.turn > 4) {
    return { ok: false, reason: 'Sunken Atlantis is locked after Turn 4' };
  }
  if (lane.revealed && lane.effectiveLocationId === 'labyrinth_crete' && alreadyStagedHere >= 1) {
    return { ok: false, reason: 'Labyrinth of Crete allows 1 card per turn' };
  }
  if (lane.cards[playerId].length + alreadyStagedHere >= 4) {
    return { ok: false, reason: 'Lane is full (max 4 cards)' };
  }

  const spent = state.staged[playerId].reduce((sum, s) => sum + (CARD_MAP[s.cardId]?.cost ?? 0), 0);
  if (spent + card.cost > ps.energy) {
    return { ok: false, reason: 'Not enough Ambrosia Energy' };
  }
  if (state.staged[playerId].some((s) => s.cardId === cardId)) {
    return { ok: false, reason: 'Card already staged' };
  }

  return { ok: true };
}

export function stageCard(
  state: BattleState,
  playerId: PlayerId,
  cardId: string,
  laneIndex: number
): boolean {
  const check = canStageCard(state, playerId, cardId, laneIndex);
  if (!check.ok) return false;
  state.staged[playerId].push({ cardId, lane: laneIndex });
  return true;
}

export function unstageLastCard(state: BattleState, playerId: PlayerId): StagedPlay | undefined {
  if (state.phase !== 'planning') return undefined;
  return state.staged[playerId].pop();
}

export function clearStaged(state: BattleState, playerId: PlayerId): void {
  if (state.phase !== 'planning') return;
  state.staged[playerId] = [];
}

export function triggerSurge(state: BattleState, by: PlayerId): boolean {
  if (state.phase === 'finished') return false;
  const ps = state.players[by];
  if (ps.hasSurged || state.stakes >= 8) return false;

  ps.hasSurged = true;
  if (by === 'player') {
    state.stakes = Math.min(8, state.stakes * 2) as 1 | 2 | 4 | 8;
    state.log.push({ turn: state.turn, key: 'playerSurge', vars: { stakes: state.stakes } });
    return true;
  } else {
    state.pendingSurgeBy = 'ai';
    state.phase = 'awaiting_surge_response';
    state.log.push({ turn: state.turn, key: 'rivalSurge' });
    return true;
  }
}

export function respondToSurge(state: BattleState, accept: boolean): void {
  if (state.phase !== 'awaiting_surge_response') return;
  if (!accept) {
    retreatMatch(state, 'player');
    return;
  }
  state.stakes = Math.min(8, state.stakes * 2) as 1 | 2 | 4 | 8;
  state.pendingSurgeBy = null;
  state.phase = 'planning';
  state.log.push({ turn: state.turn, key: 'surgeAccepted', vars: { stakes: state.stakes } });
}

export function retreatMatch(state: BattleState, retreatingPlayer: PlayerId): void {
  if (state.phase === 'finished') return;
  const winner: PlayerId = retreatingPlayer === 'player' ? 'ai' : 'player';
  const seals = state.stakes;
  state.phase = 'finished';
  state.result = {
    winner,
    retreatedBy: retreatingPlayer,
    sealsDelta: retreatingPlayer === 'player' ? -seals : seals,
    ...computeBoardScores(state),
  };
  state.log.push({
    turn: state.turn,
    key: 'retreat',
    vars: { who: retreatingPlayer, seals },
  });
}

function computeInitiative(state: BattleState): PlayerId {
  const scores = computeBoardScores(state);
  if (scores.playerLanesWon > scores.aiLanesWon) return 'player';
  if (scores.aiLanesWon > scores.playerLanesWon) return 'ai';
  if (scores.playerTotalPower > scores.aiTotalPower) return 'player';
  if (scores.aiTotalPower > scores.playerTotalPower) return 'ai';
  return state.rng.next() < 0.5 ? 'player' : 'ai';
}

export function computeBoardScores(state: BattleState) {
  let playerLanesWon = 0;
  let aiLanesWon = 0;
  let playerTotalPower = 0;
  let aiTotalPower = 0;

  for (let i = 0; i < 3; i++) {
    const p = getLanePower(state, i, 'player');
    const a = getLanePower(state, i, 'ai');
    playerTotalPower += p;
    aiTotalPower += a;
    if (p > a) playerLanesWon++;
    else if (a > p) aiLanesWon++;
  }

  return { playerLanesWon, aiLanesWon, playerTotalPower, aiTotalPower };
}

export function resolveTurn(state: BattleState): void {
  if (state.phase === 'finished') return;
  if (state.phase === 'awaiting_surge_response') {
    respondToSurge(state, true);
  }

  // 1. Place staged cards face-down on lanes and remove from hand
  const placedOrder: CardInstance[] = [];
  const order: [PlayerId, PlayerId] =
    state.initiative === 'player' ? ['player', 'ai'] : ['ai', 'player'];

  for (const pid of order) {
    const ps = state.players[pid];
    for (const play of state.staged[pid]) {
      const handIdx = ps.hand.findIndex((c) => c.id === play.cardId);
      if (handIdx === -1) continue;
      const lane = state.lanes[play.lane];
      if (lane.cards[pid].length >= 4) continue;

      const [def] = ps.hand.splice(handIdx, 1);
      const inst: CardInstance = {
        uid: `c_${state.nextUid++}`,
        def,
        owner: pid,
        lane: play.lane,
        powerMod: ps.nextCardBuff,
        revealed: false,
        turnPlayed: state.turn,
        playOrder: state.nextPlayOrder++,
      };
      ps.nextCardBuff = 0;
      lane.cards[pid].push(inst);
      placedOrder.push(inst);
    }
    state.staged[pid] = [];
  }

  // 2. Reveal cards in initiative order and resolve On Reveal + Location play triggers
  for (const inst of placedOrder) {
    // Card might have been moved/removed before reveal, verify still in lane
    const lane = state.lanes[inst.lane];
    if (!lane.cards[inst.owner].some((c) => c.uid === inst.uid)) continue;

    inst.revealed = true;
    state.log.push({
      turn: state.turn,
      key: 'cardReveal',
      vars: {
        cardId: inst.def.id,
        owner: inst.owner,
        lane: inst.lane,
      },
    });

    if (lane.revealed) {
      if (lane.effectiveLocationId === 'peach_orchard' && !lane.firstPlayedThisTurn[inst.owner]) {
        lane.firstPlayedThisTurn[inst.owner] = true;
        applyPowerChange(state, inst, 2);
      }
      if (lane.effectiveLocationId === 'pillars_creation' && !lane.pillarsUsed) {
        lane.pillarsUsed = true;
        applyPowerChange(state, inst, 1);
      }
      if (lane.effectiveLocationId === 'river_styx') {
        const others = lane.cards[inst.owner].filter((c) => c.uid !== inst.uid);
        if (others.length > 0) {
          others.sort((a, b) => a.def.power + a.powerMod - (b.def.power + b.powerMod));
          if (sacrificeCard(state, others[0])) {
            applyPowerChange(state, inst, 3);
          }
        }
      }
    }

    resolveCardOnReveal(state, inst);
  }

  // 3. End-of-turn triggers (cards + locations)
  resolveEndOfTurnEffects(state);

  // 4. Advance turn or finalize match
  if (state.turn >= state.maxTurns) {
    finalizeMatch(state);
    return;
  }

  state.turn += 1;
  state.initiative = computeInitiative(state);

  // Reset per-turn lane flags & reveal Turn 2 / Turn 3 locations
  for (const lane of state.lanes) {
    lane.firstPlayedThisTurn = { player: false, ai: false };
    lane.playedThisTurnCount = { player: 0, ai: 0 };
  }

  if (state.turn <= 3) {
    const revealLane = state.lanes[state.turn - 1];
    revealLane.revealed = true;
    state.log.push({ turn: state.turn, key: 'turnReveal', vars: { turn: state.turn, location: revealLane.effectiveLocationId } });
    if (revealLane.effectiveLocationId === 'library_alexandria') {
      drawCardFor(state, 'player', 1);
      drawCardFor(state, 'ai', 1);
    }
  }

  // Grant Ambrosia Energy + draw 1 card
  const forgeActive =
    state.turn === 3 &&
    state.lanes.some((l) => l.revealed && l.effectiveLocationId === 'forge_hephaestus');

  for (const pid of ['player', 'ai'] as const) {
    const ps = state.players[pid];
    ps.energy = state.turn + ps.bonusEnergyNextTurn + (forgeActive ? 1 : 0);
    ps.bonusEnergyNextTurn = 0;
    drawCardFor(state, pid, 1);
  }
}

function finalizeMatch(state: BattleState): void {
  const scores = computeBoardScores(state);
  let winner: PlayerId | 'draw' = 'draw';
  if (scores.playerLanesWon > scores.aiLanesWon) winner = 'player';
  else if (scores.aiLanesWon > scores.playerLanesWon) winner = 'ai';
  else if (scores.playerTotalPower > scores.aiTotalPower) winner = 'player';
  else if (scores.aiTotalPower > scores.playerTotalPower) winner = 'ai';

  // Completing Turn 6 doubles base 1-Seal match to 2 Seals (unless already surged higher)
  const finalStakes = state.stakes === 1 ? 2 : state.stakes;
  const sealsDelta = winner === 'player' ? finalStakes : winner === 'ai' ? -finalStakes : 0;

  state.stakes = finalStakes;
  state.phase = 'finished';
  state.result = {
    winner,
    sealsDelta,
    ...scores,
  };
  state.log.push({
    turn: state.turn,
    key: 'finished',
    vars: {
      winner,
      playerLanes: scores.playerLanesWon,
      aiLanes: scores.aiLanesWon,
    },
  });
}
