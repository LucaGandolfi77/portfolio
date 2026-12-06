/* Showrunner (venue, lights, weather, soundtrack), front row, backstage crisis, runway playback
 * and the review. */
import { VENUES, VENUE, LIGHTS, TRACKS, TRACK } from '../logic/staging.js';
import { SEATS, VIPS, VIP, evaluateSeating } from '../logic/frontrow.js';
import { rollCrisis, CHOICES } from '../logic/crisis.js';
import { evaluateShow } from '../logic/scoring.js';
import { applyShow, currentEvent, ensureDraft } from '../logic/season.js';
import { lookStats, GARMENT, FABRIC, COLOUR, FIT } from '../logic/data.js';
import { MAGAZINE, MAGAZINE_TAGLINE } from '../logic/critic.js';
import { HOUSE } from '../logic/houses.js';
import { rng } from '../logic/rng.js';
import { CAMERAS } from '../render/runway.js';
import { esc, money, bind, pressed, signed, lookCode, pad2 } from './dom.js';

const BADGES = { upcycled: 'Upcycled Archive', purecraft: 'Pure Craftsmanship', coty: 'Colour of the Year', editor10: 'The Perfect Ten' };
const TRAITS = { punk: 'Punk Cred', anonymity: 'Anonymity', 'investor-backed': 'Investor-Backed' };
export { BADGES, TRAITS };

export function showrunner(app) {
  const { state } = app;
  const draft = ensureDraft(state);
  const event = currentEvent(state);
  const setup = draft.setup;
  if (event.destination) setup.venue = event.destination;
  const venues = event.destination ? [VENUE[event.destination]] : VENUES;

  function render() {
    const tags = draft.looks.map(lookStats).flatMap(s => s.tags);
    const fit = moods => moods.filter(m => tags.includes(m)).length;
    app.panel.innerHTML = `
      <div class="block tight ink split"><span class="mono">${esc(event.code)} // SHOWRUNNER</span><span class="mono">${draft.looks.length} LOOKS</span></div>
      <div class="block">
        <h3>${event.destination ? 'Destination' : 'Venue'}</h3>
        <div class="chips wrap">${venues.map(v => `<button class="chip" data-act="venue" data-id="${v.id}" ${pressed(setup.venue === v.id)}><span class="n">${esc(v.name)}</span><span class="m">${money(v.cost)}${fit(v.moods) ? ' // ' + '◆'.repeat(Math.min(3, fit(v.moods))) : ''}</span></button>`).join('')}</div>
        ${event.destination ? '<p class="meta" style="margin-top:8px">Cruise travels: this year the destination is fixed.</p>' : ''}
      </div>
      <div class="block">
        <h3>Lighting rig</h3>
        <div class="seg">${LIGHTS.map(l => `<button data-act="lights" data-id="${l.id}" ${pressed(setup.lights === l.id)}>${esc(l.name)}</button>`).join('')}</div>
        <h3 style="margin-top:14px">Atmosphere</h3>
        <div class="seg"><button data-act="fog" ${pressed(setup.fog)}>Fog ${setup.fog ? 'ON' : 'OFF'}</button><button data-act="rain" ${pressed(setup.rain)}>Rain ${setup.rain ? 'ON' : 'OFF'}</button></div>
      </div>
      <div class="block">
        <div class="split"><h3>Soundtrack</h3><button class="btn" data-act="listen">${app.score.track ? '■ Stop' : '▶ Listen'}</button></div>
        <div class="seg">${TRACKS.map(t => `<button data-act="track" data-id="${t.id}" ${pressed(setup.track === t.id)}>${t.bpm ? t.bpm + ' BPM' : '0 BPM'}<br><span class="meta" style="font-size:9px">${esc(t.name.replace(/^\d+ BPM /, ''))}</span></button>`).join('')}</div>
        <p class="meta" style="margin-top:8px">All music is generated live. Nothing is licensed, nothing is sampled.</p>
      </div>
      <div class="cta">
        <button class="btn" data-act="back">← Atelier</button>
        <button class="btn primary" data-act="next">Front row →</button>
      </div>`;
  }
  const restage = () => { app.stage?.showVenue(setup, draft.looks[0], draft.seating); app.save(); render(); };
  bind(app.panel, {
    venue: el => { setup.venue = el.dataset.id; app.sfx('tap'); restage(); },
    lights: el => { setup.lights = el.dataset.id; restage(); },
    fog: () => { setup.fog = !setup.fog; restage(); },
    rain: () => { setup.rain = !setup.rain; restage(); },
    track: el => { setup.track = el.dataset.id; if (app.score.track) app.score.play(setup.track); render(); app.save(); },
    listen: () => { if (app.score.track) app.score.stop(); else app.score.play(setup.track); render(); },
    back: () => { app.score.stop(); app.go('atelier'); },
    next: () => { app.score.stop(); app.go('frontrow'); }
  });
  app.overlay('');
  app.stage?.showVenue(setup, draft.looks[0], draft.seating);
  render();
}

export function frontrow(app) {
  const { state } = app;
  const draft = ensureDraft(state);
  const event = currentEvent(state);
  let picked = null;    // seat index waiting for a swap

  function render() {
    const ev = evaluateSeating(draft.seating);
    const hot = new Set(ev.pairs.filter(p => p.kind !== 'allies').flatMap(p => p.seats));
    app.panel.innerHTML = `
      <div class="block tight ink split"><span class="mono">${esc(event.code)} // FRONT ROW</span><span class="mono">TAP TWO SEATS TO SWAP</span></div>
      <div class="block">
        <div class="seats">${SEATS.map((s, i) => {
          const v = VIP[draft.seating[i]];
          return `<button class="seat ${hot.has(i) ? 'hot' : ''}" data-act="seat" data-i="${i}" ${pressed(picked === i)}><b>${s}</b><span>${esc(v ? v.name.replace(/^The /, '') : 'Empty')}</span></button>`;
        }).join('')}</div>
        <p class="meta" style="margin-top:8px">1A is the first seat at the end of the runway, where the cameras point.</p>
      </div>
      <div class="block">
        <div class="split"><h3>Press buzz</h3><span class="mono">+${Math.round(ev.buzz * 0.7)} HYPE</span></div>
        <div class="split"><h3>Drama risk</h3><span class="mono ${ev.dramaRisk > 0.4 ? 'red' : ''}">${Math.round(ev.dramaRisk * 100)}%</span></div>
        <ul class="notes">${ev.pairs.map(p => `<li>${esc(p.line[0].toUpperCase() + p.line.slice(1))}</li>`).join('') || '<li>A polite, quiet row. Nobody will write about it.</li>'}</ul>
      </div>
      <div class="block">
        <h3>The guests</h3>
        ${VIPS.map(v => `<p><b class="mono">${esc(v.short)}</b> — ${esc(v.role)}</p>`).join('')}
      </div>
      <div class="cta">
        <button class="btn" data-act="back">← Showrunner</button>
        <button class="btn red" data-act="go">Start the show</button>
      </div>`;
  }
  bind(app.panel, {
    seat: el => {
      const i = +el.dataset.i;
      if (picked === null) picked = i;
      else {
        [draft.seating[picked], draft.seating[i]] = [draft.seating[i], draft.seating[picked]];
        picked = null;
        app.stage?.setSeating(draft.seating);
        app.save();
      }
      app.sfx('tap');
      render();
    },
    back: () => app.go('showrunner'),
    go: () => beforeShow(app)
  });
  app.overlay('');
  app.stage?.showVenue(draft.setup, draft.looks[0], draft.seating, 'frontrow');
  render();
}

/* The 15% backstage roll, then the show. */
function beforeShow(app) {
  const { state } = app;
  const event = currentEvent(state);
  const crisis = rollCrisis(rng(`${state.seed}:crisis:${event.n}`));
  if (!crisis) return app.go('runway', { crisis: null, choice: null });
  app.sfx('alarm');
  app.modal(`
    <div class="block ink"><span class="mono red">BACKSTAGE // T-MINUS 12</span></div>
    <div class="block"><h2>${esc(crisis.title)}</h2><p class="body" style="margin-top:10px">${esc(crisis.text)}</p></div>
    ${CHOICES.map(c => `<button class="btn wide" style="border-width:0 0 1px;text-align:left;padding:16px 18px" data-act="choose" data-id="${c.id}">${esc(c.label)}<br><span class="meta">${esc(c.hint)}</span></button>`).join('')}`,
  { alarm: true, handlers: { choose: el => { app.closeModal(); app.go('runway', { crisis, choice: el.dataset.id }); } } });
}

export function runway(app, { crisis, choice }) {
  const { state } = app;
  const draft = ensureDraft(state);
  const event = currentEvent(state);
  const looks = draft.looks.map(l => ({ ...l }));
  const setup = { ...draft.setup };
  const seating = [...draft.seating];
  const result = evaluateShow({ state, event, looks, setup, seating, crisis, crisisChoice: choice });
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    app.score.stop();
    app.sfx('applause');
    const changes = applyShow(state, result, looks, setup);
    app.ui.lastShow = { result, looks, setup, changes, event };
    app.save();
    app.go('review');
  };

  if (!app.stage) {
    app.overlay('');
    setTimeout(finish, 400);
    return;
  }
  app.score.play(setup.track);
  const caption = i => {
    const l = looks[i];
    const top = GARMENT[l.outerwear]?.shape ? GARMENT[l.outerwear] : GARMENT[l.base];
    return `<div class="lk">${esc(lookCode(i, event.code))}</div>
      <div class="nm">${esc(top.name)}</div>
      <div class="sp">${esc(FABRIC[l.fabric].name)} // ${esc(COLOUR[l.colour].name)} // ${esc(FIT[l.fit].name)}${l.tweak !== 'none' ? ' // ' + esc(l.tweak === 'decon' ? 'Deconstructed' : l.tweak) : ''}</div>`;
  };
  app.overlay(`
    <div class="progress"><i id="prog"></i></div>
    <div class="cut" id="cut">PIT PHOTOGRAPHER</div>
    <div class="caption" id="cap"><div class="lk">${esc(event.code)} // ${esc(state.house.name)}</div><div class="nm">${esc(VENUE[setup.venue].name)}</div><div class="sp">${esc(TRACK[setup.track].name)}</div></div>
    <div class="showbar" id="bar">
      <button data-act="cam" data-id="auto" aria-pressed="true">Auto</button>
      ${CAMERAS.map(c => `<button data-act="cam" data-id="${c.id}" aria-pressed="false">${esc(c.name.replace(' Photographer', '').replace(' Overhead', '').replace(' Close-Up', ''))}</button>`).join('')}
      <button data-act="speed" aria-pressed="false">×2</button>
      <button data-act="skip">Skip ›</button>
    </div>`);
  const cap = document.getElementById('cap'), cut = document.getElementById('cut'), prog = document.getElementById('prog');
  const camName = id => CAMERAS.find(c => c.id === id)?.name.toUpperCase() || id;
  const show = app.stage.startShow(looks, setup, seating, {
    early: choice === 'early',
    onLook: i => { cap.innerHTML = caption(i); app.sfx('shutter'); },
    onCut: id => { cut.textContent = camName(id); },
    onEnd: finish
  });
  const tick = setInterval(() => {
    if (!document.getElementById('prog')) return clearInterval(tick);
    prog.style.width = `${show.progress * 100}%`;
  }, 200);
  bind(document.getElementById('bar'), {
    cam: el => {
      show.setCamera(el.dataset.id);
      cut.textContent = el.dataset.id === 'auto' ? 'AUTO' : camName(el.dataset.id);
      for (const b of document.querySelectorAll('#bar [data-act="cam"]')) b.setAttribute('aria-pressed', b === el ? 'true' : 'false');
    },
    speed: el => { show.speed = show.speed === 1 ? 2 : 1; el.setAttribute('aria-pressed', show.speed === 2 ? 'true' : 'false'); },
    skip: () => show.skip()
  });
}

export function review(app) {
  const last = app.ui.lastShow;
  if (!last) return app.go('studio');
  const { result: r, changes, event, looks } = last;
  const k = r.kpis;
  const rows = [
    ['Prestige', `${r.kpis.prestige}`, signed(k.prestigeDelta)],
    ['Hype', `${r.kpis.hype}`, signed(k.hypeDelta)],
    ['Orders', money(k.orders), ''],
    ['Production & show', money(-k.costs), ''],
    ['Cash', money(app.state.cash), signed(k.cashDelta, money).replace('€', '€')],
    ['Archive value', `${app.state.archive}`, `+${k.archive}`]
  ];
  const unlocks = [
    ...changes.unlocked.map(id => `ARCHIVE PIECE UNLOCKED // ${GARMENT[id].name} (${HOUSE[GARMENT[id].house].name})`),
    ...changes.secrets.map(id => id === 'splittoe' ? 'SOMETHING NEW IN THE FOOTWEAR DRAWER' : id),
    ...changes.badges.map(id => `BADGE // ${BADGES[id] || id}`),
    ...changes.traits.map(id => `TRAIT // ${TRAITS[id] || id}`),
    ...(changes.bailout ? ['THE HERITAGE INVESTOR COVERED YOUR DEBTS. AT A PRICE.'] : [])
  ];
  app.panel.innerHTML = `
    <div class="block"><div class="kerf">${MAGAZINE}</div><div class="meta">${MAGAZINE_TAGLINE} // ${esc(event.code)} // ${event.monthName.toUpperCase()} ${event.year}</div></div>
    ${r.review.viral ? `<div class="viral">${esc(r.review.viral)}</div>` : ''}
    <div class="block">
      <div class="split"><span class="mono">${esc(app.state.house.name)}</span><span class="big-score">${r.critic}<small>/10</small></span></div>
      <p class="headline">${esc(r.review.headline)}</p>
      <div class="body">${r.review.body.map(p => `<p>${esc(p)}</p>`).join('')}</div>
      <p class="meta" style="margin-top:10px">THE EDITOR, SEAT ${r.seatEval.editorSeat >= 0 ? SEATS[r.seatEval.editorSeat] : '—'}: ${r.editor}/10 // ${esc(r.review.editorLine)}</p>
    </div>
    ${unlocks.length ? `<div class="block ink">${unlocks.map(u => `<p class="mono" style="margin:4px 0">${esc(u)}</p>`).join('')}</div>` : ''}
    <div class="block"><h3>The numbers</h3><table class="table">${rows.map(([a, b, c]) => `<tr><td>${a}</td><td>${b} <span class="red">${c}</span></td></tr>`).join('')}</table></div>
    <div class="block"><h3>Season ranking</h3><table class="table">${r.ranking.map((x, i) => `<tr class="${x.id === 'player' ? 'me' : ''}"><td>${pad2(i + 1)} ${esc(x.name)}</td><td>${x.score}</td></tr>`).join('')}</table></div>
    <div class="cta">
      <button class="btn" data-act="lookbook">Lookbook</button>
      <button class="btn primary" data-act="next">Back to the studio →</button>
    </div>`;
  bind(app.panel, {
    lookbook: () => app.go('lookbook', { looks, event, quote: r.review.headline, score: r.critic }),
    next: () => app.go('studio')
  });
  app.overlay('');
  const best = r.bestLook ?? 0;
  app.stage?.showStudio(looks[best]);
  app.stage?.focus('full');
  app.kpis(k);
}
