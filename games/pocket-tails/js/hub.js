/* Pocket Tails: the "More" hub and everything behind it: sticker album and photo diary, kitchen, family (egg), visits (friend codes),
   tailor, lullaby, today's event and the pet profile. The rules live in life.js (pure, tested); this file is the interface.
   main.js hands over what it owns (scene, actors, audio, saving) through the `X` object. */
import { h, openSheet, closeSheet, redrawSheet, openModal, closeModal, btn, toast } from './ui.js';
import { t, getLang } from './strings.js';
import * as SIM from './sim.js';
import * as L from './life.js';
import { SWATCHES, breedById, BREEDS, MAX_PETS } from './data.js';
import { listPhotos, getPhoto, putPhoto, delPhoto } from './save.js';

const pad = (n) => String(n).padStart(2, '0');
const hm = (ms) => { const m = Math.max(0, Math.ceil(ms / 60000)); return t('time.hm', { h: Math.floor(m / 60), m: m % 60 }); };

export function createHub(X) {
  const G = X.G;
  const pet = () => X.pet();
  const speciesIcon = (s) => (s === 'cat' ? '🐱' : '🐶');

  /* ======================================================================================================== the hub */
  function openHub() {
    const s = G.state, now = X.now();
    const stickers = Object.keys(s.album.stickers).length, egg = s.egg;
    const ev = L.eventOf(now);
    const cells = [
      ['📒', 'hub.album', `${stickers}/${L.ACHIEVEMENTS.length}`, openAlbum],
      ['🍳', 'hub.kitchen', Object.values(s.ingredients).reduce((a, b) => a + b, 0) || '', openKitchen],
      ['🥚', 'hub.family', egg ? (L.eggReady(egg, now.getTime ? now.getTime() : now) ? '!' : Math.round(L.eggProgress(egg, +now) * 100) + '%') : '', openFamily],
      ['🤝', 'hub.visits', G.guest ? '●' : '', openVisits],
      ['📷', 'hub.photo', '', () => { closeSheet(); X.photoMode(true); }],
      ['🌙', 'hub.lullaby', '', openLullaby],
      ['🎨', 'hub.tailor', '', openTailor],
      ['📅', 'hub.today', ev.icon, openToday],
      ['🧬', 'hub.profile', '', openProfile],
    ];
    const seen = (s.seen.hub = s.seen.hub || {}), first = !s.seen.hubOpened; s.seen.hubOpened = 1; document.querySelector('#side .pulse')?.classList.remove('pulse');
    openSheet({ title: t('hub.title'), render: () => h('div', {}, first ? h('p', { class: 'tiny', text: t('hub.intro') }) : null, h('div', { class: 'grid hub' }, ...cells.map(([icon, key, badge, fn]) => h('button', { class: 'item', onclick: () => { X.AUDIO.sfx.tap(); seen[key] = 1; fn(); } }, h('b', { text: icon }), t(key), badge !== '' ? h('i', { class: 'badge', text: String(badge) }) : !seen[key] ? h('i', { class: 'badge new', text: t('hub.new') }) : null)))) });
  }

  /* ======================================================================================================== album + photos */
  function openAlbum(tab = 0) {
    const s = G.state;
    openSheet({ title: t('album.title'), tab, tabs: [{ id: 'stickers', label: t('album.stickers') }, { id: 'photos', label: t('album.photos') }], render: (id) => {
      if (id === 'photos') return photosView();
      return h('div', {}, h('p', { class: 'tiny', text: t('album.count', { n: Object.keys(s.album.stickers).length, m: L.ACHIEVEMENTS.length }) }),
        h('div', { class: 'grid stickers' }, ...L.ACHIEVEMENTS.map((a) => { const got = !!s.album.stickers[a.id]; return h('div', { class: 'item sticker' + (got ? '' : ' locked'), title: t('ach.d.' + a.id) }, h('b', { text: got ? a.icon : '🔒' }), t('ach.' + a.id), h('small', { text: got ? `+${a.coins} 🪙` : t('ach.d.' + a.id) })); })));
    } });
  }
  function photosView() {
    const box = h('div', { class: 'grid photos' }, h('p', { class: 'tiny', text: t('album.loading') }));
    listPhotos().then(async (keys) => {
      box.replaceChildren();
      if (!keys.length) { box.append(h('p', { class: 'tiny', text: t('album.nophotos') })); return; }
      for (const k of keys.slice(0, 24)) {
        const url = await getPhoto(k); if (!url) continue;
        box.append(h('button', { class: 'item photo', onclick: () => showPhoto(url, k) }, h('img', { src: url, alt: t('album.photo'), loading: 'lazy' })));
      }
    });
    return box;
  }
  /** The finished picture: keep, share, save or delete. */
  function showPhoto(url, key = null) {
    const img = h('img', { src: url, alt: t('album.photo'), class: 'bigphoto' });
    const row = h('div', { class: 'btnrow' });
    const blobOf = async () => (await fetch(url)).blob();
    if (navigator.share && navigator.canShare) row.append(btn(t('photo.share'), async () => { try { const f = new File([await blobOf()], 'pocket-tails.jpg', { type: 'image/jpeg' }); if (navigator.canShare({ files: [f] })) await navigator.share({ files: [f], title: 'Pocket Tails' }); } catch (e) { /* cancelled */ } }, 'btn small'));
    row.append(h('a', { class: 'btn small', href: url, download: 'pocket-tails.jpg', text: t('photo.save') }));
    if (!key) row.append(btn(t('photo.keep'), async () => { const k = await putPhoto(url); toast(t(k ? 'photo.kept' : 'photo.full')); if (k) closeModal(); }, 'btn small primary'));
    else row.append(btn(t('photo.delete'), async () => { await delPhoto(key); closeModal(); openAlbum(1); }, 'btn small'));
    openModal(img, h('p', { class: 'tiny', text: t('photo.hold') }), row, btn(t('close'), closeModal));
  }

  /* ======================================================================================================== kitchen */
  const needsText = (needs) => Object.entries(needs).map(([k, n]) => `${L.INGREDIENTS[k].icon}×${n}`).join(' ');
  function openKitchen() {
    const s = G.state;
    openSheet({ title: t('kitchen.title'), render: () => {
      const p = pet();
      const pantry = Object.entries(L.INGREDIENTS).map(([k, v]) => h('span', { class: 'chip small', title: t('ing.' + k) }, `${v.icon} ${s.ingredients[k] || 0}`));
      return h('div', {}, h('div', { class: 'pantry' }, ...pantry), h('p', { class: 'tiny', text: t('kitchen.how') }),
        ...Object.entries(L.DISHES).map(([id, d]) => {
          const ok = L.canCook(s, id), have = s.inventory[id] || 0;
          return h('div', { class: 'row' }, h('b', { text: d.icon }), h('div', { class: 'grow' }, t('dish.' + id) + (have ? ` ×${have}` : ''), h('small', { text: `${needsText(d.needs)} · ${L.BUFFS[d.buff].icon} ${t('buff.' + d.buff)}` })),
            h('button', { class: 'btn small' + (ok ? ' primary' : ''), disabled: ok ? false : true, text: t('kitchen.cook'), onclick: () => { if (L.cook(s, id).ok) { X.AUDIO.sfx.cook(); X.haptic.good(); toast(t('kitchen.cooked', { dish: t('dish.' + id) })); X.changed(); redrawSheet(); } } }));
        }), p && p.buff ? h('p', { class: 'tiny', text: `${L.BUFFS[p.buff.id].icon} ${p.name}: ${t('buff.' + p.buff.id)} · ${hm(p.buff.left * 3600e3)}` }) : null);
    } });
  }

  /* ======================================================================================================== family: the egg */
  function openFamily() {
    const s = G.state, sel = { a: null, b: null };
    openSheet({ title: t('family.title'), render: () => {
      const now = +X.now(), egg = s.egg;
      if (egg) {
        const ready = L.eggReady(egg, now), left = egg.hatchAt - now;
        return h('div', { class: 'egginfo' }, h('div', { class: 'logo wob', text: '🥚' }), h('p', { text: t('family.parents', { a: egg.a.name, b: egg.b.name }) }),
          h('div', { class: 'meter' }, h('i', { style: `width:${(L.eggProgress(egg, now) * 100).toFixed(0)}%` })),
          h('p', { class: 'tiny', text: ready ? t('family.ready') : t('family.left', { t: hm(left) }) }),
          ready ? btn(t('family.hatch'), () => { closeSheet(); hatchFlow(); }, 'btn primary')
            : btn(t('family.warm', { n: L.EGG.warmMax - egg.warm }), () => { if (L.warmEgg(egg)) { X.AUDIO.sfx.tap(); X.haptic.tap(); X.changed(); redrawSheet(); toast(t('family.warmed')); } else toast(t('family.nowarm')); }, 'btn'));
      }
      const reasons = { pair: t('family.pick'), bond: t('family.r.bond', { n: L.EGG.minBondLevel }), happy: t('family.r.happy'), full: t('family.r.full'), cooldown: t('family.r.cooldown'), egg: '' };
      const A = s.pets.find((p) => p.id === sel.a), B = s.pets.find((p) => p.id === sel.b), chk = L.breedCheck(s, A, B, now);
      const chip = (side) => (p) => h('button', { class: 'chipbtn' + (sel[side] === p.id ? ' on' : ''), 'aria-pressed': String(sel[side] === p.id), onclick: () => { sel[side] = sel[side] === p.id ? null : p.id; if (sel.a === sel.b) sel[side === 'a' ? 'b' : 'a'] = null; redrawSheet(); } }, `${speciesIcon(p.species)} ${p.name}`);
      return h('div', {}, h('p', { class: 'tiny', text: t('family.how') }),
        s.pets.length < 2 ? h('p', { text: t('family.need2') }) : h('div', {}, h('div', { class: 'chips' }, ...s.pets.map(chip('a'))), h('p', { class: 'tiny', text: '+' }), h('div', { class: 'chips' }, ...s.pets.map(chip('b'))),
          h('p', { class: 'tiny', text: chk.ok ? t('family.ok') : (reasons[chk.reason] || '') }),
          btn(t('family.start'), () => { const r = L.startEgg(s, A, B, now); if (r.ok) { X.AUDIO.sfx.crack(); X.haptic.good(); X.room.setEgg(s.egg); X.changed(); toast(t('family.started')); redrawSheet(); } }, 'btn primary' + (chk.ok ? '' : ' off'))));
    } });
  }
  /** The egg is ready: open it, meet the baby, give it a name. */
  function hatchFlow() {
    const s = G.state, egg = s.egg; if (!egg) return;
    const baby = L.eggBaby(egg), b = breedById(baby.species, baby.breed);
    const input = h('input', { type: 'text', maxlength: '12', placeholder: t('shelter.namehint'), autocapitalize: 'words', autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'done' });
    const show = () => {
      X.AUDIO.sfx.hatch(); X.haptic.big();
      openModal(h('div', { class: 'logo', text: baby.species === 'cat' ? '🐱' : '🐶' }), h('h2', { text: t('hatch.title') }), h('p', { text: `${t('breed.' + b.id)} · ${baby.traits.map((x) => L.TRAITS[x].icon + ' ' + t('trait.' + x)).join(' · ')}` }),
        h('p', { class: 'tiny', text: t('family.parents', { a: baby.parents[0], b: baby.parents[1] }) }), input,
        btn(t('hatch.adopt'), () => {
          if (s.pets.length >= MAX_PETS) { toast(t('shelter.full')); return; }
          const name = cleanInput(input.value) || (baby.species === 'dog' ? 'Pip' : 'Mochi');
          const p = SIM.newPet({ species: baby.species, breed: baby.breed, name, coat: baby.coat, traits: baby.traits, parents: baby.parents });
          SIM.adopt(s, p); s.egg = null; s.eggReadyAt = +X.now() + L.EGG.cooldownHours * 3600e3; s.stats.eggs++;
          X.room.setEgg(null); closeModal(); X.afterAdopt(p); X.changed();
        }, 'btn primary'));
    };
    openModal(h('div', { class: 'logo wob', text: '🥚' }), h('h2', { text: t('hatch.hatching') }), btn(t('hatch.open'), () => { X.AUDIO.sfx.crack(); X.haptic.tap(); setTimeout(show, 450); }, 'btn primary'));
  }
  const cleanInput = (v) => L.cleanName(v);

  /* ======================================================================================================== visits */
  async function copyText(text, field) {
    try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text); return true; } } catch (e) { /* fall through */ }
    try { field.focus(); field.select(); field.setSelectionRange(0, 9999); return document.execCommand('copy'); } catch (e) { return false; }
  }
  function openVisits() {
    const s = G.state; let draft = '';
    openSheet({ title: t('visits.title'), render: () => {
      const p = pet(), code = p ? L.makeCode(p) : '';
      const mine = h('input', { type: 'text', readonly: '', value: code, 'aria-label': t('visits.mycode'), onfocus: (e) => e.target.select() });
      const paste = h('input', { type: 'text', placeholder: 'PT1-…', value: draft, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': t('visits.paste'), oninput: (e) => { draft = e.target.value; } });
      return h('div', {},
        G.guest ? h('div', { class: 'row' }, h('b', { text: speciesIcon(G.guest.pet.species) }), h('div', { class: 'grow' }, t('visits.here', { name: G.guest.pet.name })), btn(t('visits.bye'), () => { X.endVisit(); redrawSheet(); }, 'btn small')) : null,
        h('h3', { text: t('visits.mycode') }), h('p', { class: 'tiny', text: t('visits.mycodehelp', { name: p ? p.name : '' }) }), mine,
        h('div', { class: 'btnrow' }, btn(t('visits.copy'), async () => { toast((await copyText(code, mine)) ? t('visits.copied') : t('visits.copyfail')); }, 'btn small'),
          navigator.share ? btn(t('photo.share'), async () => { try { await navigator.share({ text: code, title: 'Pocket Tails' }); } catch (e) { /* cancelled */ } }, 'btn small') : null),
        h('h3', { text: t('visits.invite') }), h('p', { class: 'tiny', text: t('visits.invitehelp') }), paste,
        h('div', { class: 'btnrow' }, navigator.clipboard && navigator.clipboard.readText ? btn(t('visits.pastebtn'), async () => { try { draft = await navigator.clipboard.readText(); paste.value = draft; } catch (e) { toast(t('visits.copyfail')); } }, 'btn small') : null,
          btn(t('visits.go'), () => { const ok = X.startVisit(draft); if (ok) { draft = ''; redrawSheet(); } }, 'btn small primary')),
        s.friends.length ? h('div', {}, h('h3', { text: t('visits.friends') }), ...s.friends.map((f) => h('div', { class: 'row' }, h('b', { text: speciesIcon(f.species) }), h('div', { class: 'grow', text: f.name }), btn(t('visits.again'), () => { if (X.startVisit(f.code)) redrawSheet(); }, 'btn small')))) : null);
    } });
  }

  /* ======================================================================================================== lullaby */
  function openLullaby() {
    openSheet({ title: t('lullaby.title'), render: () => h('div', {}, h('p', { class: 'tiny', text: t('lullaby.how') }),
      ...[10, 20, 30].map((m) => h('button', { class: 'btn', text: t('lullaby.min', { n: m }), onclick: () => { closeSheet(); X.startLullaby(m); } }))) });
  }

  /* ======================================================================================================== tailor */
  function openTailor() {
    const a = X.act(); if (!a) return; const p = a.pet, b = breedById(p.species, p.breed);
    const orig = JSON.parse(JSON.stringify(p.coat)); let applied = false;
    const cur = () => ({ base: p.coat.base, patch: p.coat.patch, cream: p.coat.cream || b.coat.cream, pattern: Number.isInteger(p.coat.pattern) ? p.coat.pattern : b.pattern });
    const changedFromOrig = () => JSON.stringify(p.coat) !== JSON.stringify(orig);
    const set = (k, v) => { p.coat[k] = v; a.applyLook(); X.AUDIO.sfx.pop(); redrawSheet(); };
    const COST = 10;
    openSheet({ title: () => t('tailor.title', { name: p.name }), render: () => {
      const c = cur(), dirty = changedFromOrig();
      const sw = (key) => h('div', { class: 'swatches' }, ...SWATCHES.map((col) => h('button', { style: `background:${col}`, 'aria-label': col, 'aria-pressed': String(c[key].toLowerCase() === col), onclick: () => set(key, col) })));
      return h('div', {}, h('p', { class: 'tiny', text: t('tailor.how', { n: COST }) }),
        h('h3', { text: t('tailor.pattern') }), h('div', { class: 'chips' }, ...[0, 1, 2, 3, 4, 5, 6, 7].map((n) => h('button', { class: 'chipbtn' + (c.pattern === n ? ' on' : ''), 'aria-pressed': String(c.pattern === n), onclick: () => set('pattern', n) }, t('pattern.' + n)))),
        h('h3', { text: t('tailor.base') }), sw('base'), h('h3', { text: t('tailor.patch') }), sw('patch'), h('h3', { text: t('tailor.cream') }), sw('cream'),
        h('div', { class: 'btnrow' }, btn(t('tailor.reset'), () => { p.coat = { ...p.coat, base: b.coat.base, patch: b.coat.patch, cream: null, pattern: null }; a.applyLook(); redrawSheet(); }, 'btn small'),
          h('button', { class: 'btn small primary', disabled: dirty ? false : true, text: t('tailor.apply', { n: COST }), onclick: () => {
            if (G.state.coins < COST) { toast(t('toast.nope')); return; }
            G.state.coins -= COST; applied = true; G.state.stats.styled++; X.AUDIO.sfx.good(); X.haptic.good(); toast(t('tailor.done')); X.emit(a); X.changed(); closeSheet();
          } })));
    }, onClose: () => { if (!applied && changedFromOrig()) { p.coat = orig; a.applyLook(); } } });
  }

  /* ======================================================================================================== today */
  function openToday() {
    const now = X.now(), d = new Date(now), ev = L.eventOf(d), season = L.seasonOf(d), wd = d.getDay();
    openSheet({ title: t('today.title'), render: () => h('div', {},
      h('div', { class: 'card2' }, h('b', { class: 'big', text: ev.icon }), h('div', {}, h('h3', { text: t('event.' + ev.id) }), h('p', { class: 'tiny', text: t('event.d.' + ev.id) }))),
      L.holidayOf(d) ? h('p', { class: 'tiny', text: t('today.holiday') }) : null,
      h('div', { class: 'card2' }, h('b', { class: 'big', text: L.SEASON_STYLE[season].garland }), h('div', {}, h('h3', { text: t('season.' + season) }), h('p', { class: 'tiny', text: t('season.d.' + season) }))),
      h('h3', { text: t('today.week') }),
      ...L.EVENTS.map((e) => h('div', { class: 'row' + (e.day === wd ? ' today' : '') }, h('b', { text: e.icon }), h('div', { class: 'grow' }, t('day.' + e.day), h('small', { text: t('event.' + e.id) }))))) });
  }

  /* ======================================================================================================== profile */
  function openProfile() {
    const p = pet(); if (!p) return;
    openSheet({ title: () => t('profile.title', { name: p.name }), render: () => {
      const b = breedById(p.species, p.breed), st = p.stats;
      const tricks = Object.entries(p.tricks || {}).filter(([, xp]) => xp > 0).length;
      return h('div', {}, h('div', { class: 'card2' }, h('b', { class: 'big', text: speciesIcon(p.species) }), h('div', {}, h('h3', { text: p.name }), h('p', { class: 'tiny', text: `${t('breed.' + b.id)} · ${t('bond.label')} ${SIM.bondLevel(p.bond)}` }), p.parents ? h('p', { class: 'tiny', text: t('family.parents', { a: p.parents[0], b: p.parents[1] }) }) : null)),
        h('h3', { text: t('profile.traits') }), ...(p.traits || []).map((id) => h('div', { class: 'row' }, h('b', { text: L.TRAITS[id].icon }), h('div', { class: 'grow' }, t('trait.' + id), h('small', { text: t('trait.d.' + id) })))),
        p.buff ? h('div', { class: 'row' }, h('b', { text: L.BUFFS[p.buff.id].icon }), h('div', { class: 'grow' }, t('buff.' + p.buff.id), h('small', { text: `${t('buff.d.' + p.buff.id)} · ${hm(p.buff.left * 3600e3)}` }))) : null,
        h('h3', { text: t('profile.stats') }), h('p', { class: 'tiny', text: t('profile.line', { fed: st.fed, bath: st.bathed, brush: st.brushed, tricks, games: st.played + st.walks }) }));
    } });
  }

  /* ======================================================================================================== photo composing */
  /** Turns the live canvas into a 4:5 picture around the pet, with a frame. */
  function compose(src, focusY, frame, pet, now) {
    const W = 720, H = 900, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    let sw = src.width, sh = sw * 1.25; if (sh > src.height) { sh = src.height; sw = sh / 1.25; }
    const sx = (src.width - sw) / 2, sy = Math.max(0, Math.min(src.height - sh, focusY * src.height - sh * 0.5));
    g.drawImage(src, sx, sy, sw, sh, 0, 0, W, H);
    const date = new Date(now).toLocaleDateString(getLang() === 'it' ? 'it-IT' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    g.textAlign = 'center'; g.lineJoin = 'round'; const font = (px) => `800 ${px}px "Avenir Next Rounded", ui-rounded, system-ui, -apple-system, sans-serif`;
    const ribbon = (txt, y) => { g.font = font(40); const w = g.measureText(txt).width + 70; g.fillStyle = 'rgba(255,255,255,.94)'; g.beginPath(); g.roundRect ? g.roundRect(W / 2 - w / 2, y - 34, w, 58, 29) : g.rect(W / 2 - w / 2, y - 34, w, 58); g.fill(); g.fillStyle = '#7a4555'; g.fillText(txt, W / 2, y + 8); };
    const border = (col, wd) => { g.strokeStyle = col; g.lineWidth = wd; g.strokeRect(wd / 2, wd / 2, W - wd, H - wd); };
    const scatter = (emoji, n, seed) => { let r = seed; const rnd = () => { r = (Math.imul(r, 1664525) + 1013904223) >>> 0; return r / 4294967296; }; g.font = '46px system-ui'; for (let i = 0; i < n; i++) { const side = i % 4, u = rnd(), v = rnd() * 70; const x = side === 0 ? u * W : side === 1 ? u * W : side === 2 ? v : W - v, y = side === 0 ? v : side === 1 ? H - v : u * H; g.save(); g.translate(x, y); g.rotate((rnd() - 0.5) * 0.8); g.fillText(emoji, 0, 0); g.restore(); } };
    if (frame === 'polaroid') { g.fillStyle = '#fffaf2'; g.fillRect(0, 0, W, 34); g.fillRect(0, 0, 34, H); g.fillRect(W - 34, 0, 34, H); g.fillRect(0, H - 150, W, 150); g.fillStyle = '#7a4555'; g.font = font(54); g.fillText(pet.name, W / 2, H - 80); g.font = font(30); g.fillStyle = '#b08a93'; g.fillText(date, W / 2, H - 36); }
    else if (frame === 'sticker') { border('#ffffff', 26); border('#ffb3c6', 8); ribbon(`${pet.name}  ${speciesIcon(pet.species)}`, H - 70); }
    else if (frame === 'hearts') { border('#ffd0da', 22); scatter('💖', 26, 11); ribbon(pet.name, H - 70); }
    else if (frame === 'stars') { border('#fff0b8', 22); scatter('⭐', 26, 23); ribbon(pet.name, H - 70); }
    else { border('#d9f2c9', 22); scatter('🐾', 26, 37); ribbon(`${pet.name} · ${date}`, H - 70); }
    return c.toDataURL('image/jpeg', 0.86);
  }

  return { openHub, openAlbum, openKitchen, openFamily, openVisits, openLullaby, openTailor, openToday, openProfile, hatchFlow, showPhoto, compose };
}
