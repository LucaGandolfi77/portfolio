/* DOM user interface: HUD, prompts, toasts, dialogue box and panels. Writes to the DOM only when
   a value changes, so the HUD costs nothing per frame. */

export function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'on') for (const [ev, fn] of Object.entries(v)) e.addEventListener(ev, fn);
    else if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (v !== false && v !== undefined && v !== null) e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k !== null && k !== undefined && k !== false) e.append(k instanceof Node ? k : document.createTextNode(String(k)));
  return e;
}

const $ = id => document.getElementById(id);

export function createUI() {
  const dom = {
    hud: $('hud'), hp: $('hp-fill'), hpLag: $('hp-lag'), st: $('st-fill'), flasks: $('flasks').querySelector('b'),
    ka: $('ka').querySelector('b'), heart: $('heart'), heartB: $('heart').querySelector('b'), zone: $('zone-name'),
    prompt: $('prompt'), toast: $('toast'), boss: $('boss'), bossName: $('boss-name'), bossFill: $('boss-fill'),
    lock: $('lock-mark'), flash: $('flash'), glare: $('glare'),
    dlg: $('dialogue'), dlgName: $('dlg-name'), dlgText: $('dlg-text'), dlgChoices: $('dlg-choices'),
    panel: $('panel'), panelTitle: $('panel-title'), panelBody: $('panel-body'), title: $('title'),
  };
  const last = {};
  const set = (key, v, fn) => { if (last[key] !== v) { last[key] = v; fn(v); } };
  let toastTimer = 0, zoneTimer = 0;
  let dlgOpen = false, panelOpen = false;

  const ui = {
    dom,
    get busy() { return dlgOpen || panelOpen; },
    get dialogueOpen() { return dlgOpen; },
    get panelOpen() { return panelOpen; },
    showHud(v) { dom.hud.hidden = !v; document.body.classList.toggle('in-play', !!v); },

    hud(p, state, tierName) {
      set('hp', Math.round((p.hp / p.d.maxHp) * 1000), v => { dom.hp.style.transform = `scaleX(${v / 1000})`; dom.hpLag.style.transform = `scaleX(${v / 1000})`; });
      set('hpw', p.d.maxHp, v => { dom.hp.parentElement.style.width = `${Math.min(100, 55 + v / 8)}%`; });
      set('st', Math.round((Math.max(0, p.stamina) / p.d.maxStamina) * 1000), v => { dom.st.style.transform = `scaleX(${v / 1000})`; });
      set('stw', p.d.maxStamina, v => { dom.st.parentElement.style.width = `${Math.min(100, 50 + v / 4)}%`; });
      set('fl', `${p.flasks}/${p.d.maxFlasks}`, v => { dom.flasks.textContent = v; });
      set('ka', state.ka, v => { dom.ka.textContent = v; });
      set('heart', tierName, v => { dom.heartB.textContent = v; dom.heart.className = v === 'light' ? 'light' : v === 'heavy' ? 'heavy' : ''; });
    },
    boss(enemy) {
      set('boss', enemy ? enemy.uid : 0, () => {
        dom.boss.hidden = !enemy;
        if (enemy) dom.bossName.textContent = enemy.def.name;
      });
      if (enemy) set('bossHp', Math.round((enemy.hp / enemy.maxHp) * 1000), v => { dom.bossFill.style.transform = `scaleX(${v / 1000})`; });
    },
    lockAt(x, y) {
      if (x === null) { set('lock', 'off', () => { dom.lock.style.display = 'none'; }); return; }
      last.lock = 'on';
      dom.lock.style.display = 'block';
      dom.lock.style.left = `${x}px`; dom.lock.style.top = `${y}px`;
    },
    prompt(text) {
      set('prompt', text || '', v => { dom.prompt.replaceChildren(v ? el('span', { text: v }) : ''); });
    },
    toast(text, secs = 2.6) {
      dom.toast.textContent = text;
      dom.toast.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => dom.toast.classList.remove('show'), secs * 1000);
    },
    zoneCard(text) {
      dom.zone.textContent = text;
      dom.zone.classList.add('show');
      clearTimeout(zoneTimer);
      zoneTimer = setTimeout(() => dom.zone.classList.remove('show'), 3800);
    },
    flash(kind = 'go') {
      dom.flash.className = '';
      void dom.flash.offsetWidth;
      dom.flash.className = kind;
    },
    glare(x, y, strength) {
      const s = Math.round(strength * 100) / 100;
      set('glare', `${Math.round(x)},${Math.round(y)},${s}`, () => {
        dom.glare.style.opacity = s;
        dom.glare.style.setProperty('--gx', `${x}px`);
        dom.glare.style.setProperty('--gy', `${y}px`);
      });
    },

    /* choices: [{ label, fn }] — with none, a Continue button calls onDone */
    dialogue(name, text, choices, onDone) {
      dlgOpen = true;
      dom.dlg.hidden = false;
      dom.dlgName.textContent = name;
      dom.dlgText.textContent = text;
      const list = choices && choices.length ? choices : [{ label: 'Continue', fn: onDone }];
      dom.dlgChoices.replaceChildren(...list.map((c, i) => el('button', { type: 'button', on: { click: () => c.fn() } }, `${i + 1}. ${c.label}`)));
      dom.dlgChoices.querySelector('button')?.focus({ preventScroll: true });
    },
    closeDialogue() { dlgOpen = false; dom.dlg.hidden = true; },
    /* number keys pick dialogue choices */
    pickChoice(n) {
      if (!dlgOpen) return false;
      const b = dom.dlgChoices.querySelectorAll('button')[n];
      if (b) { b.click(); return true; }
      return false;
    },

    panel(title, ...body) {
      panelOpen = true;
      dom.panel.hidden = false;
      dom.panelTitle.textContent = title;
      dom.panelBody.replaceChildren(...body);
      dom.panelBody.querySelector('button')?.focus({ preventScroll: true });
    },
    closePanel() { panelOpen = false; dom.panel.hidden = true; },
  };
  return ui;
}
