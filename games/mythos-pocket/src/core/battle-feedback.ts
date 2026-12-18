import { getCardCurrentPower, getLanePower } from './abilities.ts';
import type { AbilityTrigger } from '../data/cards.ts';
import type { BattleState, PlayerId } from './battle-types.ts';

export interface BattleSnapshot {
  turn: number;
  lanePower: { player: number; ai: number }[];
  cardPower: Record<string, number>;
}

export interface RevealFeedback {
  cardId: string;
  owner: PlayerId;
  trigger: AbilityTrigger;
  name: { en: string; it: string };
}

export interface LaneFeedback {
  lane: number;
  playerDelta: number;
  aiDelta: number;
  reveals: RevealFeedback[];
}

export interface CardDeltaFeedback {
  uid: string;
  owner: PlayerId;
  lane: number;
  delta: number;
  current: number;
  name: { en: string; it: string };
}

export interface TurnFeedback {
  turn: number;
  lanes: LaneFeedback[];
  cardDeltas: CardDeltaFeedback[];
}

/** Captures lane and card Power just before a turn resolves. */
export function captureBattleSnapshot(state: BattleState): BattleSnapshot {
  const lanePower = state.lanes.map((_, i) => ({
    player: getLanePower(state, i, 'player'),
    ai: getLanePower(state, i, 'ai'),
  }));
  const cardPower: Record<string, number> = {};
  for (const lane of state.lanes) {
    for (const owner of ['player', 'ai'] as const) {
      for (const card of lane.cards[owner]) {
        cardPower[card.uid] = getCardCurrentPower(state, card);
      }
    }
  }
  return { turn: state.turn, lanePower, cardPower };
}

/** Diffs the board after `resolveTurn` to drive HUD FX and screen-reader text. */
export function diffBattleFeedback(before: BattleSnapshot, state: BattleState): TurnFeedback {
  const lanes: LaneFeedback[] = state.lanes.map((lane, index) => {
    const playerDelta = getLanePower(state, index, 'player') - before.lanePower[index].player;
    const aiDelta = getLanePower(state, index, 'ai') - before.lanePower[index].ai;
    const reveals: RevealFeedback[] = [];
    for (const owner of ['player', 'ai'] as const) {
      for (const card of lane.cards[owner]) {
        if (
          card.uid.startsWith('tok_') ||
          !card.revealed ||
          card.turnPlayed !== before.turn ||
          card.uid in before.cardPower ||
          card.def.trigger === 'none'
        ) {
          continue;
        }
        reveals.push({
          cardId: card.def.id,
          owner,
          trigger: card.def.trigger,
          name: card.displayName ?? card.def.name,
        });
      }
    }
    return { lane: index, playerDelta, aiDelta, reveals };
  });

  const cardDeltas: CardDeltaFeedback[] = [];
  for (const owner of ['player', 'ai'] as const) {
    for (const lane of state.lanes) {
      for (const card of lane.cards[owner]) {
        const previous = before.cardPower[card.uid];
        if (previous === undefined) continue;
        const current = getCardCurrentPower(state, card);
        if (current === previous) continue;
        cardDeltas.push({
          uid: card.uid,
          owner,
          lane: card.lane,
          delta: current - previous,
          current,
          name: card.displayName ?? card.def.name,
        });
      }
    }
  }

  return { turn: before.turn, lanes, cardDeltas };
}

export function hasTurnFeedback(feedback: TurnFeedback): boolean {
  return (
    feedback.cardDeltas.length > 0 ||
    feedback.lanes.some((lane) => lane.playerDelta !== 0 || lane.aiDelta !== 0 || lane.reveals.length > 0)
  );
}
