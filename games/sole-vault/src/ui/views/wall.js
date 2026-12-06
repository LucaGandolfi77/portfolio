/* Sneaker Wall: three layouts of twelve acrylic cases with LED colours. Edit mode swaps by drag; Snapshot exports a PNG. */
import { $, h, openModal, closeModal, toast, tile } from '../dom.js';
import { activeWall, place, swap, cycleLed, filled, firstFree } from '../../logic/wall.js';
import { sfx } from '../audio.js';

export class WallView {
  constructor(app) {
    this.app = app;
    this.editing = false;
    $('#wall-edit').addEventListener('click', () => {
      this.editing = !this.editing;
      $('#wall-edit').setAttribute('aria-pressed', String(this.editing));
      $('#wall-edit').textContent = this.editing ? 'Done editing' : 'Edit layout';
      this.render();
    });
    $('#wall-snap').addEventListener('click', () => this.snapshot());
  }

  show() { this.render(); }
  refresh() { this.render(); }

  render() {
    const { state, cat } = this.app;
    $('#wall-tabs').replaceChildren(...state.walls.map((w, i) => h('button', {
      type: 'button', role: 'tab', 'aria-selected': String(i === state.activeWall),
      onclick: () => { state.activeWall = i; this.app.save(); this.render(); },
    }, w.name)));
    const grid = $('#wall-grid');
    grid.classList.toggle('editing', this.editing);
    grid.replaceChildren(...activeWall(state).slots.map((slot, i) => {
      const s = slot.sku ? cat.get(slot.sku) : null;
      const img = s ? h('img', { alt: '' }) : null;
      if (s) this.app.thumbs.get(s.sku, this.app.flairOf(s.sku)).then((r) => { if (r) img.src = r.url; });
      const el = h('button', {
        type: 'button', class: `case${s ? '' : ' empty-case'}`, 'data-slot': i, style: { '--led': slot.led },
        'aria-label': s ? `Case ${i + 1}: ${s.name} ${s.colourway}` : `Case ${i + 1}: empty`,
      }, img, s ? h('span', { class: 'plate' }, `${s.name} · ${s.colourway}`) : null);
      el.addEventListener('click', () => { if (!this.editing) this.caseMenu(i); });
      if (this.editing) this.dragSource(el, i);
      return el;
    }));
    $('#wall-hint').textContent = this.editing ? 'Drag a case onto another to swap them.' : `${filled(state)} of 12 cases lit. Tap a case to fill it.`;
  }

  dragSource(el, i) {
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      el.setPointerCapture?.(e.pointerId);
      el.classList.add('dragging');
      let over = null;
      const move = (ev) => {
        const t = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.case');
        if (over && over !== t) over.classList.remove('drop-target');
        over = t && t !== el ? t : null;
        over?.classList.add('drop-target');
      };
      const up = () => {
        el.removeEventListener('pointermove', move);
        el.classList.remove('dragging');
        if (over) {
          swap(this.app.state, i, Number(over.dataset.slot));
          sfx.click();
          this.app.save();
          this.render();
        }
      };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', up, { once: true });
      el.addEventListener('pointercancel', up, { once: true });
    });
  }

  caseMenu(i) {
    const { state } = this.app;
    const slot = activeWall(state).slots[i];
    if (!slot.sku) return this.picker(i);
    openModal(`Case ${i + 1}`, [
      h('div', { class: 'row' },
        h('button', { class: 'primary', type: 'button', onclick: () => { closeModal(); this.app.inspect(slot.sku); } }, 'Inspect'),
        h('button', { class: 'secondary', type: 'button', onclick: () => { cycleLed(state, i); sfx.click(); this.app.save(); this.render(); } }, 'Change LED colour'),
        h('button', { class: 'secondary', type: 'button', onclick: () => { closeModal(); this.picker(i); } }, 'Swap shoe'),
        h('button', { class: 'secondary', type: 'button', onclick: () => { place(state, i, null); this.app.save(); closeModal(); this.render(); } }, 'Empty case')),
    ]);
  }

  picker(i) {
    const owned = Object.keys(this.app.state.collection);
    if (!owned.length) { toast('Rip a pack first: the wall shows shoes you own.'); return; }
    openModal('Pick a shoe', [h('div', { class: 'picker' }, owned.map((sku) => tile(this.app, sku, {
      onClick: () => {
        const before = activeWall(this.app.state).slots[i].sku;
        place(this.app.state, i, sku);
        if (!before) this.app.event('wallPlace');
        if (filled(this.app.state) === 12) this.app.achieve('wall-full');
        sfx.pop();
        this.app.save();
        closeModal();
        this.render();
      },
    })))]);
  }

  placeFromCard(sku) {
    const i = firstFree(this.app.state);
    if (i < 0) { toast('This wall is full. Swap a case on the Wall screen.'); return; }
    place(this.app.state, i, sku);
    this.app.event('wallPlace');
    if (filled(this.app.state) === 12) this.app.achieve('wall-full');
    this.app.save();
    toast(`On ${activeWall(this.app.state).name}, case ${i + 1}.`);
  }

  async snapshot() {
    const { state, cat } = this.app;
    const wall = activeWall(state);
    const W = 1080, H = 1350, cols = 3, pad = 60, gap = 26;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#2a2724'); bg.addColorStop(1, '#141210');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.fillStyle = '#f1efe9'; g.font = '900 64px "Arial Narrow", Arial'; g.fillText('SOLE // VAULT', pad, 110);
    g.fillStyle = '#d7ff3a'; g.font = '700 26px monospace'; g.fillText(`${wall.name.toUpperCase()} · ${filled(state)}/12 · LV ${state.level}`, pad, 156);
    const cw = (W - pad * 2 - gap * (cols - 1)) / cols, ch = cw * 0.82;
    for (const [i, slot] of wall.slots.entries()) {
      const x = pad + (i % cols) * (cw + gap), y = 200 + Math.floor(i / cols) * (ch + gap);
      g.save();
      g.shadowColor = slot.led; g.shadowBlur = 30;
      g.fillStyle = 'rgba(255,255,255,0.07)'; g.fillRect(x, y, cw, ch);
      g.restore();
      g.fillStyle = slot.led; g.fillRect(x + cw * 0.08, y + 4, cw * 0.84, 5);
      g.strokeStyle = 'rgba(255,255,255,0.3)'; g.lineWidth = 2; g.strokeRect(x, y, cw, ch);
      if (slot.sku) {
        const r = await this.app.thumbs.get(slot.sku, this.app.flairOf(slot.sku));
        if (r) g.drawImage(r.canvas, x + cw * 0.04, y + ch * 0.1, cw * 0.92, cw * 0.92 * (r.canvas.height / r.canvas.width));
        const s = cat.get(slot.sku);
        g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(x, y + ch - 34, cw, 34);
        g.fillStyle = '#eee'; g.font = '700 17px monospace'; g.fillText(`${s.name} · ${s.colourway}`.slice(0, 30), x + 10, y + ch - 12);
      }
    }
    g.fillStyle = 'rgba(241,239,233,0.5)'; g.font = '16px monospace';
    g.fillText('Invented sneakers · SOLE // VAULT', pad, H - 40);
    c.toBlob(async (blob) => {
      if (!blob) return;
      const file = new File([blob], `sole-vault-${wall.name.replace(/\s+/g, '-').toLowerCase()}.png`, { type: 'image/png' });
      const url = URL.createObjectURL(blob);
      const img = h('img', { src: url, alt: 'Snapshot of your Sneaker Wall', style: { width: '100%', borderRadius: '12px' } });
      const save = h('a', { class: 'primary', href: url, download: file.name, style: { display: 'inline-block', textDecoration: 'none', marginTop: '10px' } }, 'Save PNG');
      const share = navigator.canShare?.({ files: [file] })
        ? h('button', { class: 'secondary', type: 'button', onclick: () => navigator.share({ files: [file], title: 'My Sneaker Wall' }).catch(() => {}) }, 'Share')
        : null;
      openModal('Wall snapshot', [img, h('div', { class: 'row' }, save, share)], { onClose: () => setTimeout(() => URL.revokeObjectURL(url), 1000) });
      sfx.flashbulb();
    }, 'image/png');
  }
}
