/**
 * Nico's phone: the story so far, which bars are open now, the town's
 * calendar, the golden anolini, the numbers, and the settings.
 */
import { STORY, WHO } from './missions.js';
import { euro, rankOf, RANKS, clockText, dayText, isOpen, opensIn, DAYS_SHORT } from './logic.js';
import { QUALITY } from './engine.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const KIND = { cafe: 'Caffè', bar: 'Bar', pub: 'Pub', ice_cream: 'Gelateria', fast_food: 'Spuntini', restaurant: 'Ristorante' };
const mins = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`);

export class Phone {
  constructor(game) {
    this.game = game;
    this.tab = 'storia';
    this.el = document.querySelector('#phone');
    this.el.addEventListener('click', (e) => {
      const t = e.target.closest('[data-tab]');
      if (t) { this.tab = t.dataset.tab; this.render(); return; }
      const go = e.target.closest('[data-go]');
      if (go) {
        const [x, z] = go.dataset.go.split(',').map(Number);
        this.game.setWaypoint(x, z);
        this.game.hud.close();
        this.game.hud.toast('Percorso impostato sul navigatore');
        return;
      }
      const q = e.target.closest('[data-quality]');
      if (q) { this.game.setQuality(q.dataset.quality); this.render(); return; }
      if (e.target.closest('[data-sound]')) { this.game.toggleSound(); this.render(); return; }
      if (e.target.closest('[data-reset]')) { if (confirm('Ricominciare da capo? Il salvataggio verrà cancellato.')) this.game.reset(); return; }
      if (e.target.closest('[data-close]')) this.game.hud.close();
    });
  }
  render() {
    const g = this.game, s = g.save;
    const tabs = [['storia', 'Storia'], ['bar', 'Aperti ora'], ['eventi', 'Eventi'], ['anolini', 'Anolini'], ['me', 'Io'], ['opzioni', 'Opzioni']];
    let body = '';
    if (this.tab === 'storia') {
      const cur = STORY[s.story];
      body = `<h3>La Riapertura del Bar Aurora</h3>
        <p class="note">${s.story >= STORY.length ? 'Il Bar Aurora è aperto. Passa al banco quando vuoi: il caffè per te è sempre offerto.' : 'Riapri il bar del nonno entro la Festa di San Donnino.'}</p>
        <ol class="story">${STORY.map((m, i) => `<li class="${i < s.story ? 'done' : i === s.story ? 'now' : ''}"><b>${esc(m.title)}</b>${i <= s.story ? `<span>${esc(m.brief)}</span>` : ''}${i === s.story && m.needs ? `<em>Serve: ${m.needs.money ? euro(m.needs.money) : ''}${m.needs.money && m.needs.fame ? ' e ' : ''}${m.needs.fame ? `fama ${m.needs.fame}` : ''}</em>` : ''}</li>`).join('')}</ol>
        ${cur ? `<button class="go" data-go="${g.missions.startPoint(cur).x},${g.missions.startPoint(cur).z}">Navigatore: ${esc(WHO[cur.who])}</button>` : ''}`;
    } else if (this.tab === 'bar') {
      const f = g.focus;
      const bars = g.world.places.filter((p) => p.cat === 'food' && p.door).map((p) => ({ p, d: Math.hypot(p.x - f.x, p.z - f.z), open: isOpen(p.week, s.clock) }))
        .sort((a, b) => (b.open - a.open) || a.d - b.d).slice(0, 40);
      body = `<h3>Bar e ristoranti · ${dayText(s.clock)} ${clockText(s.clock)}</h3><p class="note">Gli orari sono quelli di OpenStreetMap; dove mancano, quelli tipici del locale.</p>
        <ul class="list">${bars.map(({ p, d, open }) => `<li class="${open ? 'open' : 'closed'}"><button data-go="${p.door[0]},${p.door[1]}"><b>${esc(p.name)}</b><span>${KIND[p.kind] || ''} · ${Math.round(d)} m · ${open ? 'aperto' : `apre fra ${mins(opensIn(p.week, s.clock))}`}</span></button></li>`).join('')}</ul>`;
    } else if (this.tab === 'eventi') {
      body = `<h3>Cosa succede a Fidenza</h3><ul class="list">${g.events.agenda().map((e) => `<li class="${e.now ? 'open' : ''}"><div><b>${esc(e.name)}</b><span>${e.now ? 'Adesso!' : `fra ${mins(e.next)}`} · ${e.days.map((d) => DAYS_SHORT[d]).join(', ')} ${clockText(e.from)}–${clockText(e.to)}</span></div></li>`).join('')}</ul>
        <p class="note">Al mercato c'è più gente; all'aperitivo le mance delle consegne raddoppiano; alla Notte Bianca si balla sul palco; la domenica mattina c'è il raduno d'epoca e, all'alba, la mongolfiera.</p>`;
    } else if (this.tab === 'anolini') {
      const A = g.missions.anolini, got = new Set(s.anolini), hints = new Set(s.hints || []);
      body = `<h3>Anolini d'oro · ${got.size}/${A.length}</h3><p class="note">Sono nascosti vicino ai monumenti, nei parchi e sui tetti (quelli si prendono solo in volo). I baristi a volte sanno dove: chiedi un pettegolezzo.</p>
        <ul class="grid">${A.map((a) => `<li class="${got.has(a.id) ? 'got' : hints.has(a.id) ? 'hint' : ''}">${got.has(a.id) ? '🥟' : hints.has(a.id) ? `<button data-go="${a.x},${a.z}">?</button>` : '·'}</li>`).join('')}</ul>`;
    } else if (this.tab === 'me') {
      const next = RANKS.find(([f]) => f > s.fame);
      body = `<h3>Nico</h3><dl class="stats">
        <dt>Soldi</dt><dd>${euro(s.money)}</dd><dt>Fama</dt><dd>${Math.floor(s.fame)} · ${rankOf(s.fame)}${next ? ` (prossimo: ${next[1]} a ${next[0]})` : ''}</dd>
        <dt>Consegne</dt><dd>${s.deliveries}</dd><dt>Caffè bevuti</dt><dd>${s.stats.coffees}</dd><dt>Strada fatta</dt><dd>${s.stats.km.toFixed(1)} km</dd>
        <dt>Multe</dt><dd>${s.stats.fines}</dd><dt>Balli</dt><dd>${s.stats.dances}</dd>
        <dt>Corse di Giada</dt><dd>${Object.values(s.races).length ? Object.entries(s.races).map(([k, t]) => `${Number(k) + 1}: ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`).join(' · ') : '—'}</dd>
        <dt>Voli di Tullio</dt><dd>${Object.values(s.flights).length ? Object.entries(s.flights).map(([k, t]) => `${Number(k) + 1}: ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`).join(' · ') : '—'}</dd>
        <dt>Officina</dt><dd>motore +${s.upgrades.motore}${s.upgrades.clacson ? ' · clacson musicale' : ''}</dd></dl>`;
    } else {
      body = `<h3>Opzioni</h3><p>Qualità grafica</p><div class="seg">${Object.entries(QUALITY).map(([k, q]) => `<button data-quality="${k}" class="${g.engine.q === k ? 'on' : ''}">${q.label}</button>`).join('')}</div>
        <p><button data-sound>${g.audio.on ? 'Audio: acceso' : 'Audio: spento'}</button></p>
        <h3>Comandi</h3><p class="note">WASD o frecce: muoversi e guidare · Shift: correre, gas in volo · Spazio: freno a mano, decollo, bruciatore · Q: giù · E: azione, salire e scendere · H: clacson · R: radio · M: mappa · T: telefono · C: telecamera · X: caffè ristretto (rallenta il tempo) · Esc: pausa. Sul telefono: levetta a sinistra, pulsanti a destra, trascina per guardarti intorno.</p>
        <p><button data-reset class="danger">Ricomincia da capo</button></p>
        <p class="note">Mappa © OpenStreetMap contributors (ODbL) · Altezze DBTR © Regione Emilia-Romagna (CC BY 4.0) · three.js (MIT). Personaggi, storia, locali della storia, modelli e suoni sono originali.</p>`;
    }
    this.el.innerHTML = `<div class="phone"><header><b>📱 ${clockText(s.clock)}</b><button data-close aria-label="Chiudi">✕</button></header>
      <nav>${tabs.map(([k, l]) => `<button data-tab="${k}" class="${this.tab === k ? 'on' : ''}">${l}</button>`).join('')}</nav><section>${body}</section></div>`;
  }
}
