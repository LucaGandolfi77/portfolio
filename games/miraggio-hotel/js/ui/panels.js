/* Miraggio Hotel — pannelli: diario, mappa, armadio, borsa, camera, menu, negozi, benvenuto, emote, chat. */
import { $, h } from './ui.js';
import { GUESTS, GUEST_ORDER } from '../content/guests.js';
import { ROOMS, ROOM_ORDER, MAP_LAYOUT, PROPS } from '../content/rooms.js';
import { PALETTE, HAIRS, ACCS, FURNITURE, GIFTS, byId } from '../content/items.js';
import { BADGES } from '../content/badges.js';
import { CHAPTERS, ENDINGS } from '../content/chapters.js';
import { WISHES } from '../content/wishes.js';
import { chapterProgress } from '../sim/story.js';
import { encodeRoom, decodeRoom } from '../sim/sharecode.js';

const GIFT_ICON = { caffe: '☕', spremuta: '🍊', patatine: '🍟', cornetto: '🥐', pasta: '🍝', fiore: '🌼', vinile: '💿', quaderno: '📓', cuscino: '🌸', bolle: '🫧' };
const EMOTES = [['wave', '👋', 'Saluta'], ['dance', '💃', 'Balla'], ['clap', '👏', 'Applaudi'], ['laugh', '😄', 'Ridi'], ['heart', '💖', 'Cuore'], ['jump', '⭐', 'Salta'], ['sad', '😢', 'Triste']];

export class Panels {
  constructor(G, ui, hooks) {
    this.G = G; this.ui = ui; this.hooks = hooks;
    this.root = $('#panel');
    this.body = $('#panelBody');
    this.title = $('#panelTitle');
    $('#panelClose').addEventListener('click', () => this.close());
    this.root.addEventListener('click', (e) => { if (e.target === this.root) this.close(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && this.isOpen()) this.close(); });
  }
  isOpen() { return this.root.classList.contains('on'); }
  show(title, ...content) {
    this.title.textContent = title;
    this.body.replaceChildren(...content);
    this.root.classList.add('on');
    this.root.setAttribute('aria-hidden', 'false');
    this.body.scrollTop = 0;
    this.hooks.setBusy(true);
  }
  close() {
    if (!this.isOpen()) return;
    this.root.classList.remove('on');
    this.root.setAttribute('aria-hidden', 'true');
    this.hooks.setBusy(false);
    this.hooks.save();
    this.ui.hud();
    if (this._onClose) { const f = this._onClose; this._onClose = null; f(); }
  }
  open(what) {
    const f = { diario: () => this.diary(), mappa: () => this.map(), armadio: () => this.wardrobe(), borsa: () => this.bag(), menu: () => this.menu() }[what];
    if (f) f();
  }
  tabs(list, active) {
    return h('div', { class: 'tabs', role: 'tablist' }, list.map(([id, label]) => h('button', { class: 'tab' + (id === active ? ' on' : ''), role: 'tab', 'aria-selected': id === active ? 'true' : 'false', onclick: () => { this.hooks.sfx('tap'); this.open(id); } }, label)));
  }
  thumb(id, size = 56) {
    const c = h('canvas', { class: 'thumb', width: size * 2, height: size * 2, 'aria-hidden': 'true' });
    const v = this.hooks.view;
    const draw = () => {
      if (!v || !v.props) return;
      const f = v.props.meta.frames[id + '_0'];
      if (!f) return;
      const g = c.getContext('2d');
      const k = Math.min((size * 2) / f[2], (size * 2) / f[3]);
      g.drawImage(v.props.img, f[0], f[1], f[2], f[3], (size * 2 - f[2] * k) / 2, (size * 2 - f[3] * k) / 2, f[2] * k, f[3] * k);
    };
    draw();
    return c;
  }

  /* ---------- diario ---------- */
  diary() {
    const G = this.G, S = G.state;
    const pr = chapterProgress(G);
    const ch = pr.ch;
    const chBox = h('section', { class: 'card' },
      h('div', { class: 'kicker', text: S.story.ending ? 'Il Registro è completo' : 'Capitolo ' + ch.id.slice(1) + ' di 8' }),
      h('h3', { text: S.story.ending ? ENDINGS[S.story.ending].title : ch.title }),
      S.story.ending ? h('p', { text: 'Il Miraggio è tuo. Gli ospiti hanno ancora desideri da raccontarti.' })
        : S.story.resting ? h('p', { text: 'Hai trovato ' + ch.key + '. Il prossimo capitolo arriva domani: nessuna fretta, l\'hotel ti aspetta.' })
          : h('ul', { class: 'goals' }, pr.goals.map((g) => h('li', { class: g.done ? 'done' : '' }, (g.done ? '✓ ' : '○ ') + g.text))),
      h('div', { class: 'keys', 'aria-label': 'Chiavi trovate: ' + G.keys() + ' su 8' }, CHAPTERS.map((c) => h('span', { class: 'key' + (S.story.flags[c.reward.flag] ? ' on' : ''), title: c.key }))));
    const wishes = WISHES.filter((w) => S.wishes[w.id] && S.wishes[w.id].state !== 'done' && !w.silent);
    const wBox = h('section', { class: 'card' }, h('h4', { text: 'Desideri in corso' }),
      wishes.length ? h('ul', { class: 'wishes' }, wishes.map((w) => {
        const st = S.wishes[w.id];
        const next = G.nextStep(w);
        return h('li', {}, h('b', { text: GUESTS[w.who].name + ' — ' + w.title }), h('span', { text: st.state === 'ready' ? 'Torna a parlarle/gli: è fatto!' : next ? next.text : '' }));
      })) : h('p', { class: 'muted', text: 'Parla con gli ospiti: qualcuno ha un desiderio da chiederti.' }));
    const friends = h('section', { class: 'card' }, h('h4', { text: 'Ospiti' }), h('div', { class: 'friends' }, GUEST_ORDER.map((id) => {
      const g = S.guests[id];
      const known = (g.known || []).map((k) => { const [gid, kind] = k.split(':'); return (kind === 'love' ? '💖' : kind === 'nope' ? '✗' : '·') + (GIFT_ICON[gid] || ''); }).join(' ');
      const p = G.guestPlace(id);
      return h('div', { class: 'friend' }, h('span', { class: 'dot', style: 'background:' + (GUESTS[id].look ? GUESTS[id].look.top : '#9aa7b4'), text: GUESTS[id].name[0] }),
        h('div', {}, h('b', { text: GUESTS[id].name }), h('small', { text: GUESTS[id].role + ' · ora in ' + ROOMS[p.room].name }), known ? h('small', { text: known }) : null),
        h('span', { class: 'hearts', 'aria-label': g.hearts + ' cuori su 5', text: '♥'.repeat(g.hearts) + '♡'.repeat(5 - g.hearts) }));
    })));
    const log = h('section', { class: 'card' }, h('h4', { text: 'Pagine del diario' }), h('ol', { class: 'log' }, S.diary.slice(0, 30).map((d) => h('li', {}, h('small', { text: 'Giorno ' + d.day }), ' ', d.text))));
    const mem = h('section', { class: 'card' }, h('h4', { text: 'Ricordi' }), h('div', { class: 'badges' }, BADGES.map((b) => h('div', { class: 'badge' + (S.badges[b.id] ? ' on' : ''), title: b.desc }, h('span', { class: 'medal' }), h('b', { text: b.name }), h('small', { text: S.badges[b.id] ? b.desc : '???' })))));
    this.show('Diario', this.tabs([['diario', 'Diario'], ['mappa', 'Mappa']], 'diario'), chBox, wBox, friends, mem, log);
  }

  /* ---------- mappa ---------- */
  map() {
    const G = this.G, S = G.state;
    const grid = h('div', { class: 'map' });
    for (const id of ROOM_ORDER) {
      const [x, y] = MAP_LAYOUT[id];
      const open = G.roomOpen(id);
      const here = S.room === id;
      const who = G.roomGuests ? GUEST_ORDER.filter((g) => G.guestPlace(g).room === id).map((g) => GUESTS[g].name).join(', ') : '';
      grid.append(h('button', {
        class: 'mroom' + (open ? '' : ' locked') + (here ? ' here' : '') + (ROOMS[id].outdoor ? ' out' : ''), style: 'grid-column:' + (x + 1) + ';grid-row:' + (y + 1),
        disabled: !open, onclick: () => { this.close(); this.hooks.travel(id); }
      }, h('b', { text: (open ? '' : '🔒 ') + ROOMS[id].name }), h('small', { text: here ? 'Sei qui' : who || (open ? '' : 'chiusa') })));
    }
    this.show('Mappa dell\'hotel', this.tabs([['diario', 'Diario'], ['mappa', 'Mappa']], 'mappa'), h('p', { class: 'muted', text: 'Tocca un posto aperto per andarci. In verde i luoghi all\'aperto.' }), grid);
  }

  /* ---------- armadio ---------- */
  wardrobe() {
    const G = this.G, S = G.state;
    const L = S.look;
    const swatches = (key) => h('div', { class: 'swatches', role: 'radiogroup', 'aria-label': key }, PALETTE[key].map((c) => h('button', {
      class: 'sw' + (L[key] === c ? ' on' : ''), style: 'background:' + c, 'aria-label': c, role: 'radio', 'aria-checked': L[key] === c ? 'true' : 'false',
      onclick: () => { L[key] = c; this.hooks.refreshLook(); this.hooks.sfx('tap'); this.wardrobe(); }
    })));
    const shopRow = (list, kind, cur) => h('div', { class: 'items' }, list.map((it) => {
      const owned = S.owned[kind].includes(it.id);
      const ok = G.canBuy(kind, it.id);
      const label = owned ? (cur === it.id ? 'Indossato' : 'Indossa') : ok.reason === 'locked' ? '🔒' : ok.reason === 'season' ? 'Solo a dicembre' : it.cost + ' 🪙';
      return h('button', {
        class: 'item' + (cur === it.id ? ' on' : '') + (owned ? '' : ' shop'), disabled: !owned && !ok.ok,
        onclick: () => {
          if (!owned) { const r = G.buy(kind, it.id); if (!r.ok) { this.ui.toast(r.reason === 'coins' ? 'Servono più monete: gioca con gli ospiti.' : 'Non ancora.'); return; } this.hooks.sfx('coin'); }
          if (kind === 'hair') L.hairStyle = it.id; else L.acc = it.id;
          this.hooks.refreshLook(); this.wardrobe();
        }
      }, h('b', { text: it.name }), h('small', { text: label }));
    }));
    this.show('Armadio',
      h('section', { class: 'card' }, h('h4', { text: 'Pelle' }), swatches('skin'), h('h4', { text: 'Capelli' }), swatches('hair'), h('h4', { text: 'Maglia' }), swatches('top'), h('h4', { text: 'Pantaloni' }), swatches('pants')),
      h('section', { class: 'card' }, h('h4', { text: 'Taglio' }), shopRow(HAIRS, 'hair', L.hairStyle)),
      h('section', { class: 'card' }, h('h4', { text: 'Accessori' }), shopRow(ACCS, 'acc', L.acc)),
      h('p', { class: 'muted', text: 'Le monete si guadagnano solo giocando: minigiochi, desideri esauditi, chiacchiere del giorno.' }));
  }

  /* ---------- borsa e camera ---------- */
  bag() {
    const G = this.G, S = G.state;
    const gifts = Object.entries(S.gifts);
    const fur = FURNITURE.filter((f) => !f.fixed);
    const inCamera = S.room === 'camera';
    this.show('Borsa',
      h('section', { class: 'card' }, h('h4', { text: 'Regali' }), gifts.length ? h('div', { class: 'items' }, gifts.map(([id, n]) => h('div', { class: 'item' }, h('span', { class: 'gi', text: GIFT_ICON[id] || '🎁' }), h('b', { text: byId(GIFTS, id).name }), h('small', { text: '× ' + n })))) : h('p', { class: 'muted', text: 'Niente regali. Al Bar, Gigi ne vende di buoni.' }),
        h('p', { class: 'muted', text: 'Per regalare, tocca un ospite e scegli «Regala». Un regalo al giorno per ospite.' })),
      h('section', { class: 'card' }, h('h4', { text: 'Mobili per la tua camera' }),
        h('div', { class: 'items' }, fur.map((f) => {
          const owned = S.owned.furniture[f.id] || 0;
          const free = G.freeToPlace(f.id);
          return h('div', { class: 'item fur' }, this.thumb(f.id), h('b', { text: f.name }),
            h('small', { text: owned ? 'Hai ' + owned + (free ? ' · ' + free + ' da mettere' : '') : f.cost + ' 🪙' }),
            h('div', { class: 'row' },
              h('button', { class: 'mini', onclick: () => { const r = G.buy('furniture', f.id); if (!r.ok) { this.ui.toast(r.reason === 'coins' ? 'Servono più monete.' : 'Non si può.'); return; } this.hooks.sfx('coin'); this.bag(); } }, 'Compra'),
              owned && free && inCamera ? h('button', { class: 'mini', onclick: () => { if (G.placeAuto(f.id)) { this.hooks.sfx('place'); this.hooks.roomChanged(); this.bag(); } else this.ui.toast('Non c\'è più spazio libero.'); } }, 'Metti') : null));
        })),
        inCamera ? h('button', { class: 'wide', onclick: () => this.editor() }, '🛠️ Sposta i mobili') : h('p', { class: 'muted', text: 'Per arredare vai nella tua camera.' })));
  }
  editor(sel = 0) {
    const G = this.G, S = G.state;
    const list = S.camera.map((p, i) => ({ ...p, i })).filter((p) => !(byId(FURNITURE, p.id) || {}).fixed);
    if (!list.length) { this.show('Sposta i mobili', h('p', { class: 'muted', text: 'Non hai ancora messo mobili. Comprali nella Borsa e premi «Metti».' })); return; }
    sel = Math.min(sel, list.length - 1);
    const p = list[sel];
    const move = (dc, dr, rot) => {
      const nd = rot ? (p.dir ? 0 : 1) : p.dir || 0;
      if (G.moveItem(p.i, p.c + dc, p.r + dr, nd)) { this.hooks.sfx('place'); this.hooks.roomChanged(); }
      else this.hooks.sfx('nope');
      this.editor(sel);
    };
    const pad = h('div', { class: 'pad' },
      h('button', { 'aria-label': 'Su a sinistra', onclick: () => move(0, -1) }, '↖'), h('button', { 'aria-label': 'Su a destra', onclick: () => move(-1, 0) }, '↗'),
      h('button', { 'aria-label': 'Giù a sinistra', onclick: () => move(1, 0) }, '↙'), h('button', { 'aria-label': 'Giù a destra', onclick: () => move(0, 1) }, '↘'));
    // nota: c cresce verso il basso a destra, r verso il basso a sinistra
    pad.children[1].onclick = () => move(0, -1);
    pad.children[0].onclick = () => move(-1, 0);
    pad.children[2].onclick = () => move(0, 1);
    pad.children[3].onclick = () => move(1, 0);
    this.show('Sposta i mobili',
      h('div', { class: 'items' }, list.map((q, k) => h('button', { class: 'item fur' + (k === sel ? ' on' : ''), onclick: () => this.editor(k) }, this.thumb(q.id, 40), h('small', { text: byId(FURNITURE, q.id).name })))),
      h('section', { class: 'card center' }, h('b', { text: byId(FURNITURE, p.id).name }), pad,
        h('div', { class: 'row' }, h('button', { class: 'mini', onclick: () => move(0, 0, true) }, '⟳ Ruota'),
          h('button', { class: 'mini', onclick: () => { G.removeItem(p.i); this.hooks.roomChanged(); this.editor(0); } }, 'Togli'))),
      h('p', { class: 'muted', text: 'Gli ospiti a cui piace un mobile della tua camera passano a trovarti.' }));
  }

  /* ---------- negozi e regali ---------- */
  shop(where) {
    const G = this.G, S = G.state;
    const list = GIFTS.filter((g) => g.shop === where);
    const title = where === 'bar' ? 'Bancone di Gigi' : where === 'cucina' ? 'Cucina di Sergio' : 'Fiori di Nina';
    this.show(title, h('p', { class: 'muted', text: 'Monete: ' + S.coins }), h('div', { class: 'items' }, list.map((g) => h('button', {
      class: 'item shop', disabled: !G.canBuy('gift', g.id).ok,
      onclick: () => { const r = G.buy('gift', g.id); if (r.ok) { this.hooks.sfx('coin'); this.shop(where); } else this.ui.toast('Servono più monete.'); }
    }, h('span', { class: 'gi', text: GIFT_ICON[g.id] }), h('b', { text: g.name }), h('small', { text: g.cost + ' 🪙 · ne hai ' + (S.gifts[g.id] || 0) })))));
  }
  giftPicker(id, onPick) {
    const S = this.G.state;
    const g = S.guests[id];
    const known = Object.fromEntries((g.known || []).map((k) => k.split(':')));
    this.show('Regala a ' + GUESTS[id].name, h('div', { class: 'items' }, Object.entries(S.gifts).map(([gid, n]) => h('button', {
      class: 'item', onclick: () => { this.close(); onPick(gid); }
    }, h('span', { class: 'gi', text: GIFT_ICON[gid] }), h('b', { text: byId(GIFTS, gid).name }), h('small', { text: '× ' + n + (known[gid] === 'love' ? ' · lo adora' : known[gid] === 'nope' ? ' · non gli piace' : '') })))));
  }

  /* ---------- menu ---------- */
  menu() {
    const G = this.G, S = G.state;
    const st = S.settings;
    const toggle = (key, label) => h('label', { class: 'toggle' }, h('span', { text: label }), h('input', { type: 'checkbox', checked: st[key] ? true : null, onchange: (e) => { st[key] = e.target.checked; this.hooks.audio.apply(st); } }));
    const select = (key, label, opts) => h('label', { class: 'toggle' }, h('span', { text: label }), h('select', { onchange: (e) => { st[key] = e.target.value; this.onSettings && this.onSettings(); } }, opts.map(([v, t]) => h('option', { value: v, selected: st[key] === v ? true : null }, t))));
    const code = encodeRoom(S.cameraName, 'Camera di ' + (S.nick || 'un ospite'), S.camera);
    const out = h('textarea', { class: 'code', readonly: true, rows: 3, 'aria-label': 'Codice della tua camera' });
    out.value = code;
    const inp = h('textarea', { class: 'code', rows: 3, placeholder: 'Incolla qui il codice di una camera', 'aria-label': 'Codice da importare' });
    const res = h('p', { class: 'muted' });
    this.show('Menu',
      h('section', { class: 'card' }, h('h4', { text: 'Suoni e movimento' }), toggle('music', 'Musica'), toggle('sound', 'Effetti'),
        select('motion', 'Animazioni', [['auto', 'Come il sistema'], ['full', 'Tutte'], ['reduce', 'Ridotte']]),
        select('quality', 'Qualità', [['auto', 'Automatica'], ['high', 'Alta']])),
      h('section', { class: 'card' }, h('h4', { text: 'Condividi la tua camera' }), h('label', { class: 'toggle' }, h('span', { text: 'Nome' }), h('input', { type: 'text', maxlength: 20, value: S.cameraName, oninput: (e) => { S.cameraName = e.target.value.replace(/[<>]/g, '').slice(0, 20); } })), out,
        h('button', { class: 'mini', onclick: async () => { try { await navigator.clipboard.writeText(out.value); this.ui.toast('Codice copiato.'); } catch (e) { out.select(); } } }, 'Copia'),
        h('h4', { text: 'Visita una camera' }), inp,
        h('button', { class: 'mini', onclick: () => { const r = decodeRoom(inp.value); if (!r) { res.textContent = 'Codice non valido.'; return; } res.textContent = '«' + r.name + '»: ' + r.items.length + ' mobili' + (r.legacy ? ' (codice della versione 0.1)' : '') + '.'; this.close(); this.hooks.visitFriend(r); } }, 'Apri'), res),
      h('section', { class: 'card' }, h('h4', { text: 'Il tuo nome' }), h('input', { type: 'text', maxlength: 16, value: S.nick, 'aria-label': 'Nome', oninput: (e) => { S.nick = e.target.value.replace(/[<>\u0000-\u001f]/g, '').slice(0, 16); } }),
        h('button', { class: 'mini', onclick: () => { this.close(); this.wardrobe(); } }, 'Armadio')),
      h('section', { class: 'card' }, h('h4', { text: 'Informazioni' }), h('p', { class: 'muted', text: 'Gli ospiti del Miraggio sono personaggi del gioco, non persone reali. Il salvataggio resta solo su questo dispositivo. Le monete si guadagnano solo giocando.' }), h('p', { class: 'muted', text: 'Miraggio Hotel 0.3.0' })));
  }

  /* ---------- benvenuto, emote, chat, finale ---------- */
  welcome() {
    return new Promise((resolve) => {
      const S = this.G.state;
      const name = h('input', { type: 'text', maxlength: 16, placeholder: 'Il tuo nome', 'aria-label': 'Il tuo nome', autocomplete: 'nickname' });
      const go = () => {
        S.nick = (name.value || '').replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, 16) || 'Ospite';
        this._onClose = resolve;
        this.close();
        this.G.badge('arrivo');
      };
      this.show('Benvenuto al Miraggio', h('p', { text: 'Un piccolo hotel sul mare che non compare su nessuna mappa. Gli ospiti ti aspettavano.' }), name,
        h('h4', { text: 'Il tuo look (puoi cambiarlo quando vuoi)' }),
        h('div', { class: 'swatches' }, this.G.state && PALETTE.top.map((c) => h('button', { class: 'sw' + (S.look.top === c ? ' on' : ''), style: 'background:' + c, 'aria-label': 'Maglia ' + c, onclick: (e) => { S.look.top = c; this.hooks.refreshLook(); for (const b of e.target.parentNode.children) b.classList.toggle('on', b === e.target); } }))),
        h('div', { class: 'swatches' }, PALETTE.skin.map((c) => h('button', { class: 'sw' + (S.look.skin === c ? ' on' : ''), style: 'background:' + c, 'aria-label': 'Pelle ' + c, onclick: (e) => { S.look.skin = c; this.hooks.refreshLook(); for (const b of e.target.parentNode.children) b.classList.toggle('on', b === e.target); } }))),
        h('button', { class: 'wide primary', onclick: go }, 'Entra nell\'hotel'));
      $('#panelClose').hidden = true;
      const restore = this._onClose;
      this._onClose = () => { $('#panelClose').hidden = false; resolve(); if (restore) restore(); };
      name.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    });
  }
  emotes() {
    this.show('Emote', h('div', { class: 'emotes' }, EMOTES.map(([id, ic, label]) => h('button', { class: 'emote', onclick: () => { this.close(); this.hooks.emote(id); } }, h('span', { text: ic }), h('small', { text: label })))),
      h('p', { class: 'muted', text: 'Gli ospiti vicini reagiscono. Ognuno ha un\'emote preferita.' }));
  }
  chat() {
    const bar = $('#chatbar');
    const input = $('#chatInput');
    bar.classList.add('on');
    input.value = '';
    input.focus();
    const done = (send) => {
      if (send) this.hooks.chat(input.value);
      bar.classList.remove('on');
      input.blur();
      bar.onsubmit = null;
    };
    bar.onsubmit = (e) => { e.preventDefault(); done(true); };
    $('#chatClose').onclick = () => done(false);
    // la tastiera dell'iPhone: segui il visualViewport
    const vv = window.visualViewport;
    if (vv) {
      const fit = () => { bar.style.bottom = Math.max(0, window.innerHeight - vv.height - vv.offsetTop) + 'px'; };
      vv.onresize = fit; vv.onscroll = fit; fit();
    }
  }
  ending() {
    const S = this.G.state;
    const e = ENDINGS[S.story.ending];
    this.show('Fine… e inizio', h('div', { class: 'card center' }, h('div', { class: 'kicker', text: 'Finale' }), h('h3', { text: e.title }),
      h('p', { text: 'Hai scritto l\'ultima pagina del Registro. Ora il Miraggio è casa: gli ospiti hanno nuovi desideri, e ogni giorno qualcosa da raccontarti.' }),
      h('p', { class: 'muted', text: 'Nel Diario trovi i desideri nuovi degli ospiti.' })));
  }
}
