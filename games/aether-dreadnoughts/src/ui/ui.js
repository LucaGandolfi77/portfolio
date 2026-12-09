/* DOM screens: main menu, drydock panel, pause / result / help overlays, ribbons and kill feed. */
import { CLASSES, PLAYABLE, NAVAL, UPGRADES, FIGUREHEADS, MODES, SKINS, KN } from '../sim/data.js';
import { MISSIONS, isOpen } from '../sim/campaign.js';
import { STEPS } from '../sim/tutorial.js';
import { THEATERS, THEATER_ORDER, NAVAL_THEATER_ORDER } from '../sim/theaters.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pips = (n, max) => '●'.repeat(n) + '○'.repeat(max - n);

export const RIBBONS = {
  hit: ['Direct Hit', ''], core: ['Aether Core!', 'core'], arc: ['Arc Chain', 'arc'], fire: ['Set Ablaze', 'fire'], torp: ['Sky-Torpedo', 'torp'], down: ['Ship Downed', 'down']
};

export class UI {
  constructor(app) { this.app = app; this.dockSel = 'boiler'; this.dockCls = 'skiff'; this.toastT = 0; }

  ribbon(kind) {
    const [label, cls] = RIBBONS[kind]; const box = $('ribbons');
    const el = document.createElement('div'); el.className = 'ribbon ' + cls; el.innerHTML = `<i></i>${label}`;
    box.appendChild(el); while (box.children.length > 5) box.removeChild(box.firstChild);
    setTimeout(() => el.remove(), 3900);
    this.app.audio.ribbon();
  }
  feed(text, color) {
    const box = $('feed'); const el = document.createElement('div'); el.textContent = text; if (color) el.style.borderColor = color;
    box.appendChild(el); while (box.children.length > 6) box.removeChild(box.firstChild);
    setTimeout(() => el.remove(), 6000);
  }
  toast(text) { const t = $('toast'); t.textContent = text; t.classList.add('on'); clearTimeout(this.toastT); this.toastT = setTimeout(() => t.classList.remove('on'), 1800); }

  hideAll() { $('menu').hidden = true; $('dock').hidden = true; $('overlay').hidden = true; }

  // ---------- main menu ----------
  menu() {
    const a = this.app, d = a.save.d, m = $('menu');
    this.hideAll(); m.hidden = false; a.menuScreen = 'main';
    const glb = a.assets.glbCount(), tot = a.assets.paths().length, r = d.rec;
    m.innerHTML = `
      <h1>AETHER <b>//</b> DREADNOUGHTS</h1>
      <p class="tag">Brass airships duel above a sea of clouds. Heavy inertia, broadsides, armour angling and Aether Core hits: a Victorian steampunk sky-navy. Single player against AI captains.</p>
      <div class="purse"><span>⚖ ${d.sov} Brass Sovereigns</span><span>⚛ ${d.xp} Aether XP</span><span>${r.wins}/${r.matches} wins</span><span>★ ${a.save.campStars}/${MISSIONS.length * 3}</span></div>
      <div class="hero">
        <button class="brass-btn" id="b-camp">Campaign: The Aether War<small>${MISSIONS.length} missions, bonus objectives and unlocks</small></button>
        <button class="brass-btn ${d.tut ? 'ghost' : 'pulse'}" id="b-train">Training Flight<small>${d.tut ? 'Practise the controls on a calm sky' : 'New captain? Start here (2 minutes)'}</small></button>
        <button class="brass-btn" id="b-navy">Naval Command<small>Fleet action at sea: 1940s warships, no altitude</small></button>
      </div>
      <div class="cards" id="ships">${PLAYABLE.map(id => this.shipCard(id)).join('')}</div>
      <div class="theaters" id="theaters" role="radiogroup" aria-label="Theater">${THEATER_ORDER.map(id => { const t = THEATERS[id]; return `<button class="chip ${d.theater === id ? 'on' : ''}" data-theater="${id}" role="radio" aria-checked="${d.theater === id}">${esc(t.name)}</button>`; }).join('')}</div>
      <p class="tag theater-blurb"><b>${esc(THEATERS[d.theater].name)}</b>: ${esc(THEATERS[d.theater].blurb)}${THEATERS[d.theater].reward > 1 ? ` <i>Rewards +${Math.round((THEATERS[d.theater].reward - 1) * 100)}%.</i>` : ''}</p>
      <div class="modes">
        ${Object.values(MODES).filter(md => !md.hidden).map(md => `<button class="brass-btn" data-mode="${md.id}">${esc(md.name)}<small>${esc(md.blurb)}</small></button>`).join('')}
      </div>
      <div class="row">
        <button class="brass-btn ghost" id="b-dock">Drydock &amp; Upgrades</button>
        <button class="brass-btn ghost" id="b-help">How to play (H)</button>
        ${a.lastRec ? '<button class="brass-btn ghost" id="b-replay">▶ Replay last match</button>' : ''}
      </div>
      <div class="row">
        <button class="brass-btn ghost" id="b-snd">Sound: ${a.audio.muted ? 'off' : 'on'}</button>
        <button class="brass-btn ghost" id="b-mus">Music: ${a.audio.musicOn ? 'on' : 'off'}</button>
        <button class="brass-btn ghost" id="b-q">Graphics: ${esc(a.qualityName())}</button>
      </div>
      <p class="fine">Models: ${glb}/${tot} Blender .glb loaded${glb < tot ? ' (procedural stand-ins for the rest)' : ''} &middot; v${esc(a.version)} &middot; works offline</p>
      <a class="fine" href="../../index.html" style="color:var(--parch-d)">← Portfolio</a>`;
    m.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => a.startMatch(b.dataset.mode));
    m.querySelectorAll('[data-theater]').forEach(b => b.onclick = () => { if (a.save.setTheater(b.dataset.theater)) { a.audio.ui(); a.preview(); } });
    m.querySelectorAll('[data-ship]').forEach(b => b.onclick = () => { if (a.save.select(b.dataset.ship)) { a.audio.ui(); this.menu(); } else this.toast('Locked: buy it in the Drydock'); });
    $('b-dock').onclick = () => a.enterDock(); $('b-help').onclick = () => this.help(); $('b-snd').onclick = () => { a.toggleMute(); this.menu(); };
    $('b-q').onclick = () => { a.cycleQuality(); this.menu(); };
    $('b-mus').onclick = () => { a.toggleMusic(); this.menu(); };
    $('b-camp').onclick = () => this.campaign(); $('b-train').onclick = () => a.startMatch('training'); $('b-navy').onclick = () => { a.audio.ui(); a.menuScreen = 'navy'; a.preview(); };
    const rp = $('b-replay'); if (rp) rp.onclick = () => a.startReplay();
  }

  // ---------- Naval Command: choose a hull and a sea ----------
  navy() {
    const a = this.app, d = a.save.d, m = $('menu');
    this.hideAll(); m.hidden = false; a.menuScreen = 'navy';
    const th = THEATERS[d.seaTheater];
    m.innerHTML = `
      <h1>NAVAL <b>//</b> COMMAND</h1>
      <p class="tag">${esc(MODES.naval.blurb)} Fire control and damage control as in the airships, but on the surface: 1940s-style hulls, long shells and torpedoes. All ships and designs are original.</p>
      <div class="purse"><span>⚖ ${d.sov} Brass Sovereigns</span><span>⚛ ${d.xp} Aether XP</span><span>${d.rec.wins}/${d.rec.matches} wins</span></div>
      <div class="cards" id="ships">${NAVAL.map(id => this.shipCard(id)).join('')}</div>
      <div class="theaters" id="theaters" role="radiogroup" aria-label="Sea">${NAVAL_THEATER_ORDER.map(id => { const t = THEATERS[id]; return `<button class="chip ${d.seaTheater === id ? 'on' : ''}" data-sea="${id}" role="radio" aria-checked="${d.seaTheater === id}">${esc(t.name)}</button>`; }).join('')}</div>
      <p class="tag theater-blurb"><b>${esc(th.name)}</b>: ${esc(th.blurb)}${th.reward > 1 ? ` <i>Rewards +${Math.round((th.reward - 1) * 100)}%.</i>` : ''}</p>
      <div class="hero">
        <button class="brass-btn" id="n-go">Set sail: Fleet Action<small>5v5, hold the three Anchorage buoys</small></button>
        <button class="brass-btn ghost" id="n-dock">Drydock &amp; Upgrades<small>Engines, gunnery and fire control</small></button>
      </div>
      <div class="row"><button class="brass-btn ghost" id="n-back">← Main menu</button></div>`;
    m.querySelectorAll('[data-sea]').forEach(b => b.onclick = () => { if (a.save.setSeaTheater(b.dataset.sea)) { a.audio.ui(); a.preview(); } });
    m.querySelectorAll('[data-ship]').forEach(b => b.onclick = () => {
      const id = b.dataset.ship;
      if (a.save.select(id)) { a.audio.ui(); this.navy(); }
      else if (a.save.canBuyShip(id)) { a.save.buyShip(id); a.save.select(id); a.audio.ribbon(); this.toast('Commissioned!'); this.navy(); }
      else this.toast('Not enough Sovereigns or XP');
    });
    $('n-go').onclick = () => a.startMatch('naval'); $('n-dock').onclick = () => a.enterDock(d.navy); $('n-back').onclick = () => { a.audio.ui(); a.menuScreen = 'main'; a.preview(); };
  }

  // ---------- campaign ----------
  campaign() {
    const a = this.app, d = a.save.d, m = $('menu');
    this.hideAll(); m.hidden = false;
    const star = n => '★'.repeat(n) + '☆'.repeat(3 - n);
    const unl = u => [u.skin && `Livery: ${SKINS.find(k => k.id === u.skin).name}`, u.head && `Figurehead: ${FIGUREHEADS.find(k => k.id === u.head).name}`, u.ship && `Ship: ${CLASSES[u.ship].name}`].filter(Boolean).join(' · ');
    m.innerHTML = `
      <h1>THE AETHER <b>//</b> WAR</h1>
      <p class="tag">Eight missions across the five theaters. Win to open the next; earn up to three stars on each with the bonus objectives. Your current flagship and upgrades fly every mission.</p>
      <div class="purse"><span>★ ${a.save.campStars}/${MISSIONS.length * 3}</span><span>Flagship: ${esc(CLASSES[d.ship].name)}</span></div>
      <div class="missions">${MISSIONS.map(ms => { const open = isOpen(d.camp, ms.id), st = d.camp.done[ms.id] || 0, th = THEATERS[ms.theater];
        return `<article class="mission ${open ? '' : 'locked'}"><header><b>${ms.n}. ${esc(ms.title)}</b><span class="stars" aria-label="${st} of 3 stars">${star(st)}</span></header>
          <small>${esc(th.name)} · ${esc(MODES[ms.mode].name)}</small><p>${esc(ms.brief)}</p>
          <ul>${ms.bonus.map(o => `<li>${esc(o.text)}</li>`).join('')}</ul>
          <small>First clear: +${ms.reward.sov} ⚖ +${ms.reward.xp} ⚛${ms.unlock ? ' · Unlocks ' + esc(unl(ms.unlock)) : ''}</small>
          <button class="brass-btn" data-mission="${ms.id}" ${open ? '' : 'disabled'}>${open ? (st ? 'Replay mission' : 'Start mission') : 'Locked: clear mission ' + (ms.n - 1)}</button></article>`; }).join('')}</div>
      <div class="row"><button class="brass-btn ghost" id="c-back">← Back</button></div>`;
    m.querySelectorAll('[data-mission]').forEach(b => b.onclick = () => a.startMatch(MISSIONS.find(x => x.id === b.dataset.mission).mode, MISSIONS.find(x => x.id === b.dataset.mission)));
    $('c-back').onclick = () => this.menu();
  }

  /* Coach card for the Training Flight (null hides it). */
  coach(t) {
    const el = $('coach');
    if (!t) { el.hidden = true; return; }
    el.hidden = false;
    el.innerHTML = `<b>${t.finished ? '✔' : `Step ${t.i + 1}/${STEPS.length}`}</b> ${esc(t.text)} <button class="brass-btn ghost" id="co-skip">Skip</button>`;
    const sk = $('co-skip'); if (sk) sk.onclick = () => { const a = this.app; a.save.d.tut = true; a.save.commit(); a.quitToMenu(); };
  }

  /* Replay controls (hide with false). */
  replayBar(on, ended) {
    const el = $('replaybar'), a = this.app;
    if (!on) { el.hidden = true; return; }
    el.hidden = false;
    const sp = a.replaySpeed;
    el.innerHTML = `<b>REPLAY</b>${ended ? ' <i>(finished)</i>' : ''}
      <button data-rp="pause" class="brass-btn ghost">${sp ? '⏸' : '▶'}</button>
      ${[1, 2, 4, 8].map(x => `<button data-rp="${x}" class="brass-btn ${sp === x ? '' : 'ghost'}">${x}×</button>`).join('')}
      <button data-rp="cam" class="brass-btn ghost">Camera: ${['Your ship', 'Enemy', 'Overview'][a.rpCam]}</button>
      <button data-rp="exit" class="brass-btn">Exit</button>`;
    el.querySelectorAll('[data-rp]').forEach(b => b.onclick = () => {
      const k = b.dataset.rp;
      if (k === 'pause') a.replaySpeed = a.replaySpeed ? 0 : 1; else if (k === 'cam') { a.rpCam = (a.rpCam + 1) % 3; a.rpDist = 0; } else if (k === 'exit') { a.exitReplay(); return; } else a.replaySpeed = +k;
      this.replayBar(true, ended);
    });
  }
  shipCard(id) {
    const c = CLASSES[id], d = this.app.save.d, owned = d.owned[id], on = (c.naval ? d.navy : d.ship) === id;
    return `<button class="card ${on ? 'on' : ''}" data-ship="${id}"><h3>${esc(c.name)} <small style="display:inline">${esc(c.klass)}</small></h3>
      <small>${esc(c.role)} · ${c.knots} kn · ${c.hp} hull</small><small>${esc(c.blurb)}</small>
      ${owned ? (on ? '<small><b>★ Flagship</b></small>' : '<small>Click to select</small>') : `<small class="lock">Locked: ${c.cost.sov} ⚖ + ${c.cost.xp} ⚛ (${c.naval ? 'click to commission' : 'Drydock'})</small>`}</button>`;
  }

  // ---------- drydock ----------
  dock() {
    const a = this.app, d = a.save.d, c = CLASSES[this.dockCls], owned = d.owned[this.dockCls];
    const el = $('dock'); this.hideAll(); el.hidden = false;
    const nv = !!c.naval, isFlag = (nv ? d.navy : d.ship) === this.dockCls;
    const hotspot = nv ? { boiler: 'funnels', turrets: 'turrets', tesla: 'bridge' } : { boiler: 'chimneys', turrets: 'turrets', tesla: 'coils' };
    el.innerHTML = `
      <div class="dock-top"><button class="brass-btn" id="d-back">← Back</button><div class="purse"><span>⚖ ${d.sov}</span><span>⚛ ${d.xp}</span></div></div>
      <div class="panel parch">
        <h3>${esc(c.name)}</h3><p class="fine" style="color:#5a4416;text-align:left">${esc(c.klass)} · ${esc(c.role)}. ${esc(c.blurb)}</p>
        <div class="stat"><span>Speed</span><b>${c.knots} kn</b></div><div class="stat"><span>Hull</span><b>${c.hp}</b></div>
        <div class="stat"><span>Armour belt</span><b>${c.armor.belt} mm</b></div><div class="stat"><span>Guns</span><b>${c.turrets.length} × ${c.barrels}</b></div>
        <div class="stat"><span>Reload</span><b>${c.reload}s</b></div><div class="stat"><span>Range</span><b>${c.range} m</b></div>
        ${owned ? `<button class="brass-btn" id="d-sel" style="margin-top:8px;width:100%" ${isFlag ? 'disabled' : ''}>${isFlag ? '★ Flagship' : 'Make flagship'}</button>`
          : `<button class="brass-btn" id="d-buy" style="margin-top:8px;width:100%" ${a.save.canBuyShip(this.dockCls) ? '' : 'disabled'}>Commission: ${c.cost.sov} ⚖ + ${c.cost.xp} ⚛</button>`}
        ${Object.values(UPGRADES).map(u => { const lv = d.up[u.id], cost = a.save.upgradeCost(u.id); return `<div class="up-row ${this.dockSel === u.id ? 'sel' : ''}" data-up="${u.id}">
          <h4><span>${esc(nv ? u.nav.name : u.name)}</span><span class="pips">${pips(lv, u.max)}</span></h4><p>${esc(nv ? u.nav.desc : u.desc)} <i>(click the ${hotspot[u.id]} in the 3D view)</i></p>
          <button class="brass-btn" data-buy="${u.id}" style="padding:6px 12px;min-height:34px" ${cost === null || d.sov < cost ? 'disabled' : ''}>${cost === null ? 'Maxed' : 'Upgrade: ' + cost + ' ⚖'}</button></div>`; }).join('')}
        <h4 style="margin-top:10px">Liveries</h4>
        <div class="row" style="justify-content:flex-start;margin-top:6px">${SKINS.map(k => `<button class="brass-btn ${d.skin === k.id ? '' : 'ghost'}" data-skin="${k.id}" style="padding:5px 10px;min-height:32px;font-size:.8rem">${esc(k.name)}${d.skins[k.id] ? (d.skin === k.id ? ' ✓' : '') : ' · ' + k.cost + '⚖'}</button>`).join('')}</div>
        <h4 style="margin-top:10px">Brass figureheads</h4>
        <div class="row" style="justify-content:flex-start;margin-top:6px">${FIGUREHEADS.map(f => `<button class="brass-btn ${d.head === f.id ? '' : 'ghost'}" data-head="${f.id}" style="padding:5px 10px;min-height:32px;font-size:.8rem">${esc(f.name)}${d.heads[f.id] ? (d.head === f.id ? ' ✓' : '') : ' · ' + f.cost + '⚖'}</button>`).join('')}</div>
      </div>
      <div class="tabs">${[...PLAYABLE, ...NAVAL].map(id => `<button class="brass-btn ${id === this.dockCls ? '' : 'ghost'}" data-cls="${id}">${esc(CLASSES[id].name)}${d.owned[id] ? '' : ' 🔒'}</button>`).join('')}</div>
      <div class="hint">Drag to orbit · wheel to zoom · click a ${nv ? 'funnel, turret or the bridge' : 'chimney, turret or Tesla coil'} to pick its upgrade</div>`;
    $('d-back').onclick = () => a.exitDock();
    el.querySelectorAll('[data-cls]').forEach(b => b.onclick = () => { this.dockCls = b.dataset.cls; a.audio.ui(); a.dockShow(this.dockCls); this.dock(); });
    const sel = $('d-sel'); if (sel) sel.onclick = () => { a.save.select(this.dockCls); a.audio.ui(); this.dock(); };
    const buy = $('d-buy'); if (buy) buy.onclick = () => { if (a.save.buyShip(this.dockCls)) { a.audio.ribbon(); this.toast('Commissioned!'); a.dockShow(this.dockCls); this.dock(); } };
    el.querySelectorAll('[data-buy]').forEach(b => b.onclick = e => { e.stopPropagation(); if (a.save.buyUpgrade(b.dataset.buy)) { a.audio.ribbon(); a.dockShow(this.dockCls); this.dock(); } });
    el.querySelectorAll('[data-up]').forEach(r => r.onclick = () => { this.dockSel = r.dataset.up; a.dockSelect(this.dockSel); this.dock(); });
    el.querySelectorAll('[data-skin]').forEach(b => b.onclick = () => { const id = b.dataset.skin; if (a.save.d.skins[id]) a.save.equipSkin(id); else if (!a.save.buySkin(id)) { this.toast('Not enough Sovereigns'); return; } a.audio.ui(); a.dockShow(this.dockCls); this.dock(); });
    el.querySelectorAll('[data-head]').forEach(b => b.onclick = () => { const id = b.dataset.head; if (a.save.d.heads[id]) a.save.equipHead(id); else a.save.buyHead(id); a.audio.ui(); a.dockShow(this.dockCls); this.dock(); });
  }

  // ---------- overlays ----------
  overlay(html) { const o = $('overlay'); o.innerHTML = `<div class="parch">${html}</div>`; o.hidden = false; return o; }
  close() { $('overlay').hidden = true; }

  pause() {
    const o = this.overlay(`<h2>Paused</h2><div class="row"><button class="brass-btn" id="o-res">Resume</button><button class="brass-btn ghost" id="o-help" style="color:#24160a">Controls</button><button class="brass-btn ghost" id="o-quit" style="color:#24160a">Abandon ship</button></div>`);
    o.querySelector('#o-res').onclick = () => this.app.resume(); o.querySelector('#o-help').onclick = () => this.help(true); o.querySelector('#o-quit').onclick = () => this.app.quitToMenu();
  }

  result(w, reward, camp) {
    const a = this.app, p = w.player, win = w.result.winner === (p ? p.team : 0), st = p ? p.stat : { dmg: 0, kills: 0, cit: 0, fires: 0, arcs: 0, torps: 0 };
    const training = camp && camp.training, ms = camp && camp.m;
    const unl = ms && camp.grant.unlocked.length ? `<p class="unlock">Unlocked: ${camp.grant.unlocked.map(k => { const [t, id] = k.split(':'); return esc(t === 'skin' ? SKINS.find(x => x.id === id).name + ' livery' : t === 'head' ? FIGUREHEADS.find(x => x.id === id).name + ' figurehead' : CLASSES[id].name); }).join(', ')}</p>` : '';
    const camHtml = ms ? `<p class="stars big">${'★'.repeat(camp.ev.stars)}${'☆'.repeat(3 - camp.ev.stars)}</p>
      <ul class="obj"><li class="${win ? 'ok' : ''}">${win ? '✔' : '✘'} Win the mission</li>${camp.ev.objectives.map(o => `<li class="${o.ok ? 'ok' : ''}">${o.ok ? '✔' : '✘'} ${esc(o.text)}</li>`).join('')}</ul>
      ${camp.grant.first && win ? `<p>First clear bonus: <b>+${camp.grant.sov} ⚖ +${camp.grant.xp} ⚛</b></p>` : ''}${unl}` : '';
    const nxt = ms && win ? MISSIONS[MISSIONS.findIndex(x => x.id === ms.id) + 1] : null;
    const o = this.overlay(`<h2 style="color:${win ? '#2c6b3a' : '#a3262a'}">${training ? (win ? 'TRAINING COMPLETE' : 'TRAINING OVER') : win ? 'VICTORY' : 'DEFEAT'}</h2><p>${esc(String(w.result.reason))}</p>
      ${camHtml}
      ${training ? `<p>${camp.first ? 'First flight bonus: <b>+' + reward.sov + ' ⚖ +' + reward.xp + ' ⚛</b>. Now try the Campaign or a quick Sky Domination.' : 'Fly the Campaign or a quick match when you are ready.'}</p>` : `<table><tr><td>Damage dealt</td><td>${Math.round(st.dmg)}</td></tr><tr><td>Ships downed</td><td>${st.kills}</td></tr><tr><td>Aether Core hits</td><td>${st.cit}</td></tr>
      <tr><td>Fires set</td><td>${st.fires}</td></tr><tr><td>Sky-torpedo / Arc uses</td><td>${st.torps + st.arcs}</td></tr>
      ${w.mode.id === 'domination' ? `<tr><td>Final points</td><td>${Math.floor(w.score[0])} : ${Math.floor(w.score[1])}</td></tr>` : ''}
      <tr><td><b>Brass Sovereigns</b></td><td><b>+${reward.sov}</b></td></tr><tr><td><b>Aether XP</b></td><td><b>+${reward.xp}</b></td></tr></table>`}
      <div class="row">${nxt ? '<button class="brass-btn" id="o-next">Next mission</button>' : ''}<button class="brass-btn ${nxt ? 'ghost' : ''}" id="o-again" ${nxt ? 'style="color:#24160a"' : ''}>${ms ? 'Retry' : 'Again'}</button>
        ${a.lastRec && !training ? '<button class="brass-btn ghost" id="o-replay" style="color:#24160a">▶ Replay</button>' : ''}
        ${ms ? '<button class="brass-btn ghost" id="o-camp" style="color:#24160a">Campaign</button>' : ''}<button class="brass-btn ghost" id="o-dock" style="color:#24160a">Drydock</button><button class="brass-btn ghost" id="o-menu" style="color:#24160a">Menu</button></div>`);
    o.querySelector('#o-again').onclick = () => a.startMatch(w.mode.id, ms || null); o.querySelector('#o-dock').onclick = () => a.enterDock(); o.querySelector('#o-menu').onclick = () => a.quitToMenu();
    const n = o.querySelector('#o-next'); if (n) n.onclick = () => a.startMatch(nxt.mode, nxt);
    const rp = o.querySelector('#o-replay'); if (rp) rp.onclick = () => a.startReplay();
    const cp = o.querySelector('#o-camp'); if (cp) cp.onclick = () => { a.quitToMenu(); this.campaign(); };
  }

  help(fromPause) {
    const o = this.overlay(`<h2>Bridge Orders</h2>
      <table class="keys">
        <tr><td>W / S</td><td>Engine telegraph: FULL ASTERN – STOP – 1/4 – 1/2 – 3/4 – FULL AHEAD</td></tr>
        <tr><td>A / D &middot; Q / E</td><td>Rudder (gradual, ships heel). Q/E lock the rudder in steps</td></tr>
        <tr><td>R / F &middot; ↑ / ↓</td><td>Altitude: Low Cloud-Skim (stealth) · Mid Cruise · High Stratosphere (range, exposed)</td></tr>
        <tr><td>Mouse</td><td>Click to capture, move to look. Left click / Space: fire (hold: the camera follows the shell). Wheel: zoom. (Drag if no pointer lock)</td></tr>
        <tr><td>Shift / Right-click</td><td>Brass spyglass: reticle, lead ticks, flight time, altitude delta</td></tr>
        <tr><td>1 / 2 / 3</td><td>HE thermite (fires) · AP (citadel x3, ricochets on angles) · Sky-torpedoes / Tesla Arc</td></tr>
        <tr><td>C</td><td>Damage-control crew: fires, leaks, turrets, rudder</td></tr>
        <tr><td>V</td><td>Vent steam. Pressure 80–99 is Redline (+20% reload & speed). 100 blows the valve</td></tr>
        <tr><td>G / B</td><td>Class ability: Steam Shroud / Aether Radar / Hull Patch · Boiler Overdrive (Skiff)</td></tr>
        <tr><td>M · P / Esc · F9 · F3</td><td>Mute · pause · hot-reload .glb models · frame-rate meter</td></tr>
      </table><p class="fine" style="color:#5a4416">Touch: left slider = rudder, right lever = throttle, ▲▼ = altitude, 1/2/3 fire, 🔍 spyglass, drag the sky to look.</p>
      <div class="row"><button class="brass-btn" id="o-ok">${fromPause ? 'Back' : 'Close'}</button></div>`);
    o.querySelector('#o-ok').onclick = () => { if (fromPause) this.pause(); else this.close(); };
  }
}
