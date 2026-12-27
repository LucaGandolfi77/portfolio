// The board as a plain table. Screen readers always read this one; it is also the
// visible board when 3D graphics are not available.
import { t } from '../i18n.js';
export class Flat {
  constructor(table) {
    this.el = table; this.cells = []; this.handlers = {}; this.flat = true;
    for (let r = 5; r >= 0; r--) { const tr = table.insertRow(); for (let c = 0; c < 7; c++) this.cells[r * 7 + c] = tr.insertCell(); }
  }
  show(cells) { this.now = [...cells]; cells.forEach((v, i) => { const e = this.cells[i]; e.className = ['', 'q', 'e'][v]; e.textContent = v ? t(v === 1 ? 'quartz' : 'enamel') : t('empty'); }); }
  measure() { const a = this.cells.slice(0, 7).map(c => c.getBoundingClientRect()), top = this.cells[35].getBoundingClientRect(); return { columns: [...a.map(r => r.left), a[6].right], top: top.top - 46, bottom: a[0].bottom, tall: innerHeight > innerWidth, board: { l: a[0].left, r: a[6].right, t: top.top, b: a[0].bottom }, beside: { x: 16, y: a[0].bottom + 30 }, head: { x: innerWidth - 150, y: innerHeight * .5 }, feet: { x: innerWidth - 150, y: innerHeight * .6 } }; }
  setArea(a) {
    this.area = a; const wide = innerWidth > innerHeight;
    // landscape: the end and review cards sit on the right, so the board keeps to the space on their left
    const room = wide ? a.w + (innerHeight > 560 ? 34 : 98) - Math.min(370, innerWidth * .44) - 24 : a.w;
    Object.assign(this.el.style, { top: a.y + 46 + 'px', left: wide ? a.x + room / 2 + 'px' : '' });
    this.el.style.setProperty('--c', Math.floor(Math.min((room - 24) / 7, (a.h - 60) / (a.w > a.h ? 6 : 8.2), 78)) + 'px'); this.handlers.layout?.(this.measure());
  }
  resize() { if (this.area) this.setArea(this.area); }
  hold(k, col) { this.el.dataset.held = k || ''; this.cells.forEach((e, i) => e.classList.toggle('col', !!k && i % 7 === col)); }
  async drop(k, col, row, hit) { this.now[row * 7 + col] = k; this.show(this.now); hit?.(1, 0); await new Promise(r => setTimeout(r, 180)); }
  async thaw(a, b) { a?.(); await new Promise(r => setTimeout(r, 350)); this.now = [...this.now.slice(7), 0, 0, 0, 0, 0, 0, 0]; this.show(this.now); b?.(); }
  async win(line) { this.mark(line); } async empty() { this.show(new Array(42).fill(0)); }
  mark(cells) { this.unmark(); cells.forEach(i => this.cells[i].classList.add('on')); } unmark() { this.cells.forEach(e => e.classList.remove('on')); }
  settle() {} setFigure() {} gesture() {} async setRoom() {} wake() {} setLevel() {}
}
