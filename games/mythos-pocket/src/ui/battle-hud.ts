import { planAiTurn } from '../core/ai.ts';
import {
  captureBattleSnapshot,
  diffBattleFeedback,
  type TurnFeedback,
} from '../core/battle-feedback.ts';
import {
  canStageCard,
  createBattleState,
  getCardCurrentPower,
  getLanePower,
  resolveTurn,
  respondToSurge,
  retreatMatch,
  stageCard,
  triggerSurge,
  unstageLastCard,
} from '../core/battle-state.ts';
import { generateDraftOffers, STARTER_DECK_IDS, validateDeck } from '../core/collection.ts';
import {
  ensureDailyMissions,
  missionDescription,
  missionTitle,
  recordMissionResult,
  type MissionRewardSummary,
} from '../core/missions.ts';
import { getDailyDateKey } from '../core/rng.ts';
import { AI_PERSONAS, type AiPersonaId } from '../data/campaign.ts';
import { CARD_MAP, type CardDef } from '../data/cards.ts';
import { LOCATION_MAP } from '../data/locations.ts';
import { PANTHEONS } from '../data/pantheons.ts';
import { getLocale, t } from '../i18n/index.ts';
import { nativeBridge } from '../platform/native-bridge.ts';
import { synthSfx } from '../audio/synth-sfx.ts';
import type { AppContext } from './app-context.ts';
import { renderChronicle } from './chronicle.ts';
import { keeperWhisper, keeperMomentForTab, keeperPanel, rivalLine } from './keeper.ts';

let selectedPersona: AiPersonaId = 'strategos';
let selectedHandCardId: string | null = null;
let draftState: { offers: CardDef[][]; picked: string[] } | null = null;
let rewardGrantedForMatch = false;
let lastMissionReward: MissionRewardSummary | null = null;
let lastTurnFeedback: TurnFeedback | null = null;

export function resetBattleRewardFlag(): void {
  rewardGrantedForMatch = false;
  lastMissionReward = null;
  lastTurnFeedback = null;
}

export function renderBattleScreen(container: HTMLElement, ctx: AppContext): void {
  const lang = getLocale();
  ctx.sanctum.setVisible(!ctx.match);

  // If Draft in progress
  if (draftState && !ctx.match) {
    container.className = 'screen-body';
    const round = draftState.picked.length;
    if (round < 12) {
      const triplet = draftState.offers[round];
      container.innerHTML = `
        <div class="panel">
          <div style="font-weight:800;color:var(--gold)">${t('battle.draftPick', { n: round + 1 })}</div>
        </div>
        ${triplet
          .map((c) => {
            const pal = PANTHEONS[c.pantheon];
            return `
              <button class="panel" data-pick="${c.id}" style="width:100%;text-align:left;cursor:pointer;border-color:${pal.accentHex}">
                <div style="display:flex;justify-content:space-between;font-weight:800;color:${pal.accentHex}">
                  <span>${c.name[lang]} · ${c.title[lang]}</span>
                  <span>${c.cost}⚡ / ${c.power}⚔</span>
                </div>
                <div style="font-size:0.78rem;color:var(--text);margin-top:4px">${c.abilityText[lang]}</div>
              </button>
            `;
          })
          .join('')}
      `;
      container.querySelectorAll<HTMLButtonElement>('[data-pick]').forEach((b) => {
        b.addEventListener('click', () => {
          draftState!.picked.push(b.dataset.pick!);
          renderBattleScreen(container, ctx);
        });
      });
      return;
    } else {
      const draftedDeck = [...draftState.picked];
      draftState = null;
      const aiDeck = [...STARTER_DECK_IDS];
      const state = createBattleState({ playerDeckIds: draftedDeck, aiDeckIds: aiDeck });
      ctx.startMatch({
        mode: 'draft',
        persona: 'strategos',
        draftWins: 0,
        draftLosses: 0,
        draftDeckIds: draftedDeck,
        playerDeckIds: draftedDeck,
        state,
      });
      return;
    }
  }

  // Hub view if no active match
  if (!ctx.match) {
    ctx.board3D.setVisible(false);
    container.className = 'screen-body';
    const activeDeck = ctx.profile.decks[ctx.profile.activeDeckIndex];
    const deckOk = validateDeck(activeDeck, ctx.profile.ownedCounts).valid;
    const playerDeckIds = deckOk ? activeDeck : STARTER_DECK_IDS;
    const today = getDailyDateKey();
    const dailyDone = ctx.profile.dailyCompletedDates.includes(today);
    const previousMissionDate = ctx.profile.dailyMissions?.date;
    const missionState = ensureDailyMissions(ctx.profile, today);
    if (previousMissionDate !== today) ctx.saveProfile();

    container.innerHTML = `
      <div class="panel">
        <div style="font-weight:800;font-size:1rem;color:var(--gold);margin-bottom:4px">${t('battle.title')}</div>
        <div style="font-size:0.75rem;color:var(--muted);margin-bottom:8px">${t('battle.selectAi')}</div>
        <div class="chip-row">
          ${(['acolyte', 'strategos', 'oracle'] as AiPersonaId[])
            .map(
              (pid) => `
            <button class="chip ${selectedPersona === pid ? 'active' : ''}" data-persona="${pid}">
              ${AI_PERSONAS[pid].name[lang]}
            </button>`
            )
            .join('')}
        </div>
        <p class="rival-whisper">“${rivalLine(selectedPersona, 'intro', selectedPersona.length)}”</p>
        <button class="btn btn-primary" id="startQuickBtn" style="width:100%">⚔️ ${t('battle.startDuel')}</button>
      </div>

      <div class="panel">
        <div style="font-weight:800;color:var(--jade);margin-bottom:4px">🎲 ${t('battle.draftArena')}</div>
        <div style="font-size:0.75rem;color:var(--muted);margin-bottom:8px">${t('battle.draftArenaDesc')}</div>
        <button class="btn btn-jade" id="startDraftBtn" style="width:100%">${t('battle.draftArena')}</button>
      </div>

      <div class="panel">
        <div style="font-weight:800;color:var(--mythic);margin-bottom:4px">🔮 ${t('battle.dailyOracle')}</div>
        <div style="font-size:0.75rem;color:var(--muted);margin-bottom:8px">${t('battle.dailySeed', { date: today })} ${dailyDone ? '· ✓' : ''}</div>
        <button class="btn" id="startDailyBtn" style="width:100%">${t('battle.dailyOracle')}</button>
      </div>

      <div class="panel" id="dailyMissions">
        <div style="font-weight:800;color:var(--cyan);margin-bottom:4px">📜 ${t('battle.dailyMissions')}</div>
        <div style="font-size:0.72rem;color:var(--muted);margin-bottom:6px">${t('battle.dailyMissionsHint')}</div>
        ${missionState.missions
          .map((m) => {
            const done = m.completed && m.claimed;
            const pct = Math.round((m.progress / m.target) * 100);
            return `
              <div class="mission-row ${done ? 'done' : ''}" data-mission="${m.id}" data-done="${done ? 'true' : 'false'}">
                <div class="mission-head">
                  <strong>${missionTitle(m, lang)}</strong>
                  <span class="mission-state">${done ? `✓ ${t('battle.missionComplete')}` : `${m.progress}/${m.target}`}</span>
                </div>
                <div class="mission-desc">${missionDescription(m, lang)}</div>
                <div class="mission-bar" aria-hidden="true"><span style="width:${pct}%"></span></div>
                <div class="mission-reward">${t('battle.missionReward', { dust: m.rewardDust })}</div>
              </div>`;
          })
          .join('')}
      </div>

      ${keeperPanel(keeperMomentForTab('battle', ctx))}
    `;

    container.querySelectorAll<HTMLButtonElement>('[data-persona]').forEach((b) => {
      b.addEventListener('click', () => {
        selectedPersona = b.dataset.persona as AiPersonaId;
        renderBattleScreen(container, ctx);
      });
    });

    container.querySelector('#startQuickBtn')?.addEventListener('click', () => {
      rewardGrantedForMatch = false;
      const state = createBattleState({
        playerDeckIds,
        aiDeckIds: STARTER_DECK_IDS,
      });
      ctx.startMatch({ mode: 'quick', persona: selectedPersona, state, playerDeckIds });
    });

    container.querySelector('#startDraftBtn')?.addEventListener('click', () => {
      rewardGrantedForMatch = false;
      draftState = { offers: generateDraftOffers(Date.now()), picked: [] };
      renderBattleScreen(container, ctx);
    });

    container.querySelector('#startDailyBtn')?.addEventListener('click', () => {
      rewardGrantedForMatch = false;
      const state = createBattleState({
        playerDeckIds,
        aiDeckIds: STARTER_DECK_IDS,
        seed: `daily_${today}`,
      });
      ctx.startMatch({
        mode: 'daily',
        persona: 'oracle',
        dailyDate: today,
        playerDeckIds,
        state,
      });
    });
    return;
  }

  // Active Battle HUD
  const match = ctx.match;
  const st = match.state;
  ctx.sceneManager.setMode('battle');
  ctx.board3D.setVisible(true);
  ctx.board3D.setLaneLocations(
    st.lanes.map((lane) => ({ locationId: lane.effectiveLocationId, revealed: lane.revealed }))
  );
  ctx.board3D.setSurgeLevel(st.stakes);
  container.className = 'screen-body';

  // Apply end-of-match rewards once
  if (st.phase === 'finished' && st.result && !rewardGrantedForMatch) {
    rewardGrantedForMatch = true;
    ctx.profile.seals = Math.max(0, ctx.profile.seals + st.result.sealsDelta);
    if (st.result.winner === 'player') {
      synthSfx.playVictory(true);
      nativeBridge.hapticImpact('success');
      if (match.mode === 'campaign' && match.stage) {
        if (!ctx.profile.clearedStages.includes(match.stage.id)) {
          ctx.profile.clearedStages.push(match.stage.id);
          ctx.profile.packsAvailable += 1;
        } else {
          ctx.profile.stardust += 35;
        }
      }
      if (match.mode === 'daily' && match.dailyDate) {
        if (!ctx.profile.dailyCompletedDates.includes(match.dailyDate)) {
          ctx.profile.dailyCompletedDates.push(match.dailyDate);
          ctx.profile.stardust += 50;
        }
      }
    } else {
      synthSfx.playVictory(false);
    }
    const matchDeckIds =
      match.playerDeckIds ??
      (match.mode === 'draft' && match.draftDeckIds
        ? match.draftDeckIds
        : ctx.profile.decks[ctx.profile.activeDeckIndex]);
    lastMissionReward = recordMissionResult(
      ctx.profile,
      {
        mode: match.mode,
        winner: st.result.winner,
        deckIds: matchDeckIds,
        surged: st.players.player.hasSurged,
      },
      getDailyDateKey()
    );
    ctx.saveProfile();
  }

  const spent = st.staged.player.reduce((s, p) => s + (CARD_MAP[p.cardId]?.cost ?? 0), 0);
  const availEnergy = st.players.player.energy - spent;
  const nextStakes = Math.min(8, st.stakes * 2);
  const anyAffordable = st.players.player.hand.some((card) => card.cost <= availEnergy);

  const feedback = lastTurnFeedback;
  const deltaByUid = new Map<string, number>();
  feedback?.cardDeltas.forEach((d) => deltaByUid.set(d.uid, d.delta));
  const triggerText = (trigger: string) => t(`glossary.triggers.${trigger}`);
  const fmtDelta = (n: number) => `${n > 0 ? '+' : ''}${n}`;
  const cardDeltaHtml = (uid: string) => {
    const d = deltaByUid.get(uid);
    if (d === undefined || d === 0) return '';
    return `<span class="card-delta ${d > 0 ? 'up' : 'down'}">${fmtDelta(d)}</span>`;
  };
  const announceFeedback = (fb: TurnFeedback) =>
    fb.lanes
      .map((lf) => {
        const bits: string[] = [];
        if (lf.playerDelta !== 0) bits.push(`${t('battle.yourSide')} ${fmtDelta(lf.playerDelta)}`);
        if (lf.aiDelta !== 0) bits.push(`${t('battle.rivalSide')} ${fmtDelta(lf.aiDelta)}`);
        for (const rev of lf.reveals) bits.push(`${rev.name[lang]} ${triggerText(rev.trigger)}`);
        return bits.length ? `${t('battle.lane', { n: lf.lane + 1 })}: ${bits.join(', ')}` : '';
      })
      .filter(Boolean)
      .join('; ');

  container.innerHTML = `
    <div class="panel" style="padding:8px 10px;margin-bottom:6px">
      <div style="display:flex;justify-content:space-between;align-items:center">
        <span style="font-weight:800;color:var(--gold)">${t('battle.turn', { t: st.turn })}</span>
        <span class="pill" style="background:rgba(29,78,216,0.35);border-color:var(--cyan)">⚡ ${availEnergy}/${st.players.player.energy}</span>
        <span class="pill" style="background:rgba(124,58,237,0.35);border-color:var(--mythic)">💎 ${st.stakes} ${st.stakes === 1 ? t('common.seal') : t('common.seals')}</span>
      </div>
    </div>

    ${st.players.player.hasSurged && st.phase === 'planning' ? keeperWhisper('playerSurge') : ''}

    ${
      st.phase === 'awaiting_surge_response'
        ? `
      <div class="panel" style="border-color:var(--mythic);text-align:center">
        <div style="font-weight:800;color:var(--mythic);margin-bottom:6px">${t('battle.surgeAccept')}</div>
        ${keeperWhisper('rivalSurge')}
        <div style="display:flex;gap:8px">
          <button class="btn btn-primary" id="acceptSurgeBtn" style="flex:1">✓ ${t('battle.acceptSurge')}</button>
          <button class="btn btn-danger" id="declineSurgeBtn" style="flex:1">${t('battle.retreat')}</button>
        </div>
      </div>`
        : ''
    }

    ${
      st.phase === 'finished' && st.result
        ? `
      <div class="panel" style="text-align:center;border-color:${st.result.winner === 'player' ? 'var(--success)' : 'var(--danger)'}">
        <div style="font-size:1.15rem;font-weight:800;color:${st.result.winner === 'player' ? 'var(--success)' : 'var(--danger)'}">
          ${
            st.result.retreatedBy
              ? t('battle.retreated')
              : st.result.winner === 'player'
              ? t('battle.victory')
              : st.result.winner === 'ai'
              ? t('battle.defeat')
              : t('battle.draw')
          }
        </div>
        <div style="font-size:0.82rem;margin:4px 0">
          ${st.result.playerLanesWon} - ${st.result.aiLanesWon} ·
          ${
            st.result.sealsDelta >= 0
              ? t('battle.sealsWon', { n: st.result.sealsDelta })
              : t('battle.sealsLost', { n: Math.abs(st.result.sealsDelta) })
          }
        </div>
        ${
          lastMissionReward && lastMissionReward.dust > 0
            ? `<div class="mission-result" data-mission-reward="${lastMissionReward.dust}">📜 ${t('battle.missionsClaimed', { n: lastMissionReward.completedIds.length, dust: lastMissionReward.dust })}</div>`
            : ''
        }
        <div style="display:flex;gap:8px;margin-top:8px">
          <button class="btn btn-primary" id="backHubBtn" style="flex:1">${t('battle.backToHub')}</button>
        </div>
        ${keeperWhisper(st.result.winner === 'player' ? 'victory' : 'defeat', st.result.playerLanesWon)}
        <p class="rival-whisper">“${rivalLine(
          match.persona,
          st.result.winner === 'player' ? 'playerWin' : 'playerLoss',
          st.result.playerLanesWon + st.result.aiLanesWon
        )}”</p>
      </div>`
        : ''
    }

    <div class="panel chronicle-panel">${renderChronicle(st.log, st.phase !== 'finished', st.lanes.map((lane) => lane.effectiveLocationId))}</div>

    <div class="battle-lanes" data-last-turn-feedback="${feedback ? feedback.turn : ''}">
      ${st.lanes
        .map((lane, lIdx) => {
          const loc = LOCATION_MAP[lane.effectiveLocationId];
          const pPow = getLanePower(st, lIdx, 'player');
          const aPow = getLanePower(st, lIdx, 'ai');
          const stagedHere = st.staged.player.filter((s) => s.lane === lIdx);
          const canDrop =
            selectedHandCardId !== null &&
            canStageCard(st, 'player', selectedHandCardId, lIdx).ok;
          const laneFb = feedback?.lanes[lIdx];
          const hasLaneFx =
            !!laneFb &&
            (laneFb.playerDelta !== 0 || laneFb.aiDelta !== 0 || laneFb.reveals.length > 0);

          return `
            <div class="lane-col ${canDrop ? 'selectable' : ''}" data-lane="${lIdx}">
              ${
                hasLaneFx && laneFb
                  ? `<div class="lane-fx" data-lane-feedback="${lIdx}">
                      ${
                        laneFb.playerDelta !== 0
                          ? `<span class="power-delta ${laneFb.playerDelta > 0 ? 'up' : 'down'}">${t('battle.yourSide')} ${fmtDelta(laneFb.playerDelta)}</span>`
                          : ''
                      }
                      ${
                        laneFb.aiDelta !== 0
                          ? `<span class="power-delta ${laneFb.aiDelta > 0 ? 'bad' : 'up'}">${t('battle.rivalSide')} ${fmtDelta(laneFb.aiDelta)}</span>`
                          : ''
                      }
                      ${laneFb.reveals
                        .map(
                          (rev) =>
                            `<span class="trigger-chip ${rev.owner}">${triggerText(rev.trigger)} · ${rev.name[lang]}</span>`
                        )
                        .join('')}
                    </div>`
                  : ''
              }
              <div class="lane-slots">
                ${lane.cards.ai
                  .map(
                    (c) => `
                  <div class="mini-card">
                    <span>${(c.displayName?.[lang] ?? c.def.name[lang]).slice(0, 14)}</span>
                    <span style="color:var(--gold)">${getCardCurrentPower(st, c)}⚔${cardDeltaHtml(c.uid)}</span>
                  </div>`
                  )
                  .join('')}
              </div>

              <div class="lane-power-bar">
                <span style="color:${aPow > pPow ? '#f87171' : 'var(--muted)'}">${aPow}</span>
                <span style="color:${pPow > aPow ? 'var(--success)' : 'var(--muted)'}">${pPow}</span>
              </div>

              <div class="lane-header" style="border:1px solid ${lane.revealed ? loc.accentHex : '#334155'}">
                <div style="font-weight:800;color:${lane.revealed ? loc.accentHex : 'var(--muted)'}">
                  ${lane.revealed ? loc.name[lang] : t('battle.unrevealed', { t: lIdx + 1 })}
                </div>
                <div style="font-size:0.58rem;color:var(--muted)">
                  ${lane.revealed ? loc.description[lang] : ''}
                </div>
                ${lane.revealed ? `<div class="lane-flavor">${loc.flavor[lang]}</div>` : ''}
              </div>

              <div class="lane-slots">
                ${lane.cards.player
                  .map(
                    (c) => `
                  <div class="mini-card">
                    <span>${(c.displayName?.[lang] ?? c.def.name[lang]).slice(0, 14)}</span>
                    <span style="color:var(--success)">${getCardCurrentPower(st, c)}⚔${cardDeltaHtml(c.uid)}</span>
                  </div>`
                  )
                  .join('')}
                ${stagedHere
                  .map((s) => {
                    const def = CARD_MAP[s.cardId];
                    return `
                    <div class="mini-card staged">
                      <span>${def.name[lang].slice(0, 8)}</span>
                      <span style="color:var(--gold)">${def.power}⚔</span>
                    </div>`;
                  })
                  .join('')}
              </div>
            </div>
          `;
        })
        .join('')}
    </div>

    ${
      feedback
        ? `<div class="sr-only" id="battleAnnouncer" role="status" aria-live="polite">${t('battle.feedbackTurn', { turn: feedback.turn })} ${announceFeedback(feedback)}</div>`
        : ''
    }

    ${
      st.phase === 'planning'
        ? `
      ${!anyAffordable && st.players.player.hand.length > 0 ? `<div class="battle-hint">${t('battle.noAffordable')}</div>` : ''}
      <div class="hand-strip">
        ${st.players.player.hand
          .map((card) => {
            const isStaged = st.staged.player.some((s) => s.cardId === card.id);
            if (isStaged) return '';
            const affordable = card.cost <= availEnergy;
            return `
              <button class="hand-card ${selectedHandCardId === card.id ? 'selected' : ''}" data-hand="${card.id}" style="${affordable ? '' : 'opacity:0.45'}">
                <div style="display:flex;justify-content:space-between;font-weight:800">
                  <span style="color:var(--cyan)">${card.cost}⚡</span>
                  <span style="color:var(--gold)">${card.power}⚔</span>
                </div>
                <div style="font-weight:700;margin:2px 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${card.name[lang]}</div>
                <div style="font-size:0.58rem;color:var(--muted);line-height:1.15">${card.abilityText[lang].slice(0, 38)}</div>
              </button>
            `;
          })
          .join('')}
      </div>

      <div style="display:flex;gap:6px;margin-top:4px">
        <button class="btn btn-danger" id="retreatBtn" style="padding:8px 10px">${t('battle.retreat')}</button>
        <button class="btn" id="undoBtn" ${st.staged.player.length === 0 ? 'disabled' : ''}>↩ ${t('battle.undo')}</button>
        <button class="btn btn-cyan" id="surgeBtn" ${st.players.player.hasSurged || st.stakes >= 8 ? 'disabled' : ''}>
          ${st.stakes >= 8 ? t('battle.surgeMax', { n: 8 }) : t('battle.surge', { n: st.stakes, next: nextStakes })}
        </button>
        <button class="btn btn-primary" id="endTurnBtn" style="flex:1">${t('battle.endTurn')}</button>
      </div>`
        : ''
    }
  `;

  container.querySelectorAll<HTMLButtonElement>('[data-hand]').forEach((b) => {
    b.addEventListener('click', () => {
      selectedHandCardId = selectedHandCardId === b.dataset.hand ? null : b.dataset.hand!;
      renderBattleScreen(container, ctx);
    });
  });

  container.querySelectorAll<HTMLElement>('[data-lane]').forEach((col) => {
    col.addEventListener('click', () => {
      if (!selectedHandCardId) return;
      const laneIdx = Number(col.dataset.lane);
      if (stageCard(st, 'player', selectedHandCardId, laneIdx)) {
        synthSfx.playCardSlam();
        nativeBridge.hapticImpact('light');
        selectedHandCardId = null;
        renderBattleScreen(container, ctx);
      }
    });
  });

  container.querySelector('#undoBtn')?.addEventListener('click', () => {
    unstageLastCard(st, 'player');
    renderBattleScreen(container, ctx);
  });

  container.querySelector('#surgeBtn')?.addEventListener('click', () => {
    if (triggerSurge(st, 'player')) {
      synthSfx.playSurgeOrb();
      nativeBridge.hapticImpact('heavy');
      renderBattleScreen(container, ctx);
    }
  });

  container.querySelector('#retreatBtn')?.addEventListener('click', () => {
    retreatMatch(st, 'player');
    renderBattleScreen(container, ctx);
  });

  container.querySelector('#acceptSurgeBtn')?.addEventListener('click', () => {
    respondToSurge(st, true);
    renderBattleScreen(container, ctx);
  });

  container.querySelector('#declineSurgeBtn')?.addEventListener('click', () => {
    respondToSurge(st, false);
    renderBattleScreen(container, ctx);
  });

  container.querySelector('#endTurnBtn')?.addEventListener('click', () => {
    selectedHandCardId = null;
    lastTurnFeedback = null;
    const before = captureBattleSnapshot(st);
    planAiTurn(st, match.persona);
    if (st.phase === 'planning') {
      resolveTurn(st);
      const feedback = diffBattleFeedback(before, st);
      lastTurnFeedback = feedback;
      for (const lane of feedback.lanes) {
        if (lane.playerDelta !== 0 || lane.aiDelta !== 0 || lane.reveals.length > 0) {
          ctx.board3D.pulseLane(lane.lane, lane.aiDelta > lane.playerDelta ? 'ai' : 'player');
        }
      }
    }
    renderBattleScreen(container, ctx);
  });

  container.querySelector('#backHubBtn')?.addEventListener('click', () => {
    ctx.match = null;
    lastTurnFeedback = null;
    ctx.board3D.setVisible(false);
    ctx.sanctum.setVisible(true);
    ctx.sceneManager.setMode('packs');
    renderBattleScreen(container, ctx);
  });
}
