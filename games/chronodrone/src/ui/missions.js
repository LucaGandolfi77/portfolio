/* Flight School, the Chrono Map and the briefing card. */
import school from '../missions/data/school.js';
import jobs from '../missions/data/hangar.js';
import eras from '../missions/data/eras.js';
import eras2 from '../missions/data/eras2.js';
import finale from '../missions/data/finale.js';
import arcade, { KINDS } from '../missions/data/arcade.js';
import { WORLDS } from '../worlds/map.js';
import { atlas } from '../missions/atlas.js';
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

export function createMissions({ i18n, onFly, onRoam, onClose }) {
  const t = (key, vars) => i18n.t(`quest.${key}`, vars);
  const tr = value => value[i18n.getLang()] ?? value.en;
  const save = load(KEY, emptySave());
  let screen = null;       // 'school' | 'map' | 'arcade'
  let chosen = null;
  let atlasOpen = false;

  let world = 'hangar';
  const all = [...jobs, ...eras, ...eras2, ...finale];
  const inWorld = id => all.filter(m => m.world === id);
  const list = () => screen === 'school' ? school : screen === 'arcade' ? arcade : inWorld(world);
  const owned = () => shards(save, all);
  const isOpen = mission => unlocked(save, mission, owned());
  const after = mission => {
    // shared tracks and the dated challenges are one-offs
    if (mission.custom || mission.id.startsWith('daily-')) return null;
    const set = mission.arcade ? arcade.filter(m => m.arcade === mission.arcade)
      : mission.id.startsWith('school') ? school : inWorld(mission.world);
    return set[set.indexOf(mission) + 1];
  };

  function card(mission, number) {
    const open = isOpen(mission);
    const button = el('button', '', 'mission');
    button.type = 'button';
    button.dataset.mission = mission.id;
    button.disabled = !open;
    button.append(el('b', `${number}. ${tr(mission.title)}`),
      el('small', open ? `${i18n.t(`fly.modes.${mission.mode}`)} · ${stars(save.stars[mission.id])}` : `🔒 ${owned() < (mission.shardsNeeded ?? 0) ? t('needShards', { n: mission.shardsNeeded }) : t('locked')}`));
    button.addEventListener('click', () => brief(mission));
    return button;
  }

  function render() {
    if (!screen) return;
    $('list-title').textContent = t(atlasOpen ? 'atlas' : screen);
    const earned = licences(save).map(id => t(`licence.${id}`)).join(', ') || t('none');
    $('list-sub').textContent = `${t('rank')} ${rank(save.fp)} · ${save.fp} FP · ${t('shards')} ${owned()} · ${t('licences')}: ${earned}`;
    const body = [];
    if (screen === 'map') {
      const toggle = el('button', t(atlasOpen ? 'map' : 'atlas'), 'roam');
      toggle.type = 'button';
      toggle.id = 'atlas';
      toggle.addEventListener('click', () => { atlasOpen = !atlasOpen; render(); });
      body.push(toggle);
    }
    if (screen === 'map' && atlasOpen) {
      const pages = el('ul', '', 'atlas');
      const mark = (got, key) => got === null ? '' : `${got ? '◆' : '◇'} ${t(key)}`;
      for (const page of atlas(save, all)) {
        const item = el('li', tr(page.name));
        item.append(el('small', [mark(page.landmark, 'landmark'), mark(page.encounter, 'encounter'), mark(page.boss, 'boss')].filter(Boolean).join('  ')));
        pages.append(item);
      }
      $('list-body').replaceChildren(...body, pages);
      return;
    }
    if (screen === 'map') {
      const worlds = el('ol', '', 'worlds');
      for (const w of WORLDS) {
        const item = el('li', '', w.built ? 'built' : '');
        if (w.built) {
          const tab = el('button', tr(w.name));
          tab.type = 'button';
          tab.dataset.world = w.id;
          tab.setAttribute('aria-pressed', String(w.id === world));
          if (w.shards > owned()) tab.append(el('small', `◆ ${w.shards}`));
          tab.addEventListener('click', () => { world = w.id; render(); });
          item.append(tab);
        } else item.append(el('span', tr(w.name)), el('small', `◆ ${w.shards} · ${i18n.t('soon')}`));
        worlds.append(item);
      }
      body.push(worlds);
      if (world === 'hangar' && !isOpen(jobs[0])) body.push(el('p', t('needLicence'), 'note'));
      if (world !== 'hangar' && owned() >= WORLDS.find(w => w.id === world).shards) {
        const roam = el('button', t('roam'), 'roam');
        roam.type = 'button';
        roam.id = 'roam';
        roam.addEventListener('click', () => { close(); onRoam(world); });
        body.push(roam);
      }
    }
    const grid = (set) => {
      const node = el('div', '', 'missions');
      node.append(...set.map((m, i) => card(m, i + 1)));
      return node;
    };
    if (screen === 'arcade') {
      if (!isOpen(arcade[0])) body.push(el('p', t('needArcade'), 'note'));
      for (const kind of KINDS) {
        body.push(el('h3', t(`kind.${kind}`), 'kind'), grid(arcade.filter(m => m.arcade === kind)));
      }
    } else body.push(grid(list()));
    $('list-body').replaceChildren(...body);
    // fifteen worlds do not fit: keep the chosen one in view
    $('list-body').querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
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
    atlasOpen = false;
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
      return { earned, rank: rank(save.fp), next: next && isOpen(next) ? next : null };
    }
  };
}
