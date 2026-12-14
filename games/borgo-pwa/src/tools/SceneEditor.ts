import { FIDENZA } from '../data/fidenza';
import { ZONES } from '../data/town';
import {
  additions,
  bundled,
  parsePack,
  validTime,
  inWorld,
  kinds,
  titleOf,
  type Pack,
  type Point,
  type Quest
} from '../content/catalog';
import type { Language } from '../data/types';
import { forecasts, type Weather } from '../simulation/WeatherSystem';
import { downloadJson } from '../ui/borgoTools';
import type { RenderSample } from '../rendering/QualityManager';
import './editor.css';

export type Preview = {
  pack: Pack;
  player: Point;
  time: string;
  season?: number;
  weather?: Weather;
  restart: boolean;
};
interface Options {
  preview: boolean;
  lang: Language;
  pack: Pack;
  player: Point;
  time: string;
  weather?: Weather;
  zones: Map<string, RenderSample>;
  free: (p: Point) => boolean;
}
export function readDraft(source: string, base: Pack) {
  if (source.length > 500000) throw Error('500 kB max');
  const data = JSON.parse(source);
  if (data && typeof data === 'object' && 'objectives' in data) {
    return parsePack({ ...base, quests: [...base.quests.filter((q) => q.id !== data.id), data] });
  }
  return parsePack(data);
}
export function blockedRoute(pack: Pack, free: Options['free']) {
  let samples = 0;
  const clear = (p: Point) =>
    free(p) && !pack.collisions.some((c) => Math.hypot(c.x - p.x, c.z - p.z) < c.radius + 0.35);
  for (const actor of pack.entities) {
    if (actor.kind !== 'npc' && actor.kind !== 'item') continue;
    if (!clear(actor)) return actor.id;
    let a: Point = actor;
    for (const b of actor.route ?? []) {
      const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.35);
      samples += steps;
      if (samples > 30000) throw Error('Route > 10 km');
      for (let j = 1; j <= steps; j++) {
        if (!clear({ x: a.x + ((b.x - a.x) * j) / steps, z: a.z + ((b.z - a.z) * j) / steps }))
          return actor.id;
      }
      a = b;
    }
  }
}

export function openEditor(opt: Options) {
  const t = (it: string, en: string) => (opt.lang === 'it' ? it : en);
  let pack = structuredClone(opt.pack);
  let cursor = { x: opt.player.x, z: opt.player.z },
    center = { ...cursor },
    scale = 4;
  const dialog = document.createElement('dialog');
  dialog.className = 'scene-editor borgo-tools';
  dialog.setAttribute('aria-label', t('Officina del borgo', 'Borgo workshop'));
  dialog.onkeydown = (e) => {
    e.stopPropagation();
    if (e.code === 'F4') {
      e.preventDefault();
      dialog.close();
    }
  };
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, parent: HTMLElement, txt = '') => {
    const v = document.createElement(tag);
    v.textContent = txt;
    parent.append(v);
    return v;
  };
  const button = (parent: HTMLElement, label: string, action: () => void) => {
    const b = el('button', parent, label);
    b.type = 'button';
    b.onclick = () => guard(action);
    return b;
  };
  const field = (parent: HTMLElement, label: string, value: string, type = 'text') => {
    const input = el('input', el('label', parent, label));
    input.type = type;
    input.value = value;
    return input;
  };
  const select = (parent: HTMLElement, label: string, entries: string[]) => {
    const control = el('select', el('label', parent, label));
    for (const entry of entries) el('option', control, entry).value = entry;
    return control;
  };
  let result: Preview | 'stop' | undefined;
  const head = el('header', dialog);
  el('h2', head, t('Officina del borgo', 'Borgo workshop'));
  const close = button(head, t('Chiudi bozza', 'Close draft'), () => dialog.close());
  const status = el(
    'output',
    dialog,
    t(
      'Anteprima temporanea · Esporta prima di ricaricare.',
      'Temporary preview · Export before reloading.'
    )
  );
  function guard(fn: () => void) {
    try {
      fn();
    } catch (e) {
      status.textContent = '⚠ ' + (e instanceof Error ? e.message : String(e));
    }
  }
  el(
    'p',
    dialog,
    t(
      'Clicca sulla mappa per puntare. Salva le modifiche con Crea / sposta qui o Salva missione. Esporta la bozza prima di chiudere.',
      'Click the map to aim. Apply changes with Create / move here or Save quest. Export the draft before closing.'
    )
  );
  const main = el('div', dialog);
  main.className = 'workshop-body';
  const left = el('section', main);
  const map = el('canvas', left);
  map.width = 680;
  map.height = 410;
  map.setAttribute('aria-label', t('Mappa modificabile', 'Editable map'));
  const coords = el('div', left);
  const x = field(coords, 'X', '0', 'number'),
    z = field(coords, 'Z', '0', 'number');
  const recenter = () => {
    center = { ...cursor };
    draw();
  };
  x.onchange = z.onchange = () => {
    cursor = { x: Number(x.value), z: Number(z.value) };
    recenter();
  };
  button(coords, '−', () => {
    scale = Math.max(0.2, scale / 2);
    recenter();
  });
  button(coords, '+', () => {
    scale = Math.min(32, scale * 2);
    recenter();
  });
  button(coords, t('Centra', 'Center'), recenter);
  button(coords, t('Qui', 'Here'), () => {
    cursor = { x: opt.player.x, z: opt.player.z };
    recenter();
  });
  const clock = el('div', left);
  const time = field(clock, t('Ora', 'Time'), opt.time, 'time');
  const weather = select(clock, t('Meteo', 'Weather'), ['auto', ...forecasts]);
  weather.value = opt.weather ?? 'auto';
  const seasons = select(
    clock,
    t('Stagione', 'Season'),
    opt.lang === 'it'
      ? ['Calendario', 'Primavera', 'Estate', 'Autunno', 'Inverno']
      : ['Calendar', 'Spring', 'Summer', 'Autumn', 'Winter']
  );
  const restart = field(
    clock,
    t('Riparti dalle missioni iniziali', 'Reset story progress'),
    '',
    'checkbox'
  );
  const controls = el('div', left);
  function apply() {
    const validated = readDraft(source.value, pack);
    if (!validTime(time.value)) throw Error('HH:MM');
    if (
      !inWorld(cursor) ||
      !opt.free(cursor) ||
      validated.collisions.some((c) => Math.hypot(c.x - cursor.x, c.z - cursor.z) < c.radius + 0.35)
    )
      throw Error(t('Scegli un punto libero sulla mappa.', 'Pick a clear location on the map.'));
    const blocked = blockedRoute(validated, opt.free);
    if (blocked)
      throw Error(t('Posizione o percorso bloccato · ', 'Position or route blocked · ') + blocked);
    result = {
      pack: validated,
      player: cursor,
      time: time.value,
      season: seasons.selectedIndex ? seasons.selectedIndex - 1 : undefined,
      weather: weather.value === 'auto' ? undefined : (weather.value as Weather),
      restart: restart.checked
    };
    dialog.close();
  }
  button(controls, t('Prova qui', 'Play here'), apply).className = 'primary';
  for (const [season, caption, hour] of [
    [3, t('Castagne', 'Chestnuts'), '17:00'],
    [4, t('Mercatino', 'Winter market'), '19:30']
  ] as const) {
    button(controls, caption, () => {
      cursor = { x: -300, z: 2 };
      seasons.selectedIndex = season;
      weather.value = season === 3 ? 'fog' : 'auto';
      time.value = hour;
      restart.checked = false;
      scale = 16;
      recenter();
      status.textContent = t('Piazza Duomo · Premi Prova qui.', 'Cathedral Square · Select Play here.');
    });
  }
  button(controls, t('Prepara le 18:42', 'Set up 18:42'), () => {
    cursor = { x: 230, z: -150 };
    seasons.selectedIndex = 0;
    time.value = '18:42';
    weather.value = 'fog';
    restart.checked = true;
    scale = 8;
    recenter();
    status.textContent = t('Stazione pronta · Premi Prova qui.', 'Station ready · Select Play here.');
  });
  if (opt.preview)
    button(controls, t('Fine prova', 'End preview'), () => {
      result = 'stop';
      dialog.close();
    });
  const side = el('section', main);
  const selection = select(side, t('Elemento', 'Selection'), []);
  const kind = select(side, t('Tipo', 'Type'), [...kinds, 'collision']);
  const id = field(side, 'ID', '');
  const name = field(side, t('Nome', 'Name'), '');
  const radius = field(side, t('Raggio (m)', 'Radius (m)'), '1', 'number');
  const dialogue = field(side, t('Dialogo', 'Dialogue'), '');
  const actions = el('div', side);
  const routes = el('div', side);
  const drawing = field(routes, t('Disegna il percorso NPC', 'Draw NPC path'), '', 'checkbox');
  const data = el('details', side);
  el('summary', data, t('Missioni e JSON', 'Quests and JSON'));
  const questList = select(data, t('Missione', 'Quest'), []);
  const questId = field(data, 'ID', 'nuova-storia');
  const questTitle = field(data, t('Titolo', 'Title'), t('Una voce in piazza', 'A voice in the square'));
  const origin = field(data, t('Luogo iniziale', 'Starting location'), 'duomo');
  const obj = field(
    data,
    t('Obiettivi in ordine', 'Ordered objectives'),
    'find:vecchio-biglietto, talk:capostazione, photograph:binario-2'
  );
  const prize = field(data, t('Premio', 'Reward'), 'ricordo');
  const unlock = field(data, t('Sblocco', 'Unlock'), '');
  const timed = field(
    data,
    t('Usa ora e meteo scelti', 'Use selected time and weather'),
    '',
    'checkbox'
  );
  const source = el('textarea', data);
  source.setAttribute('aria-label', 'JSON');
  source.spellcheck = false;
  el(
    'p',
    data,
    t(
      'Incolla un pacchetto completo o una singola missione. Valida prima di modificare la mappa.',
      'Paste a complete pack or one quest. Validate before editing the map.'
    )
  );
  const bar = el('div', side);
  const metrics = el('details', left);
  el('summary', metrics, t('Costo grafico per zona', 'Rendering cost by zone'));
  el(
    'p',
    metrics,
    t(
      'Ultimo fotogramma campionato ogni 2 s. I valori dipendono dalla visuale.',
      'Last frame sampled every 2 s. Values depend on camera direction.'
    )
  );
  const table = el('table', metrics);
  const header = el('tr', table);
  for (const key of [t('Zona', 'Zone'), 'FPS', 'Draw', '△', 'DPR']) el('th', header, key);
  const zones = new Map(ZONES.map((v) => [v.id, v.name[opt.lang]]));
  for (const key of opt.zones.keys()) if (!zones.has(key)) zones.set(key, key);
  for (const [key, label] of zones) {
    const row = el('tr', table),
      v = opt.zones.get(key);
    for (const entry of [
      label,
      ...(v ? [v.fps, v.calls, v.triangles, v.dpr.toFixed(2)] : ['—', '—', '—', '—'])
    ])
      el('td', row, String(entry));
  }
  const selected = () => [...pack.entities, ...pack.collisions].find((e) => e.id === selection.value);
  function draw() {
    x.value = String(+cursor.x.toFixed(2));
    z.value = String(+cursor.z.toFixed(2));
    const ctx = map.getContext('2d')!;
    ctx.fillStyle = '#efe6cd';
    ctx.fillRect(0, 0, 680, 410);
    const X = (n: number) => 340 + (n - center.x) * scale,
      Z = (n: number) => 205 + (n - center.z) * scale;
    function path(pts: number[], fill: boolean) {
      ctx.beginPath();
      for (let i = 0; i < pts.length; i += 2) ctx.lineTo(X(pts[i]), Z(pts[i + 1]));
      if (fill) ctx.fill();
      else ctx.stroke();
    }
    ctx.strokeStyle = '#fffbec';
    for (const r of FIDENZA.roads) {
      ctx.lineWidth = Math.max(1, r.w * scale);
      path(r.pts, false);
    }
    ctx.fillStyle = '#b8aa91';
    for (const b of FIDENZA.buildings) path(b.poly, true);
    function dot(p: Point, r: number, color: string) {
      ctx.beginPath();
      ctx.arc(X(p.x), Z(p.z), r, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    }
    for (const c of pack.collisions) dot(c, c.radius * scale, '#c73e3f88');
    for (const e of pack.entities) {
      if (e.route?.length) {
        ctx.strokeStyle = '#137563';
        ctx.lineWidth = 3;
        path(
          [e, ...e.route].flatMap((p) => [p.x, p.z]),
          false
        );
        for (const p of e.route) dot(p, 3, '#137563');
      }
      dot(e, 7, e.id === selection.value ? '#d5582c' : '#176459');
      ctx.fillStyle = '#2e2925';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(e.name, X(e.x) + 9, Z(e.z) - 8);
    }
    dot(opt.player, 5, '#4e56ae');
    ctx.strokeStyle = '#992d23';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(X(cursor.x), Z(cursor.z), 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#1f433e';
    ctx.fillRect(14, 390, scale * 10, 3);
    ctx.fillText('10 m', 14, 381);
  }
  let dirty = false;
  source.oninput = () => {
    dirty = true;
  };
  function clean() {
    if (dirty)
      throw Error(t('Valida il JSON prima di continuare.', 'Validate the JSON before continuing.'));
  }
  function refresh(sel = selection.value, quest = questList.value) {
    selection.replaceChildren();
    el('option', selection, t('Nuovo', 'New')).value = '';
    for (const e of [...pack.entities, ...pack.collisions]) el('option', selection, e.id).value = e.id;
    selection.value = sel;
    questList.replaceChildren();
    el('option', questList, t('Nuova', 'New')).value = '';
    for (const q of pack.quests) el('option', questList, titleOf(q, opt.lang)).value = q.id;
    questList.value = quest;
    source.value = JSON.stringify(pack, null, 2);
    dirty = false;
    draw();
    status.textContent =
      t('Elementi ', 'Entities ') +
      pack.entities.length +
      t(' · Collisioni ', ' · Collisions ') +
      pack.collisions.length +
      t(' · Missioni ', ' · Quests ') +
      pack.quests.length;
  }
  selection.onchange = () => {
    drawing.checked = false;
    const e = selected();
    id.value = e?.id ?? '';
    name.value = e && 'name' in e ? e.name : '';
    dialogue.value = e && 'kind' in e ? (e.dialogue ?? '') : '';
    if (e) {
      kind.value = 'kind' in e ? e.kind : 'collision';
      radius.value = 'radius' in e ? String(e.radius) : '1';
      cursor = { x: e.x, z: e.z };
      recenter();
    }
  };
  button(actions, t('Crea / sposta qui', 'Create / move here'), () => {
    clean();
    const next = structuredClone(pack),
      old = selected();
    if (old && old.id !== id.value)
      throw Error(t('Per un nuovo ID scegli Nuovo.', 'Select New to use another ID.'));
    if (old) {
      next.entities = next.entities.filter((e) => e.id !== old.id);
      next.collisions = next.collisions.filter((e) => e.id !== old.id);
    }
    if (kind.value === 'collision')
      next.collisions.push({ ...cursor, id: id.value, radius: Number(radius.value) });
    else
      next.entities.push({
        ...(old && 'kind' in old && old.kind === kind.value ? old : {}),
        ...cursor,
        id: id.value,
        kind: kind.value as (typeof kinds)[number],
        name: name.value || id.value,
        dialogue: dialogue.value || undefined
      });
    pack = parsePack(next);
    refresh(id.value);
  });
  button(actions, t('Elimina', 'Delete'), () => {
    clean();
    const key = selection.value;
    pack = parsePack({
      ...pack,
      entities: pack.entities.filter((e) => e.id !== key),
      collisions: pack.collisions.filter((e) => e.id !== key)
    });
    refresh('');
    id.value = '';
    name.value = '';
    dialogue.value = '';
  });
  function route() {
    clean();
    const e = selected();
    if (!e || !('kind' in e) || e.kind !== 'npc') throw Error(t('Seleziona un NPC.', 'Select an NPC.'));
    return (e.route ??= []);
  }
  button(routes, t('Annulla punto', 'Undo point'), () => {
    route().pop();
    refresh();
  });
  button(routes, t('Esporta percorso', 'Export route'), () => {
    const points = route(),
      e = selected()!;
    downloadJson({ version: 1, points: [{ x: e.x, z: e.z }, ...points] }, 'borgo-route.json');
  });
  map.onclick = (ev) =>
    guard(() => {
      const rect = map.getBoundingClientRect();
      cursor = {
        x: +(center.x + (((ev.clientX - rect.left) * 680) / rect.width - 340) / scale).toFixed(2),
        z: +(center.z + (((ev.clientY - rect.top) * 410) / rect.height - 205) / scale).toFixed(2)
      };
      draw();
      if (drawing.checked) {
        const points = route();
        if (!inWorld(cursor) || points.length >= 256) throw Error('Route · max 256');
        points.push({ ...cursor });
        refresh();
      }
    });
  questList.onchange = () => {
    const q = pack.quests.find((v) => v.id === questList.value);
    questId.value = q?.id ?? '';
    questTitle.value = q?.title ?? '';
    origin.value = q?.start.location ?? 'duomo';
    obj.value =
      q?.objectives
        .map((o) => o.type + ':' + (o.type === 'find' ? o.item : o.type === 'talk' ? o.npc : o.target))
        .join(', ') ?? '';
    prize.value = q?.rewards.item ?? '';
    unlock.value = q?.rewards.unlock ?? '';
    timed.checked = !!(q?.start.time || q?.start.weather);
    if (q?.start.time) time.value = q.start.time;
    weather.value = q?.start.weather ?? 'auto';
  };
  const saveQuest = button(data, t('Salva missione', 'Save quest'), () => {
    clean();
    const old = pack.quests.find((q) => q.id === questList.value);
    if (questId.value !== old?.id && pack.quests.some((q) => q.id === questId.value)) throw Error('ID');
    const q: Quest = {
      ...old,
      id: questId.value,
      title: questTitle.value,
      start: {
        location: origin.value,
        time: timed.checked ? time.value : undefined,
        weather: timed.checked && weather.value !== 'auto' ? (weather.value as Weather) : undefined
      },
      objectives: obj.value.split(',').map((step) => {
        const [type, target] = step
          .trim()
          .split(':')
          .map((word) => word.trim());
        if (type === 'find') return { type, item: target };
        if (type === 'talk') return { type, npc: target };
        if (type === 'photograph') return { type, target };
        throw Error('find:id, talk:id, photograph:id');
      }),
      rewards: { item: prize.value || undefined, unlock: unlock.value || undefined }
    };
    pack = parsePack({ ...pack, quests: [...pack.quests.filter((v) => v !== old), q] });
    refresh(selection.value, q.id);
  });
  source.before(saveQuest);
  button(data, t('Valida e carica JSON', 'Validate and load JSON'), () => {
    pack = readDraft(source.value, pack);
    refresh('', '');
    clearForms();
  });
  button(data, t('Esporta missione', 'Export quest'), () => {
    clean();
    const q = pack.quests.find((q) => q.id === questList.value);
    if (!q) throw Error(t('Seleziona una missione', 'Select a quest'));
    downloadJson(q, q.id + '.json');
  });
  button(bar, t('Esporta pacchetto', 'Export pack'), () =>
    downloadJson(readDraft(source.value, pack), 'borgo-pack.json')
  );
  button(bar, t('Esporta solo aggiunte', 'Export additions only'), () => {
    const extra = additions(bundled, readDraft(source.value, pack));
    if (![extra.entities, extra.collisions, extra.quests, extra.unlocks].some((list) => list.length))
      throw Error(t('Nessun nuovo ID da esportare.', 'No new IDs to export.'));
    downloadJson(extra, 'borgo-extra.json');
  });
  button(bar, t('Ripristina originali', 'Reset to bundled'), () => {
    pack = structuredClone(bundled);
    refresh('', '');
    clearForms();
  });
  function clearForms() {
    selection.dispatchEvent(new Event('change'));
    questList.dispatchEvent(new Event('change'));
  }
  refresh();
  return new Promise<Preview | 'stop' | undefined>((resolve) => {
    dialog.onclose = () => {
      dialog.remove();
      resolve(result);
    };
    document.body.append(dialog);
    dialog.showModal();
    close.focus();
  });
}
