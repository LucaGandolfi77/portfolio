import type { BattleLogEntry, PlayerId } from '../core/battle-types.ts';
import { CARD_MAP } from '../data/cards.ts';
import { LOCATION_MAP, type LocationRuleId } from '../data/locations.ts';
import { getLocale, t } from '../i18n/index.ts';

export function formatChronicleEntry(entry: BattleLogEntry, laneLocations?: (LocationRuleId | null)[]): string {
  const lang = getLocale();
  const vars = entry.vars ?? {};
  switch (entry.key) {
    case 'turnReveal': {
      const loc = LOCATION_MAP[vars.location as LocationRuleId];
      return t('chronicle.turnReveal', {
        turn: vars.turn as number,
        location: loc ? loc.name[lang] : String(vars.location ?? ''),
      });
    }
    case 'playerSurge':
      return t('chronicle.playerSurge', { stakes: vars.stakes as number });
    case 'rivalSurge':
      return t('chronicle.rivalSurge');
    case 'surgeAccepted':
      return t('chronicle.surgeAccepted', { stakes: vars.stakes as number });
    case 'cardReveal': {
      const card = CARD_MAP[vars.cardId as string];
      const locId = laneLocations?.[vars.lane as number] ?? null;
      return t('chronicle.cardReveal', {
        who: vars.owner === ('player' satisfies PlayerId) ? t('common.you') : t('common.rival'),
        card: card ? card.name[lang] : String(vars.cardId ?? ''),
        location: locId ? LOCATION_MAP[locId].name[lang] : t('battle.lane', { n: (vars.lane as number) + 1 }),
      });
    }
    case 'retreat':
      return t('chronicle.retreat', {
        who: vars.who === ('player' satisfies PlayerId) ? t('common.you') : t('common.rival'),
        seals: vars.seals as number,
      });
    case 'finished': {
      const winner = vars.winner as string;
      const result =
        winner === 'player'
          ? t('battle.victory')
          : winner === 'ai'
            ? t('battle.defeat')
            : t('battle.draw');
      return t('chronicle.finished', {
        result,
        playerLanes: vars.playerLanes as number,
        aiLanes: vars.aiLanes as number,
      });
    }
    default:
      return entry.key;
  }
}

export function renderChronicle(
  entries: BattleLogEntry[],
  compact = false,
  laneLocations?: (LocationRuleId | null)[]
): string {
  const ordered = entries.slice(-24);
  return `
    <details class="chronicle" ${compact ? '' : 'open'}>
      <summary>
        <span>${t('battle.chronicleTitle')}</span>
        <span class="chronicle-hint">${t('battle.chronicleHint')}</span>
      </summary>
      ${
        ordered.length === 0
          ? `<p class="chronicle-empty">${t('battle.chronicleEmpty')}</p>`
          : `<ol class="chronicle-list">
              ${ordered
                .map(
                  (entry) => `
                <li>
                  <span class="chronicle-turn">${t('battle.turn', { t: entry.turn })}</span>
                  <span>${formatChronicleEntry(entry, laneLocations)}</span>
                </li>`
                )
                .join('')}
            </ol>`
      }
    </details>
  `;
}
