/* Miraggio Hotel — interfaccia DOM: HUD, dialoghi, notifiche, foglio azioni. Testi sempre con textContent. */
import { GUESTS } from '../content/guests.js';

export const $ = (s, el = document) => el.querySelector(s);
export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style') el.style.cssText = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return el;
}

export class UI {
  constructor(G, hooks) {
    this.G = G;
    this.hooks = hooks;           // { sfx(name), onDialogEnd(), playerName() }
    this.busy = false;
    this.toastQ = [];
    this.toastOn = false;
  }
  bindHud() {
    const G = this.G;
    G.on('coins', () => this.hud(true));
    G.on('toast', (t) => this.toast(t));
    G.on('hearts', ({ id, hearts }) => { this.hooks.sfx('heart'); if (hearts === 5) this.toast(GUESTS[id].name + ' è il tuo migliore amico.'); });
    G.on('badge', (b) => { this.hooks.sfx('badge'); this.toast('Ricordo: ' + b.name); });
    G.on('chapter', (c) => { this.hooks.sfx('key'); this.banner('Chiave trovata', c.key); });
    G.on('change', (c) => { this.hooks.sfx('change'); this.banner('L\'hotel cambia', c.text || ''); });
    G.on('phase', () => this.hud());
    this.hud();
  }
  hud(pulse) {
    const G = this.G;
    $('#coins').textContent = G.state.coins;
    $('#keys').textContent = G.keys() + '/8';
    const ph = { mattina: '☀️ Mattina', pomeriggio: '🌤️ Pomeriggio', sera: '🌇 Sera', notte: '🌙 Notte' }[G.phaseName()];
    $('#phase').textContent = ph;
    const o = G.objective();
    $('#objText').textContent = o.text;
    $('#objective').dataset.who = o.who || '';
    if (pulse) { const c = $('#coinChip'); c.classList.remove('pulse'); void c.offsetWidth; c.classList.add('pulse'); }
  }
  toast(text) {
    this.toastQ.push(String(text));
    if (this.toastQ.length > 3) this.toastQ.splice(0, this.toastQ.length - 3);
    if (!this.toastOn) this.nextToast();
  }
  nextToast() {
    const t = this.toastQ.shift();
    const box = $('#toast');
    if (!t) { this.toastOn = false; box.classList.remove('on'); return; }
    this.toastOn = true;
    box.textContent = t;
    box.classList.add('on');
    setTimeout(() => { box.classList.remove('on'); setTimeout(() => this.nextToast(), 220); }, 2300);
  }
  banner(title, text) {
    const b = $('#banner');
    $('#bannerTitle', b).textContent = title;
    $('#bannerText', b).textContent = text;
    b.classList.add('on');
    clearTimeout(this._bt);
    this._bt = setTimeout(() => b.classList.remove('on'), 3200);
  }

  /* Dialogo da SceneRunner. actions: [{label, fn}] mostrate alla fine. Ritorna una promessa. */
  dialog(runner, actions = []) {
    return new Promise((resolve) => {
      const sheet = $('#sheet');
      const name = $('#dlgName'), text = $('#dlgText'), choices = $('#dlgChoices'), av = $('#dlgAvatar');
      this.busy = true;
      sheet.classList.add('on');
      sheet.setAttribute('aria-hidden', 'false');
      const close = () => {
        sheet.classList.remove('on');
        sheet.setAttribute('aria-hidden', 'true');
        choices.replaceChildren();
        sheet.onclick = null;
        this.busy = false;
        this.hud();
        resolve();
        this.hooks.onDialogEnd();
      };
      const show = () => {
        choices.replaceChildren();
        const cur = runner && runner.current();
        if (!cur) {
          if (actions.length) {
            text.textContent = text.textContent || '';
            for (const a of actions) choices.append(h('button', { class: 'choice', onclick: (e) => { e.stopPropagation(); close(); a.fn(); } }, a.label));
            choices.append(h('button', { class: 'choice ghost', onclick: (e) => { e.stopPropagation(); close(); } }, 'Ciao!'));
            sheet.onclick = null;
            return;
          }
          close();
          return;
        }
        if (cur.kind === 'choice') {
          for (const c of cur.choices) {
            choices.append(h('button', { class: 'choice', onclick: (e) => { e.stopPropagation(); this.hooks.sfx('tap'); runner.choose(c.i); show(); } }, c.text));
          }
          sheet.onclick = null;
          return;
        }
        const who = cur.kind === 'line' ? cur.speaker : null;
        if (who === 'player') { name.textContent = this.hooks.playerName(); av.dataset.who = 'player'; }
        else if (who && GUESTS[who]) { name.textContent = GUESTS[who].name; av.dataset.who = who; }
        else { name.textContent = cur.kind === 'card' ? '' : ''; av.dataset.who = ''; }
        av.style.background = who && GUESTS[who] ? (GUESTS[who].look ? GUESTS[who].look.top : '#9aa7b4') : (who === 'player' ? '#ffd166' : 'transparent');
        av.textContent = who && GUESTS[who] ? GUESTS[who].name[0] : (who === 'player' ? '★' : '');
        sheet.classList.toggle('narration', !who);
        text.textContent = cur.text;
        this.hooks.voice && this.hooks.voice(who);
        sheet.onclick = () => { runner.next(); show(); };
        choices.append(h('div', { class: 'tapnext', text: '▾' }));
      };
      show();
    });
  }
  /* una battuta singola (senza scena) */
  line(who, textStr, actions = []) {
    let done = false;
    const runner = {
      current: () => (done ? null : { kind: 'line', speaker: who, text: textStr }),
      next: () => { done = true; },
      choose: () => {}
    };
    return this.dialog(runner, actions);
  }
}
