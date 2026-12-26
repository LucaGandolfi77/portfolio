// Identikit: clues open one at a time, from the hardest. A wrong answer melts
// away and opens the next clue.
import { h, art, btn, tint, say, press, icon } from '../ui.js';
import { t, getLang } from '../i18n.js';
import { springEl, isReduced } from '../spring.js';
import { clueScore, CLUE_POINTS } from '../core/game.js';
import * as C from '../content.js';
import { play } from '../sound.js';

export function cluesRound(ctx, { article, options, live = null }) {
  const lang = getLang();
  const clues = live || C.cluesOf(article.id, lang);
  return new Promise((done) => {
    let open = 1, used = 0, locked = false;
    const list = h('ol'), worth = h('span'), chips = h('div', { class: 'opts' });
    const box = h('section', { class: 'clue-box', 'data-glass': true, tabindex: '0', 'aria-label': t('cluesQ') },
      h('div', { class: 'head' }, h('span', { style: 'display:flex;align-items:center;gap:8px' }, art(article.cat), t('catalog')[article.cat]), worth), list,
      live ? h('p', { class: 'muted', text: t('liveTag') + ' · CC BY-SA 4.0' }) : null);
    const more = btn(t('more'), () => { play('tap'); reveal(); }, { ic: 'hint' });
    const foot = h('div', { class: 'row' }, more);
    const root = h('div', { class: 'play clues-play' }, h('h2', { class: 'q', 'data-glass': true, tabindex: '-1', text: t('cluesQ') }), box, chips, foot);
    for (const o of options) {
      const c = press(h('button', { class: 'opt', type: 'button', 'data-glass': true, 'data-id': o.id, onclick: () => guess(o, c) }, o[lang].label));
      chips.append(c);
    }
    add();
    ctx.mount(root);
    ctx.clock(() => finish(false, true));

    function add() {
      const li = h('li', { 'data-n': open, text: clues[open - 1] });
      list.append(li);
      if (!isReduced() && open > 1) { springEl(li, { y: 14, o: 0 }, { y: 0, o: 1 }); }
      box.scrollTop = box.scrollHeight;
      worth.textContent = t('worth', { n: CLUE_POINTS[used] || 0 });
      more.disabled = open >= clues.length;
      more.lastChild.textContent = more.disabled ? t('noMore') : t('more');
    }
    function reveal() {
      if (locked || open >= clues.length) return false;
      open++; used++; add(); say(clues[open - 1]); ctx.rescan(); return true;
    }
    function guess(o, chip) {
      if (locked || chip._gone) return;
      if (o.id === article.id) return finish(true, false, chip);
      play('bad'); chip._gone = true; chip.disabled = true;
      // the drop shrinks and flows into its neighbours
      springEl(chip, null, { s: 0.2, o: 0 }, { stiffness: 170, damping: 22 }).then(() => { chip.classList.add('gone'); ctx.rescan(); });
      say(t('notThis', { a: o[lang].label }));
      const left = [...chips.children].filter((c) => !c._gone).length;
      if (open < clues.length) reveal();
      else { used++; worth.textContent = t('worth', { n: CLUE_POINTS[used] || 0 }); if (used >= CLUE_POINTS.length || left <= 1) finish(false, false); }
    }
    function finish(right, late) {
      if (locked) return;
      locked = true;
      const left = ctx.stop(), score = right ? clueScore(used, left) : 0;
      ctx.mark(right, score);
      play(right ? 'good' : 'bad');
      chips.remove(); foot.remove();
      tint(box, right ? 'good' : null);
      while (open < clues.length) { open++; list.append(h('li', { 'data-n': open, text: clues[open - 1] })); }
      const name = article[lang].label;
      const title = right ? `${t('cluesRight')}: ${name} +${score}` : `${late ? t('timeUp') + '. ' : ''}${t('cluesWrong', { a: name })}`;
      root.classList.add('answered');
      root.append(ctx.verdict(right, title, [h('p', { text: C.factOf(article.id, lang) || article[lang].line }), live ? h('p', { class: 'note', text: t('liveCredit') }) : null], article,
        () => done({ kind: 'clues', right, score, max: 100, clues: right ? used + 1 : 0, ids: [article.id] })));
      ctx.rescan(); say(title);
    }
  });
}
