/* Binder: every sneaker in the catalogue, owned ones in colour, the rest as silhouettes. Lace Swap shop. */
import { $, h, tile, openModal, toast } from '../dom.js';
import { rarityRank } from '../../logic/catalog.js';
import { unlockFlair } from '../../logic/flair.js';
import { sfx } from '../audio.js';

export class BinderView {
  constructor(app) {
    this.app = app;
    this.filter = 'all';
    $('#binder-total').textContent = app.cat.sneakers.length;
    $('#flair-shop-btn').addEventListener('click', () => this.shop());
    const filters = [['all', 'All'], ['owned', 'Owned'], ...app.cat.packs.map((p) => [p.id, p.name])];
    $('#binder-filters').replaceChildren(...filters.map(([id, label]) => h('button', {
      type: 'button', 'aria-pressed': String(id === this.filter), 'data-f': id,
      onclick: (e) => { this.filter = id; [...e.target.parentNode.children].forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.f === id))); this.render(); },
    }, label)));
  }

  show() { this.render(); }
  refresh() { this.render(); }

  render() {
    const { cat, state } = this.app;
    $('#binder-count').textContent = Object.keys(state.collection).length;
    $('#lace-points').textContent = state.lacePoints;
    const themeOrder = cat.packs.map((p) => p.id);
    const list = cat.sneakers
      .filter((s) => this.filter === 'all' || (this.filter === 'owned' ? state.collection[s.sku] : s.theme === this.filter))
      .sort((a, b) => themeOrder.indexOf(a.theme) - themeOrder.indexOf(b.theme) || rarityRank(a.rarity) - rarityRank(b.rarity) || a.year - b.year);
    $('#binder-grid').replaceChildren(...list.map((s) => {
      const entry = state.collection[s.sku];
      return tile(this.app, s.sku, {
        owned: !!entry, count: entry?.n ?? 0,
        onClick: entry ? () => { sfx.tap(); this.app.viewCard(s.sku); } : () => toast(`Not in your vault yet. Look for it in ${cat.packs.find((p) => p.id === s.theme).name} packs.`),
      });
    }));
    if (!list.length) $('#binder-grid').append(h('p', { class: 'empty' }, 'Nothing here yet. Rip a pack on Drops.'));
  }

  shop() {
    const { cat, state } = this.app;
    const rows = cat.flair.map((f) => {
      const owned = state.flairUnlocked.includes(f.id);
      return h('div', { class: 'opt' },
        h('span', {}, h('b', {}, f.name), h('br'), h('small', { class: 'muted' }, f.about)),
        h('button', {
          class: owned ? 'secondary' : 'primary', type: 'button', disabled: owned || state.lacePoints < f.cost || null,
          onclick: () => {
            const r = unlockFlair(state, cat, f.id);
            if (r.ok) { sfx.holoShimmer(1); toast(`${f.name} unlocked. Apply it from any card.`); this.app.save(); this.shop(); this.render(); }
          },
        }, owned ? 'Unlocked' : `${f.cost} pts`));
    });
    openModal('Lace Swap', [
      h('p', {}, `You have ${state.lacePoints} lace points.`),
      h('p', { class: 'muted small' }, 'Every duplicate pull turns into lace points: GR 1 · QS 2 · Tier Zero 3 · Collab and Sample 5 · F&F 8 · Grail 12. Unlocked flair can be switched on for any card you own.'),
      ...rows,
    ]);
  }
}
