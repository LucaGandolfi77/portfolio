/* Raffle Pick: browse packs simulated collectors just opened, pay a ticket, pick one card face down. */
import { $, h, tile, openModal, toast } from '../dom.js';
import { collectorPacks, refreshRaffle, rafflePick, shuffleForPick, raffleSlot, RAFFLE_SLOT_HOURS } from '../../logic/raffle.js';
import { addCards } from '../../logic/economy.js';
import { formatDuration } from '../../logic/economy.js';
import { motion } from '../spring.js';
import { sfx } from '../audio.js';

export class RaffleView {
  constructor(app) {
    this.app = app;
  }

  show() { this.render(); }
  refresh() { this.render(); }

  tick(now) {
    const end = (raffleSlot(now) + 1) * RAFFLE_SLOT_HOURS * 3600_000;
    $('#raffle-refresh').textContent = `New packs in ${formatDuration(end - now)} · you have ${this.app.state.tickets} ticket${this.app.state.tickets === 1 ? '' : 's'}`;
    if (this.slot !== raffleSlot(now)) this.render();
  }

  render() {
    const { cat, state } = this.app;
    this.slot = refreshRaffle(state, Date.now());
    const packs = collectorPacks(cat, this.slot);
    this.tick(Date.now());
    $('#raffle-list').replaceChildren(...packs.map((p) => {
      const used = state.raffle.used.includes(p.key);
      const def = cat.packs.find((x) => x.id === p.packId);
      return h('article', { class: 'rpack' },
        h('header', {}, h('b', {}, `@${p.collector}`), h('span', { class: 'muted small' }, `${def.name} · ${p.minutesAgo} min ago`)),
        h('div', { class: 'cards' }, p.cards.map((sku) => tile(this.app, sku))),
        h('button', {
          class: used ? 'secondary' : 'primary', type: 'button', disabled: used || state.tickets < 1 || null,
          onclick: () => this.draw(p),
        }, used ? 'Already drawn' : state.tickets < 1 ? 'Need a ticket' : 'Raffle · 1 ticket'));
    }));
  }

  draw(p) {
    const { state } = this.app;
    if (state.tickets < 1 || state.raffle.used.includes(p.key)) return;
    const order = shuffleForPick(p.cards, this.app.rng);
    const status = h('p', { class: 'muted', role: 'status' }, 'Remember where the good ones are…');
    const slots = p.cards.map((sku, i) => {
      const btn = h('button', { class: 'flip', type: 'button', disabled: true, 'aria-label': `Face-down card ${i + 1}` },
        h('div', { class: 'inner' }, h('div', { class: 'face' }, tile(this.app, sku)), h('div', { class: 'back' }, 'SOLE//VAULT')));
      return btn;
    });
    const row = h('div', { class: 'draw' }, slots);
    openModal(`@${p.collector}'s pack`, [status, row]);
    const wait = motion.reduced ? 50 : 1400;
    setTimeout(() => {
      slots.forEach((b) => b.classList.add('down'));
      sfx.flip();
      status.textContent = 'Shuffling…';
      setTimeout(() => this.shuffleDance(slots, order, p, status), motion.reduced ? 10 : 600);
    }, wait);
  }

  shuffleDance(slots, order, p, status) {
    // Visual shuffle: cards swap places a few times, then each slot gets its card from `order`.
    const n = slots.length;
    const steps = motion.reduced ? 0 : 6;
    let k = 0;
    const width = slots[0].getBoundingClientRect().width + 8;
    const pos = slots.map((_, i) => i);
    const step = () => {
      if (k++ >= steps) {
        slots.forEach((b) => { b.style.transition = ''; b.style.transform = ''; });
        slots.forEach((b, i) => { b.querySelector('.face').replaceChildren(tile(this.app, order[i])); });
        status.textContent = 'Pick one.';
        slots.forEach((b, i) => {
          b.disabled = false;
          b.onclick = () => this.pick(slots, order, p, i, status);
        });
        return;
      }
      const a = Math.floor(Math.random() * n);
      const b = (a + 1 + Math.floor(Math.random() * (n - 1))) % n;
      [pos[a], pos[b]] = [pos[b], pos[a]];
      slots.forEach((s, i) => {
        s.style.transition = 'transform 0.22s cubic-bezier(.3,1.4,.5,1)';
        s.style.transform = `translateX(${(pos[i] - i) * width}px) translateY(${Math.sin(k + i) * 6}px)`;
      });
      sfx.flip();
      setTimeout(step, 240);
    };
    step();
  }

  pick(slots, order, p, i, status) {
    const { state, cat } = this.app;
    const res = rafflePick(state, p.key, order, i);
    if (!res.ok) { toast('That raffle is closed.'); return; }
    slots.forEach((b) => { b.disabled = true; b.onclick = null; });
    const { fresh } = addCards(state, cat, [res.sku]);
    state.stats.raffles++;
    this.app.afterPull([res.sku]);
    this.app.xp('raffle');
    this.app.event('raffle');
    this.app.achieve('raffle');
    this.app.save();
    this.app.renderHud();
    slots[i].classList.remove('down');
    sfx.holoShimmer(2);
    const s = cat.get(res.sku);
    status.textContent = `You won ${s.name} “${s.colourway}”${fresh.length ? ' · NEW' : ''}.`;
    setTimeout(() => slots.forEach((b) => b.classList.remove('down')), motion.reduced ? 10 : 900);
    this.render();
  }
}
