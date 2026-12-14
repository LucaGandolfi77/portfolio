import { NPCS } from '../data/town';
import type { NpcId } from '../data/types';

export const topics = ['cat', 'bread', 'train', 'bike', 'song'] as const;
export type Topic = (typeof topics)[number];
type News = { known: NpcId[]; told: NpcId[] };
export type Memories = { minute: number | null; news: Partial<Record<Topic, News>> };

export function readMemories(raw?: Memories): Memories {
  const minute = raw?.minute;
  const result: Memories = {
    minute: typeof minute === 'number' && Number.isSafeInteger(minute) && minute >= 0 ? minute : null,
    news: {}
  };
  for (const topic of topics) {
    const item = raw?.news?.[topic];
    if (!Array.isArray(item?.known)) continue;
    const known = NPCS.map((n) => n.id).filter((id) => item.known.includes(id));
    if (known.length)
      result.news[topic] = {
        known,
        told: known.filter((id) => Array.isArray(item.told) && item.told.includes(id))
      };
  }
  return result;
}
