/* Drip Battle: weekday rival, lineup of five, five rounds against a two-minute clock. */
import { $, h, tile, openModal, closeModal, toast } from '../dom.js';
import { opponentOfDay, weekKey, newBattle, playRound, autoPick, outcome, recordBattle, suggestLineup, power, ROUNDS, BATTLE_SECONDS } from '../../logic/battle.js';
import { STAT_LABEL } from '../../logic/catalog.js';
import { motion } from '../spring.js';
import { sfx } from '../audio.js';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

export class BattleView {
  constructor(app) {
    this.app = app;
    this.b = null;
    this.lineup = null;
    this.pickOpp = null;
  }

  show() { if (!this.b) this.lobby(); }
  refresh() { if (!this.b) this.lobby(); }

  rival() {
    return opponentOfDay(this.app.cat, Date.now()) ?? this.pickOpp ?? this.app.cat.opponents[0];
  }

  arenaOf(opp) { return this.app.cat.arenas.find((a) => a.id === opp.arena); }

  lobby() {
    const { cat, state } = this.app;
    const owned = Object.keys(state.collection);
    const weekday = opponentOfDay(cat, Date.now());
    const opp = this.rival();
    const arena = this.arenaOf(opp);
    if (!this.lineup || this.lineup.some((s) => !state.collection[s])) this.lineup = suggestLineup(cat, owned, arena);
    const sameWeek = state.battle.week === weekKey(Date.now());
    const beaten = sameWeek ? state.battle.beaten : [];
    const today = new Date().getDay();
    const root = $('#battle-root');
    const buffs = Object.entries(arena.buffs).map(([k, v]) => `${k} +${Math.round(v * 100)}%`).join(' · ');
    root.replaceChildren(...[
      h('div', { class: 'rival' },
        h('div', { class: 'avatar', 'aria-hidden': 'true' }, opp.name.replace(/[^A-Z]/g, '').slice(0, 2) || opp.name[0]),
        h('div', {}, h('b', {}, weekday ? `Today's rival: ${opp.name}` : `Weekend open floor: ${opp.name}`), h('br'), h('q', {}, opp.line), h('br'), h('small', { class: 'muted' }, `Plays ${opp.style} · skill ${Math.round(opp.skill * 100)}`))),
      weekday ? null : h('div', { class: 'filters', role: 'group', 'aria-label': 'Pick a rival' }, cat.opponents.map((o) => h('button', {
        type: 'button', 'aria-pressed': String(o === opp), onclick: () => { this.pickOpp = o; this.lobby(); },
      }, o.name))),
      h('div', { class: 'week', 'aria-label': 'This week' }, DAYS.map((d, i) => h('span', { class: `${beaten.includes(i + 1) ? 'done' : ''}${today === i + 1 ? ' today' : ''}` }, d))),
      h('p', { class: 'muted small' }, state.battle.weekly && sameWeek ? 'Week swept. The flight case is yours.' : 'Beat all five weekday rivals in one week for an Aluminium Flight Case.'),
      h('div', { class: 'arena-banner', style: { background: `linear-gradient(120deg, ${arena.colors[0]}, ${arena.colors[1]})` } }, h('b', {}, arena.name), h('br'), h('span', {}, `${arena.about} Boosts ${buffs}.`)),
      owned.length < ROUNDS
        ? h('p', { class: 'note' }, `You need five different sneakers to battle (you have ${owned.length}). Rip a pack or open a crate first.`)
        : h('div', {},
          h('h3', { class: 'muted small' }, 'Your lineup'),
          h('div', { class: 'lineup' }, this.lineup.map((sku) => tile(this.app, sku))),
          h('div', { class: 'row' },
            h('button', { class: 'secondary', type: 'button', onclick: () => this.editLineup() }, 'Change lineup'),
            h('button', { class: 'primary big', type: 'button', onclick: () => this.start(opp) }, 'Start battle'))),
      h('p', { class: 'muted small' }, `Record: ${state.battle.won} wins in ${state.battle.played} battles.`),
    ].filter(Boolean));
  }

  editLineup() {
    const { cat, state } = this.app;
    const picked = new Set(this.lineup);
    const owned = Object.keys(state.collection).sort((a, b) => cat.get(b).stats.hype - cat.get(a).stats.hype);
    const count = h('p', { class: 'muted' }, `${picked.size} / ${ROUNDS} picked`);
    const grid = h('div', { class: 'picker' }, owned.map((sku) => {
      const t = tile(this.app, sku, {
        onClick: () => {
          if (picked.has(sku)) picked.delete(sku);
          else if (picked.size < ROUNDS) picked.add(sku);
          t.style.outline = picked.has(sku) ? '3px solid var(--accent)' : '';
          count.textContent = `${picked.size} / ${ROUNDS} picked`;
        },
      });
      if (picked.has(sku)) t.style.outline = '3px solid var(--accent)';
      return t;
    }));
    openModal('Lineup', [count, grid, h('button', {
      class: 'primary', type: 'button',
      onclick: () => {
        if (picked.size !== ROUNDS) { toast(`Pick exactly ${ROUNDS}.`); return; }
        this.lineup = [...picked];
        closeModal();
        this.lobby();
      },
    }, 'Use this lineup')]);
  }

  start(opp) {
    this.b = newBattle(this.app.cat, { lineup: this.lineup, opponent: opp, seed: `${Date.now()}` });
    this.deadline = performance.now() + BATTLE_SECONDS * 1000;
    this.spot = false;
    this.busy = false;
    sfx.whoosh();
    this.draw(null);
    clearInterval(this.timer);
    this.timer = setInterval(() => this.clock(), 250);
  }

  remaining() { return Math.max(0, (this.deadline - performance.now()) / 1000); }

  clock() {
    const el = $('#battle-clock');
    if (!el || !this.b) return;
    const r = this.remaining();
    el.textContent = `${Math.floor(r / 60)}:${String(Math.floor(r % 60)).padStart(2, '0')}`;
    el.classList.toggle('low', r < 20);
    if (r <= 0 && !this.b.over && !this.busy) this.autoFinish();
  }

  async autoFinish() {
    toast('Time! The rest of your hand plays itself.');
    while (!this.b.over) {
      this.play(autoPick(this.app.cat, this.b), true);
      await new Promise((res) => setTimeout(res, motion.reduced ? 10 : 500));
    }
  }

  draw(last) {
    const { cat } = this.app;
    const b = this.b;
    const stat = b.over ? null : b.calls[b.round];
    const prevYou = b.you.played.length ? cat.get(b.you.played[b.you.played.length - 1]) : null;
    const root = $('#battle-root');
    const clash = last
      ? h('div', { class: 'clash' },
        h('div', { class: `side${last.winner === 'you' ? ' won' : ''}` }, tile(this.app, last.you.sku), h('div', { class: 'pow', 'data-to': last.you.power }, '0'), last.you.spotlight ? h('small', {}, 'SPOTLIGHT') : null),
        h('div', { class: 'vs' }, last.winner === 'draw' ? 'DRAW' : 'VS'),
        h('div', { class: `side${last.winner === 'ai' ? ' won' : ''}` }, tile(this.app, last.ai.sku), h('div', { class: 'pow', 'data-to': last.ai.power }, '0'), last.ai.spotlight ? h('small', {}, 'SPOTLIGHT') : null))
      : h('div', { class: 'clash' }, h('div', {}), h('div', { class: 'vs' }, 'READY'), h('div', {}));
    root.replaceChildren(...[
      h('div', { class: 'battle-top' }, h('span', {}, `${b.arena.name}`), h('span', { id: 'battle-clock', class: 'timer' }, '2:00')),
      h('div', { class: 'scores' }, h('span', {}, `YOU ${b.you.score}`), h('span', { class: 'muted' }, '·'), h('span', {}, `${b.ai.score} ${b.opponent.name.split(' ')[0].toUpperCase()}`)),
      b.over ? this.result() : h('div', { class: 'call' }, h('span', { class: 'muted small' }, `Round ${b.round + 1} of ${ROUNDS}`), h('b', {}, STAT_LABEL[stat])),
      clash,
      b.over ? null : h('div', {},
        h('div', { class: 'row' },
          h('button', {
            class: 'secondary', type: 'button', 'aria-pressed': String(this.spot), disabled: !b.you.spotlight || null,
            onclick: (e) => { this.spot = !this.spot; e.target.setAttribute('aria-pressed', String(this.spot)); this.draw(last); },
          }, b.you.spotlight ? `Spotlight ×1.25 ${this.spot ? 'ON' : ''}` : 'Spotlight used'),
          h('span', { class: 'muted small' }, 'Numbers show each card’s power for this call.')),
        h('div', { class: 'hand' }, b.you.hand.map((sku) => {
          const p = power(cat.get(sku), stat, b.arena, prevYou, this.spot);
          return tile(this.app, sku, { extra: h('span', { class: 'statv' }, Math.round(p)), onClick: () => this.play(sku) });
        }))),
    ].filter(Boolean));
    this.countUp();
    this.clock();
  }

  countUp() {
    for (const el of document.querySelectorAll('#battle-root .pow[data-to]')) {
      const to = Number(el.dataset.to);
      if (motion.reduced) { el.textContent = to.toFixed(1); continue; }
      const t0 = performance.now();
      const stepFn = (now) => {
        const k = Math.min(1, (now - t0) / 500);
        el.textContent = (to * (1 - (1 - k) ** 3)).toFixed(1);
        if (k < 1) requestAnimationFrame(stepFn);
      };
      requestAnimationFrame(stepFn);
    }
  }

  play(sku, auto = false) {
    if (!this.b || this.b.over || (this.busy && !auto)) return;
    const r = playRound(this.app.cat, this.b, sku, { spotlight: this.spot });
    this.spot = false;
    sfx.flip();
    setTimeout(() => (r.winner === 'you' ? sfx.pop() : r.winner === 'ai' ? sfx.tap() : null), 300);
    this.draw(r);
    if (this.b.over) this.finish();
  }

  finish() {
    clearInterval(this.timer);
    const { state, cat } = this.app;
    const { result, rewards } = recordBattle(state, cat, this.b, Date.now());
    this.app.event('battle');
    if (result === 'win') {
      sfx.win();
      this.app.event('battleWin');
      this.app.achieve('first-win');
      this.app.xp('battleWin');
      if (rewards.crate) { this.app.achieve('week-sweep'); toast('Week swept! An Aluminium Flight Case is waiting on Drops.', { gold: true }); }
    } else {
      sfx.lose();
      this.app.xp('battleLoss');
    }
    this.app.save();
    this.app.renderHud();
    this.outcome = { result, rewards };
    this.draw(this.b.log[this.b.log.length - 1]);
  }

  result() {
    const { result, rewards } = this.outcome ?? { result: outcome(this.b), rewards: {} };
    const text = result === 'win' ? 'You win the fit check.' : result === 'draw' ? 'Dead heat.' : `${this.b.opponent.name} takes it.`;
    return h('div', { class: 'call' },
      h('b', {}, result === 'win' ? 'WIN' : result === 'draw' ? 'DRAW' : 'LOSS'),
      h('p', {}, text, rewards?.tickets ? ` +${rewards.tickets} Raffle Ticket.` : ''),
      h('button', { class: 'primary', type: 'button', onclick: () => { this.b = null; this.outcome = null; this.lobby(); } }, 'Back to the lobby'));
  }
}
