import type { GameState } from '../core/GameState';
import { catalog, currentObjective, displayName, objectiveText } from '../gameplay/QuestSystem';
import { titleOf } from '../content/catalog';

export function renderAdventure(root: HTMLElement, s: GameState, track: () => void) {
  const pack = catalog(s),
    l = s.life,
    a = l.adventure,
    lang = s.settings.lang,
    it = lang === 'it';
  const panel = document.createElement('details');
  const label = document.createElement('summary');
  label.textContent = it ? 'Storie del borgo' : 'Town stories';
  panel.append(label);
  const line = (text: string) => {
    const p = document.createElement('p');
    p.textContent = text;
    panel.append(p);
  };
  for (const q of pack.quests) {
    const o = currentObjective(s, q);
    const heading = document.createElement('strong');
    heading.textContent = (a.completed.includes(q.id) ? '✓ ' : '') + titleOf(q, lang);
    panel.append(heading);
    if (o) {
      panel.open = true;
      line(a.steps[q.id] + 1 + '/' + q.objectives.length + ' · ' + objectiveText(s, o));
      if (o.type === 'photograph')
        line(
          it
            ? 'Usa Cartolina (C) entro 45 m. Inquadra il bersaglio e scatta.'
            : 'Open Postcard (C) within 45 m. Frame the target and shoot.'
        );
      const b = document.createElement('button');
      b.className = 'borgo-chip';
      const selected = l.tracked === 'story:' + q.id;
      b.textContent = selected ? (it ? 'Smetti di seguire' : 'Stop tracking') : it ? 'Segui' : 'Track';
      b.onclick = () => {
        l.tracked = selected ? null : `story:${q.id}`;
        l.task = null;
        track();
      };
      panel.append(b);
    } else if (!a.completed.includes(q.id)) {
      const w = q.start.weather;
      const weather = w && it ? { clear: 'sereno', fog: 'nebbia', rain: 'pioggia', snow: 'neve' }[w] : w;
      line([displayName(s, q.start.location), q.start.time, weather].filter(Boolean).join(' · '));
    }
  }
  if (a.items.length)
    line((it ? 'Oggetti · ' : 'Items · ') + a.items.map((id) => displayName(s, id)).join(', '));
  for (const id of a.unlocked) {
    const memory = pack.unlocks.find((m) => m.id === id);
    line(memory ? (!it && memory.textEn) || memory.text : displayName(s, id));
  }
  if (a.visited.length)
    line((it ? 'Luoghi · ' : 'Places · ') + a.visited.map((id) => displayName(s, id)).join(', '));
  root.append(panel);
}
