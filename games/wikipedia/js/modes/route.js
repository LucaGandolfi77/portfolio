// Route: reach the goal through real links between articles.
import { h, art, btn, say, press, tint } from '../ui.js';
import { t, getLang } from '../i18n.js';
import { springEl, isReduced } from '../spring.js';
import { routeScore, distancesTo, shortestPath } from '../core/game.js';
import * as C from '../content.js';
import { play } from '../sound.js';

export function routeRound(ctx, { from, to, par, graph }) {
  const lang = getLang(), name = (id) => C.ANY.get(id)[lang].label;
  const goal = C.ANY.get(to), dist = distancesTo(graph, to);
  return new Promise((done) => {
    const path = [from];
    let moves = 0, hints = 0, locked = false, hinted = null;
    const count = h('b', { text: '0' });
    const top = h('div', { class: 'goal', 'data-glass': true, 'data-tint': 'goal' }, art(goal.cat), h('div', {}, h('small', { text: t('routeQ') }), h('h2', { tabindex: '-1', text: name(to) })),
      h('div', { class: 'count' }, count, h('small', { text: `${t('moves')} · ${t('par', { n: par })}` })));
    const here = h('section', { class: 'here', 'data-glass': true, 'aria-live': 'polite' });
    const chips = h('div', { class: 'opts' });
    const undo = btn('', () => back(), { ic: 'undo', aria: t('undo') });
    const hint = btn(t('hint'), () => help(), { ic: 'hint' });
    const quit = btn('', () => finish(false, false), { ic: 'flag', aria: t('giveUp') });
    const foot = h('div', { class: 'row' }, undo, hint, quit);
    const root = h('div', { class: 'play route-play' }, top, here, chips, foot);
    draw();
    ctx.mount(root);
    ctx.clock(() => finish(false, true));

    function draw(anim) {
      const id = path[path.length - 1], a = C.ANY.get(id);
      here.replaceChildren(h('small', { text: moves ? t('here') : t('from') }), art(a.cat), h('h3', { text: a[lang].label }), h('p', { text: a[lang].line }),
        path.length > 1 ? h('p', { class: 'trail', text: path.slice(-4).map(name).join(' → ') }) : '');
      chips.replaceChildren(...graph.get(id).map((n) => press(h('button', { class: `opt${n === hinted ? ' hinted' : ''}`, type: 'button', 'data-glass': true, 'data-id': n, 'data-tint': n === to ? 'goal' : null, onclick: () => go(n) }, name(n)))));
      undo.disabled = path.length < 2; count.textContent = moves;
      if (anim) {
        ctx.rescan();
        if (!isReduced()) { springEl(here, { s: 0.86, o: 0.4 }, { s: 1, o: 1 }, { stiffness: 260, damping: 17 }); [...chips.children].forEach((c, i) => springEl(c, { y: -40, s: 0.5, o: 0 }, { y: 0, s: 1, o: 1 }, { delay: i * 0.03, stiffness: 230, damping: 19 })); }
      }
    }
    function go(n) {
      if (locked) return;
      moves++; hinted = null; path.push(n);
      if (n === to) return finish(true, false);
      play('tap'); draw(true);
    }
    function back() { if (locked || path.length < 2) return; path.pop(); moves++; hinted = null; play('tap'); draw(true); }
    function help() {
      if (locked || hinted) return;
      const id = path[path.length - 1], d = dist.get(id);
      hinted = graph.get(id).find((n) => dist.get(n) === d - 1);
      if (!hinted) return;
      hints++; const c = chips.querySelector(`[data-id="${hinted}"]`); c.classList.add('hinted'); c.focus(); say(name(hinted));
    }
    function finish(right, late) {
      if (locked) return;
      locked = true;
      const left = ctx.stop(), score = right ? routeScore(moves, par, hints, left) : 0;
      play(right ? 'good' : 'bad');
      const best = shortestPath(graph, from, to);
      chips.remove(); foot.remove(); count.textContent = moves;
      here.replaceChildren(art(goal.cat), h('h3', { text: name(to) }), h('p', { text: goal[lang].line }));
      tint(here, right ? 'good' : null);
      const title = right ? `${t('routeDone', { n: moves })} +${score}` : `${late ? t('timeUp') + '. ' : ''}${t('routeGave')}`;
      const line = (p) => h('ol', { class: 'path' }, p.map((id) => h('li', { text: name(id) })));
      const body = right && moves > par ? [line(path), h('p', { class: 'note', text: `${t('routeBest')}: ${best.map(name).join(' → ')}` })] : [line(right ? path : best), right ? h('p', { class: 'note', text: t('perfect') }) : null];
      root.classList.add('answered');
      root.append(ctx.verdict(right, title, [body, C.factOf(to, lang) ? h('p', { text: C.factOf(to, lang) }) : null, h('p', { class: 'note', text: t('linkNote') })], goal,
        () => done({ kind: 'route', right, score, max: 100, moves: right ? moves : 0, par, ids: [...new Set(right ? path : [from, to])].filter((id) => C.BY_ID.has(id)) })));
      ctx.rescan(); say(title);
    }
  });
}
