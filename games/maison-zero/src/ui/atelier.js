/* The atelier: 4–8 looks, modular styling, fabrics, colours, fit and tweaks, with the live
 * Collection Coherence meter. The stage shows the selected look in the studio. */
import { SLOTS, SLOT_LABEL, FABRICS, COLOURS, COLOUR, FITS, TWEAKS, GARMENT, lookStats } from '../logic/data.js';
import { coherence, MIN_LOOKS, MAX_LOOKS } from '../logic/coherence.js';
import { SEASONS } from '../logic/calendar.js';
import { wardrobe, addLook, removeLook, moveLook, currentEvent, ensureDraft } from '../logic/season.js';
import { HOUSE } from '../logic/houses.js';
import { esc, money, bind, pressed, bar, pad2, lookCode } from './dom.js';

const weightDots = w => '●'.repeat(w) + '○'.repeat(5 - w);

export function atelier(app) {
  const { state } = app;
  const draft = ensureDraft(state);
  const event = currentEvent(state);
  const S = SEASONS[event.season];
  const ui = app.ui;
  ui.look = Math.min(ui.look ?? 0, draft.looks.length - 1);
  ui.drawer = ui.drawer || 'outerwear';
  const look = () => draft.looks[ui.look];

  function render() {
    const l = look();
    const coh = coherence(draft.looks, event.season);
    const st = lookStats(l);
    const items = wardrobe(state, ui.drawer);
    const role = i => i === 0 ? 'OPENING' : i === draft.looks.length - 1 ? 'FINALE' : '';
    app.panel.innerHTML = `
      <div class="block tight ink split"><span class="mono">${esc(event.code)} // ${esc(S.name)}</span><span class="mono">${event.monthName.toUpperCase()} ${event.year}</span></div>
      <div class="looks" role="tablist">
        ${draft.looks.map((x, i) => `<button class="looktab" data-act="look" data-i="${i}" ${pressed(i === ui.look)}>LOOK ${pad2(i + 1)}<br><span class="meta">${role(i) || '&nbsp;'}</span><i style="background:${esc(colourHex(x.colour))}"></i></button>`).join('')}
        ${draft.looks.length < MAX_LOOKS ? '<button class="looktab add" data-act="add" aria-label="Add a look">+</button>' : ''}
      </div>
      <div class="block">
        <div class="split"><h3>Collection coherence</h3><span class="big-score" style="font-size:40px">${coh.total}<small>/100</small></span></div>
        <div class="meter"><span>Colour</span>${bar(coh.colour.score)}<span>${coh.colour.score}</span></div>
        <div class="meter"><span>Silhouette</span>${bar(coh.silhouette.score)}<span>${coh.silhouette.score}</span></div>
        <div class="meter"><span>Season</span>${bar(coh.seasonal.score, coh.seasonal.score < 60 ? 'red' : '')}<span>${coh.seasonal.score}</span></div>
        <ul class="notes">${coh.notes.slice(0, 3).map(n => `<li>${esc(n)}</li>`).join('')}</ul>
        <p class="meta" style="margin-top:8px">${esc(S.brief)}</p>
      </div>
      <div class="block tight split">
        <span class="mono">${esc(lookCode(ui.look, event.code))}</span>
        <span class="row">
          <button class="btn" data-act="move" data-d="-1" aria-label="Move look earlier" ${ui.look === 0 ? 'disabled' : ''}>←</button>
          <button class="btn" data-act="move" data-d="1" aria-label="Move look later" ${ui.look === draft.looks.length - 1 ? 'disabled' : ''}>→</button>
          <button class="btn" data-act="remove" ${draft.looks.length <= MIN_LOOKS ? 'disabled' : ''}>Cut</button>
        </span>
      </div>
      <div class="block tight mono" style="font-size:10.5px">WEIGHT ${st.weight} // STATEMENT ${st.statement} // AVANT ${st.avant} // CRAFT ${st.craft} // ${money(st.cost)}${st.avantGarde ? ' // <span class="red">AVANT-GARDE</span>' : ''}</div>
      <div class="block">
        <div class="seg" role="tablist">${SLOTS.map(s => `<button data-act="drawer" data-slot="${s}" ${pressed(ui.drawer === s)}>${esc(SLOT_LABEL[s].replace(' layer', ''))}</button>`).join('')}</div>
        <div class="chips" style="margin-top:10px">${items.map(g => `<button class="chip ${g.house ? 'flag' : ''}" data-act="pick" data-id="${g.id}" ${pressed(l[ui.drawer] === g.id)}><span class="n">${esc(g.name)}</span><span class="m">${g.house ? `ARCHIVE // ${esc(HOUSE[g.house].name)}` : tagline(g)}</span></button>`).join('')}</div>
      </div>
      <div class="block">
        <h3>Fabric // ${GARMENT[l.outerwear]?.shape ? 'outerwear' : 'top'} & suit</h3>
        <div class="chips">${FABRICS.map(f => fabricChip(f, 'fabric', l.fabric, state)).join('')}</div>
        <h3 style="margin-top:14px">Second fabric // base & bottoms</h3>
        <div class="chips">${FABRICS.map(f => fabricChip(f, 'fabric2', l.fabric2, state)).join('')}</div>
      </div>
      <div class="block">
        <div class="split"><h3>Colour</h3><span class="meta">${esc(colourName(l.colour))} / ${esc(colourName(l.colour2))}</span></div>
        <div class="swatches">${COLOURS.map(c => `<button class="sw" data-act="colour" data-k="colour" data-id="${c.id}" title="${esc(c.name)}" aria-label="${esc(c.name)}" style="background:${c.hex}" ${pressed(l.colour === c.id)}></button>`).join('')}</div>
        <div class="swatches" style="margin-top:8px">${COLOURS.map(c => `<button class="sw" data-act="colour" data-k="colour2" data-id="${c.id}" title="${esc(c.name)} (second)" aria-label="${esc(c.name)} second colour" style="background:${c.hex}" ${pressed(l.colour2 === c.id)}></button>`).join('')}</div>
      </div>
      <div class="block">
        <h3>Fit</h3>
        <div class="seg">${FITS.map(f => `<button data-act="fit" data-id="${f.id}" ${pressed(l.fit === f.id)}>${f.name}</button>`).join('')}</div>
        <h3 style="margin-top:14px">Styling</h3>
        <div class="seg">${TWEAKS.map(t => `<button data-act="tweak" data-id="${t.id}" ${pressed(l.tweak === t.id)}>${t.name}</button>`).join('')}</div>
      </div>
      <div class="cta">
        <button class="btn" data-act="back">← Studio</button>
        <button class="btn primary" data-act="next">Showrunner →</button>
      </div>`;
  }

  const refresh = (dress = true) => {
    render();
    if (dress) app.stage?.dressStudio(look());
    app.save();
  };

  bind(app.panel, {
    look: el => { ui.look = +el.dataset.i; app.sfx('tap'); refresh(); },
    add: () => { if (addLook(draft)) { ui.look = draft.looks.length - 1; app.sfx('select'); refresh(); } },
    remove: () => { if (removeLook(draft, ui.look)) { ui.look = Math.max(0, ui.look - 1); refresh(); } },
    move: el => { const d = +el.dataset.d; if (moveLook(draft, ui.look, d)) { ui.look += d; refresh(false); } },
    drawer: el => { ui.drawer = el.dataset.slot; app.stage?.focus(ui.drawer); render(); },
    pick: el => { look()[ui.drawer] = el.dataset.id; app.sfx('select'); refresh(); },
    fabric: el => { look()[el.dataset.k] = el.dataset.id; app.sfx('tap'); refresh(); },
    colour: el => { look()[el.dataset.k] = el.dataset.id; app.sfx('tap'); refresh(); },
    fit: el => { look().fit = el.dataset.id; app.stage?.focus('full'); refresh(); },
    tweak: el => { look().tweak = el.dataset.id; refresh(); },
    back: () => app.go('studio'),
    next: () => app.go('showrunner')
  });

  app.stage?.showStudio(look());
  app.stage?.focus(ui.drawer === 'footwear' ? 'footwear' : 'full');
  app.overlay(`<p class="hint">Drag to turn // pinch to zoom${app.devHint ? ' // drop a .glb to hot-swap the selected slot' : ''}</p>`);
  render();
}

function tagline(g) {
  const bits = [];
  if (g.st >= 2) bits.push(`STATEMENT ${g.st}`);
  if (g.av >= 2) bits.push('AVANT');
  if (g.cr >= 2) bits.push('CRAFT');
  if (g.com >= 3) bits.push('COMMERCIAL');
  if (g.coat) bits.push('COAT');
  return bits.slice(0, 2).join(' // ') || g.tags.slice(0, 2).join(' // ').toUpperCase() || '—';
}

function fabricChip(f, k, current, state) {
  const left = state.deadstock?.[f.id];
  return `<button class="chip ${left ? 'flag' : ''}" data-act="fabric" data-k="${k}" data-id="${f.id}" ${pressed(current === f.id)}>
    <span class="n">${esc(f.name)}</span><span class="m">${weightDots(f.weight)} // €${f.cost}/M${left ? ` // LEFTOVER ${left}M` : ''}</span></button>`;
}

const colourHex = id => COLOUR[id]?.hex || '#888';
const colourName = id => COLOUR[id]?.name || id;
