import { CARD_MAP } from '../data/cards.ts';
import type { AbilityTrigger } from '../data/cards.ts';
import type { BattleState, CardInstance, LaneState, PlayerId } from './battle-types.ts';

/**
 * Typed registry of every ability id used by a card. Keeping the trigger here
 * lets cards, tests, feedback badges and the inspector glossary stay in sync
 * without free-form string ids or a giant switch statement.
 */
export const ABILITY_TRIGGERS = {
  achilles_alone_plus2: 'ongoing',
  amaterasu_plus2_if_3allies: 'ongoing',
  anubis_plus2_per_sac: 'ongoing',
  apollo_energy_next: 'onReveal',
  ares_plus1_per_enemy: 'ongoing',
  artemis_snipe_weakest: 'onReveal',
  athena_plus1_per_ally: 'ongoing',
  azure_dragon_buff_lane: 'onReveal',
  baldur_radiance_lanes: 'ongoing',
  bastet_alone_plus2: 'ongoing',
  carp_ascend_turn5: 'endTurn',
  change_buff_cost1: 'onReveal',
  erlang_pierce_strongest: 'onReveal',
  fenrir_grow_if_winning: 'endTurn',
  fox_summon_illusion: 'onReveal',
  freya_plus1_moved: 'ongoing',
  guanyin_heal_allies: 'onReveal',
  hades_gain_from_sac: 'onReveal',
  heimdall_shift_left: 'onReveal',
  hephaestus_forge_hand: 'onReveal',
  hermes_move_right: 'endTurn',
  horus_buff_all_duat: 'onReveal',
  huginn_draw1_if_t1: 'onReveal',
  iris_buff_hand: 'onReveal',
  isis_buff_adjacent: 'onReveal',
  jade_sovereign_buff_low: 'ongoing',
  loki_copy_best_enemy: 'onReveal',
  maat_plus2_if_even: 'ongoing',
  medjed_zap_1: 'onReveal',
  medusa_debuff_lane: 'onReveal',
  nezha_move_plus2: 'onMove',
  ninetail_plus1_unique_pantheon: 'ongoing',
  odin_retrigger_onreveal: 'onReveal',
  orpheus_plus1_all_friendly: 'onReveal',
  osiris_revive_token: 'onReveal',
  poseidon_push_enemy: 'onReveal',
  ra_solar_barque: 'ongoing',
  rabbit_energy_if_crowded: 'onReveal',
  ratatoskr_move_allies_right: 'onReveal',
  scarab_split_on_sac: 'onSacrifice',
  sekhmet_sac_weakest_for3: 'onReveal',
  set_sandstorm_enemies: 'onReveal',
  sif_move_plus3: 'onMove',
  skadi_move_plus2: 'onMove',
  thor_hammer_buff: 'onReveal',
  thoth_draw1: 'onReveal',
  tyr_immune_debuff: 'ongoing',
  valkyrie_buff_next: 'onReveal',
  vanilla: 'none',
  wukong_hair_clones: 'onReveal',
  zeus_bolt_other_lanes: 'onReveal',
} as const satisfies Record<string, AbilityTrigger>;

export type AbilityId = keyof typeof ABILITY_TRIGGERS;

export const ABILITY_IDS = Object.keys(ABILITY_TRIGGERS) as AbilityId[];

export function isAbilityId(value: string): value is AbilityId {
  return value in ABILITY_TRIGGERS;
}

export function abilityTriggerOf(id: AbilityId): AbilityTrigger {
  return ABILITY_TRIGGERS[id];
}

export function otherPlayer(p: PlayerId): PlayerId {
  return p === 'player' ? 'ai' : 'player';
}

export function isProtectedByJadePalace(lane: LaneState): boolean {
  return lane.revealed && lane.effectiveLocationId === 'jade_palace';
}

export function applyPowerChange(
  state: BattleState,
  card: CardInstance,
  delta: number
): void {
  const lane = state.lanes[card.lane];
  if (delta < 0 && isProtectedByJadePalace(lane)) {
    return;
  }
  card.powerMod += delta;
}

export function drawCardFor(state: BattleState, playerId: PlayerId, count = 1): void {
  const ps = state.players[playerId];
  for (let i = 0; i < count; i++) {
    if (ps.deck.length === 0 || ps.hand.length >= 7) break;
    const next = ps.deck.shift();
    if (next) ps.hand.push(next);
  }
}

export function createTokenInstance(
  state: BattleState,
  owner: PlayerId,
  laneIndex: number,
  defId: string,
  powerOverride?: number,
  displayName?: { en: string; it: string },
): CardInstance | null {
  const lane = state.lanes[laneIndex];
  if (lane.cards[owner].length >= 4) return null;
  const baseDef = CARD_MAP[defId];
  if (!baseDef) return null;
  const uid = `tok_${state.nextUid++}`;
  const inst: CardInstance = {
    uid,
    def: powerOverride !== undefined ? { ...baseDef, power: powerOverride } : baseDef,
    owner,
    lane: laneIndex,
    powerMod: 0,
    revealed: true,
    turnPlayed: state.turn,
    playOrder: state.nextPlayOrder++,
    displayName,
  };
  lane.cards[owner].push(inst);
  return inst;
}

/** On-move power bonuses granted whenever a card changes lane. */
const MOVE_POWER_BONUS: Partial<Record<AbilityId, number>> = {
  skadi_move_plus2: 2,
  nezha_move_plus2: 2,
  sif_move_plus3: 3,
};

const ON_SACRIFICE_HANDLERS: Partial<Record<AbilityId, (state: BattleState, card: CardInstance) => void>> = {
  scarab_split_on_sac: (state, card) => {
    const otherLanes = [0, 1, 2].filter((l) => l !== card.lane);
    for (const targetLane of otherLanes) {
      if (state.lanes[targetLane].cards[card.owner].length < 4) {
        createTokenInstance(state, card.owner, targetLane, 'dua_scarab', 2, {
          en: 'Scarab', it: 'Scarabeo',
        });
        break;
      }
    }
  },
};

export function sacrificeCard(
  state: BattleState,
  card: CardInstance
): boolean {
  const lane = state.lanes[card.lane];
  if (isProtectedByJadePalace(lane)) return false;

  const list = lane.cards[card.owner];
  const idx = list.findIndex((c) => c.uid === card.uid);
  if (idx === -1) return false;
  list.splice(idx, 1);
  state.players[card.owner].sacrificedCount += 1;

  ON_SACRIFICE_HANDLERS[card.def.abilityId]?.(state, card);
  return true;
}

export function moveCardToLane(
  state: BattleState,
  card: CardInstance,
  targetLaneIndex: number
): boolean {
  if (targetLaneIndex < 0 || targetLaneIndex > 2 || targetLaneIndex === card.lane) {
    return false;
  }
  const dest = state.lanes[targetLaneIndex];
  if (dest.cards[card.owner].length >= 4) return false;

  const src = state.lanes[card.lane];
  const idx = src.cards[card.owner].findIndex((c) => c.uid === card.uid);
  if (idx === -1) return false;
  src.cards[card.owner].splice(idx, 1);
  card.lane = targetLaneIndex;
  dest.cards[card.owner].push(card);
  state.players[card.owner].movedCount += 1;

  const bonus = MOVE_POWER_BONUS[card.def.abilityId];
  if (bonus) applyPowerChange(state, card, bonus);
  return true;
}

export function resolveCardOnReveal(state: BattleState, card: CardInstance): void {
  const lane = state.lanes[card.lane];
  const repeatCount = lane.revealed && lane.effectiveLocationId === 'well_of_mimir' ? 2 : 1;

  for (let rep = 0; rep < repeatCount; rep++) {
    triggerSingleOnReveal(state, card);
  }
}

interface RevealContext {
  state: BattleState;
  card: CardInstance;
  owner: PlayerId;
  enemy: PlayerId;
  lane: LaneState;
  alliesHere: CardInstance[];
  enemiesHere: CardInstance[];
}

type RevealHandler = (ctx: RevealContext) => void;

const ON_REVEAL_HANDLERS: Partial<Record<AbilityId, RevealHandler>> = {
  iris_buff_hand: ({ state, owner }) => {
    state.players[owner].nextCardBuff += 1;
  },
  medusa_debuff_lane: ({ state, enemiesHere }) => {
    for (const e of enemiesHere) {
      if (e.revealed) applyPowerChange(state, e, -1);
    }
  },
  orpheus_plus1_all_friendly: ({ state, card, alliesHere }) => {
    for (const a of alliesHere) {
      if (a.uid !== card.uid && a.revealed) applyPowerChange(state, a, 1);
    }
  },
  apollo_energy_next: ({ state, owner }) => {
    state.players[owner].bonusEnergyNextTurn += 1;
  },
  artemis_snipe_weakest: ({ state, enemiesHere }) => {
    const revealedEnemies = enemiesHere.filter((e) => e.revealed);
    if (revealedEnemies.length > 0) {
      revealedEnemies.sort((a, b) => getCardCurrentPower(state, a) - getCardCurrentPower(state, b));
      applyPowerChange(state, revealedEnemies[0], -2);
    }
  },
  poseidon_push_enemy: ({ state, card, enemiesHere }) => {
    const revealedEnemies = enemiesHere.filter((e) => e.revealed);
    if (revealedEnemies.length > 0) {
      revealedEnemies.sort((a, b) => getCardCurrentPower(state, a) - getCardCurrentPower(state, b));
      const target = revealedEnemies[0];
      const candidateLanes = [0, 1, 2].filter((l) => l !== card.lane);
      for (const l of candidateLanes) {
        if (moveCardToLane(state, target, l)) break;
      }
    }
  },
  hephaestus_forge_hand: ({ state, owner }) => {
    state.players[owner].nextCardBuff += 2;
  },
  hades_gain_from_sac: ({ state, card, owner, enemy }) => {
    if (state.players[owner].sacrificedCount > 0 || state.players[enemy].sacrificedCount > 0) {
      applyPowerChange(state, card, 2);
    }
  },
  zeus_bolt_other_lanes: ({ state, card, enemy }) => {
    for (const lIdx of [0, 1, 2]) {
      if (lIdx === card.lane) continue;
      const oppCards = state.lanes[lIdx].cards[enemy].filter((e) => e.revealed);
      if (oppCards.length > 0) {
        oppCards.sort((a, b) => getCardCurrentPower(state, b) - getCardCurrentPower(state, a));
        applyPowerChange(state, oppCards[0], -2);
      }
    }
  },
  huginn_draw1_if_t1: ({ state, owner }) => {
    if (state.turn <= 2) {
      drawCardFor(state, owner, 1);
    }
  },
  valkyrie_buff_next: ({ state, owner }) => {
    state.players[owner].nextCardBuff += 2;
  },
  ratatoskr_move_allies_right: ({ state, card, alliesHere }) => {
    if (card.lane < 2) {
      const others = alliesHere.filter((a) => a.uid !== card.uid && a.revealed);
      if (others.length > 0) {
        others.sort((a, b) => getCardCurrentPower(state, a) - getCardCurrentPower(state, b));
        moveCardToLane(state, others[0], card.lane + 1);
      }
    }
  },
  loki_copy_best_enemy: ({ state, card, enemiesHere }) => {
    const count = enemiesHere.filter((e) => e.revealed).length;
    if (count > 0) applyPowerChange(state, card, count);
  },
  heimdall_shift_left: ({ state, card, owner }) => {
    for (const lIdx of [1, 2]) {
      const toMove = [...state.lanes[lIdx].cards[owner]].filter((c) => c.uid !== card.uid);
      for (const ally of toMove) {
        moveCardToLane(state, ally, lIdx - 1);
      }
    }
  },
  thor_hammer_buff: ({ state, card, owner, alliesHere }) => {
    if (alliesHere.length < 4) {
      createTokenInstance(state, owner, card.lane, 'asg_ymir_spawn', 3, {
        en: 'Storm-Hammer', it: 'Martello della Tempesta',
      });
    }
  },
  odin_retrigger_onreveal: ({ state, card, alliesHere }) => {
    const allies = [...alliesHere].filter(
      (a) => a.uid !== card.uid && a.revealed && a.def.trigger === 'onReveal'
    );
    for (const ally of allies) {
      triggerSingleOnReveal(state, ally);
    }
  },
  medjed_zap_1: ({ state, enemiesHere }) => {
    const rev = enemiesHere.filter((e) => e.revealed);
    if (rev.length > 0) {
      const target = state.rng.pick(rev);
      applyPowerChange(state, target, -1);
    }
  },
  sekhmet_sac_weakest_for3: ({ state, card, alliesHere }) => {
    const others = alliesHere.filter((a) => a.uid !== card.uid);
    if (others.length > 0) {
      others.sort((a, b) => getCardCurrentPower(state, a) - getCardCurrentPower(state, b));
      if (sacrificeCard(state, others[0])) {
        applyPowerChange(state, card, 3);
      }
    }
  },
  thoth_draw1: ({ state, owner }) => {
    drawCardFor(state, owner, 1);
  },
  isis_buff_adjacent: ({ state, card, owner }) => {
    for (const lIdx of [card.lane - 1, card.lane + 1]) {
      if (lIdx < 0 || lIdx > 2) continue;
      for (const a of state.lanes[lIdx].cards[owner]) {
        if (a.revealed) applyPowerChange(state, a, 1);
      }
    }
  },
  horus_buff_all_duat: ({ state, card, owner }) => {
    for (const l of state.lanes) {
      for (const a of l.cards[owner]) {
        if (a.uid !== card.uid && a.def.pantheon === 'duat' && a.revealed) {
          applyPowerChange(state, a, 1);
        }
      }
    }
  },
  osiris_revive_token: ({ state, card, owner, alliesHere }) => {
    if (state.players[owner].sacrificedCount > 0 && alliesHere.length < 4) {
      createTokenInstance(state, owner, card.lane, 'dua_sobek_cub', 3, {
        en: 'Shade', it: 'Ombra',
      });
    }
  },
  set_sandstorm_enemies: ({ state, card, enemy }) => {
    for (const lIdx of [card.lane - 1, card.lane + 1]) {
      if (lIdx < 0 || lIdx > 2) continue;
      for (const e of state.lanes[lIdx].cards[enemy]) {
        if (e.revealed) applyPowerChange(state, e, -1);
      }
    }
  },
  rabbit_energy_if_crowded: ({ state, owner, alliesHere }) => {
    if (alliesHere.length >= 3) {
      state.players[owner].bonusEnergyNextTurn += 1;
    }
  },
  change_buff_cost1: ({ state, owner }) => {
    for (const l of state.lanes) {
      for (const a of l.cards[owner]) {
        if (a.def.cost === 1 && a.revealed) applyPowerChange(state, a, 1);
      }
    }
  },
  fox_summon_illusion: ({ state, card, owner, alliesHere }) => {
    if (alliesHere.length < 4) {
      createTokenInstance(state, owner, card.lane, 'jad_terracotta', 2, {
        en: 'Illusion', it: 'Illusione',
      });
    }
  },
  guanyin_heal_allies: ({ state, card, alliesHere }) => {
    for (const a of alliesHere) {
      if (a.uid !== card.uid && a.revealed) applyPowerChange(state, a, 1);
    }
  },
  wukong_hair_clones: ({ state, card, owner }) => {
    for (const lIdx of [0, 1, 2]) {
      if (lIdx === card.lane) continue;
      if (state.lanes[lIdx].cards[owner].length < 4) {
        createTokenInstance(state, owner, lIdx, 'jad_terracotta', 3, {
          en: 'Hair-Clone', it: 'Clone di Capelli',
        });
      }
    }
  },
  erlang_pierce_strongest: ({ state, enemiesHere }) => {
    const rev = enemiesHere.filter((e) => e.revealed);
    if (rev.length > 0) {
      rev.sort((a, b) => getCardCurrentPower(state, b) - getCardCurrentPower(state, a));
      applyPowerChange(state, rev[0], -2);
    }
  },
  azure_dragon_buff_lane: ({ state, card, alliesHere }) => {
    for (const a of alliesHere) {
      if (a.uid !== card.uid && a.revealed) applyPowerChange(state, a, 1);
    }
  },
};

function triggerSingleOnReveal(state: BattleState, card: CardInstance): void {
  const owner = card.owner;
  const enemy = otherPlayer(owner);
  const lane = state.lanes[card.lane];
  const handler = ON_REVEAL_HANDLERS[card.def.abilityId];
  if (!handler) return;
  handler({
    state,
    card,
    owner,
    enemy,
    lane,
    alliesHere: lane.cards[owner],
    enemiesHere: lane.cards[enemy],
  });
}

interface OngoingContext {
  state: BattleState;
  card: CardInstance;
  owner: PlayerId;
  alliesHere: CardInstance[];
  enemiesHere: CardInstance[];
}

type OngoingPowerHandler = (ctx: OngoingContext) => number;

/** Ongoing abilities that add Power directly to the card itself. */
const ONGOING_POWER_HANDLERS: Partial<Record<AbilityId, OngoingPowerHandler>> = {
  achilles_alone_plus2: ({ alliesHere }) => (alliesHere.length === 1 ? 2 : 0),
  bastet_alone_plus2: ({ alliesHere }) => (alliesHere.length === 1 ? 2 : 0),
  athena_plus1_per_ally: ({ alliesHere }) => Math.max(0, alliesHere.length - 1),
  ares_plus1_per_enemy: ({ enemiesHere }) => enemiesHere.length,
  freya_plus1_moved: ({ state, owner }) => (state.players[owner].movedCount > 0 ? 2 : 0),
  tyr_immune_debuff: ({ alliesHere, enemiesHere }) => {
    const myRaw = alliesHere.reduce((s, c) => s + c.def.power + c.powerMod, 0);
    const oppRaw = enemiesHere.reduce((s, c) => s + c.def.power + c.powerMod, 0);
    return myRaw <= oppRaw ? 2 : 0;
  },
  anubis_plus2_per_sac: ({ state }) =>
    (state.players.player.sacrificedCount + state.players.ai.sacrificedCount) * 2,
  maat_plus2_if_even: ({ alliesHere, enemiesHere }) =>
    alliesHere.length === enemiesHere.length ? 2 : 0,
  ninetail_plus1_unique_pantheon: ({ alliesHere }) =>
    new Set(alliesHere.map((c) => c.def.pantheon)).size,
  amaterasu_plus2_if_3allies: ({ alliesHere }) => (alliesHere.length >= 3 ? 3 : 0),
};

/** Ongoing auras applied to adjacent lanes on the board. */
const LANE_AURA_BONUS: Partial<Record<AbilityId, number>> = {
  baldur_radiance_lanes: 1,
  ra_solar_barque: 2,
};

/** Global ongoing rules evaluated inside `getCardCurrentPower`. */
const GLOBAL_POWER_RULE_IDS: AbilityId[] = ['jade_sovereign_buff_low'];

export function getCardCurrentPower(state: BattleState, card: CardInstance): number {
  if (!card.revealed) return 0;
  const lane = state.lanes[card.lane];
  const owner = card.owner;
  const enemy = otherPlayer(owner);
  const alliesHere = lane.cards[owner].filter((c) => c.revealed);
  const enemiesHere = lane.cards[enemy].filter((c) => c.revealed);

  let power = card.def.power + card.powerMod;

  const ongoing = ONGOING_POWER_HANDLERS[card.def.abilityId];
  if (ongoing) {
    power += ongoing({ state, card, owner, alliesHere, enemiesHere });
  }

  // Aura from Jade Sovereign (Cost 1 & 2 allies +2)
  if (card.def.cost === 1 || card.def.cost === 2) {
    const hasSovereign = state.lanes.some((l) =>
      l.cards[owner].some((c) => c.revealed && c.def.abilityId === 'jade_sovereign_buff_low')
    );
    if (hasSovereign) power += 2;
  }

  // Location Ongoing modifiers
  if (lane.revealed) {
    if (lane.effectiveLocationId === 'peak_of_olympus' && (card.def.cost === 5 || card.def.cost === 6)) {
      power += 3;
    }
    if (lane.effectiveLocationId === 'lotus_pond' && card.def.cost === 1) {
      power += 3;
    }
  }

  return Math.max(0, power);
}

export function getLanePower(state: BattleState, laneIndex: number, owner: PlayerId): number {
  const lane = state.lanes[laneIndex];
  let total = lane.cards[owner].reduce((sum, c) => sum + getCardCurrentPower(state, c), 0);

  // Adjacent lane auras (Baldur +1, Ra +2)
  for (const adjIdx of [laneIndex - 1, laneIndex + 1]) {
    if (adjIdx < 0 || adjIdx > 2) continue;
    for (const c of state.lanes[adjIdx].cards[owner]) {
      if (!c.revealed) continue;
      const aura = LANE_AURA_BONUS[c.def.abilityId];
      if (aura) total += aura;
    }
  }

  // Location total modifiers
  if (lane.revealed) {
    if (lane.effectiveLocationId === 'scales_of_maat') {
      const myCount = lane.cards[owner].filter((c) => c.revealed).length;
      const oppCount = lane.cards[otherPlayer(owner)].filter((c) => c.revealed).length;
      if (myCount < oppCount) total += 4;
    }
    if (lane.effectiveLocationId === 'ragnarok_twilight' && state.turn === 6 && state.stakes >= 4) {
      total *= 2;
    }
  }

  return total;
}

type EndTurnHandler = (state: BattleState, card: CardInstance, owner: PlayerId) => void;

const END_TURN_HANDLERS: Partial<Record<AbilityId, EndTurnHandler>> = {
  hermes_move_right: (state, card) => {
    if (card.lane < 2) {
      moveCardToLane(state, card, card.lane + 1);
    }
  },
  fenrir_grow_if_winning: (state, card, owner) => {
    const myPow = getLanePower(state, card.lane, owner);
    const oppPow = getLanePower(state, card.lane, otherPlayer(owner));
    if (myPow > oppPow) applyPowerChange(state, card, 1);
  },
  carp_ascend_turn5: (state, card) => {
    if (state.turn === 5) applyPowerChange(state, card, 3);
  },
};

export function resolveEndOfTurnEffects(state: BattleState): void {
  // Card endTurn triggers
  for (const owner of ['player', 'ai'] as const) {
    for (let lIdx = 0; lIdx < 3; lIdx++) {
      const snapshot = [...state.lanes[lIdx].cards[owner]];
      for (const card of snapshot) {
        if (!card.revealed) continue;
        END_TURN_HANDLERS[card.def.abilityId]?.(state, card, owner);
      }
    }
  }

  // Location end-of-turn triggers
  for (let lIdx = 0; lIdx < 3; lIdx++) {
    const lane = state.lanes[lIdx];
    if (!lane.revealed) continue;

    if (lane.effectiveLocationId === 'bifrost_rainbow' && state.turn === 4 && lIdx < 2) {
      for (const owner of ['player', 'ai'] as const) {
        const list = [...lane.cards[owner]];
        for (const c of list) {
          moveCardToLane(state, c, lIdx + 1);
        }
      }
    } else if (lane.effectiveLocationId === 'whirlpool_charybdis' && state.turn === 4) {
      const adj = [lIdx - 1, lIdx + 1].filter((i) => i >= 0 && i <= 2);
      for (const owner of ['player', 'ai'] as const) {
        const candidates: CardInstance[] = [];
        for (const aIdx of adj) {
          candidates.push(...state.lanes[aIdx].cards[owner]);
        }
        if (candidates.length > 0 && lane.cards[owner].length < 4) {
          const pick = state.rng.pick(candidates);
          moveCardToLane(state, pick, lIdx);
        }
      }
    } else if (lane.effectiveLocationId === 'mirage_sahara' && state.turn === 4) {
      const others = state.lanes.filter((l) => l.index !== lIdx).map((l) => l.effectiveLocationId);
      if (others.length > 0) {
        lane.effectiveLocationId = state.rng.pick(others);
      }
    } else if (lane.effectiveLocationId === 'hall_of_valhalla' && state.turn === 5) {
      const allCards = [...lane.cards.player, ...lane.cards.ai].filter((c) => c.revealed);
      if (allCards.length > 0) {
        allCards.sort((a, b) => getCardCurrentPower(state, b) - getCardCurrentPower(state, a));
        applyPowerChange(state, allCards[0], 4);
      }
    } else if (lane.effectiveLocationId === 'oracle_delphi' && state.turn === 5) {
      const pPow = getLanePower(state, lIdx, 'player');
      const aPow = getLanePower(state, lIdx, 'ai');
      if (pPow !== aPow) {
        const winOwner: PlayerId = pPow > aPow ? 'player' : 'ai';
        for (const c of lane.cards[winOwner]) {
          applyPowerChange(state, c, 1);
        }
      }
    }
  }
}

/** Ability ids that have a concrete rule wired into the engine (vanilla excluded). */
export const ABILITY_BEHAVIOR_IDS: ReadonlySet<AbilityId> = new Set<AbilityId>([
  ...(Object.keys(ON_REVEAL_HANDLERS) as AbilityId[]),
  ...(Object.keys(ONGOING_POWER_HANDLERS) as AbilityId[]),
  ...(Object.keys(END_TURN_HANDLERS) as AbilityId[]),
  ...(Object.keys(ON_SACRIFICE_HANDLERS) as AbilityId[]),
  ...(Object.keys(MOVE_POWER_BONUS) as AbilityId[]),
  ...(Object.keys(LANE_AURA_BONUS) as AbilityId[]),
  ...GLOBAL_POWER_RULE_IDS,
]);
