/** What you read while playing. Touches the page only when something changed. */
import { ICON } from './icons.js';
import { PRESSURE as P } from '../data/arms.js';
import { BOSSES } from '../data/enemies.js';
const $ = (s) => document.querySelector(s);
export class Hud {
  constructor(t) { this.t = t; this.c = {}; this.el = Object.fromEntries(['hud', 'hp', 'hplag', 'cap', 'hpn', 'press', 'needle', 'fire', 'gun', 'bless', 'boss', 'bossname', 'bosshp', 'bosslag', 'gold', 'toast', 'tip', 'down', 'wound', 'no', 'swapicon', 'refuse'].map((k) => [k, $(`#${k}`)])); this.sp = [0, 1, 2].map((i) => $(`#sp${i}`)); const d = $('#dial'); let s = ''; for (let i = 0; i <= 10; i++) { const a = (-130 + 26 * i) * Math.PI / 180, r = i % 5 ? 50 : 47; s += `<path d="M${60 + Math.sin(a) * r} ${60 - Math.cos(a) * r}L${60 + Math.sin(a) * 54} ${60 - Math.cos(a) * 54}"/>`; } d.innerHTML = s; }
  set(k, v, fn) { if (this.c[k] === v) return; this.c[k] = v; fn(v); }
  arc(a, b, r) { const f = (p) => { const q = (-130 + 260 * p) * Math.PI / 180; return `${(60 + Math.sin(q) * r).toFixed(1)} ${(60 - Math.cos(q) * r).toFixed(1)}`; }; return `M${f(a)}A${r} ${r} 0 ${b - a > .692 ? 1 : 0} 1 ${f(b)}`; }
  start(S) { this.c = {}; this.lag = 1; this.blag = 1; const e = this.el; $('#redzone').setAttribute('d', this.arc(S.red / 100, 1, 51)); S.spells.forEach((s, i) => { this.sp[i].innerHTML = `${ICON[s]}<kbd>${i + 1}</kbd>`; this.sp[i].dataset.spell = s; this.sp[i].setAttribute('aria-label', this.t(`spell.${s}`)); }); e.boss.hidden = true; }
  update(S, dt, gold) {
    const p = S.p, e = this.el, hp = Math.max(0, p.hp / p.max); this.lag = this.lag > hp ? Math.max(hp, this.lag - dt * .5) : hp; this.set('hp', Math.round(hp * 200), () => { e.hp.style.scale = `${hp} 1`; e.hpn.textContent = Math.ceil(p.hp); }); this.set('lag', Math.round(this.lag * 200), () => { e.hplag.style.scale = `${this.lag} 1`; }); this.set('cap', p.cap, () => { e.cap.style.width = `${(1 - p.cap / p.max) * 100}%`; }); this.set('ref', S.refusals, (v) => { e.refuse.innerHTML = Array.from({ length: S.diff.refusals }, (_, i) => `<i class="${i < v ? '' : 'spent'}"></i>`).join(''); });
    this.set('pr', Math.round(p.press * 2), () => { e.press.setAttribute('d', p.press > .5 ? this.arc(0, Math.min(1, p.press / 100), 51) : ''); e.needle.style.rotate = `${-130 + 2.6 * p.press}deg`; }); this.set('state', p.jam > 0 ? 'jam' : p.press >= S.red ? 'red' : 'ok', (v) => { e.fire.dataset.state = v; }); const arm = S.arms[p.slot]; this.set('arm', arm, () => { e.gun.innerHTML = ICON[arm]; e.swapicon.innerHTML = ICON[S.arms[1 - p.slot]] + ICON.swap.replace('<svg', '<svg class="mini"'); });
    this.set('bl', p.bless ? `${p.bless}${Math.round(p.blessT / p.blessMax * 40)}` : '', () => { e.bless.setAttribute('d', p.bless ? this.arc(0, p.blessT / p.blessMax, 58) : ''); e.bless.dataset.k = p.bless || ''; });
    S.spells.forEach((s, i) => this.set(`s${i}`, p.jam > 0 || p.press < P.min ? 'off' : p.press >= S.red ? 'ready' : 'on', (v) => { this.sp[i].dataset.state = v; }));
    const b = S.boss; if (b && !this.c.boss) { this.c.boss = 1; e.boss.hidden = false; e.bossname.textContent = this.t(`boss.${b.kind}`); e.boss.style.setProperty('--n', BOSSES[b.kind].phases.length); this.blag = 1; } if (b) { const k = Math.max(0, b.hp / b.max); this.blag = this.blag > k ? Math.max(k, this.blag - dt * .25) : k; this.set('bhp', Math.round(k * 500), () => { e.bosshp.style.scale = `${k} 1`; }); this.set('blag', Math.round(this.blag * 500), () => { e.bosslag.style.scale = `${this.blag} 1`; }); this.set('bopen', !!b.open, (v) => e.boss.classList.toggle('open', v)); if (b.dead) this.set('bend', 1, () => { e.boss.hidden = true; }); }
    this.set('gold', gold + S.gold, (v) => { e.gold.textContent = v; }); this.set('down', p.down > 0 && !S.over ? (S.refusals > 0 ? 'can' : 'no') : '', (v) => { e.down.hidden = !v; e.no.hidden = v !== 'can'; }); if (p.down > 0) e.no.style.setProperty('--k', (p.down / 4).toFixed(2));
  }
  toast(s, ms = 1500, cls = '') { const e = this.el.toast; e.textContent = s; e.className = `on ${cls}`; clearTimeout(this.tt); this.tt = setTimeout(() => { e.className = ''; }, ms); }
  tip(html) { const e = this.el.tip; if (!html) { e.className = ''; return; } e.innerHTML = html; e.className = 'on'; }
  /** arrows at the rim for whoever is outside the picture; red when a blow is coming */
  edges(S, cam, v) {
    const box = document.querySelector('#edges'), w = innerWidth, h = innerHeight, m = 30, top = h > w ? 150 : 74; this.rim ||= Array.from({ length: 6 }, () => box.appendChild(document.createElement('i'))); let n = 0;
    for (const f of S.foes) {
      if (n >= this.rim.length) break; if (f.dead || f.hidden || f.charm > 0) continue; v.set(f.x, 1, f.z).project(cam); const back = v.z > 1 ? -1 : 1, x = v.x * back, y = v.y * back; if (back > 0 && Math.abs(x) < 1.02 && Math.abs(y) < 1.02) continue;
      const px = (x + 1) / 2 * w, py = (1 - y) / 2 * h, X = Math.min(w - m, Math.max(m, px)), Y = Math.min(h - m, Math.max(top, py)), el = this.rim[n++], hot = f.state === 'tell' || (f.boss && S.tells.some((t) => t.owner === f.id)); el.hidden = false; el.className = hot ? 'hot' : ''; el.style.transform = `translate(${X}px,${Y}px) rotate(${Math.atan2(py - Y || py - h / 2, px - X || px - w / 2)}rad)`;
    }
    for (; n < this.rim.length; n++) this.rim[n].hidden = true;
  }
}
