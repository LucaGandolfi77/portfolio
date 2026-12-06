/* Drops: the pack carousel, the rip button, crates and today's missions. */
import { $, h, kinetic, openModal, toast } from '../dom.js';
import { Carousel } from '../../render/carousel.js';
import { canRip } from '../../logic/economy.js';
import { claim, missionDef } from '../../logic/missions.js';
import { slotOdds, chanceAtLeastOne } from '../../logic/drops.js';
import { sfx } from '../audio.js';

const CRATE_ABOUT = {
  cardboard: 'QS or better inside',
  acrylic: 'Collab or better inside',
  flight: 'Sample or F&F inside',
  vault: 'Event crate · Grail likely',
};

export class DropsView {
  constructor(app) {
    this.app = app;
    this.index = 0;
    $('#rip-btn').addEventListener('click', () => this.app.rip(this.index));
    $('#prev-pack').addEventListener('click', () => { sfx.tap(); this.app.carousel?.go(-1); });
    $('#next-pack').addEventListener('click', () => { sfx.tap(); this.app.carousel?.go(1); });
    $('#odds-btn').addEventListener('click', () => this.odds());
  }

  makeCarousel() {
    return new Carousel({
      cat: this.app.cat,
      input: $('#carousel-space'),
      anchor: $('#carousel-space'),
      onChange: (i) => { this.index = i; sfx.whoosh(); this.renderPack(true); },
      onTap: (i) => this.app.rip(i),
      onSpin: () => this.renderBent(),
    });
  }

  show() { this.refresh(); }

  refresh() {
    this.renderPack(false);
    this.renderCrates();
    this.renderMissions();
  }

  tick() {
    $('#rip-status').textContent = this.app.ripStatus();
  }

  renderPack(animate) {
    const def = this.app.cat.packs[this.index];
    const title = $('#drops-title');
    title.dataset.text = def.name;
    if (animate) kinetic(title, def.name); else if (title.getAttribute('aria-label') !== def.name) kinetic(title, def.name);
    $('#pack-tag').textContent = def.tag;
    const can = canRip(this.app.state);
    const btn = $('#rip-btn');
    btn.disabled = !can;
    btn.textContent = this.app.state.charges > 0 ? 'Rip this pack' : this.app.state.tokens > 0 ? 'Rip · 1 token' : 'Recharging';
    $('#rip-status').textContent = this.app.ripStatus();
    this.renderBent();
  }

  renderBent() {
    const p = this.app.carousel?.front();
    const note = $('#bent-note');
    note.hidden = !p?.bent;
    if (p?.bent) note.textContent = 'This pack has a bent corner. Collectors swear that means a hit. The odds are printed on the back: they are the same for every pack.';
  }

  renderCrates() {
    const list = $('#crate-list');
    const crates = this.app.state.crates;
    if (!crates.length) {
      list.replaceChildren(h('p', { class: 'empty' }, 'No crates yet. Level up and sweep the weekday battles to earn them.'));
      return;
    }
    list.replaceChildren(...crates.map((id, i) => {
      const def = this.app.cat.crates.find((c) => c.id === id);
      return h('button', { class: 'crate', type: 'button', onclick: () => this.app.openCrate(i) },
        h('span', { class: 'n' }, 'OPEN'), h('b', {}, def.name), h('small', {}, CRATE_ABOUT[id]));
    }));
  }

  renderMissions() {
    const ul = $('#mission-list');
    const cat = this.app.cat;
    ul.replaceChildren(...this.app.state.missions.list.map((m) => {
      const def = missionDef(cat, m.id);
      const reward = [def.reward.tokens ? `+${def.reward.tokens} Drop Token` : null, def.reward.tickets ? `+${def.reward.tickets} Raffle Ticket` : null].filter(Boolean).join(' · ');
      const ready = m.progress >= def.goal && !m.claimed;
      const btn = h('button', {
        class: ready ? 'primary' : 'secondary', type: 'button', disabled: !ready || null,
        onclick: () => {
          if (claim(this.app.state, cat, m.id)) {
            sfx.pop();
            toast(`Claimed: ${reward}`);
            this.app.xp('mission');
            this.app.save();
            this.app.renderHud();
            this.refresh();
          }
        },
      }, m.claimed ? 'Claimed' : ready ? 'Claim' : `${m.progress}/${def.goal}`);
      return h('li', {},
        h('span', {}, def.text, ' ', h('span', { class: 'reward' }, reward)),
        btn,
        h('span', { class: 'bar' }, h('i', { style: { width: `${(m.progress / def.goal) * 100}%` } })));
    }));
  }

  odds() {
    const cat = this.app.cat;
    const odds = slotOdds(cat);
    const pct = (p) => (p === 0 ? '—' : p < 0.001 ? `${(p * 100).toFixed(3)}%` : `${(p * 100).toFixed(2)}%`);
    const table = h('table', {},
      h('thead', {}, h('tr', {}, h('th', {}, 'Rarity'), ...odds.map((_, i) => h('th', {}, `Card ${i + 1}`)))),
      h('tbody', {}, cat.rarities.map((r) => h('tr', {}, h('td', {}, r.name), ...odds.map((s) => h('td', {}, pct(s[r.id])))))));
    openModal('Pack odds', [
      table,
      h('p', { class: 'small' }, `Chance of at least one Collab per pack: ${pct(chanceAtLeastOne(cat, 'COLLAB'))}. At least one Grail: ${pct(chanceAtLeastOne(cat, 'GRAIL'))}.`),
      h('p', { class: 'small' }, `${Math.round(cat.dropTables.themeShare * 100)}% of cards come from the pack's own theme, the rest from any theme.`),
      h('p', { class: 'small' }, 'Crates: the Orange Shoebox guarantees QS or better, the Acrylic Drop-Front Collab or better, the Aluminium Flight Case a Sample or F&F, and the Backdoor Vault gives a 65% chance of a Grail.'),
      h('p', { class: 'muted small' }, 'Bent corners, the time of day and which pack you spin do not change anything. The numbers above are the whole story.'),
    ]);
  }
}
