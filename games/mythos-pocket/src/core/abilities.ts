import { CARD_MAP } from '../data/cards.ts';
import type { BattleState, CardInstance, LaneState, PlayerId } from './battle-types.ts';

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

  if (card.def.abilityId === 'scarab_split_on_sac') {
    const otherLanes = [0, 1, 2].filter((l) => l !== card.lane);
    for (const targetLane of otherLanes) {
      if (state.lanes[targetLane].cards[card.owner].length < 4) {
        createTokenInstance(state, card.owner, targetLane, 'dua_scarab', 2, {
          en: 'Scarab', it: 'Scarabeo',
        });
        break;
      }
    }
  }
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

  // Trigger onMove abilities
  if (card.def.abilityId === 'skadi_move_plus2' || card.def.abilityId === 'nezha_move_plus2') {
    applyPowerChange(state, card, 2);
  } else if (card.def.abilityId === 'sif_move_plus3') {
    applyPowerChange(state, card, 3);
  }
  return true;
}

export function resolveCardOnReveal(state: BattleState, card: CardInstance): void {
  const lane = state.lanes[card.lane];
  const repeatCount = lane.revealed && lane.effectiveLocationId === 'well_of_mimir' ? 2 : 1;

  for (let rep = 0; rep < repeatCount; rep++) {
    triggerSingleOnReveal(state, card);
  }
}

function triggerSingleOnReveal(state: BattleState, card: CardInstance): void {
  const owner = card.owner;
  const enemy = otherPlayer(owner);
  const lane = state.lanes[card.lane];
  const alliesHere = lane.cards[owner];
  const enemiesHere = lane.cards[enemy];

  switch (card.def.abilityId) {
    case 'iris_buff_hand': {
      // Buff handled via bonus power on first card in hand represented by nextCardBuff
      state.players[owner].nextCardBuff += 1;
      break;
    }
    case 'medusa_debuff_lane': {
      for (const e of enemiesHere) {
        if (e.revealed) applyPowerChange(state, e, -1);
      }
      break;
    }
    case 'orpheus_plus1_all_friendly': {
      for (const a of alliesHere) {
        if (a.uid !== card.uid && a.revealed) applyPowerChange(state, a, 1);
      }
      break;
    }
    case 'apollo_energy_next': {
      state.players[owner].bonusEnergyNextTurn += 1;
      break;
    }
    case 'artemis_snipe_weakest': {
      const revealedEnemies = enemiesHere.filter((e) => e.revealed);
      if (revealedEnemies.length > 0) {
        revealedEnemies.sort((a, b) => getCardCurrentPower(state, a) - getCardCurrentPower(state, b));
        applyPowerChange(state, revealedEnemies[0], -2);
      }
      break;
    }
    case 'poseidon_push_enemy': {
      const revealedEnemies = enemiesHere.filter((e) => e.revealed);
      if (revealedEnemies.length > 0) {
        revealedEnemies.sort((a, b) => getCardCurrentPower(state, a) - getCardCurrentPower(state, b));
        const target = revealedEnemies[0];
        const candidateLanes = [0, 1, 2].filter((l) => l !== card.lane);
        for (const l of candidateLanes) {
          if (moveCardToLane(state, target, l)) break;
        }
      }
      break;
    }
    case 'hephaestus_forge_hand': {
      state.players[owner].nextCardBuff += 2;
      break;
    }
    case 'hades_gain_from_sac': {
      if (state.players[owner].sacrificedCount > 0 || state.players[enemy].sacrificedCount > 0) {
        applyPowerChange(state, card, 2);
      }
      break;
    }
    case 'zeus_bolt_other_lanes': {
      for (const lIdx of [0, 1, 2]) {
        if (lIdx === card.lane) continue;
        const oppCards = state.lanes[lIdx].cards[enemy].filter((e) => e.revealed);
        if (oppCards.length > 0) {
          oppCards.sort((a, b) => getCardCurrentPower(state, b) - getCardCurrentPower(state, a));
          applyPowerChange(state, oppCards[0], -2);
        }
      }
      break;
    }
    case 'huginn_draw1_if_t1': {
      if (state.turn <= 2) {
        drawCardFor(state, owner, 1);
      }
      break;
    }
    case 'valkyrie_buff_next': {
      state.players[owner].nextCardBuff += 2;
      break;
    }
    case 'ratatoskr_move_allies_right': {
      if (card.lane < 2) {
        const others = alliesHere.filter((a) => a.uid !== card.uid && a.revealed);
        if (others.length > 0) {
          others.sort((a, b) => getCardCurrentPower(state, a) - getCardCurrentPower(state, b));
          moveCardToLane(state, others[0], card.lane + 1);
        }
      }
      break;
    }
    case 'loki_copy_best_enemy': {
      const count = enemiesHere.filter((e) => e.revealed).length;
      if (count > 0) applyPowerChange(state, card, count);
      break;
    }
    case 'heimdall_shift_left': {
      for (const lIdx of [1, 2]) {
        const toMove = [...state.lanes[lIdx].cards[owner]].filter((c) => c.uid !== card.uid);
        for (const ally of toMove) {
          moveCardToLane(state, ally, lIdx - 1);
        }
      }
      break;
    }
    case 'thor_hammer_buff': {
      if (alliesHere.length < 4) {
        createTokenInstance(state, owner, card.lane, 'asg_ymir_spawn', 3, {
          en: 'Storm-Hammer', it: 'Martello della Tempesta',
        });
      }
      break;
    }
    case 'odin_retrigger_onreveal': {
      const allies = [...alliesHere].filter(
        (a) => a.uid !== card.uid && a.revealed && a.def.trigger === 'onReveal'
      );
      for (const ally of allies) {
        triggerSingleOnReveal(state, ally);
      }
      break;
    }
    case 'medjed_zap_1': {
      const rev = enemiesHere.filter((e) => e.revealed);
      if (rev.length > 0) {
        const target = state.rng.pick(rev);
        applyPowerChange(state, target, -1);
      }
      break;
    }
    case 'sekhmet_sac_weakest_for3': {
      const others = alliesHere.filter((a) => a.uid !== card.uid);
      if (others.length > 0) {
        others.sort((a, b) => getCardCurrentPower(state, a) - getCardCurrentPower(state, b));
        if (sacrificeCard(state, others[0])) {
          applyPowerChange(state, card, 3);
        }
      }
      break;
    }
    case 'thoth_draw1': {
      drawCardFor(state, owner, 1);
      break;
    }
    case 'isis_buff_adjacent': {
      for (const lIdx of [card.lane - 1, card.lane + 1]) {
        if (lIdx < 0 || lIdx > 2) continue;
        for (const a of state.lanes[lIdx].cards[owner]) {
          if (a.revealed) applyPowerChange(state, a, 1);
        }
      }
      break;
    }
    case 'horus_buff_all_duat': {
      for (const l of state.lanes) {
        for (const a of l.cards[owner]) {
          if (a.uid !== card.uid && a.def.pantheon === 'duat' && a.revealed) {
            applyPowerChange(state, a, 1);
          }
        }
      }
      break;
    }
    case 'osiris_revive_token': {
      if (state.players[owner].sacrificedCount > 0 && alliesHere.length < 4) {
        createTokenInstance(state, owner, card.lane, 'dua_sobek_cub', 3, {
          en: 'Shade', it: 'Ombra',
        });
      }
      break;
    }
    case 'set_sandstorm_enemies': {
      for (const lIdx of [card.lane - 1, card.lane + 1]) {
        if (lIdx < 0 || lIdx > 2) continue;
        for (const e of state.lanes[lIdx].cards[enemy]) {
          if (e.revealed) applyPowerChange(state, e, -1);
        }
      }
      break;
    }
    case 'rabbit_energy_if_crowded': {
      if (alliesHere.length >= 3) {
        state.players[owner].bonusEnergyNextTurn += 1;
      }
      break;
    }
    case 'change_buff_cost1': {
      for (const l of state.lanes) {
        for (const a of l.cards[owner]) {
          if (a.def.cost === 1 && a.revealed) applyPowerChange(state, a, 1);
        }
      }
      break;
    }
    case 'fox_summon_illusion': {
      if (alliesHere.length < 4) {
        createTokenInstance(state, owner, card.lane, 'jad_terracotta', 2, {
          en: 'Illusion', it: 'Illusione',
        });
      }
      break;
    }
    case 'guanyin_heal_allies': {
      for (const a of alliesHere) {
        if (a.uid !== card.uid && a.revealed) applyPowerChange(state, a, 1);
      }
      break;
    }
    case 'wukong_hair_clones': {
      for (const lIdx of [0, 1, 2]) {
        if (lIdx === card.lane) continue;
        if (state.lanes[lIdx].cards[owner].length < 4) {
          createTokenInstance(state, owner, lIdx, 'jad_terracotta', 3, {
            en: 'Hair-Clone', it: 'Clone di Capelli',
          });
        }
      }
      break;
    }
    case 'erlang_pierce_strongest': {
      const rev = enemiesHere.filter((e) => e.revealed);
      if (rev.length > 0) {
        rev.sort((a, b) => getCardCurrentPower(state, b) - getCardCurrentPower(state, a));
        applyPowerChange(state, rev[0], -2);
      }
      break;
    }
    case 'azure_dragon_buff_lane': {
      for (const a of alliesHere) {
        if (a.uid !== card.uid && a.revealed) applyPowerChange(state, a, 1);
      }
      break;
    }
    default:
      break;
  }
}

export function getCardCurrentPower(state: BattleState, card: CardInstance): number {
  if (!card.revealed) return 0;
  const lane = state.lanes[card.lane];
  const owner = card.owner;
  const enemy = otherPlayer(owner);
  const alliesHere = lane.cards[owner].filter((c) => c.revealed);
  const enemiesHere = lane.cards[enemy].filter((c) => c.revealed);

  let power = card.def.power + card.powerMod;

  // Card Ongoing abilities
  switch (card.def.abilityId) {
    case 'achilles_alone_plus2':
    case 'bastet_alone_plus2':
      if (alliesHere.length === 1) power += 2;
      break;
    case 'athena_plus1_per_ally':
      power += Math.max(0, alliesHere.length - 1);
      break;
    case 'ares_plus1_per_enemy':
      power += enemiesHere.length;
      break;
    case 'freya_plus1_moved':
      if (state.players[owner].movedCount > 0) power += 2;
      break;
    case 'tyr_immune_debuff': {
      const myRaw = alliesHere.reduce((s, c) => s + c.def.power + c.powerMod, 0);
      const oppRaw = enemiesHere.reduce((s, c) => s + c.def.power + c.powerMod, 0);
      if (myRaw <= oppRaw) power += 2;
      break;
    }
    case 'anubis_plus2_per_sac':
      power += (state.players.player.sacrificedCount + state.players.ai.sacrificedCount) * 2;
      break;
    case 'maat_plus2_if_even':
      if (alliesHere.length === enemiesHere.length) power += 2;
      break;
    case 'ninetail_plus1_unique_pantheon': {
      const unique = new Set(alliesHere.map((c) => c.def.pantheon));
      power += unique.size;
      break;
    }
    case 'amaterasu_plus2_if_3allies':
      if (alliesHere.length >= 3) power += 3;
      break;
    default:
      break;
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
      if (c.def.abilityId === 'baldur_radiance_lanes') total += 1;
      if (c.def.abilityId === 'ra_solar_barque') total += 2;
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

export function resolveEndOfTurnEffects(state: BattleState): void {
  // Card endTurn triggers
  for (const owner of ['player', 'ai'] as const) {
    for (let lIdx = 0; lIdx < 3; lIdx++) {
      const snapshot = [...state.lanes[lIdx].cards[owner]];
      for (const card of snapshot) {
        if (!card.revealed) continue;
        if (card.def.abilityId === 'hermes_move_right' && card.lane < 2) {
          moveCardToLane(state, card, card.lane + 1);
        } else if (card.def.abilityId === 'fenrir_grow_if_winning') {
          const myPow = getLanePower(state, card.lane, owner);
          const oppPow = getLanePower(state, card.lane, otherPlayer(owner));
          if (myPow > oppPow) applyPowerChange(state, card, 1);
        } else if (card.def.abilityId === 'carp_ascend_turn5' && state.turn === 5) {
          applyPowerChange(state, card, 3);
        }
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
