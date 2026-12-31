import { t } from '../i18n/index.ts';
import type { SimObjective } from '../sim/types.ts';

export function describeObjective(objective: SimObjective | undefined): string {
  const texts = t().objective;
  if (!objective || objective.kind === 'siege') return texts.siege;
  return texts[objective.kind].replace('{n}', String(objective.seconds));
}
