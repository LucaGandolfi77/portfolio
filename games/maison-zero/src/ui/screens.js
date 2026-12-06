/* Title, studio (calendar + next show), capsule drops, rivals archive, legacy and settings. */
import { yearEvents, SEASONS, COUTURE_INVITE, MONTHS } from '../logic/calendar.js';
import { currentEvent, skippedBefore, capsuleAvailable, capsuleDrop, PARTNERS, revealCollar, newGame } from '../logic/season.js';
import { HOUSES, HOUSE } from '../logic/houses.js';
import { GARMENT } from '../logic/data.js';
import { ANONYMITY } from '../logic/eggs.js';
import { BADGES, TRAITS } from './show.js';
import { esc, money, bind, pressed } from './dom.js';

const TITLE_LOOK = { base: 'bodysuit', outerwear: 'opera', bottoms: 'maxi', footwear: 'platform', accessory: 'no_acc', fabric: 'melton', fabric2: 'jersey', colour: 'black', colour2: 'black', fit: 'sculptural', tweak: 'none' };

export function title(app) {
  const has = !!app.saved;
  app.panel.innerHTML = `
    <div class="title-art">
      <p class="meta">An independent house // Eight rivals // One calendar</p>
      <h1 class="display">MAISON<br><em>//</em> ZERO</h1>
    </div>
    <div class="block">
      <label class="meta" for="house">Name your house</label>
      <input id="house" class="field" maxlength="24" autocomplete="off" value="${esc(app.saved?.house?.name || 'MAISON ZERO')}">
    </div>
    <div class="block row">
      ${has ? `<button class="btn primary" data-act="continue">Continue // ${esc(app.saved.house.name)}</button>` : ''}
      <button class="btn ${has ? '' : 'primary'}" data-act="new">${has ? 'Start a new house' : 'Open the house'}</button>
    </div>
    <div class="block"><p class="meta">You are the Creative Director. Design collections in the atelier, stage the show, seat the front row, read the review. Fashion years go on; your archive stays.</p>
    <p class="meta">Works offline. Install it from your browser menu.</p></div>`;
  bind(app.panel, {
    continue: () => { app.state = app.saved; app.go('studio'); },
    new: () => {
      const name = document.getElementById('house').value.trim() || 'MAISON ZERO';
      if (has && !confirm('Start a new house? The current one will be closed.')) return;
      app.state = newGame(name, Math.floor(Math.random() * 1e9));
      app.saved = app.state;
      app.save();
      app.go('studio');
    }
  });
  app.overlay('');
  app.stage?.showStudio(TITLE_LOOK);
  app.stage?.focus('full');
}

export function studio(app) {
  const { state } = app;
  const e = currentEvent(state);
  const S = SEASONS[e.season];
  const events = yearEvents(e.year);
  const skipped = new Set(skippedBefore(state).map(x => x.n));
  const done = new Map(state.history.map(h => [h.n, h]));
  const cap = capsuleAvailable(state);
  app.panel.innerHTML = `
    <div class="block ink split"><span class="mono">${esc(state.house.name)}</span><span class="mono">FASHION YEAR ${e.year}</span></div>
    <div class="block">
      <div class="cal">${events.map(x => {
        const cls = x.n === e.n ? 'now' : done.has(x.n) ? 'past' : skipped.has(x.n) || x.n < e.n ? 'past skip' : '';
        const status = x.n === e.n ? 'NEXT' : done.has(x.n) ? `${done.get(x.n).critic}/10` : skipped.has(x.n) || (x.n < e.n && !done.has(x.n)) ? 'NOT INVITED' : x.invitation ? `INVITE ≥${COUTURE_INVITE}` : '';
        return `<div class="${cls}"><div class="mo">${MONTHS[x.month].slice(0, 3).toUpperCase()}</div><div class="ev">${esc(x.code)}</div><div class="st">${status}</div></div>`;
      }).join('')}</div>
    </div>
    <div class="block">
      <p class="meta">Next show // ${e.monthName} ${e.year}${e.destination ? ' // destination' : ''}</p>
      <h2>${esc(e.code)}</h2>
      <p class="meta" style="margin-top:4px">${esc(S.name)}</p>
      <p style="margin-top:10px">${esc(S.brief)}</p>
      ${e.season === 'HC' ? '<p class="mono red">BY INVITATION. Craft is everything; money is not the point.</p>' : ''}
    </div>
    ${state.history.length ? `<div class="block"><p class="meta">Last review</p><p class="headline" style="font-size:20px;margin:6px 0 0">“${esc(state.history.at(-1).headline)}”</p></div>` : ''}
    <div class="block row">
      <button class="btn primary" data-act="design">Design the collection →</button>
    </div>
    <div class="grid2" style="border-bottom:1px solid var(--ink)">
      <button class="btn" style="border:0;border-right:1px solid var(--ink)" data-act="capsule" ${cap ? '' : 'disabled'}>Capsule drop${cap ? '' : ' (used)'}</button>
      <button class="btn" style="border:0" data-act="rivals">The rivals</button>
      <button class="btn" style="border:0;border-right:1px solid var(--ink);border-top:1px solid var(--ink)" data-act="legacy">Legacy</button>
      <button class="btn" style="border:0;border-top:1px solid var(--ink)" data-act="settings">Settings</button>
    </div>
    ${state.badges.length || state.traits.length ? `<div class="block"><h3>House record</h3><p class="mono">${[...state.badges.map(b => BADGES[b] || b), ...state.traits.map(t => TRAITS[t] || t)].map(esc).join(' // ')}</p></div>` : ''}`;
  bind(app.panel, {
    design: () => app.go('atelier'),
    capsule: () => capsule(app),
    rivals: () => app.go('rivals'),
    legacy: () => app.go('legacy'),
    settings: () => app.go('settings')
  });
  app.overlay('');
  const lastLooks = state.history.at(-1)?.looks;
  app.stage?.showStudio(lastLooks ? lastLooks[lastLooks.length - 1] : TITLE_LOOK);
  app.stage?.focus('full');
  if (!state.tutorialSeen) tutorial(app);
}

function tutorial(app) {
  app.modal(`
    <div class="block ink"><span class="mono">WELCOME TO THE HOUSE</span></div>
    <div class="block"><h2>Four steps, every season.</h2>
      <p class="body" style="margin-top:12px"><b>1 // Atelier.</b> Build 4–8 looks: pieces, two fabrics, two colours, a fit and a styling tweak. Watch the Coherence meter: colour story, a strong opening, a statement middle, a finale, and fabrics that suit the season.</p>
      <p class="body"><b>2 // Showrunner.</b> Venue, lights, fog, rain and a soundtrack that suits the clothes.</p>
      <p class="body"><b>3 // Front row.</b> Six guests, six seats. Rivals side by side make news, and sometimes a scene.</p>
      <p class="body"><b>4 // The review.</b> Prestige, Hype, Orders and Archive Value. Then the calendar moves on.</p>
    </div>
    <button class="btn primary wide" data-act="ok">Open the atelier doors</button>`, { handlers: { ok: () => { app.state.tutorialSeen = true; app.save(); app.closeModal(); } } });
}

function capsule(app) {
  app.modal(`
    <div class="block ink"><span class="mono">CAPSULE // DROP</span></div>
    <div class="block"><p>A limited drop raises cash fast. Street collaborations cost a little prestige; an archive reissue spends a little archive value.</p></div>
    ${PARTNERS.map(p => `<button class="btn wide" style="border-width:0 0 1px;text-align:left;padding:16px 18px" data-act="drop" data-id="${p.id}">${esc(p.name)}<br><span class="meta">${esc(p.what)}</span></button>`).join('')}
    <button class="btn wide" style="border:0" data-act="close">Not now</button>`, {
    handlers: {
      drop: el => {
        const r = capsuleDrop(app.state, el.dataset.id);
        app.save();
        app.closeModal();
        app.toast(`${r.partner.name}: sold out. ${money(r.cash)} in, hype ${r.hype >= 0 ? '+' : ''}${r.hype}, prestige ${r.prestige >= 0 ? '+' : ''}${r.prestige}.`);
        app.sfx('reveal');
        app.go('studio');
      },
      close: () => app.closeModal()
    }
  });
}

export function rivals(app) {
  const { state } = app;
  app.ui.rival = app.ui.rival || 'envers';
  const h = HOUSE[app.ui.rival];
  app.panel.innerHTML = `
    <div class="block tight ink split"><span class="mono">THE RIVALS // EIGHT HOUSES</span><span class="mono">DRAG TO TURN</span></div>
    <div class="chips" style="border-width:0 0 1px">${HOUSES.map(x => `<button class="chip" data-act="house" data-id="${x.id}" ${pressed(x.id === h.id)}><span class="n">${esc(x.name)}</span><span class="m">EST. ${x.founded}</span></button>`).join('')}</div>
    <div class="block">
      <h2>${esc(h.name)}</h2>
      <p class="meta" style="margin-top:6px">Founded ${h.founded} in ${esc(h.city)}</p>
      <p class="headline" style="font-size:20px">“${esc(h.motto)}”</p>
      <p>${esc(h.blurb)}</p>
      <p class="mono">DNA // ${h.dna.map(esc).join(' · ').toUpperCase()}</p>
    </div>
    <div class="block"><h3>Archive pieces</h3>
      ${h.archive.map(id => `<p class="mono">${state.unlocked.includes(id) ? '■' : '□'} ${esc(GARMENT[id].name)} ${state.unlocked.includes(id) ? '<span class="red">IN YOUR DRAWER</span>' : '// OUT-SCORE ' + esc(h.name) + ' IN A SEASON'}</p>`).join('')}
    </div>
    <div class="cta"><button class="btn" data-act="back">← Studio</button><span></span></div>`;
  bind(app.panel, {
    house: el => { app.ui.rival = el.dataset.id; app.sfx('tap'); rivals(app); },
    back: () => app.go('studio')
  });
  app.overlay('');
  app.stage?.showStudio(h.look);
  app.stage?.focus('full');
}

/* Called by the stage when the hidden collar box is clicked (easter egg 2). */
export function onCollar(app, fromBehind) {
  if (!fromBehind || !app.state) return;
  const first = revealCollar(app.state);
  app.save();
  app.sfx('reveal');
  app.modal(`
    <div class="block ink"><span class="mono">THE BACK OF THE COLLAR</span></div>
    <div class="block"><p class="body">${esc(ANONYMITY.detail)}</p>
    ${first ? `<p class="mono red" style="margin-top:12px">TRAIT UNLOCKED // ANONYMITY (+${ANONYMITY.avantBonus} AVANT-GARDE)</p>` : '<p class="meta">You have seen it before. It still says the same thing.</p>'}</div>
    <button class="btn primary wide" data-act="ok">Fold it back</button>`, { handlers: { ok: () => app.closeModal() } });
}

export function legacy(app) {
  const { state } = app;
  const best = [...state.history].sort((a, b) => b.critic - a.critic)[0];
  app.panel.innerHTML = `
    <div class="block tight ink split"><span class="mono">LEGACY // ${esc(state.house.name)}</span><span class="mono">${state.history.length} SHOWS</span></div>
    <div class="block grid2" style="padding:0">
      <div class="block" style="border-bottom:0"><p class="meta">Archive value</p><p class="big-score">${state.archive}</p></div>
      <div class="block" style="border-bottom:0"><p class="meta">Best review</p><p class="big-score">${best ? best.critic : '—'}<small>/10</small></p></div>
    </div>
    <div class="block" style="border-top:1px solid var(--ink)">
      ${state.history.length ? [...state.history].reverse().map(h => `<div style="border-bottom:1px solid var(--ink);padding:10px 0">
        <div class="split"><span class="mono">${esc(h.code)} // ${MONTHS[h.month].slice(0, 3).toUpperCase()} ${h.year}</span><span class="mono">${h.critic}/10 // #${h.rank}</span></div>
        <p style="margin:6px 0 0;font-style:italic">“${esc(h.headline)}”</p></div>`).join('') : '<p class="meta">No shows yet. The archive starts with the first one.</p>'}
    </div>
    <div class="cta"><button class="btn" data-act="back">← Studio</button><span></span></div>`;
  bind(app.panel, { back: () => app.go('studio') });
  app.overlay('');
}

export function settings(app) {
  const s = app.state.settings;
  const report = app.assets?.report || [];
  app.panel.innerHTML = `
    <div class="block tight ink"><span class="mono">SETTINGS</span></div>
    <div class="block"><h3>Graphics</h3>
      <div class="seg">${['auto', 'low', 'medium', 'high'].map(q => `<button data-act="quality" data-id="${q}" ${pressed(s.quality === q)}>${q}</button>`).join('')}</div>
      <p class="meta" style="margin-top:8px">Auto watches the frame rate and lowers resolution, shadows and effects when needed. Now: ${esc(app.stage?.scaler.tier || 'no 3D')}.</p>
    </div>
    <div class="block"><h3>Sound</h3><div class="seg"><button data-act="sound" ${pressed(s.sound)}>${s.sound ? 'On' : 'Off'}</button></div></div>
    <div class="block"><h3>3D assets</h3>
      <p class="meta">Pieces listed in assets/manifest.json load from Blender .glb files; anything missing stays procedural. Drop a .glb on the atelier canvas to hot-swap the selected slot.</p>
      ${report.map(r => `<p class="mono" style="margin:2px 0">${r.ok ? '■' : '□'} ${esc(r.kind)} // ${esc(r.id)}${r.ok ? '' : ' // ' + esc(r.note)}</p>`).join('') || '<p class="mono">PROCEDURAL ONLY</p>'}
    </div>
    <div class="block"><h3>Save</h3><p class="meta">Saved on this device. Version ${app.state.v}.</p>
      <button class="btn" data-act="wipe">Close the house (delete save)</button></div>
    <div class="cta"><button class="btn" data-act="back">← Studio</button><a class="btn" href="../../index.html" style="text-decoration:none;display:grid;place-items:center">Portfolio</a></div>`;
  bind(app.panel, {
    quality: el => { s.quality = el.dataset.id; app.stage?.scaler.setSetting(s.quality); app.save(); settings(app); },
    sound: () => { s.sound = !s.sound; app.score.setEnabled(s.sound); app.save(); settings(app); },
    wipe: () => { if (confirm('Delete this house for good?')) { app.wipe(); } },
    back: () => app.go('studio')
  });
  app.overlay('');
}
