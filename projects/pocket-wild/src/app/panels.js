// The notebook: menus, stations, build mode and dialogues. Everything goes through sim methods.
import { L, T } from './i18n.js';
import { G, IC } from './icons.js';
import { SPECIES, SP, ELEMENTS, JOBS } from '../data/species.js';
import { ITEMS, RECIPES, GEAR, BUILDINGS, CROPS, TECH, LAMP } from '../data/items.js';
import { REGIONS, LUMI, PLACES } from '../data/regions.js';
import { QUESTS } from '../data/quests.js';
import { SCENES, WHO, PAGES } from '../data/story.js';
import { HOME, HALF } from '../sim/world.js';
import { footprint } from '../sim/base.js';
import { clamp } from '../sim/rng.js';
import { Save, download } from './save.js';

const $ = (s, r = document) => r.querySelector(s);
const TABS = [['bag', 'bag'], ['crew', 'paw'], ['tech', 'bulb'], ['map', 'map'], ['diary', 'book'], ['opts', 'gear']];
const FIELD = { sniff: 1, dig: 1, unlock: 1, harvest: 1, glide: 1, light: 1 };
const RIDE = { ground: 'sella', swim: 'sellaacqua', fly: 'imbraco' };

export class Panels {
  constructor(app) {
    this.app = app; this.el = $('#panel'); this.b = $('#build'); this.sc = $('#scene');
    this.open = null; this.sel = null; this.cat = 'lavoro'; this.scenes = [];
    this.el.addEventListener('click', (e) => this.click(e));
    this.b.addEventListener('click', (e) => this.click(e));
    this.el.addEventListener('input', (e) => this.change(e));
    this.sc.addEventListener('click', (e) => { if (e.target.closest('[data-skip]')) this.endScene(); else this.nextLine(); });
  }
  get sim() { return this.app.sim; }

  // ------------------------------------------------------------ frame
  show(tab, id) {
    if (this.build) this.endBuild();
    this.open = tab; this.id = id;
    this.el.hidden = false; this.app.panelOpen = true;
    document.body.classList.add('menu');
    this.app.audio.play('page');
    this.render();
    $('#pbody')?.focus?.({ preventScroll: true });
  }
  hide() { if (!this.open) return; this.open = null; this.el.hidden = true; this.app.panelOpen = false; document.body.classList.remove('menu'); this.app.input.clear(); this.app.store(); }
  render() {
    if (!this.open) return;
    const t = this.open, tabs = TABS.some((x) => x[0] === t), old = $('#pbody')?.scrollTop || 0, same = this.was === t;
    this.was = t;
    this.el.innerHTML = `<div class="sheet ${tabs ? '' : 'small'}">${tabs ? `<nav>${TABS.map(([k, g]) => `<button data-tab="${k}" class="${k === t ? 'on' : ''}">${G(g)}<span>${T(k)}</span></button>`).join('')}</nav>` : ''}<div id="pbody" tabindex="-1">${this['p_' + t]()}</div><button class="close" data-a="close" aria-label="${T('close')}">${G('x')}</button></div>`;
    if (same) $('#pbody').scrollTop = old;
    if (t === 'map') this.drawMap();
  }
  /** Cheap periodic refresh for panels that show live production. */
  tick() { if (this.open === 'station' || this.open === 'lamp') { const k = JSON.stringify([this.sim.S.inv, this.sim.base.byId(this.id)?.s, this.sim.S.colour | 0]); if (k !== this.key) { this.key = k; this.render(); } } if (this.build) this.stepBuild(); }

  cost(c, dim) { return `<span class="cost">${Object.entries(c).map(([k, n]) => { const h = this.sim.S.inv[k] || 0; return `<span class="${dim !== true && h < n ? 'no' : ''}" title="${L(ITEMS[k].name)}">${IC(k)}${dim ? n : `${Math.min(h, 999)}/${n}`}</span>`; }).join('')}</span>`; }

  // ------------------------------------------------------------ pack
  p_bag() {
    const S = this.sim.S, P = this.sim.P, it = Object.entries(S.inv).filter(([k, n]) => n > 0 && ITEMS[k]), order = Object.keys(ITEMS);
    it.sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]));
    const s = this.sel && S.inv[this.sel] ? this.sel : null;
    return `<h2>${T('bag')}</h2><div class="stats"><span>${G('heart')} ${Math.ceil(P.hp)}/${Math.round(this.sim.maxHp)}</span><span>${IC('bacca')} ${Math.round(P.food)}%</span></div>
    ${it.length ? `<div class="grid">${it.map(([k, n]) => `<button class="cell ${k === s ? 'on' : ''}" data-a="sel" data-id="${k}">${IC(k)}<b>${n}</b><span>${L(ITEMS[k].name)}</span></button>`).join('')}</div>` : `<p class="dim">${T('empty')}</p>`}
    ${s && ITEMS[s].food ? `<div class="row"><span>${L(ITEMS[s].name)} · +${ITEMS[s].food} ${T('hunger').toLowerCase()} · +${ITEMS[s].heal} ${T('health').toLowerCase()}</span><button class="go" data-a="eat" data-id="${s}">${T('eat')}</button></div>` : ''}
    <h3>${T('gear')}</h3><div class="gearl">${Object.entries(GEAR).filter(([k]) => S.gear[k]).map(([k, g]) => `<span>${IC(k)} ${L(g.name)} <b>${'●'.repeat(S.gear[k])}</b></span>`).join('') || '<span class="dim">—</span>'}</div>`;
  }

  // ------------------------------------------------------------ creatures
  p_crew() {
    const S = this.sim.S, c = this.sim.rec(this.cid);
    if (c) return this.crewCard(c);
    const act = S.active, grp = (t, at) => { const l = S.crew.filter((x) => x.at === at); return l.length ? `<h3>${T(t)}</h3><div class="grid big">${l.map((x) => this.crewCell(x, act)).join('')}</div>` : ''; };
    const seen = SPECIES.filter((s) => S.seen[s.id]).length;
    return `<h2>${T('crew')}</h2>${S.crew.length ? grp('team', 'team') + grp('atbase', 'base') + grp('resting', 'box') : `<p class="dim">${T('nocrew')}</p>`}
    <h3>${T('book', seen)}</h3><div class="grid">${SPECIES.map((s) => { const k = S.seen[s.id]; return `<button class="cell sp ${k ? '' : 'un'}" data-a="spec" data-id="${s.id}">${IC(s.id)}<span>${k ? L(s.name) : '?'}</span></button>`; }).join('')}</div>${this.spec ? this.specCard(SP[this.spec]) : ''}`;
  }
  crewCell(c, act) {
    const s = SP[c.sp], st = this.sim.crewStats(c);
    return `<button class="cell cr ${c.uid === act ? 'act' : ''}" data-a="crew" data-id="${c.uid}" style="--el:${ELEMENTS[s.el].color}">${IC(c.sp)}<span>${L(s.name)}</span><b>${c.lvl}</b><div class="mini"><i style="transform:scaleX(${clamp(c.hp / st.hp, 0, 1)})"></i></div><div class="mini md"><i style="transform:scaleX(${c.mood / 100})"></i></div>${c.uid === act ? `<em>${T('active')}</em>` : ''}</button>`;
  }
  crewCard(c) {
    const s = SP[c.sp], st = this.sim.crewStats(c), S = this.sim.S, m = this.sim.mobs.find((q) => q.rec === c), foods = Object.keys(ITEMS).filter((k) => ITEMS[k].food && S.inv[k]);
    const task = m && c.at === 'base' ? (m.job ? { haul: T('doing_haul'), repair: T('doing_repair') }[m.job.k] || L(JOBS[m.job.job].name) : T('doing_' + (m.task || 'idle'))) : '';
    const bar = (t, v, k) => `<div class="stat"><span>${t}</span><div class="mini ${k}"><i style="transform:scaleX(${clamp(v, 0, 1)})"></i></div></div>`;
    return `<button class="backb" data-a="crewback">${G('back')} ${T('crew')}</button><div class="card" style="--el:${ELEMENTS[s.el].color}"><div class="pic">${IC(c.sp)}<span class="el">${L(ELEMENTS[s.el].name)}</span></div><div class="info"><h2>${L(s.name)}${c.alpha ? ' ★' : ''} <small>${T('lvl', c.lvl)}</small></h2>${task ? `<p class="task">${task}</p>` : ''}
    ${bar(T('health'), c.hp / st.hp, '')}${bar(T('mood'), c.mood / 100, 'md')}${bar(T('food'), c.food / 100, 'fd')}${bar(T('rest'), c.rest / 100, 'rs')}</div></div>
    <div class="acts">${c.at === 'team' ? (S.active === c.uid ? `<button data-a="recall">${T('back')}</button>` : `<button class="go" data-a="out" data-id="${c.uid}">${T('out')}</button>`) : `<button class="go" data-a="to" data-to="team" data-id="${c.uid}">${T('send_team')}</button>`}${c.at !== 'base' ? `<button data-a="to" data-to="base" data-id="${c.uid}">${T('send_base')}</button>` : ''}${c.at !== 'box' ? `<button data-a="to" data-to="box" data-id="${c.uid}">${T('send_box')}</button>` : ''}</div>
    ${foods.length ? `<h3>${T('feed')}</h3><div class="chips">${foods.map((k) => `<button data-a="feed" data-id="${c.uid}" data-food="${k}">${IC(k)} ${S.inv[k]}</button>`).join('')}</div>` : ''}
    <h3>${T('works')}</h3><div class="chips">${Object.entries(s.jobs).map(([j, n]) => `<button data-a="job" data-id="${c.uid}" data-job="${j}" class="${c.off?.[j] ? 'offj' : ''}">${L(JOBS[j].name)} <b>${'●'.repeat(n)}${'○'.repeat(3 - n)}</b></button>`).join('')}</div><p class="dim">${T('worksHint')}</p>
    ${this.traits(s)}`;
  }
  traits(s) { return `<p><b>${T('skill')}:</b> ${L(s.skill.name)}${s.ride ? ` · ${T('ridable')}` : ''}</p>${FIELD[s.field] ? `<p>${T('f_' + s.field)}</p>` : ''}<blockquote>${L(s.note)}</blockquote>`; }
  specCard(s) { const k = this.sim.S.seen[s.id]; return `<div class="card spec" style="--el:${ELEMENTS[s.el].color}"><div class="pic ${k ? '' : 'un'}">${IC(s.id)}</div><div class="info">${k ? `<h2>${L(s.name)}</h2><p>${L(s.what)} · ${L(ELEMENTS[s.el].name)}</p>${this.traits(s)}` : `<h2>?</h2><p>${T('unseen')} · ${L(REGIONS.find((r) => r.id === s.region).name)}</p>`}</div></div>`; }

  // ------------------------------------------------------------ ideas
  p_tech() {
    const S = this.sim.S, P = this.sim.P, tiers = [1, 2, 3, 4, 5];
    return `<h2>${T('tech')}</h2><p><b>${T('ideas', P.pts)}</b> <span class="dim">${T('ideashint')}</span></p>${tiers.map((t) => `<div class="tier">${Object.entries(TECH).filter(([, x]) => x.tier === t).map(([k, x]) => {
      const has = S.tech[k], open = x.req.every((r) => S.tech[r]), can = !has && open && P.pts >= x.cost, ic = BUILDINGS[k] || GEAR[k] || ITEMS[k] ? k : { muri: 'muro', difesa: 'campana', attrezzi2: 'argilla', attrezzi3: 'lingotto', attrezzi4: 'cristallo' }[k] || k;
      return `<button class="tcell ${has ? 'has' : can ? 'can' : ''}" data-a="learn" data-id="${k}" ${has ? 'disabled' : ''}>${IC(ic)}<span>${L(x.name)}</span><b>${has ? G('check') : x.cost}</b>${!has && !open ? `<small>${T('needs', x.req.filter((r) => !S.tech[r]).map((r) => L(TECH[r].name)).join(', '))}</small>` : ''}</button>`;
    }).join('')}</div>`).join('')}`;
  }

  // ------------------------------------------------------------ map
  p_map() { return `<h2>${T('map')}</h2><p class="dim">${T('traveltxt')}</p><div id="mapw"><canvas id="mapc" width="720" height="720"></canvas>${[{ id: 'casa', ...HOME }, ...LUMI].filter((l) => l.id === 'casa' || this.sim.S.lumi[l.id]).map((l) => `<button class="pin" data-a="travel" data-id="${l.id}" style="left:${(l.x + HALF) / HALF * 50}%;top:${(l.z + HALF) / HALF * 50}%">${G('flame')}<span>${l.id === 'casa' ? T('home') : L(REGIONS.find((r) => r.id === l.id).name)}</span></button>`).join('')}</div>`; }
  drawMap() {
    const c = $('#mapc'), g = c.getContext('2d'), sim = this.sim, w = sim.world, n = 180, at = (v) => (v + HALF) / HALF * 360;
    const im = g.createImageData(n, n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = (i + 0.5) / n * HALF * 2 - HALF, z = (j + 0.5) / n * HALF * 2 - HALF, y = w.sample(x, z), r = w.regionAt(x, z), known = sim.S.flags['in_' + REGIONS[r].id];
      let q = y < 0 ? [143, 205, 218] : hex(REGIONS[r].ground[0]);
      const sh = clamp(1 + (w.sample(x - 3, z - 3) - y) * -0.06, 0.75, 1.2);
      if (y >= 0) { q = q.map((v) => v * sh); if (w.roadAt(x, z) > 0.4) q = [240, 220, 170]; if (!sim.S.lumi[REGIONS[r].id] && r) { const l = q[0] * 0.3 + q[1] * 0.59 + q[2] * 0.11; q = q.map((v) => v * 0.25 + l * 0.75); } if (!known) q = [236, 232, 222]; }
      const k = (j * n + i) * 4; im.data[k] = q[0]; im.data[k + 1] = q[1]; im.data[k + 2] = q[2]; im.data[k + 3] = 255;
    }
    const o = document.createElement('canvas'); o.width = o.height = n; o.getContext('2d').putImageData(im, 0, 0);
    g.imageSmoothingEnabled = true; g.drawImage(o, 0, 0, 720, 720);
    g.textAlign = 'center'; g.font = '600 21px "Chalkboard SE","Comic Neue",sans-serif'; g.lineWidth = 5; g.strokeStyle = 'rgba(255,253,245,.9)';
    REGIONS.forEach((r) => { if (sim.S.flags['in_' + r.id]) { g.fillStyle = '#4b3b55'; g.strokeText(L(r.name), at(r.c[0]), at(r.c[1]) - 34); g.fillText(L(r.name), at(r.c[0]), at(r.c[1]) - 34); } });
    g.font = '24px sans-serif';
    for (const l of LUMI) if (!sim.S.lumi[l.id] && sim.S.flags['in_' + l.id]) { g.beginPath(); g.arc(at(l.x), at(l.z), 8, 0, 7); g.fillStyle = '#5a5166'; g.fill(); g.stroke(); }
    for (const p of Object.values(PLACES)) if (p.arena && !sim.S.bosses[p.arena] && sim.S.flags['in_' + p.arena]) { g.beginPath(); g.moveTo(at(p.x), at(p.z) - 11); g.lineTo(at(p.x) + 10, at(p.z) + 8); g.lineTo(at(p.x) - 10, at(p.z) + 8); g.closePath(); g.fillStyle = '#c8385a'; g.fill(); g.stroke(); }
    if (sim.sees('sniff')) for (const f of w.finds) if (!sim.S.finds[f.id] && Math.hypot(f.x - sim.P.x, f.z - sim.P.z) < 90 && (!f.buried || sim.sees('dig'))) { g.beginPath(); g.arc(at(f.x), at(f.z), 6, 0, 7); g.fillStyle = f.kind === 'pagina' ? '#ffcf4a' : '#b5763f'; g.fill(); g.lineWidth = 3; g.stroke(); }
    if (this.mapAt !== this.app.saveT) { this.mapAt = this.app.saveT; const b = $('#pbody'), r = $('#mapw'); b.scrollTop = r.offsetTop + r.offsetHeight * (sim.P.z + HALF) / HALF / 2 - b.clientHeight / 2; }
    const to = QUESTS[sim.S.quest]?.at?.(sim);
    if (to) { g.beginPath(); g.arc(at(to.x), at(to.z), 15, 0, 7); g.lineWidth = 4; g.strokeStyle = '#ff8a3d'; g.stroke(); }
    g.save(); g.translate(at(sim.P.x), at(sim.P.z)); g.rotate(Math.PI - sim.P.yaw); g.beginPath(); g.moveTo(0, -15); g.lineTo(10, 11); g.lineTo(0, 5); g.lineTo(-10, 11); g.closePath(); g.fillStyle = '#ff5f3d'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke(); g.restore();
  }

  // ------------------------------------------------------------ diary
  p_diary() {
    const S = this.sim.S, q = QUESTS[S.quest], got = [];
    for (const f of this.sim.world.finds) if (f.kind === 'pagina' && S.finds[f.id]) got.push(f.region * 4 + +f.id.slice(-1));
    return `<h2>${T('diary')}</h2>${q ? `<div class="now"><small>${T('goal')}</small><p>${L(q.text)}</p></div>` : ''}<h3>${T('pages', got.length)}</h3>${got.sort((a, b) => a - b).map((i) => `<blockquote>${L(PAGES[i])}</blockquote>`).join('')}${S.quest ? `<h3>${T('donegoals')}</h3>` : ''}<ul class="old">${QUESTS.slice(0, S.quest).reverse().map((x) => `<li>${L(x.text)}</li>`).join('')}</ul>`;
  }

  // ------------------------------------------------------------ options
  p_opts() {
    const o = this.app.set, S = this.sim.S, seg = (k, v, l) => `<div class="seg" role="group">${l.map(([x, t]) => `<button data-a="opt" data-k="${k}" data-v="${x}" class="${String(v) === String(x) ? 'on' : ''}">${t}</button>`).join('')}</div>`, yn = [[1, T('on')], [0, T('off')]];
    const row = (t, c) => `<div class="orow"><span>${t}</span>${c}</div>`, rng = (k, v) => `<input type="range" min="0" max="100" value="${Math.round(v * 100)}" data-k="${k}" aria-label="${T('o_' + k)}">`;
    return `<h2>${T('opts')}</h2>${row(T('o_lang'), seg('lang', o.lang, [['it', 'Italiano'], ['en', 'English']]))}${row(T('o_diff'), seg('diff', S.diff, [['favola', T('d_favola')], ['normale', T('d_normale')], ['inverno', T('d_inverno')]]))}${row(T('o_trace'), seg('trace', S.easyTrace ? 1 : 0, yn))}${row(T('o_left'), seg('left', o.left ? 1 : 0, yn))}${row(T('o_music'), rng('music', o.music))}${row(T('o_sfx'), rng('sfx', o.sfx))}${row(T('o_sens'), rng('sens', o.sens))}${row(T('o_shake'), seg('shake', o.shake, yn))}${row(T('o_quality'), seg('quality', o.quality, [['auto', T('q_auto')], ['low', T('q_low')], ['medium', T('q_medium')], ['high', T('q_high')]]))}<p class="dim">${T('o_reload')}</p>${row(T('o_fps'), seg('fps', o.fps ? 1 : 0, yn))}
    <div class="acts"><button data-a="export">${T('o_export')}</button><label class="btn">${T('o_import')}<input type="file" accept="application/json,.json" id="imp" hidden></label>${Save.backup() ? `<button data-a="restore">${T('o_restore')}</button>` : ''}<button data-a="totitle">${T('o_title')}</button><button class="bad" data-a="reset">${this.sure ? T('o_reset2') : T('o_reset')}</button></div><p class="dim">v${this.app.version}</p>`;
  }

  // ------------------------------------------------------------ stations
  p_station() {
    const b = this.sim.base.byId(this.id), S = this.sim.S;
    if (!b) { queueMicrotask(() => this.hide()); return ''; }
    const d = BUILDINGS[b.type], out = Object.entries(b.s.out || {}).filter(([, n]) => n);
    const who = (job) => { const l = S.crew.filter((c) => c.at === 'base' && SP[c.sp].jobs[job]); return `<small>${T('who', l.length ? [...new Set(l.map((c) => L(SP[c.sp].name)))].join(', ') : T('nobody'))}</small>`; };
    let h = `<h2>${L(d.name)}</h2><p class="dim">${L(d.what)}</p>`;
    if (out.length) h += `<div class="row">${out.map(([k, n]) => `${IC(k)} ${n}`).join(' ')}<button class="go" data-a="collect">${T('takeout')}</button></div>`;
    if (b.type === 'orto') h += `<h3>${T('pick')}</h3><div class="chips">${Object.entries(CROPS).filter(([, c]) => this.sim.tech(c.tech)).map(([k]) => `<button data-a="crop" data-id="${k}" class="${b.s.crop === k ? 'on' : ''}">${IC(k)} ${L(ITEMS[k].name)}</button>`).join('')}</div>${['sow', 'water'].map((k) => `<div>${JOBS[k].icon} <b>${L(JOBS[k].name)}</b> · ${who(k)}</div>`).join('')}${b.s.st === 'empty' || b.s.st === 'sown' ? `<div class="acts"><button class="go" data-a="tend">${T(b.s.st === 'empty' ? 'sowhand' : 'waterhand')}</button></div>` : b.s.st === 'grow' ? `<p class="dim">${T('growing')}</p><div class="mini"><i style="transform:scaleX(${clamp((b.s.g || 0) / CROPS[b.s.crop].grow, 0, 1)})"></i></div>` : ''}`;
    if (d.yields) h += `<p>${T('producing', L(ITEMS[Object.keys(d.yields)[0]].name))}</p>${who(d.job)}`;
    const rs = Object.entries(RECIPES).filter(([, r]) => r.station === b.type);
    if (rs.length) {
      const r = b.s.rec && RECIPES[b.s.rec];
      if (r && b.s.left !== 0) h += `<div class="now"><small>${T('making', L(ITEMS[b.s.rec].name))} · ${b.s.left < 0 ? T('forever') : T('left', b.s.left)}</small><div class="mini"><i style="transform:scaleX(${clamp((b.s.w || 0) / r.work, 0, 1)})"></i></div><button data-a="stop">${T('stop')}</button></div>`;
      h += rs.map(([k, x]) => { const ok = this.sim.tech(x.tech); return ok ? `<div class="rec"><div>${IC(k)}<b>${L(ITEMS[k].name)} ×${Object.values(x.out)[0]}</b></div>${this.cost(x.in)}<div class="acts"><button class="go" data-a="hand" data-id="${k}">${T('byhand')}</button><button data-a="order" data-id="${k}" data-n="5">${T('order5')}</button><button data-a="order" data-id="${k}" data-n="-1">${T('orderinf')}</button></div>${who(x.job)}</div>` : ''; }).join('');
    }
    if (b.type === 'banco') h += `<h3>${T('gear')}</h3>${Object.entries(GEAR).map(([k, g]) => { const l = (S.gear[k] || 0) + 1, r = g.levels[l]; if (!r) return `<div class="rec dim"><div>${IC(k)}<b>${L(g.name)}</b></div><small>${T('max')}</small></div>`; const ok = this.sim.tech(r.tech); return `<div class="rec ${ok ? '' : 'dim'}"><div>${IC(k)}<b>${L(g.name)} ${g.levels.length > 2 ? l : ''}</b></div><small>${L(g.what)}</small>${ok ? `${this.cost(r.in)}<div class="acts"><button class="go" data-a="forge" data-id="${k}">${T('make')}</button></div>` : `<small>${T('needs', L(TECH[r.tech].name))}</small>`}</div>`; }).join('')}`;
    return h;
  }

  p_lamp() {
    const sim = this.sim, S = sim.S, n = sim.base.lampNext(), at = S.crew.filter((c) => c.at === 'base'), pour = Math.min(5, S.inv.colore || 0);
    return `<h2>${T('lampT')}</h2><p><b>${T('lampLvl', S.base.lamp)}</b> · ${T('crewmax', at.length, sim.base.lamp.crew)}</p>
    <div class="stat"><span>${T('colour')}</span><div class="mini co"><i style="transform:scaleX(${n ? clamp(S.colour / (n.colour || 1), 0, 1) : 1})"></i></div><b>${Math.floor(S.colour)}${n?.colour ? '/' + n.colour : ''}</b></div><p class="dim">${T('colourHint')}</p>
    ${n ? `<p>${T('next', LAMP[S.base.lamp + 1].crew)}</p>${n.in ? this.cost(n.in) : ''}` : `<p>${T('max')}</p>`}
    <div class="acts">${n ? `<button class="go" data-a="upgrade" ${sim.base.canUpgrade() ? '' : 'disabled'}>${T('upgrade')}</button>` : ''}${pour ? `<button data-a="pour" data-n="${pour}">${T('pour', pour)}</button>` : ''}<button data-a="sleep">${G('bed')} ${T('sleepbtn')}</button></div>
    ${at.length ? `<h3>${T('atbase')}</h3><div class="grid big">${at.map((c) => this.crewCell(c)).join('')}</div>` : ''}`;
  }

  // ------------------------------------------------------------ clicks
  change(e) { const k = e.target.dataset.k; if (k) { this.app.set[k] = +e.target.value / 100; this.app.applySettings(); } }
  click(e) {
    const t = e.target.closest('[data-a],[data-tab]');
    if (!t) { if (e.target === this.el) this.hide(); return; }
    const { a, id, tab } = t.dataset, sim = this.sim, S = sim.S, app = this.app, no = (m) => { app.audio.play('no'); if (m) app.hud.toast(T(m), 'bad'); };
    app.audio.play('ui');
    if (tab) { this.cid = null; this.spec = null; this.sure = 0; this.open = tab; this.render(); return; }
    switch (a) {
      case 'close': this.hide(); return;
      case 'sel': this.sel = this.sel === id ? null : id; break;
      case 'eat': sim.eat(id); break;
      case 'crew': this.cid = +id; if (this.open === 'lamp') { this.open = 'crew'; } break;
      case 'crewback': this.cid = null; break;
      case 'spec': this.spec = this.spec === id ? null : id; break;
      case 'out': if (!sim.summon(+id)) no(); break;
      case 'recall': sim.recall(); break;
      case 'to': if (!sim.setPlace(+id, t.dataset.to)) no(t.dataset.to === 'team' ? 'full_team' : 'full_base'); break;
      case 'feed': sim.feedCrew(+id, t.dataset.food); app.audio.play('heart'); break;
      case 'job': { const c = sim.rec(+id); c.off ||= {}; c.off[t.dataset.job] = !c.off[t.dataset.job]; break; }
      case 'learn': if (!sim.learn(id)) no(); break;
      case 'travel': if (sim.travel(id)) { this.hide(); return; } no('danger'); break;
      case 'opt': this.option(t.dataset.k, t.dataset.v); break;
      case 'export': download('pocket-wild.json', JSON.stringify(sim.save())); break;
      case 'restore': { const b = Save.backup(); Save.store(b); app.quit(); return; }
      case 'totitle': app.quit(true); return;
      case 'reset': if (!this.sure) { this.sure = 1; break; } sim.save(); app.store(); Save.retire(); app.quit(); return;
      case 'collect': sim.base.collect(sim.base.byId(this.id)); break;
      case 'tend': if (sim.base.tend(this.id)) { this.hide(); return; } no(); break;
      case 'crop': sim.base.setCrop(this.id, id); break;
      case 'stop': sim.base.cancel(this.id); break;
      case 'hand': if (!sim.has(RECIPES[id].in) && !(sim.base.byId(this.id).s.rec === id && sim.base.byId(this.id).s.in)) { no('nomats'); break; } sim.base.order(this.id, id, 1); sim.base.help(this.id); this.hide(); return;
      case 'order': sim.base.order(this.id, id, +t.dataset.n); break;
      case 'forge': if (!sim.forge(id)) no('nomats'); break;
      case 'upgrade': if (sim.base.upgrade()) { this.hide(); return; } no(); break;
      case 'pour': sim.base.pour(+t.dataset.n); break;
      case 'sleep': if (sim.sleep()) { this.hide(); app.fadeNight(); return; } no('nosleep'); break;
      // build mode
      case 'cat': this.cat = id; this.pickB(null); break;
      case 'pick': this.pickB(id); break;
      case 'rot': if (this.build) this.build.rot = (this.build.rot + 1) % 4; break;
      case 'place': this.placeB(); break;
      case 'moveb': this.build.type = sim.base.byId(this.build.sel).type; this.build.mv = this.build.sel; app.view.moving = this.build.mv; app.view.syncBase(sim); break;
      case 'rm': sim.base.remove(this.build.sel); this.build.sel = null; app.audio.play('crumble'); break;
      case 'endb': this.endBuild(); return;
      default:
    }
    if (this.build) this.renderBuild(); else this.render();
  }
  option(k, v) {
    const { app, sim } = this, S = sim.S;
    if (k === 'diff') S.diff = v; else if (k === 'trace') S.easyTrace = v === '1'; else { app.set[k] = v === '1' ? 1 : v === '0' ? 0 : v; app.applySettings(); }
  }

  // ------------------------------------------------------------ build mode
  startBuild() {
    const P = this.sim.P;
    this.hide();
    this.build = { type: null, rot: 0, u: P.x - HOME.x + Math.sin(this.app.view.camYaw) * 3, v: P.z - HOME.z + Math.cos(this.app.view.camYaw) * 3, sel: null, mv: null };
    this.b.hidden = false; document.body.classList.add('building');
    this.app.view.build = { x: HOME.x + this.build.u, z: HOME.z + this.build.v };
    this.app.input.clear(); this.app.input.enabled = false;
    this.renderBuild();
  }
  endBuild() { this.build = null; this.b.hidden = true; document.body.classList.remove('building'); const v = this.app.view; v.build = null; v.moving = null; v.setGhost(null); v.syncBase(this.sim); this.app.input.enabled = true; this.app.input.clear(); this.app.store(); }
  pickB(id) { const b = this.build; b.type = id; b.sel = null; b.mv = null; this.app.view.moving = null; if (!id) this.app.view.setGhost(null); }
  placeB() {
    const b = this.build, sim = this.sim;
    if (!b.type) return;
    const ok = b.mv ? sim.base.move(b.mv, b.u, b.v, b.rot) : sim.base.build(b.type, b.u, b.v, b.rot);
    if (!ok) { this.app.audio.play('no'); return; }
    if (b.mv) { b.mv = null; b.type = null; this.app.view.moving = null; this.app.view.setGhost(null); this.app.view.syncBase(sim); } else if (!sim.has(BUILDINGS[b.type].cost) || sim.base.countOf(b.type) >= BUILDINGS[b.type].max) { b.type = null; this.app.view.setGhost(null); } else { const [w, h] = footprint(b.type, b.rot); b.u += b.rot % 2 && BUILDINGS[b.type].edge ? 0 : Math.max(2, w); void h; }
  }
  tapWorld(e, k) {
    const b = this.build;
    if (!b) return;
    if (k === 'down') { b.drag = { x: e.clientX, y: e.clientY, far: 0 }; return; }
    if (k === 'move' && b.drag) {
      const dx = e.clientX - b.drag.x, dy = e.clientY - b.drag.y, v = this.app.view, s = 14 * 1.1 / innerHeight, sy = Math.sin(v.camYaw), cy = Math.cos(v.camYaw);
      b.drag.x = e.clientX; b.drag.y = e.clientY; b.drag.far += Math.abs(dx) + Math.abs(dy);
      if (b.drag.far < 6) return;
      const R = this.sim.base.radius + 2, f = -dy * s * 1.25, r = dx * s, sg = b.type ? 1 : -1; // with a piece in hand you drag the piece, otherwise the ground
      b.u = clamp(b.u + sg * (-r * cy + f * sy), -R, R); b.v = clamp(b.v + sg * (r * sy + f * cy), -R, R);
    }
    if (k === 'up') {
      if (b.drag && b.drag.far < 6) { const p = this.app.view.pick(e.clientX, e.clientY); if (p) { b.u = p.x - HOME.x; b.v = p.z - HOME.z; if (!b.type) { let best = null, bd = 1.6; for (const q of this.sim.base.blds) { const d = Math.hypot(q.u - b.u, q.v - b.v); if (d < bd) { bd = d; best = q; } } b.sel = best?.id || null; if (best) b.rot = best.rot; } this.renderBuild(); } }
      b.drag = null;
    }
  }
  stepBuild() {
    const b = this.build, v = this.app.view, sim = this.sim, I = this.app.input;
    void I;
    v.build.x += (HOME.x + b.u - v.build.x) * 0.2; v.build.z += (HOME.z + b.v - v.build.z) * 0.2;
    if (b.type) { const [u, w] = sim.base.snap(b.type, b.u, b.v, b.rot), why = sim.base.blocked(b.type, u, w, b.rot, b.mv ? sim.base.byId(b.mv) : undefined); v.setGhost(b.type, u, w, b.rot, !why); const k = why || 'ok'; if (b.why !== k) { b.why = k; $('#bmsg').textContent = T('b_' + k); $('#bmsg').className = why ? 'bad' : ''; const pb = $('[data-a="place"]', this.b); if (pb) pb.disabled = !!why; } }
  }
  renderBuild() {
    const b = this.build, sim = this.sim, cats = ['lavoro', 'casa', 'muri', 'difesa'], sel = b.sel && sim.base.byId(b.sel), x = $('#bl', this.b)?.scrollLeft || 0;
    b.why = null;
    this.b.innerHTML = `<div id="bmsg">${b.type ? '' : sel ? L(BUILDINGS[sel.type].name) : T('b_tapsel')}</div><div id="bctl">${b.type ? `<button data-a="rot">${G('turn')}<span>${T('rotate')}</span></button><button class="go" data-a="place">${G('check')}<span>${T('place')}</span></button><button data-a="pick" data-id="">${G('x')}</button>` : sel ? `<button data-a="moveb">${G('move')}<span>${T('move')}</span></button><button data-a="rm">${G('trash')}<span>${T('remove')}</span></button>` : ''}<button data-a="endb">${G('back')}<span>${T('done')}</span></button></div><div id="bcat">${cats.map((c) => `<button data-a="cat" data-id="${c}" class="${this.cat === c ? 'on' : ''}">${T('cat_' + c)}</button>`).join('')}</div>
    <div id="bl">${Object.entries(BUILDINGS).filter(([, d]) => d.cat === this.cat).map(([k, d]) => { const ok = sim.tech(d.tech), has = sim.has(d.cost); return `<button data-a="pick" data-id="${k}" class="bcard ${b.type === k ? 'on' : ''} ${ok ? (has ? '' : 'poor') : 'lock'}" ${ok ? '' : 'disabled'}>${IC(k)}<b>${L(d.name)}</b>${ok ? this.cost(d.cost, 2) : `<small>${T('needs', L(TECH[d.tech].name))}</small>`}<small>${sim.base.countOf(k)}/${d.max}</small></button>`; }).join('')}</div>`;
    $('#bl', this.b).scrollLeft = x;
    this.app.view.drawer = this.b.offsetHeight - 40;
  }

  // ------------------------------------------------------------ dialogue
  scene(id, then) { this.say(SCENES[id] || [], then); }
  say(lines, then) { if (!lines.length) { then?.(); return; } this.scenes.push({ lines, i: -1, then }); if (this.scenes.length === 1) { this.hide(); this.sc.hidden = false; this.app.talking = true; document.body.classList.add('talk'); this.app.input.clear(); this.nextLine(); } }
  nextLine() {
    const s = this.scenes[0];
    if (!s) return;
    if (this.typing) { clearInterval(this.typing); this.typing = null; $('p', this.sc).textContent = this.full; return; }
    s.i++;
    if (s.i >= s.lines.length) { this.endScene(); return; }
    const [w, it, en] = s.lines[s.i];
    this.full = L([it, en]);
    this.sc.innerHTML = `<div class="say ${w || 'nar'}">${w && w !== 'io' ? IC(w === 'lina' || w === 'mira' || w === 'bimbo' ? w : 'eroe', 'who') : w ? IC('eroe', 'who') : ''}<div><b>${L(WHO[w])}</b><p></p></div><span class="nx">${G('down')}</span></div><button data-skip="1" class="skip">${T('skip')}</button>`;
    const p = $('p', this.sc); let n = 0;
    this.typing = setInterval(() => { n += 2; p.textContent = this.full.slice(0, n); if (n % 6 === 0) this.app.audio.play('scratch', 0.35, w === 'bimbo' ? 1.5 : w === 'mira' ? 0.8 : 1.1); if (n >= this.full.length) { clearInterval(this.typing); this.typing = null; } }, 28);
  }
  endScene() { clearInterval(this.typing); this.typing = null; const s = this.scenes.shift(); if (this.scenes.length) { s.then?.(); this.nextLine(); return; } this.sc.hidden = true; this.app.talking = false; document.body.classList.remove('talk'); s?.then?.(); const f = this.after; this.after = null; f?.(); }
}
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export { RIDE };
