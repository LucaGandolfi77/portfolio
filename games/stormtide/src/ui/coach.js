/* DOM helpers for the first-run coach card and the How to Play panel. */
import { HELP_TOPICS, COACH_IDS } from '../game/coach.js';

export function fillCoach(root, id, t, onNext, onSkip) {
  if (!root || !id) return hideCoach(root);
  root.hidden = false;
  root.dataset.tip = id;
  root.querySelector('#coach-step').textContent = t('coach.step', { n: COACH_IDS.indexOf(id) + 1, m: COACH_IDS.length });
  root.querySelector('#coach-title').textContent = t(`coach.${id}.title`);
  root.querySelector('#coach-text').textContent = t(`coach.${id}.text`);
  const next = root.querySelector('#coach-next');
  next.textContent = t(`coach.${id}.cta`);
  next.onclick = onNext;
  root.querySelector('#coach-skip').textContent = t('coach.skip');
  root.querySelector('#coach-skip').onclick = onSkip;
}

export function hideCoach(root) {
  if (!root) return;
  root.hidden = true;
  root.dataset.tip = '';
}

export function renderHelp(root, t) {
  if (!root) return;
  root.replaceChildren(...HELP_TOPICS.map(topic => {
    const sec = document.createElement('section');
    sec.className = 'help-topic';
    sec.dataset.topic = topic;
    const h = document.createElement('h3');
    h.textContent = t(`help.${topic}.title`);
    const p = document.createElement('p');
    p.textContent = t(`help.${topic}.text`);
    sec.append(h, p);
    return sec;
  }));
}
