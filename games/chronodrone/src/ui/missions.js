/* Flight School, the Chrono Map and the briefing card. */
import school from '../missions/data/school.js';
import jobs from '../missions/data/hangar.js';
import { WORLDS } from '../worlds/map.js';
import { emptySave, licences, rank, record, shards, starCount, unlocked } from '../missions/progress.js';
import { load, store } from '../../../_kit/storage.js';

const KEY = 'chronodrone.progress.v1';
const $ = id => document.getElementById(id);

const el = (tag, text, className) => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
};
export const stars = flags => [0, 1, 2].map(i => flags?.[i] ? '★' : '☆').join('');

export function createMissions({ i18n, onFly, onClose }) {
  const t = (key, vars) => i18n.t(`quest.${key}`, vars);
  const tr = value => value[i18n.getLang()] ?? value.en;
  const save = load(KEY, emptySave());
  let screen = null;       // 'school' | 'map'
  let chosen = null;

  const list = () => screen === 'school' ? school : jobs;
  const after = mission => [school, jobs].find(set => set.includes(mission))?.[[school, jobs].find(set => set.includes(mission)).indexOf(mission) + 1];

  function card(mission, number) {
    const open = unlocked(save, mission);
    const button = el('button', '', 'mission');
    button.type = 'button';
    button.dataset.mission = mission.id;
    button.disabled = !open;
    button.append(el('b', `${number}. ${tr(mission.title)}`),
      el('small', open ? `${i18n.t(`fly.modes.${mission.mode}`)} · ${stars(save.stars[mission.id])}` : `🔒 ${t('locked')}`));
    button.addEventListener('click', () => brief(mission));
    return button;
  }

  function render() {
    if (!screen) return;
    const owned = shards(save, jobs);
    $('list-title').textContent = t(screen);
    const earned = licences(save).map(id => t(`licence.${id}`)).join(', ') || t('none');
    $('list-sub').textContent = `${t('rank')} ${rank(save.fp)} · ${save.fp} FP · ${t('shards')} ${owned} · ${t('licences')}: ${earned}`;
    const body = [];
    if (screen === 'map') {
      const worlds = el('ol', '', 'worlds');
      for (const w of WORLDS) {
        const item = el('li', tr(w.name), w.built ? 'built' : '');
        if (!w.built) item.append(el('small', `◆ ${w.shards} · ${i18n.t('soon')}`));
        worlds.append(item);
      }
      body.push(worlds);
      if (!unlocked(save, jobs[0])) body.push(el('p', t('needLicence'), 'note'));
    }
    const grid = el('div', '', 'missions');
    grid.append(...list().map((m, i) => card(m, i + 1)));
    body.push(grid);
    $('list-body').replaceChildren(...body);
  }

  function brief(mission) {
    chosen = mission;
    $('brief-title').textContent = tr(mission.title);
    $('brief-text').textContent = tr(mission.brief);
    $('brief-meta').textContent = `${i18n.t(`fly.modes.${mission.mode}`)} · ★ ${t('finish')} · ★ ${t('under', { s: mission.par })} · ★ ${t('clean')} (${starCount(save, mission.id)}/3)`;
    $('brief').hidden = false;
    $('brief-go').focus();
  }

  function open(next) {
    screen = next;
    $('brief').hidden = true;
    $('list').hidden = false;
    render();
    $('list-body').querySelector('button:not(:disabled)')?.focus();
  }

  function close() {
    $('list').hidden = true;
    $('brief').hidden = true;
  }

  function fly(demo) {
    close();
    onFly(chosen, demo);
  }

  $('list-back').addEventListener('click', () => { close(); screen = null; onClose(); });
  $('brief-back').addEventListener('click', () => { $('brief').hidden = true; });
  $('brief-go').addEventListener('click', () => fly(false));
  $('brief-demo').addEventListener('click', () => fly(true));
  i18n.onChange(render);

  return {
    open,
    /* back from a flight, to the screen it was started from */
    back() { if (screen) open(screen); },
    /* stores a finished run; returns what the results card needs */
    finish(run) {
      const earned = record(save, run);
      store(KEY, save);
      const next = after(run.mission);
      return { earned, rank: rank(save.fp), next: next && unlocked(save, next) ? next : null };
    }
  };
}
