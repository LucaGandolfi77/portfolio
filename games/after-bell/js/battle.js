/* Battle screen: the command menus, the 3D stage animation and the comic-panel cut-ins. All rules come from combat.js. */
import { h, $, portrait, reduced, toast, loc } from './ui.js';
import { t, i18n } from './strings.js';
import { skillName, spName } from './strings-rpg.js';
import * as C from './combat.js';
import * as P from './party.js';
import * as SIM from './sim.js';
import { SKILLS, EL_ICON, EL_COLOR, ELEMENTS } from './data/skills.js';
import { ITEMS } from './data/items.js';
import { SPECIES } from './data/echoes.js';
import { CAST } from './data/cast.js';
import * as AUDIO from './music.js';
import { saveSettings } from './save.js';
import { pageState } from './book.js';

let SPEED = 1;      // 0.5 with the fast-battle toggle
const wait = (ms) => new Promise((r) => setTimeout(r, reduced() ? Math.min(ms, 80) : ms * SPEED));
const FOE_KIND = new Set(['dmg', 'ail', 'scan', 'debuff']);
const AILN = { dizzy: '💫', scared: '😨', mute: '🤐' };
const dispName = (S, c) => c.side === 'p' ? (c.id === 'you' ? S.name : CAST[c.id]?.short || c.id) : spName(c.spc);

/** Run one battle. Resolves 'win' | 'lose' | 'run'. */
export async function runBattle({ S, V, rng, group, advantage = 'none', boss = false, dg = 'gym', onFlag = null, intro = null }) {
  const allies = P.buildAllies(S), foes = P.foeGroup(group);
  const usable = {}; for (const [k, n] of Object.entries(S.items)) if (['heal', 'cure'].includes(ITEMS[k]?.kind)) usable[k] = n;
  const B = C.createBattle({ allies, foes, rng, advantage, boss, perks: P.perksOf(S), items: usable, hype: 0, charm: SIM.statLv(S, 'charm'), canRun: !boss });
  const known = {};   // foe id -> Set of elements revealed as weak
  const ui = h('section', { class: 'screen clear battle' });
  const bars = h('div', { class: 'b-top' }), plates = h('div', { class: 'b-plates' }), floats = h('div', { class: 'b-floats' }), party = h('div', { class: 'b-party' }), cmd = h('div', { class: 'b-cmd' }), say = h('div', { class: 'b-say' }), turnTag = h('div', { class: 'b-turn' });
  const hype = h('div', { class: 'hype' }, h('b', null, t('b.hype')), h('div', { class: 'hbar' }, h('i'), h('s'), h('s', { style: { left: '100%' } })), h('span', null, '0'));
  const roundChip = h('div', { class: 'chip gold' }, 'R1');
  // fast battles: halves every pause between animations; the choice is kept in the settings
  const st = S.settings || (S.settings = {}); SPEED = st.fastBattle ? 0.5 : 1;
  const fast = h('button', { class: 'b-fast' + (st.fastBattle ? ' on' : ''), 'aria-pressed': String(!!st.fastBattle), 'aria-label': t('b.fast'), title: t('b.fast') }, '⏩');
  fast.onclick = () => { st.fastBattle = !st.fastBattle; SPEED = st.fastBattle ? 0.5 : 1; fast.classList.toggle('on', st.fastBattle); fast.setAttribute('aria-pressed', String(st.fastBattle)); saveSettings(st); AUDIO.sfx('tap'); };
  bars.append(roundChip, hype, fast);
  ui.append(bars, plates, floats, say, turnTag, cmd, party);
  $('#ui').replaceChildren(ui); await V.stageBuild({ allies, foes, dg }); V.mode = 'battle'; V.start('battle'); V.setLoop(() => placePlates());
  document.body.classList.add('in3d');

  /* ---------- party cards and plates ---------- */
  const cards = new Map();
  allies.forEach((a) => {
    const hp = h('i'), sp = h('i'), nm = h('b', null, dispName(S, a)), num = h('span', { class: 'n' });
    const card = h('div', { class: 'pcard', 'data-id': a.id }, h('div', { class: 'pav' }, portrait(a.id === 'you' ? 'me' : a.id)), h('div', { class: 'pinfo' }, nm, h('div', { class: 'bar hp' }, hp), h('div', { class: 'bar sp' }, sp), num), h('em', { class: 'ail' }));
    cards.set(a.id, { card, hp, sp, num }); party.append(card);
  });
  const plateEls = new Map();
  // weaknesses the Yearbook already knows (beaten or scanned before) show from the first turn
  foes.forEach((f) => { const el = h('div', { class: 'plate' }, h('b', null, `${spName(f.spc)} `, h('small', null, 'Lv' + f.lv)), h('div', { class: 'bar hp' }, h('i')), h('div', { class: 'weak' })); plates.append(el); plateEls.set(f.id, el); known[f.id] = new Set(f.spc && f.aff?.w && pageState(S, f.spc).weak ? f.aff.w : []); });
  function placePlates() {
    const pos = foes.filter((f) => f.alive).map((f) => ({ f, ...V.screenOf(f.id, f.tier === 'boss' ? 4.2 : 2.4), w: plateEls.get(f.id).offsetWidth, h: plateEls.get(f.id).offsetHeight })).sort((a, b) => a.x - b.x);
    for (let i = 1; i < pos.length; i++) { const a = pos[i - 1], b = pos[i]; if (b.x - b.w / 2 < a.x + a.w / 2 + 4 && Math.abs(b.y - a.y) < a.h + 4) { b.y = a.y - a.h - 6; if (b.y - b.h < 56) b.y = a.y + b.h + 6; } }   // stagger overlapping plates
    const at = new Map(pos.map((q) => [q.f.id, q]));
    for (const f of foes) { const el = plateEls.get(f.id); const p = at.get(f.id) || V.screenOf(f.id, f.tier === 'boss' ? 4.2 : 2.4); el.style.transform = `translate(${p.x}px,${p.y}px) translate(-50%,-100%)`; el.classList.toggle('gone', !f.alive); el.classList.toggle('down', f.down); }
  }
  function refresh() {
    for (const a of allies) { const c = cards.get(a.id); c.hp.style.width = (100 * a.hp / a.hpMax) + '%'; c.sp.style.width = (100 * a.sp / a.spMax) + '%'; c.num.textContent = `${a.hp}/${a.hpMax}  ·  ${a.sp} SP`; c.card.classList.toggle('dead', !a.alive); c.card.classList.toggle('down', a.down && a.alive); c.card.querySelector('.ail').textContent = a.ail ? AILN[a.ail] : ''; }
    for (const f of foes) { const el = plateEls.get(f.id); el.querySelector('.bar i').style.width = (100 * f.hp / f.hpMax) + '%'; const w = el.querySelector('.weak'); const els = f.scanned ? f.aff.w : [...known[f.id]]; w.textContent = (f.scanned ? '' : (els.length ? '' : '？')) + els.map((e) => EL_ICON[e]).join(''); w.title = t('b.weak'); if (f.ail) w.textContent += ' ' + AILN[f.ail]; if (f.down) w.textContent += ' ⬇'; }
    hype.querySelector('i').style.width = B.hype + '%'; hype.querySelector('span').textContent = Math.round(B.hype); hype.classList.toggle('full', B.hype >= 100); roundChip.textContent = 'R' + B.round;
  }
  const all = () => [...allies, ...foes], find = (id) => all().find((x) => x.id === id);
  function flt(id, text, cls = '') { const p = V.screenOf(id, 1.6), el = h('div', { class: 'flt ' + cls, style: { left: p.x + 'px', top: p.y + 'px' } }, text); floats.append(el); setTimeout(() => el.remove(), 1400); }
  const banner = async (text, cls = '', ms = 700) => { const b = h('div', { class: 'banner ' + cls }, h('span', null, text)); ui.append(b); await wait(ms); b.remove(); };
  const speak = async (who, text, ms = 1500) => { say.replaceChildren(h('div', { class: 'bubble' }, h('b', null, who), text)); say.classList.add('on'); await wait(ms); say.classList.remove('on'); };

  /* ---------- comic cut-ins ---------- */
  async function hailMary(a) {
    AUDIO.sfx('allout');
    const crew = allies.filter((x) => x.alive && x.ail !== 'scared'), showtime = B.hype >= 100;
    const veil = h('div', { class: 'hm' + (showtime ? ' show' : '') });
    crew.forEach((c, i) => veil.append(h('div', { class: 'pane p' + (i % 4), style: { '--d': i * 0.12 + 's' } }, portrait(c.id === 'you' ? 'me' : c.id))));
    veil.append(h('div', { class: 'hmtxt' }, h('span', null, showtime ? t('b.showtime') : t('b.hailmary'))));
    ui.append(veil); await wait(1100); veil.classList.add('flash'); AUDIO.sfx('crit'); V.camKick(0.5); await wait(450); veil.remove();
  }
  async function encoreFx(a) { AUDIO.sfx('encore'); const el = h('div', { class: 'slash' }, h('span', null, t('b.encore'))); ui.append(el); const c = cards.get(a.id)?.card; c?.classList.add('pulse'); await wait(600); el.remove(); c?.classList.remove('pulse'); }

  /* ---------- event playback ---------- */
  let lastEl = 'hustle', lastActor = null;
  async function play(evs) {
    for (const e of evs) { await one(e); refresh(); }
    refresh();
  }
  async function one(e) {
    switch (e.t) {
      case 'turn': { lastActor = find(e.actor); turnTag.textContent = lastActor ? dispName(S, lastActor) : ''; turnTag.className = 'b-turn ' + (e.side === 'p' ? 'p' : 'e'); return; }
      case 'frozen': flt(e.target, t('b.frozen'), 'info'); return wait(500);
      case 'standup': flt(e.target, '…', 'info'); V.topple(e.target, false); return wait(300);
      case 'use': {
        lastEl = e.el; const sk = SKILLS[e.skill], who = find(e.actor); const nm = skillName(e.skill);
        if (e.side === 'e' || sk.kind !== 'dmg' || sk.el !== 'hustle') { say.replaceChildren(h('div', { class: 'skillname', style: { '--c': EL_COLOR[e.el] || '#f7b500' } }, `${EL_ICON[e.el] || ''} ${nm}`)); say.classList.add('on'); }
        if (sk.kind === 'dmg' && sk.el === 'hustle' && e.targets.length === 1) { AUDIO.sfx('tap'); await V.lunge(e.actor, e.targets[0], reduced() ? 100 : 360); }
        else { AUDIO.sfx('magic'); await V.cast(e.actor, reduced() ? 100 : 420); }
        void who; return;
      }
      case 'hit': {
        say.classList.remove('on');
        const f = find(e.target); if (e.weak && e.side === 'e') known[e.target]?.add(lastEl);
        AUDIO.sfx(e.weak ? 'weak' : e.crit ? 'crit' : 'hit');
        V.hit(e.target, EL_COLOR[lastEl] || '#fff', 300);
        flt(e.target, (e.weak ? t('b.weakhit') + ' ' : '') + e.dmg, e.crit ? 'crit' : e.weak ? 'weak' : e.side === 'p' ? 'hurt' : '');
        if (e.weak || e.crit) V.camKick(0.28);
        void f; return wait(e.allout ? 150 : 380);
      }
      case 'miss': AUDIO.sfx('miss'); flt(e.target, t('b.miss'), 'info'); return wait(380);
      case 'null': flt(e.target, t('b.null'), 'info'); known[e.target]?.add; return wait(380);
      case 'repel': flt(e.actor, t('b.repel') + ' ' + e.dmg, 'hurt'); V.hit(e.actor, '#fff'); return wait(450);
      case 'drain': flt(e.target, t('b.drain'), 'heal'); return wait(380);
      case 'endure': flt(e.target, t('b.endure'), 'info'); return wait(380);
      case 'down': { V.topple(e.target, true); flt(e.target, t('b.down'), 'weak'); return wait(300); }
      case 'encore': return encoreFx(find(e.actor));
      case 'pass': { AUDIO.sfx('encore'); flt(e.to, t('b.pass_in', { n: Math.round((e.boost - 1) * 100) }), 'good'); await banner(t('b.pass'), 'pass', 650); return; }
      case 'heal': AUDIO.sfx('heal'); flt(e.target, '+' + e.n, 'heal'); V.hit(e.target, '#7dffb0', 200); return wait(420);
      case 'spheal': flt(e.target, '+' + e.n + ' SP', 'sp'); return wait(380);
      case 'revive': flt(e.target, t('b.revive'), 'heal'); V.revive(e.target); refresh(); return wait(420);
      case 'cure': flt(e.target, t('b.cure'), 'heal'); return wait(300);
      case 'buff': AUDIO.sfx(e.up ? 'good' : 'bad'); flt(e.target, `${t('b.stat.' + e.stat)} ${e.up ? '▲' : '▼'}`, e.up ? 'good' : 'hurt'); return wait(420);
      case 'ail': flt(e.target, AILN[e.ail] + ' ' + t('b.ail.' + e.ail), 'hurt'); return wait(380);
      case 'guard': flt(e.actor, '🛡', 'info'); return wait(260);
      case 'item': flt(e.actor, `${ITEMS[e.item]?.icon || ''} ${t('item.' + e.item)}`, 'info'); return wait(300);
      case 'scan': { const f = find(e.target); if (f) f.scanned = true; flt(e.target, t('b.scanned'), 'info'); return wait(500); }
      case 'allout': await hailMary(find(e.actor)); return;
      case 'dead': { const f = find(e.target); if (e.side === 'e') { AUDIO.sfx('weak'); await V.vanish(e.target); } else { V.topple(e.target, true); AUDIO.sfx('bad'); } flt(e.target, '✖', 'info'); void f; return wait(220); }
      case 'phase': { if (e.say) await speak(spName(find(e.target)?.spc || ''), loc(e.say), 1700); if (e.weak) flt(e.target, t('b.newweak'), 'weak'); AUDIO.sfx('alert'); V.camKick(0.5); return wait(300); }
      case 'talk-reply': flt(e.target, e.mood === 'love' ? '💖' : e.mood === 'ok' ? '🙂' : '😒', 'info'); return wait(520);
      case 'recruit': { await banner(t('b.recruit', { name: spName(e.sp) }), 'gold', 1300); await V.vanish(e.target, true); return; }
      case 'gift': { await banner(e.item ? t('b.gift_item', { name: t('item.' + e.item) }) : t('b.gift_money', { n: e.money }), 'gold', 1100); await V.vanish(e.target, true); return; }
      case 'flee': { flt(e.target, t('b.flee'), 'info'); await V.vanish(e.target); return; }
      case 'angry': flt(e.target, '💢 ' + t('b.angry'), 'hurt'); return wait(500);
      case 'notalk': flt(allies[0].id, t('b.notalk'), 'info'); return wait(500);
      case 'norun': flt(allies[0].id, t('b.norun'), 'hurt'); return wait(500);
      case 'run': await banner(t('b.escaped'), '', 700); return;
      default: return;
    }
  }

  /* ---------- commands ---------- */
  const btn = (label, onclick, cls = '', sub = '') => h('button', { class: 'cbtn ' + cls, onclick: (e) => { AUDIO.sfx('tap'); onclick(e); } }, label, sub ? h('small', null, sub) : null);
  function clear() { cmd.replaceChildren(); targetLayer.replaceChildren(); targetLayer.classList.remove('on'); }
  const targetLayer = h('div', { class: 'b-targets' }); ui.append(targetLayer);
  function pickTarget(kind) {
    return new Promise((res) => {
      targetLayer.replaceChildren(); targetLayer.classList.add('on');
      if (kind === 'foe') for (const f of foes) { if (!f.alive) continue; const p = V.screenOf(f.id, 1.3), b = h('button', { class: 'tgt', style: { left: p.x + 'px', top: p.y + 'px' }, onclick: () => { clear(); res(foes.indexOf(f)); } }, spName(f.spc)); targetLayer.append(b); }
      else { const dead = kind === 'dead'; party.classList.add('picking'); for (const a of allies) { if (dead ? a.alive : !a.alive) continue; const el = cards.get(a.id).card; el.onclick = () => { done(allies.indexOf(a)); }; } }
      const back = btn(t('back'), () => done(-1), 'pale'); back.classList.add('tback'); targetLayer.append(back);
      function done(v) { party.classList.remove('picking'); for (const a of allies) cards.get(a.id).card.onclick = null; clear(); res(v); }
      const first = targetLayer.querySelector('.tgt'); first?.focus();
    });
  }
  async function command(a) {
    const side = cards.get(a.id)?.card; for (const c of cards.values()) c.card.classList.remove('active'); side?.classList.add('active');
    for (;;) {
      if (B.talk) { const r = await talkUI(a); if (r) return r; continue; }
      const act = await mainMenu(a); if (act) return act;
    }
  }
  const lastAct = {};   // ally id -> last attack or foe skill, for the "again" button
  function againOf(a) {
    const l = lastAct[a.id]; if (!l) return null;
    const sk = SKILLS[l.skill]; if (l.skill !== 'strike' && (!sk || !C.canUse(B, a, l.skill))) return null;
    const wide = sk && (sk.target === 'all' || sk.target === 'self' || sk.target === 'allies');
    let ti = l.target; if (!wide && !foes[ti]?.alive) ti = foes.findIndex((f) => f.alive); if (ti < 0) return null;
    return { type: 'skill', skill: l.skill, target: wide ? 0 : ti };
  }
  function mainMenu(a) {
    return new Promise((res) => {
      clear(); refresh();
      const canPass = B.encore === a && allies.some((x) => x.alive && x !== a);
      const g = h('div', { class: 'cgrid' });
      const up = (act) => { if (act.type === 'skill') { const sk = SKILLS[act.skill]; if (act.skill === 'strike' || (sk && (FOE_KIND.has(sk.kind) || sk.target === 'all'))) lastAct[a.id] = { skill: act.skill, target: act.target }; } ui.querySelector('.b-hint')?.remove(); clear(); res(act); };
      if (C.canAllOut(B)) g.append(btn('⚡ ' + t('b.hailmary'), () => up({ type: 'allout' }), 'big'));
      g.append(btn('👊 ' + t('b.attack'), async () => { const ti = await pickTarget('foe'); if (ti >= 0) up({ type: 'skill', skill: 'strike', target: ti }); else mainMenu(a).then(res); }));
      g.append(btn('✦ ' + t('b.skill'), async () => { const r = await skillMenu(a); if (r) up(r); else mainMenu(a).then(res); }));
      g.append(btn('💬 ' + t('b.talk'), async () => { if (B.boss) { toast(t('b.notalk'), 'gold'); return; } const ti = await pickTarget('foe'); if (ti >= 0) up({ type: 'talk', target: ti }); }));
      g.append(btn('🎒 ' + t('b.item'), async () => { const r = await itemMenu(a); if (r) up(r); else mainMenu(a).then(res); }));
      g.append(btn('🛡 ' + t('b.guard'), () => up({ type: 'guard' })));
      if (canPass) g.append(btn('🏈 ' + t('b.pass'), async () => { const ti = await pickTarget('ally'); if (ti >= 0) up({ type: 'pass', to: ti }); }, 'big'));
      if (B.canRun) g.append(btn('🏃 ' + t('b.run'), () => up({ type: 'run' })));
      const again = againOf(a); if (again) g.append(btn('↻ ' + (again.skill === 'strike' ? t('b.attack') : skillName(again.skill)), () => up(again), 'again', again.skill === 'strike' || SKILLS[again.skill].target !== 'all' ? spName(foes[again.target].spc) : t('b.all')));
      cmd.replaceChildren(h('div', { class: 'cwho' }, h('b', null, dispName(S, a)), a.ail ? ' ' + AILN[a.ail] : '', B.encore === a ? h('em', null, ' ' + t('b.encore')) : ''), g);
      if (C.holdUp(B)) { cmd.prepend(h('div', { class: 'holdup' }, t('b.holdup'))); }
      g.querySelector('button')?.focus();
    });
  }
  function skillMenu(a) {
    return new Promise((res) => {
      const list = h('div', { class: 'cgrid list' });
      for (const id of a.skills) {
        const sk = SKILLS[id]; if (!sk || id === 'strike') continue; const cost = C.skillCost(B, a, id), ok = C.canUse(B, a, id);
        const lab = `${EL_ICON[sk.el] || '•'} ${skillName(id)}`, sub = (cost.sp ? `${cost.sp} SP` : cost.hp ? `${cost.hp} HP` : '') + (sk.target === 'all' || sk.target === 'allies' ? ' · ' + t('b.all') : '');
        const b = btn(lab, async () => {
          if (sk.target === 'all' || sk.target === 'allies' || sk.target === 'self') return res({ type: 'skill', skill: id, target: 0 });
          const kind = sk.kind === 'revive' ? 'dead' : (sk.kind === 'dmg' || sk.kind === 'ail' || sk.kind === 'scan' || sk.kind === 'debuff') ? 'foe' : 'ally';
          const ti = await pickTarget(kind); if (ti >= 0) res({ type: 'skill', skill: id, target: ti }); else skillMenu(a).then(res);
        }, ok ? '' : 'off', sub); b.disabled = !ok; b.style.setProperty('--c', EL_COLOR[sk.el] || '#f7b500'); list.append(b);
      }
      if (!list.children.length) list.append(h('div', { class: 'muted' }, t('b.noskills')));
      list.append(btn(t('back'), () => res(null), 'pale'));
      cmd.replaceChildren(h('div', { class: 'cwho' }, h('b', null, t('b.skill'))), list);
    });
  }
  function itemMenu(a) {
    return new Promise((res) => {
      const list = h('div', { class: 'cgrid list' });
      for (const [id, n] of Object.entries(B.items)) { if (n <= 0) continue; list.append(btn(`${ITEMS[id].icon} ${t('item.' + id)} ×${n}`, async () => { const ti = await pickTarget(ITEMS[id].revive ? 'dead' : 'ally'); if (ti >= 0) res({ type: 'item', item: id, target: ti }); else itemMenu(a).then(res); })); }
      if (!list.children.length) list.append(h('div', { class: 'muted' }, t('b.noitems')));
      list.append(btn(t('back'), () => res(null), 'pale'));
      cmd.replaceChildren(h('div', { class: 'cwho' }, h('b', null, t('b.item'))), list);
    });
  }
  function talkUI(a) {
    return new Promise((res) => {
      const T = B.talk, f = B.foes.find((x) => x.id === T.target), pr = T.prompts[T.step];
      const label = { late: t('b.p.late'), lonely: t('b.p.lonely'), scared: t('b.p.scared'), proud: t('b.p.proud'), tired: t('b.p.tired'), lost: t('b.p.lost') }[pr.k];
      const g = h('div', { class: 'cgrid list talk' });
      pr.opts.forEach((o, i) => g.append(btn(`${{ kind: '💛', bold: '🔥', silly: '🎈' }[o.tag]} ${loc(o.text)}`, () => { clear(); res({ type: 'talk-answer', choice: i }); })));
      cmd.replaceChildren(h('div', { class: 'cwho' }, h('b', null, spName(f.spc)), ' — ', label), g);
      void a;
    });
  }

  /* ---------- the fight ---------- */
  refresh(); placePlates();
  AUDIO.sfx('alert');
  if (intro) await intro(ui, banner, speak);
  if (advantage === 'player' || advantage === 'player-lite') await banner(t('b.ambush_p'), 'gold', 800);
  else if (advantage === 'enemy') await banner(t('b.ambush_e'), '', 800);
  else await banner(boss ? t('b.boss') : t('b.fight'), boss ? '' : 'gold', 600);
  onFlag?.(B);
  if (!S.flags?.battle_hint && !boss) {      // first battle: how weaknesses work, once
    const card = h('button', { class: 'b-hint' }, h('b', null, t('b.hint_t')), h('span', null, t('b.hint')), h('small', null, t('xp.coach_ok')));
    card.onclick = () => { card.classList.add('gone'); setTimeout(() => card.remove(), 350); }; ui.append(card); if (S.flags) S.flags.battle_hint = true;
  }
  await play(C.advance(B));
  // keyboard: 1-9 press the n-th command (or target), Esc goes back
  const onKey = (e) => {
    if (e.repeat || document.querySelector('.tut')) return;
    const layer = targetLayer.classList.contains('on') ? targetLayer : cmd;
    if (/^[1-9]$/.test(e.key)) { const b = [...layer.querySelectorAll('button:not([disabled]):not(.tback)')][Number(e.key) - 1]; if (b) { e.preventDefault(); b.click(); } }
    else if (e.key === 'Escape' || e.key === 'Backspace') { const b = targetLayer.querySelector('.tback') || [...cmd.querySelectorAll('.cbtn.pale')].pop(); if (b) { e.preventDefault(); b.click(); } }
  };
  document.addEventListener('keydown', onKey);
  let guard = 0;
  while (!B.done && guard++ < 1500) {
    if (!B.waiting) { await play(C.advance(B)); continue; }
    const a = B.waiting, act = await command(a);
    clear(); await play(C.perform(B, act));
  }
  document.removeEventListener('keydown', onKey);
  clear(); turnTag.textContent = '';
  const result = B.done;
  const out = [];
  if (result === 'win') {
    AUDIO.sfx('levelup'); await banner(t('b.victory'), 'gold', 900);
    const rw = C.rewards(B); P.applyBattle(S, B, rw, out);
    S.hype = 0; await resultsCard(S, out, rw, ui);
  } else if (result === 'run') { P.applyBattle(S, B, { xp: 0, money: 0, items: [] }, out); }
  else { P.applyBattle(S, B, { xp: 0, money: 0, items: [] }, out); await banner(t('b.defeat'), '', 1000); }
  V.setLoop(null);
  return { result, B, events: out };
}

async function resultsCard(S, out, rw, ui) {
  const rows = [h('div', { class: 'rrow big' }, h('b', null, t('b.xp')), `+${rw.xp}`), h('div', { class: 'rrow' }, h('b', null, '$'), `+${rw.money}`)];
  for (const e of out) {
    if (e.t === 'item') rows.push(h('div', { class: 'rrow' }, h('b', null, ITEMS[e.id]?.icon || '🎁'), t('item.' + e.id)));
    if (e.t === 'lvl') rows.push(h('div', { class: 'rrow gold' }, h('b', null, '▲'), `${e.id === 'you' ? S.name : CAST[e.id]?.short} → Lv ${e.lv}`));
    if (e.t === 'echolvl') rows.push(h('div', { class: 'rrow' }, h('b', null, '✦'), `${spName(e.sp)} Lv ${e.lv}${e.learned.length ? ' · ' + t('b.learned') + ' ' + e.learned.map(skillName).join(', ') : ''}`));
    if (e.t === 'recruit') rows.push(h('div', { class: 'rrow gold' }, h('b', null, '★'), t('b.signed', { name: spName(e.sp) })));
  }
  await new Promise((res) => { const card = h('div', { class: 'results' }, h('h2', { class: 'display' }, t('b.victory')), ...rows, h('button', { class: 'btn alt', onclick: () => { card.remove(); res(); } }, t('ok'))); ui.append(card); card.querySelector('button').focus(); });
  void i18n; void ELEMENTS; void SPECIES;
}
