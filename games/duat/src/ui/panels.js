/* Everything that stops the night for a moment: words, brazier, shop, settings, Senet, endings. */
import { $, el } from './dom.js';
import { STAT_KEYS } from '../sim/stats.js';
import { playSenet } from './senet-ui.js';

export function createPanels({ G }) {
  const t = (...a) => G.t(...a); let stack = null, typing = null, sheetBack = null;
  const btn = (text, fn, props = {}) => el('button', { type: 'button', onclick: () => { G.audio.unlock(); G.audio.sfx.ui(); fn(); }, ...props, text });
  const focus = root => { const b = root.querySelector('[autofocus]') || root.querySelector('button:not([disabled])'); b?.focus({ preventScroll: true }); };
  const hideAll = () => { for (const k of ['dialogue', 'sheet', 'ending', 'title']) $(k).hidden = true; clearInterval(typing); typing = null; stack = null; };

  /* words, letter by letter; a touch completes them */
  function talk(ui) {
    hideAll(); const box = $('dialogue'), text = $('dlg-text'), ch = $('dlg-choices'); box.hidden = false; $('dlg-name').textContent = ui.speaker; ch.replaceChildren(); box.classList.toggle('serpent', !!ui.serpent);
    let i = 0; const full = ui.text, k = ui.npc === 'behemoth' ? 1.5 : ui.npc ? 0.9 : 0;
    const show = () => { clearInterval(typing); typing = null; text.replaceChildren(document.createTextNode(full)); if (ui.choices.length) ch.replaceChildren(...ui.choices.map((c, n) => btn(c, () => pick(n)))); else ch.replaceChildren(btn(t(ui.kind === 'talk' && ui.npc ? 'btn.next' : 'btn.close'), () => pick(0), { class: 'next' })); focus(ch); };
    const pick = n => { G.J.choose(n); G.ui(); };
    const ghost = el('span', { class: 'ghost', 'aria-hidden': 'true' }), seen = document.createTextNode(''); text.replaceChildren(seen, ghost); ghost.textContent = full;
    if (G.settings.motion === false || full.length < 3) { show(); return; }
    typing = setInterval(() => { i += 2; seen.data = full.slice(0, i); ghost.textContent = full.slice(i); if (k && i % 8 === 0) G.audio.sfx.talk(k); if (i >= full.length) show(); }, 24);
    box.onclick = e => { if (typing && !e.target.closest('button')) show(); }; box.scrollTop = 0; text.scrollTop = 0; ch.replaceChildren(btn('…', show, { class: 'next', 'aria-label': t('btn.skip') })); focus(ch);
  }

  function sheet(title, body, { back = null, wide = false, cls = '' } = {}) {
    hideAll(); const s = $('sheet'); s.hidden = false; s.className = `screen ${cls}${wide ? ' wide' : ''}`; stack = back; sheetBack = back;
    $('sheet-title').textContent = title; const b = $('sheet-body'); b.replaceChildren(...body.flat().filter(Boolean)); b.scrollTop = 0; $('sheet-back').hidden = !back; focus($('sheet'));
  }
  $('sheet-back').addEventListener('click', () => { G.audio.sfx.ui(); sheetBack?.(); });

  function brazier() {
    const J = G.J, s = J.state, b = J.ui?.b || G.lastBrazier; G.lastBrazier = b;
    const cat = J.npcs.some(n => n.id === 'behemoth' && n.at === b.id && !n.gone);
    sheet(t('brazier.title'), [el('p', { class: 'info', text: t('brazier.info', { lv: J.level(), ka: s.ka, tier: t(`tier.${J.tier()}`) }) }), el('p', { class: 'quote', text: J.ui?.text || '' }),
      el('div', { class: 'menu' }, btn(t('brazier.grow') + (s.ka >= J.levelCost() ? ' ●' : ''), grow), btn(t('brazier.gear'), () => gear(brazier)), J.lit().length > 1 && btn(t('brazier.travel'), travel), cat && btn(t('brazier.cat'), () => { J.ui = null; J.talkCat(b.id); G.ui(); }), btn(t('btn.codex'), () => codex(brazier)), btn(t('btn.leave'), () => { J.close(); G.ui(); }, { class: 'main', autofocus: true }))], { back: () => { J.close(); G.ui(); } });
  }
  function grow() {
    const J = G.J, s = J.state, cost = J.levelCost();
    sheet(t('brazier.grow'), [el('p', { class: 'info', text: t('brazier.cost', { ka: s.ka, cost }) }), el('div', { class: 'rows' }, STAT_KEYS.map(k => el('div', { class: 'row' }, el('div', {}, el('b', { text: `${t(`stat.${k}`)} ${s.stats[k]}` }), el('small', { text: t(`stat.${k}Text`) })), btn('+', () => { if (J.raise(k)) { G.audio.sfx.level(); grow(); $('sheet-body').querySelectorAll('.row button')[STAT_KEYS.indexOf(k)]?.focus(); } }, { disabled: s.ka < cost || s.stats[k] >= 40, 'aria-label': `+1 ${t(`stat.${k}`)}` }))))], { back: brazier });
  }
  function travel() { const J = G.J, W = G.W; sheet(t('travel.title'), [el('p', { class: 'quote', text: t('travel.text') }), el('div', { class: 'menu' }, J.lit().map(id => { const z = G.brazierZone[id], here = id === J.state.brazier; return btn(`${t('hour', { h: G.zones[z].hour })} · ${W.braziers?.[id] || W.zones[z].name}${here ? ` (${t('travel.here')})` : ''}`, () => G.go(() => J.travel(id), z), { disabled: here }); }))], { back: brazier }); }
  function gear(back) {
    const J = G.J, s = J.state, W = G.W, opt = (on, text, fn, sub) => el('button', { type: 'button', class: on ? 'on' : '', 'aria-pressed': String(on), onclick: () => { fn(); G.audio.sfx.ui(); gear(back); } }, el('b', { text }), sub && el('small', { text: sub }));
    sheet(t('gear.title'), [el('h3', { text: t('gear.right') }), el('div', { class: 'grid' }, s.weapons.map(w => opt(s.weapon === w, W.weapons[w].name, () => J.wield(w), W.weapons[w].text))),
      el('h3', { text: t('gear.left') }), s.weapon === 'twin' ? el('p', { text: t('gear.twin') }) : el('div', { class: 'grid' }, opt(s.leftHand === 'buckler', t('gear.buckler'), () => J.hold('buckler')), s.items.includes('papyrus') || s.spells.includes('ra_utterance') ? opt(s.leftHand === 'papyrus', t('gear.papyrus'), () => J.hold('papyrus')) : null),
      s.spells.length ? el('h3', { text: t('gear.spell') }) : null, s.spells.length ? el('div', { class: 'grid' }, s.spells.filter(q => q !== 'ra_utterance' || s.leftHand === 'papyrus').map(q => opt(s.spell === q, W.spells[q].name, () => J.prepare(q), W.spells[q].text))) : null,
      el('h3', { text: t('gear.amulets', { n: s.equipped.length }) }), s.amulets.length ? el('div', { class: 'grid' }, s.amulets.map(a => opt(s.equipped.includes(a), W.amulets[a].name, () => J.wear(a), W.amulets[a].text))) : el('p', { text: t('gear.none') })], { back, wide: true });
  }
  function shop() {
    const J = G.J, s = J.state, W = G.W, list = [...Object.entries(W.weapons).filter(([k, d]) => d.cost && !s.weapons.includes(k)).map(([k, d]) => ['weapon', k, d]), ...Object.entries(W.amulets).filter(([k, d]) => d.cost && !s.amulets.includes(k)).map(([k, d]) => ['amulet', k, d])], done = () => { J.close(); G.ui(); };
    sheet(t('shop.title'), [el('p', { class: 'info', text: `${t('hud.ka')}: ${s.ka}` }), list.length ? el('div', { class: 'rows' }, list.map(([kind, id, d]) => el('div', { class: 'row' }, el('div', {}, el('b', { text: d.name }), el('small', { text: d.text })), btn(String(d.cost), () => { if (J.buy(kind, id)) shop(); }, { disabled: s.ka < d.cost, 'aria-label': `${t('btn.buy')}: ${d.name}, ${d.cost} Ka` })))) : el('p', { class: 'quote', text: t('shop.sold') })], { back: done });
  }
  function codex(back) {
    const J = G.J, s = J.state, W = G.W;
    sheet(t('btn.codex'), [el('p', { class: 'info', text: `${t('codex.truths', { n: s.altars.length })} · ${t('codex.endings', { n: J.secrets.endings.length })} · ${t('codex.deaths', { n: s.deaths })}` }),
      el('h3', { text: t('codex.names') }), ...Object.keys(W.names).map(k => el('details', {}, el('summary', { text: s.names.includes(k) ? W.names[k].name : `𓍷 ${t('codex.unknown')}` }), s.names.includes(k) && el('p', { text: W.names[k].text }))),
      s.items.length ? el('h3', { text: t('codex.items') }) : null, ...s.items.map(i => el('p', { class: 'item' }, el('b', { text: W.items[i]?.name || i }), document.createTextNode(` ${W.items[i]?.text || ''}`))),
      el('h3', { text: t('codex.about') }), ...G.order.filter(z => s.flags[`seen_${z}`] || z === 'shore').map(z => el('details', {}, el('summary', { text: `${t('hour', { h: G.zones[z].hour })} · ${W.zones[z].name}` }), el('p', { text: W.zones[z].lore || '' })))], { back, wide: true });
  }
  function settings(back) {
    const S = G.settings, save = () => G.applySettings(), sl = (k, a, b, st, f = v => `${Math.round(v * 100)}%`) => { const o = el('output', { text: f(S[k]) }); return el('label', { class: 'set' }, el('span', { text: t(`set.${k === 'opacity' ? 'opacity' : k}`) }), el('input', { type: 'range', min: a, max: b, step: st, value: S[k], oninput: e => { S[k] = Number(e.target.value); o.textContent = f(S[k]); save(); } }), o); };
    const ck = k => el('label', { class: 'set check' }, el('span', { text: t(`set.${k}`) }), el('input', { type: 'checkbox', checked: S[k] ? true : null, onchange: e => { S[k] = e.target.checked; save(); } }));
    const sel = (k, opts, cur, fn) => el('label', { class: 'set' }, el('span', { text: t(k) }), el('select', { onchange: e => fn(e.target.value) }, opts.map(([v, n]) => el('option', { value: v, selected: v === cur ? true : null, text: n }))));
    sheet(t('set.title'), [
      sel('ui.lang', [['it', 'Italiano'], ['en', 'English']], G.lang, async v => { await G.setLang(v); settings(back); }),
      G.J && sel('set.difficulty', ['story', 'gentle', 'classic', 'granite'].map(d => [d, t(`diff.${d}`)]), G.J.state.difficulty, v => G.J.setDifficulty(v)), sl('music', 0, 1, 0.05), sl('sfx', 0, 1, 0.05), sl('sens', 0.4, 2.2, 0.1), ck('invert'),
      sel('set.view', [['third', t('set.third')], ['first', t('set.first')]], S.view, v => { S.view = v; save(); }), sel('set.quality', ['auto', 'low', 'medium', 'high'].map(q => [q, t(`set.q_${q === 'medium' ? 'mid' : q}`)]), S.quality, v => { S.quality = v; save(); }),
      ck('left'), sl('size', 0.75, 1.35, 0.05), sl('pos', 0, 1, 0.05), sl('opacity', 0.25, 1, 0.05), sl('text', 0.85, 1.4, 0.05), sl('shake', 0, 1, 0.1), ck('flash'), ck('contrast'), ck('motion'), ck('assist'), ck('relock'), ck('keepKa'), ck('tips'), ck('haptic'), ck('fps')], { back, wide: true });
  }
  const help = back => sheet(t('help.title'), [el('p', { text: t('help.touch') }), el('p', { text: t('help.keys') }), el('p', { text: t('help.heart') })], { back });
  function pause() { const c = () => G.resume(); sheet(t('pause.title'), [el('p', { class: 'info', text: `${t('hour', { h: G.J.zone.hour })} · ${G.W.zones[G.J.zone.id].name}` }), el('div', { class: 'menu' }, btn(t('btn.resume'), c, { class: 'main', autofocus: true }), btn(t('btn.codex'), () => codex(pause)), btn(t('btn.settings'), () => settings(pause)), btn(t('btn.help'), () => help(pause)), btn(t('btn.title'), () => G.toTitle())), el('p', { class: 'quote', text: t('pause.saved') })], { back: c }); }
  function dead() { const J = G.J, d = J.state.drop; sheet(t('dead.title'), [el('p', { text: t('dead.text') }), d && el('p', { class: 'info', text: t('dead.drop', { n: d.ka }) }), el('div', { class: 'menu' }, btn(t('btn.rekindle'), () => G.go(() => J.respawn(), G.brazierZone[J.state.brazier]), { class: 'main', autofocus: true }))], { cls: 'dead' }); }
  function ending() { hideAll(); const J = G.J, E = G.W.endings[J.outcome], e = $('ending'); e.hidden = false; e.dataset.kind = J.outcome; $('ending-title').textContent = E.title; $('ending-text').replaceChildren(...String(E.text).split('\n').filter(Boolean).map(q => el('p', { text: q })), el('p', { class: 'info', text: t('ending.seen', { n: J.secrets.endings.length, d: J.state.deaths, w: J.state.heart }) })); $('ending-buttons').replaceChildren(btn(t('btn.again'), () => G.go(() => J.newCycle(), 'shore'), { class: 'main' }), btn(t('btn.title'), () => G.toTitle())); focus($('ending-buttons')); }
  function title() {
    hideAll(); const s = G.saved, x = $('title'); x.hidden = false; $('title-sub').textContent = t('title.sub');
    $('title-menu').replaceChildren(...[s && btn(t('title.cont', { h: G.zones[s.zone]?.hour || 1, zone: G.W.zones[s.zone]?.name || '' }), () => G.play(s), { class: 'main', autofocus: true }), btn(t('btn.start'), () => (s ? confirmNew() : difficulty()), { class: s ? '' : 'main' }), btn(t('btn.settings'), () => settings(title)), btn(t('btn.help'), () => help(title))].filter(Boolean));
    $('lang').replaceChildren(...['it', 'en'].map(l => el('button', { type: 'button', class: G.lang === l ? 'on' : '', 'aria-pressed': String(G.lang === l), lang: l, onclick: async () => { await G.setLang(l); title(); }, text: l === 'it' ? 'Italiano' : 'English' }))); $('home').textContent = t('title.portfolio'); $('title-note').textContent = s?.flags.migrated && !s.flags.migrated_seen ? t('title.migrated') : ''; focus(x);
  }
  const confirmNew = () => sheet(t('title.newQ'), [el('p', { text: t('title.newText') }), el('div', { class: 'menu' }, btn(t('btn.no'), title, { class: 'main', autofocus: true }), btn(t('btn.yes'), difficulty))], { back: title });
  const difficulty = () => sheet(t('title.diffQ'), [el('div', { class: 'menu diff' }, ['story', 'gentle', 'classic', 'granite'].map(d => el('button', { type: 'button', autofocus: d === 'classic' ? true : null, onclick: () => { G.audio.unlock(); G.newGame(d); } }, el('b', { text: t(`diff.${d}`) }), el('small', { text: t(`diff.${d}Text`) }))))], { back: title });
  function show() {
    const u = G.J?.ui; if (!u) { hideAll(); return; }
    ({ talk: () => talk(u), brazier, shop, dead, ending, senet: () => { hideAll(); playSenet({ G, onEnd: w => { G.J.senetDone(w); G.ui(); } }); } })[u.kind]();
  }
  function failed(retry) { sheet('DUAT', [el('p', { text: t('title.failed') }), el('div', { class: 'menu' }, btn(t('btn.retry') === 'btn.retry' ? t('title.retry') : t('btn.retry'), retry, { class: 'main' }))]); }
  return { show, title, pause, settings, hideAll, failed, back() { if (stack) stack(); else if (!$('dialogue').hidden) $('dlg-choices').querySelector('.next')?.click(); }, get open() { return ['dialogue', 'sheet', 'ending', 'title', 'senet'].some(k => !$(k).hidden); } };
}
