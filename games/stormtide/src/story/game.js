/* Runs the story on screen: films, dialogue, objectives, map, shop and the loop. */
import { createStory, step, finishTalk, talkTo, nearNpc, objective, stepOf, snapshotProgress, newProgress, sideReady, STEP } from './sim.js';
import { createStoryView } from './view.js';
import { createHeroHud } from '../ui/herohud.js';
import { FILMS, CHAPTERS, SIDE } from './data.js';
import { crewById } from '../data/crew.js';
import TEXT from './text.js';

const SHOT_TIME = 6.5;
const lerp = (a, b, k) => a + (b - a) * k;

export function createStoryGame({ $, t, lang, input, quality, settings, sound, music, abilityIcon, onSave, onEnd }) {
  const view = createStoryView($('story-view'), $('fxc'), quality);
  const hud = createHeroHud({ $, t, input, abilityIcon, sound });
  const words = () => TEXT[lang()] || TEXT.en;
  let m = null, acc = 0, bannerT = 0, saveT = 0, auto = false;
  let film = null, dialog = null, queue = [], goalKey = '', npc = null;
  const game = { shopping: false, mapOpen: false };
  const name = who => words().npcs[who] || who;
  const names = { npc: n => name(n.crew || n.id), region: id => words().regions[id] };
  const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k]);

  function banner(text, seconds = 2.6) {
    queue.push({ text, seconds });
  }

  /* ---------- films ---------- */
  function startFilm(id) {
    if (film) { film.next.push(id); return; }
    film = { id, i: 0, t: 0, next: [] };
    input.reset();
    $('film').hidden = false;
    $('hud').hidden = $('zone').hidden = true;
    caption();
  }
  function caption() {
    $('caption').textContent = words().films[film.id][film.i];
    $('film').dataset.mood = FILMS[film.id][film.i].mood;
  }
  function nextShot() {
    if (!film) return;
    film.i++; film.t = 0;
    if (film.i < FILMS[film.id].length) caption();
    else endFilm();
  }
  function endFilm() {
    const next = film.next;
    film = null;
    if (next.length) { startFilm(next[0]); film.next = next.slice(1); return; }
    $('film').hidden = true;
    $('hud').hidden = $('zone').hidden = false;
    input.reset();
    if (m.progress.film) { m.progress.film = ''; persist(); }
    if (m.progress.done) onEnd();
    else banner(`${fill(words().chapter, { n: m.progress.chapter })} · ${words().chapters[m.progress.chapter - 1]}`, 3);
  }
  const filmShot = () => {
    const s = FILMS[film.id][film.i], k = Math.min(1, film.t / SHOT_TIME), e = k * k * (3 - 2 * k);
    return { x: lerp(s.from[0], s.to[0], e), y: lerp(s.from[1], s.to[1], e), zoom: lerp(s.from[2], s.to[2], e), cast: s.cast, rain: s.mood === 'storm' };
  };

  /* ---------- dialogue ---------- */
  function openTalk(who) {
    const talk = talkTo(m, who), w = words(), speaker = who.crew || who.id;
    let lines;
    if (talk.kind === 'main') lines = w.talks[who.id];
    else if (talk.kind === 'ask' || talk.kind === 'remind') lines = [[speaker, w.quests[talk.quest].ask]];
    else if (talk.kind === 'thanks') lines = [[speaker, w.quests[talk.quest].thanks]];
    else lines = [[speaker, w.after[Math.floor(m.t) % w.after.length]]];
    dialog = { talk, lines, i: 0 };
    input.reset();
    $('dialog').hidden = false;
    line();
    $('dialog-next').focus({ preventScroll: true });
  }
  function line() {
    const [who, text] = dialog.lines[dialog.i];
    const crew = who === 'marla' || m.heroes.some(h => h.crew === who) || ['kenji', 'pip', 'bruno', 'ines', 'otto', 'sable'].includes(who);
    $('dialog-who').textContent = `${crew ? `${crewById(who).icon} ` : ''}${name(who)}`;
    $('dialog-text').textContent = text;
  }
  function nextLine() {
    if (!dialog) return;
    sound('gem');
    dialog.i++;
    if (dialog.i < dialog.lines.length) { line(); return; }
    const { talk } = dialog;
    dialog = null;
    $('dialog').hidden = true;
    finishTalk(m, talk);
    input.reset();
    drain();
  }

  /* ---------- what the simulation reports ---------- */
  function drain() {
    const w = words();
    for (const e of m.events) {
      if (e.type === 'film') startFilm(e.id);
      else if (e.type === 'join') banner(fill(w.joined, { name: name(e.who) }));
      else if (e.type === 'left') banner(fill(w.left, { name: name(e.who) }));
      else if (e.type === 'chapter') { banner(w.chapterDone); sound('win'); }
      else if (e.type === 'open') banner(fill(w.opened, { name: w.regions[e.region] }));
      else if (e.type === 'quest') banner(fill(w.questNew, { name: w.quests[e.id].name }));
      else if (e.type === 'questDone') { banner(fill(w.questDone, { name: w.quests[e.id].name })); sound('levelup'); }
      else if (e.type === 'fallen') banner(w.fallen, 3);
      else if (e.type === 'pickup') sound('gem');
      else if (e.type === 'save') persist();
      else if (e.type === 'done') { persist(); sound('win'); }
    }
    m.events.length = 0;
  }
  function persist() {
    const p = snapshotProgress(m);
    if (film) p.film = film.id;
    onSave(p);
  }

  game.start = ({ progress, demo }) => {
    auto = demo;
    const fresh = !progress;
    m = createStory({ progress: progress ? structuredClone(progress) : newProgress(), seed: (Math.random() * 2 ** 31) | 0 });
    view.setShake(settings().shake);
    view.setStory(m);
    acc = bannerT = saveT = 0;
    queue = []; film = dialog = null; goalKey = '';
    game.shopping = game.mapOpen = false;
    for (const id of ['film', 'dialog', 'shop', 'storymap']) $(id).hidden = true;
    $('banner').hidden = true;
    hud.build(m.player, crewById('marla'));
    game.resize();
    update();
    if (demo) return;
    if (fresh) { m.progress.film = 'intro'; persist(); startFilm('intro'); }
    else if (m.progress.film && FILMS[m.progress.film]) startFilm(m.progress.film);
    else banner(`${fill(words().chapter, { n: m.progress.chapter })} · ${words().chapters[m.progress.chapter - 1]}`, 3);
  };

  game.resize = () => view.resize(innerWidth, innerHeight);
  game.setPixelRatio = r => { view.setPixelRatio(r); game.resize(); };

  function update() {
    const p = m.progress, w = words(), me = m.player;
    hud.update(me);
    $('timer').textContent = p.done ? '★' : `${p.chapter}/${CHAPTERS.length}`;
    $('timer').classList.remove('boss');
    $('kills').textContent = `☠ ${m.kills[0]}`;
    $('gold').textContent = `🪙 ${Math.floor(me.gold)}`;
    const s = stepOf(p);
    let goal = w.done;
    if (s) {
      goal = w.steps[p.chapter - 1][p.step];
      if (s.type === 'kill') goal += ` (${p.count}/${s.n})`;
      if (s.type === 'gather') goal += ` (${p.got.length}/${s.points.length})`;
    }
    const side = SIDE.filter(q => p.side[q.id] && !p.side[q.id].done).map(q => {
      const state = p.side[q.id], have = q.type === 'gather' ? state.got.length : state.n, need = q.type === 'gather' ? q.points.length : q.n;
      return sideReady(p, q) ? `✓ ${w.quests[q.id].name}` : `${w.quests[q.id].name} ${have}/${need}`;
    });
    const key = `${goal}|${side.join()}`;
    if (key !== goalKey) {
      goalKey = key;
      const b = document.createElement('b');
      b.textContent = goal;
      $('goal').replaceChildren(b, ...side.slice(0, 3).map(x => {
        const small = document.createElement('small');
        small.textContent = x;
        return small;
      }));
    }
    npc = nearNpc(m);
    $('talkbtn').hidden = !npc || !!dialog;
    if (npc) $('talkbtn').textContent = `${w.talk} · ${names.npc(npc)}`;
    const boss = m.boss && !m.boss.dead ? m.boss : null;
    $('bossbar').hidden = !boss;
    if (boss) {
      $('boss-name').textContent = t(`bosses.${boss.type}`);
      $('bossbar').lastElementChild.firstElementChild.style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
    }
  }

  function openMap(on) {
    if (!m || film || dialog) return;
    game.mapOpen = on;
    $('storymap').hidden = !on;
    input.reset();
    if (!on) return;
    const w = words(), p = m.progress;
    view.drawMap($('map-canvas'), m, names);
    $('map-title').textContent = p.done ? w.done : `${fill(w.chapter, { n: p.chapter })} · ${w.chapters[p.chapter - 1]}`;
    $('map-info').textContent = fill(w.memories, { n: m.player.level, g: Math.floor(m.player.gold) });
    $('map-quests').replaceChildren(...SIDE.filter(q => p.side[q.id]).map(q => {
      const li = document.createElement('li');
      li.textContent = `${p.side[q.id].done ? '✅' : '▫️'} ${w.quests[q.id].name} — ${names.npc({ id: q.npc })}`;
      return li;
    }));
    $('map-close').focus({ preventScroll: true });
  }
  game.openMap = openMap;
  game.openShop = on => {
    if (!m || film || dialog) return;
    game.shopping = on;
    $('shop').hidden = !on;
    input.reset();
    if (on) { hud.resetShop(); hud.renderShop(m, m.player, persist); $('shop-close').focus(); }
    else persist();
  };
  game.talk = () => { if (npc && !film && !dialog && !game.shopping && !game.mapOpen) openTalk(npc); };
  game.nextLine = nextLine;
  game.nextShot = nextShot;
  game.skip = () => { if (film) { film.next.length = 0; endFilm(); } };
  /* keys the story owns; true when handled */
  game.key = code => {
    if (film) { if (code === 'Escape') game.skip(); else if (code === 'Space' || code === 'Enter') nextShot(); return true; }
    if (dialog) { if (code === 'Space' || code === 'KeyT') nextLine(); return true; }
    if (code === 'KeyM' || (game.mapOpen && code === 'Escape')) { openMap(!game.mapOpen); return true; }
    if (code === 'KeyB' || (game.shopping && code === 'Escape')) { game.openShop(!game.shopping); return true; }
    if (code === 'KeyT') { game.talk(); return true; }
    return false;
  };

  game.frame = (dt, time, playing) => {
    if (!m) return;
    if (playing && film) {
      film.t += dt;
      view.render(m, dt, time, filmShot());
      view.clear();
      music('fogbone', false);
      if (film.t >= SHOT_TIME + 1.5) nextShot();
      return;
    }
    const live = playing && !dialog && !game.shopping && !game.mapOpen;
    if (live) {
      acc += dt;
      let n = 0;
      while (acc >= STEP && n < 6) {
        const inp = auto ? { x: 0, y: 0 } : input.read();
        step(m, { x: inp.x, y: inp.y, cast: (inp.cast || 0) | (inp.ult ? 8 : 0) });
        acc -= STEP; n++;
        if (m.events.length) { acc = 0; break; }
      }
      if (acc > STEP) acc = 0;
      saveT += dt;
      if (saveT > 5) { saveT = 0; persist(); }
      music(({ harbour: 'shoals', coast: 'shoals', marsh: 'fogbone', ember: 'ember', frost: 'frostmast', fortress: 'fortress' })[regionName()] || 'shoals', !!m.boss);
    }
    view.read(m, sound, settings().numbers);
    view.render(m, live ? dt : 0, time, null);
    if (!playing) return;
    drain();
    if (film) return;
    const size = Math.round(Math.min(140, Math.max(88, Math.min(innerWidth, innerHeight) * 0.26)));
    view.draw(m, live ? dt : 0, { map: { x: 8, y: 56, size }, names });
    update();
    if (live) {
      if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) $('banner').hidden = true; }
      else if (queue.length) { const b = queue.shift(); $('banner').textContent = b.text; $('banner').hidden = false; bannerT = b.seconds; }
    }
  };
  const regionName = () => {
    const x = m.player.x, y = m.player.y;
    if (y >= 0) return x < -35 ? 'harbour' : x < 35 ? 'coast' : 'marsh';
    return x < -35 ? 'fortress' : x < 35 ? 'frost' : 'ember';
  };

  game.stop = () => {
    if (!m) return;
    persist();
    m = null;
    film = dialog = null;
    game.shopping = game.mapOpen = false;
    for (const id of ['film', 'dialog', 'shop', 'storymap']) $(id).hidden = true;
    $('talkbtn').hidden = $('bossbar').hidden = true;
    view.clear();
  };
  game.objective = () => (m ? objective(m) : null);
  Object.defineProperty(game, 'state', { get: () => m });
  Object.defineProperty(game, 'film', { get: () => film && { id: film.id, i: film.i } });
  Object.defineProperty(game, 'talking', { get: () => !!dialog });
  return game;
}
