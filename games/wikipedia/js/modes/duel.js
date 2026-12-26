// More read: tap the article you think is read more. After the answer the
// glass itself becomes the chart: the two cards take space by their reads.
import { h, art, btn, icon, tint, say, press } from '../ui.js';
import { t, num, getLang } from '../i18n.js';
import { spring, isReduced } from '../spring.js';
import { duelScore } from '../core/game.js';
import * as C from '../content.js';
import { play } from '../sound.js';

export function duelRound(ctx, { a, b, winner, ratio }) {
  const lang = getLang(), v = C.views[lang];
  // the winner is recomputed in the reading language (the daily pairs agree in both)
  const win = v(a.id) > v(b.id) ? 'a' : 'b';
  return new Promise((done) => {
    let locked = false;
    const card = (x, side) => {
      const reads = h('b', { hidden: true });
      const el = press(h('button', { class: 'pick', type: 'button', 'data-glass': true, 'data-side': side, onclick: () => answer(side) },
        art(x.cat), h('h3', { text: x[lang].label }), h('p', { text: x[lang].line }), reads));
      return { el, reads, x };
    };
    const cards = { a: card(a, 'a'), b: card(b, 'b') };
    const or = h('span', { class: 'or', 'data-glass': true, 'aria-hidden': 'true', text: t('or') });
    const root = h('div', { class: 'play duel' }, h('h2', { class: 'q', 'data-glass': true, tabindex: '-1', text: t('duelQ') }), h('div', { class: 'pair' }, cards.a.el, cards.b.el, or));
    ctx.mount(root);
    ctx.clock(() => answer(null));

    function answer(side) {
      if (locked) return;
      locked = true;
      const left = ctx.stop(), right = side === win, lose = win === 'a' ? 'b' : 'a';
      const score = duelScore(right, left);
      ctx.mark(right, score);
      play(right ? 'good' : 'bad');
      or.remove();
      cards.a.el.disabled = cards.b.el.disabled = true;
      tint(cards[win].el, 'good');
      if (side && !right) tint(cards[lose].el, 'bad');
      const va = v(cards[win].x.id), vb = v(cards[lose].x.id);
      const times = num(va / vb, va / vb < 10 ? 1 : 0);
      for (const s of ['a', 'b']) {
        const c = cards[s], target = v(c.x.id);
        const n = h('span', { text: num(target) });
        c.reads.append(n, ' ', h('small', { text: t('perMonth') })); c.reads.hidden = false;
        if (!isReduced()) spring({ n: target * 0.2 }, { n: target }, (q) => { n.textContent = num(Math.max(0, Math.round(q.n))); }, { stiffness: 60, damping: 16 });
        // share of the space: square root, so the smaller one stays readable
        const share = Math.max(0.62, Math.min(1.38, 2 * Math.sqrt(target) / (Math.sqrt(va) + Math.sqrt(vb))));
        spring({ g: 1000 }, { g: share * 1000 }, (q) => { c.el.style.flexGrow = (q.g / 1000).toFixed(3); }, { stiffness: 120, damping: 13 });
      }
      const tell = C.factOf(cards[win].x.id, lang) && !C.factOf(cards[lose].x.id, lang) ? win : C.BY_ID.get(cards[lose].x.id).core ? lose : win;
      const why = t('duelWhy', { a: cards[win].x[lang].label, n: times });
      const title = side === null ? t('timeUp') : right ? t('duelRight') : t('duelWrong');
      root.classList.add('answered');
      const fact = C.factOf(cards[tell].x.id, lang);
      root.append(ctx.verdict(right, title + (score ? ` +${score}` : ''), [h('p', { text: why }), fact ? h('p', {}, h('strong', { text: cards[tell].x[lang].label + '. ' }), fact) : null], cards[tell].x, () => done({ kind: 'duel', right, score, max: 100, ids: [a.id, b.id] })));
      ctx.rescan();
      say(`${title}. ${why}`);
    }
  });
}
