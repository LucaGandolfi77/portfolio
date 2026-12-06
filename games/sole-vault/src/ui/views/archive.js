/* Archive: the real history of sneaker culture, text only. */
import { $, h } from '../dom.js';

export class ArchiveView {
  constructor(app) {
    this.app = app;
    this.read = new Set(JSON.parse(sessionStorage.getItem('sole-vault/read') || '[]'));
    this.built = false;
  }

  show() {
    if (this.built) return;
    this.built = true;
    const a = this.app.archive;
    $('#archive-intro').textContent = a.intro;
    $('#archive-list').replaceChildren(...a.entries.map((e, i) => {
      const det = h('details', {},
        h('summary', {}, 'Read'),
        ...e.text.map((p) => h('p', {}, p)),
        e.myth ? h('p', { class: 'small' }, h('b', {}, 'Myth check: '), e.myth) : null,
        h('p', { class: 'src' }, 'Sources: ', e.sources.join('; ')));
      det.addEventListener('toggle', () => { if (det.open) this.markRead(i); });
      return h('li', {},
        h('span', { class: 'yr' }, e.year),
        h('h3', {}, e.title, e.uncertain ? h('span', { class: 'flag', title: e.uncertain }, 'disputed detail') : null),
        h('p', {}, e.summary),
        det);
    }));
    $('#archive-sources').textContent = a.note;
  }

  markRead(i) {
    if (!this.read.has(i)) {
      this.read.add(i);
      try { sessionStorage.setItem('sole-vault/read', JSON.stringify([...this.read])); } catch { /* ignore */ }
      this.app.event('archive');
      const total = (this.app.state.stats.archive = (this.app.state.stats.archive ?? 0) + 1);
      if (total >= 5) this.app.achieve('archive');
      this.app.save();
    }
  }
}
