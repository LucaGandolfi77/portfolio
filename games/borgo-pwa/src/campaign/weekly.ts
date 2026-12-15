import { calendar } from '../simulation/TimeSystem';
import type { CampaignProgress } from './campaign';
export function weeklyBroadcast(p:CampaignProgress, elapsed:number, offset:number) {
  if(p.ending!=='Piazza aperta')return null;
  const week=Math.floor(calendar(elapsed,offset).day/7);
  const items=[
    {place:'garibaldi',text:'Il mercato chiede una dedica per i suoi banchi.'},
    {place:'teatro',text:'Il teatro cerca un saluto per gli spettatori.'},
    {place:'stazione',text:'I pendolari vogliono un messaggio per il viaggio.'},
    {place:'scarlet',text:'Lo Scarlet raccoglie dediche per Filippo.'}
  ];
  return {...items[((week%items.length)+items.length)%items.length],week,done:p.weekly.includes(week)};
}
