import { jobShop, type ShopKind } from '../jobs/state';
import { QUEST_ORDER } from '../data/quests';
import type { GameState } from '../core/GameState';
export const furniture = {
  fern: { it: 'Ficus in terracotta', en: 'Potted fig tree', cost: 2 },
  lamp: { it: 'Lampada di lettura', en: 'Reading lamp', cost: 3 },
  chair: { it: 'Poltrona di velluto', en: 'Velvet armchair', cost: 5 },
  clock: { it: 'Pendola di noce', en: 'Walnut clock', cost: 4 },
  pennants: { it: 'Festone da sagra', en: 'Festival bunting', cost: 6 }
};
export type Piece = keyof typeof furniture;
export function credits(s: GameState) {
  const earned =
    4 +
    QUEST_ORDER.filter((id) => s.quests[id] === 'done').length * 3 +
    Math.floor(s.discovered.length / 4) +
    Object.values(s.life.mailbox).filter((v) => v === 'sent').length * 2;
  return Math.max(0, earned + s.campaign.done.length * 3 + s.campaign.encounters.length * 2 + s.campaign.weekly.length * 2 + s.life.jobs.earned - s.life.jobs.spent - s.life.home.owned.reduce((sum, k) => sum + furniture[k].cost, 0));
}

export function furnish(s: GameState, id: Piece) {
  const h = s.life.home;
  if (!h.owned.includes(id)) {
    if (credits(s) < furniture[id].cost) return false;
    h.owned.push(id);
  }
  h.displayed = h.displayed.includes(id) ? h.displayed.filter((k) => k !== id) : [...h.displayed, id];
  return true;
}

export function buyJobItem(s:GameState,kind:ShopKind,id:string):boolean {
  const item=(jobShop[kind] as Record<string,{cost:number}>)[id];
  const owned=s.life.jobs[kind] as string[];
  if(!item||owned.includes(id)||credits(s)<item.cost)return false;
  owned.push(id);s.life.jobs.spent+=item.cost;return true;
}
