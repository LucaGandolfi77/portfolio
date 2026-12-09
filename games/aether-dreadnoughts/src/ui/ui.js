/* DOM screens: main menu, drydock panel, pause / result / help overlays, ribbons and kill feed. */
import { CLASSES, PLAYABLE, UPGRADES, FIGUREHEADS, MODES, KN } from '../sim/data.js';
import { THEATERS, THEATER_ORDER } from '../sim/theaters.js';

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
    this.hideAll(); m.hidden = false;
    const glb = a.assets.glbCount(), tot = a.assets.paths().length, r = d.rec;
    m.innerHTML = `
      <h1>AETHER <b>//</b> DREADNOUGHTS</h1>
      <p class="tag">Brass airships duel above a sea of clouds. Heavy inertia, broadsides, armour angling and Aether Core hits: a Victorian steampunk sky-navy. Single player against AI captains.</p>
      <div class="purse"><span>⚖ ${d.sov} Brass Sovereigns</span><span>⚛ ${d.xp} Aether XP</span><span>${r.wins}/${r.matches} wins</span></div>
      <div class="cards" id="ships">${PLAYABLE.map(id => this.shipCard(id)).join('')}</div>
      <div class="theaters" id="theaters" role="radiogroup" aria-label="Theater">${THEATER_ORDER.map(id => { const t = THEATERS[id]; return `<button class="chip ${d.theater === id ? 'on' : ''}" data-theater="${id}" role="radio" aria-checked="${d.theater === id}">${esc(t.name)}</button>`; }).join('')}</div>
      <p class="tag theater-blurb"><b>${esc(THEATERS[d.theater].name)}</b>: ${esc(THEATERS[d.theater].blurb)}${THEATERS[d.theater].reward > 1 ? ` <i>Rewards +${Math.round((THEATERS[d.theater].reward - 1) * 100)}%.</i>` : ''}</p>
      <div class="modes">
        ${Object.values(MODES).map(md => `<button class="brass-btn" data-mode="${md.id}">${esc(md.name)}<small>${esc(md.blurb)}</small></button>`).join('')}
      </div>
      <div class="row">
        <button class="brass-btn ghost" id="b-dock">Drydock &amp; Upgrades</button>
        <button class="brass-btn ghost" id="b-help">How to play (H)</button>
        <button class="brass-btn ghost" id="b-snd">Sound: ${a.audio.muted ? 'off' : 'on'}</button>
        <button class="brass-btn ghost" id="b-q">Quality: ${a.quality.locked ? ['Low', 'Medium', 'High', 'Ultra'][a.quality.level] : 'Auto'}</button>
      </div>
      <p class="fine">Models: ${glb}/${tot} Blender .glb loaded${glb < tot ? ' (procedural stand-ins for the rest)' : ''} &middot; v${esc(a.version)} &middot; works offline</p>
      <a class="fine" href="../../index.html" style="color:var(--parch-d)">← Portfolio</a>`;
    m.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => a.startMatch(b.dataset.mode));
    m.querySelectorAll('[data-theater]').forEach(b => b.onclick = () => { if (a.save.setTheater(b.dataset.theater)) { a.audio.ui(); a.preview(); } });
    m.querySelectorAll('[data-ship]').forEach(b => b.onclick = () => { if (a.save.select(b.dataset.ship)) { a.audio.ui(); this.menu(); } else this.toast('Locked: buy it in the Drydock'); });
    $('b-dock').onclick = () => a.enterDock(); $('b-help').onclick = () => this.help(); $('b-snd').onclick = () => { a.toggleMute(); this.menu(); };
    $('b-q').onclick = () => { a.cycleQuality(); this.menu(); };
  }
  shipCard(id) {
    const c = CLASSES[id], d = this.app.save.d, owned = d.owned[id], on = d.ship === id;
    return `<button class="card ${on ? 'on' : ''}" data-ship="${id}"><h3>${esc(c.name)} <small style="display:inline">${esc(c.klass)}</small></h3>
      <small>${esc(c.role)} · ${c.knots} kn · ${c.hp} hull</small><small>${esc(c.blurb)}</small>
      ${owned ? (on ? '<small><b>★ Flagship</b></small>' : '<small>Click to select</small>') : `<small class="lock">Locked: ${c.cost.sov} ⚖ + ${c.cost.xp} ⚛ (Drydock)</small>`}</button>`;
  }

  // ---------- drydock ----------
  dock() {
    const a = this.app, d = a.save.d, c = CLASSES[this.dockCls], owned = d.owned[this.dockCls];
    const el = $('dock'); this.hideAll(); el.hidden = false;
    const hotspot = { boiler: 'chimneys', turrets: 'turrets', tesla: 'coils' };
    el.innerHTML = `
      <div class="dock-top"><button class="brass-btn" id="d-back">← Back</button><div class="purse"><span>⚖ ${d.sov}</span><span>⚛ ${d.xp}</span></div></div>
      <div class="panel parch">
        <h3>${esc(c.name)}</h3><p class="fine" style="color:#5a4416;text-align:left">${esc(c.klass)} · ${esc(c.role)}. ${esc(c.blurb)}</p>
        <div class="stat"><span>Speed</span><b>${c.knots} kn</b></div><div class="stat"><span>Hull</span><b>${c.hp}</b></div>
        <div class="stat"><span>Armour belt</span><b>${c.armor.belt} mm</b></div><div class="stat"><span>Guns</span><b>${c.turrets.length} × ${c.barrels}</b></div>
        <div class="stat"><span>Reload</span><b>${c.reload}s</b></div><div class="stat"><span>Range</span><b>${c.range} m</b></div>
        ${owned ? `<button class="brass-btn" id="d-sel" style="margin-top:8px;width:100%" ${d.ship === this.dockCls ? 'disabled' : ''}>${d.ship === this.dockCls ? '★ Flagship' : 'Make flagship'}</button>`
          : `<button class="brass-btn" id="d-buy" style="margin-top:8px;width:100%" ${a.save.canBuyShip(this.dockCls) ? '' : 'disabled'}>Commission: ${c.cost.sov} ⚖ + ${c.cost.xp} ⚛</button>`}
        ${Object.values(UPGRADES).map(u => { const lv = d.up[u.id], cost = a.save.upgradeCost(u.id); return `<div class="up-row ${this.dockSel === u.id ? 'sel' : ''}" data-up="${u.id}">
          <h4><span>${esc(u.name)}</span><span class="pips">${pips(lv, u.max)}</span></h4><p>${esc(u.desc)} <i>(click the ${hotspot[u.id]} in the 3D view)</i></p>
          <button class="brass-btn" data-buy="${u.id}" style="padding:6px 12px;min-height:34px" ${cost === null || d.sov < cost ? 'disabled' : ''}>${cost === null ? 'Maxed' : 'Upgrade: ' + cost + ' ⚖'}</button></div>`; }).join('')}
        <h4 style="margin-top:10px">Brass figureheads</h4>
        <div class="row" style="justify-content:flex-start;margin-top:6px">${FIGUREHEADS.map(f => `<button class="brass-btn ${d.head === f.id ? '' : 'ghost'}" data-head="${f.id}" style="padding:5px 10px;min-height:32px;font-size:.8rem">${esc(f.name)}${d.heads[f.id] ? (d.head === f.id ? ' ✓' : '') : ' · ' + f.cost + '⚖'}</button>`).join('')}</div>
      </div>
      <div class="tabs">${PLAYABLE.map(id => `<button class="brass-btn ${id === this.dockCls ? '' : 'ghost'}" data-cls="${id}">${esc(CLASSES[id].name)}${d.owned[id] ? '' : ' 🔒'}</button>`).join('')}</div>
      <div class="hint">Drag to orbit · wheel to zoom · click a chimney, turret or Tesla coil to pick its upgrade</div>`;
    $('d-back').onclick = () => a.exitDock();
    el.querySelectorAll('[data-cls]').forEach(b => b.onclick = () => { this.dockCls = b.dataset.cls; a.audio.ui(); a.dockShow(this.dockCls); this.dock(); });
    const sel = $('d-sel'); if (sel) sel.onclick = () => { a.save.select(this.dockCls); a.audio.ui(); this.dock(); };
    const buy = $('d-buy'); if (buy) buy.onclick = () => { if (a.save.buyShip(this.dockCls)) { a.audio.ribbon(); this.toast('Commissioned!'); a.dockShow(this.dockCls); this.dock(); } };
    el.querySelectorAll('[data-buy]').forEach(b => b.onclick = e => { e.stopPropagation(); if (a.save.buyUpgrade(b.dataset.buy)) { a.audio.ribbon(); a.dockShow(this.dockCls); this.dock(); } });
    el.querySelectorAll('[data-up]').forEach(r => r.onclick = () => { this.dockSel = r.dataset.up; a.dockSelect(this.dockSel); this.dock(); });
    el.querySelectorAll('[data-head]').forEach(b => b.onclick = () => { const id = b.dataset.head; if (a.save.d.heads[id]) a.save.equipHead(id); else a.save.buyHead(id); a.audio.ui(); a.dockShow(this.dockCls); this.dock(); });
  }

  // ---------- overlays ----------
  overlay(html) { const o = $('overlay'); o.innerHTML = `<div class="parch">${html}</div>`; o.hidden = false; return o; }
  close() { $('overlay').hidden = true; }

  pause() {
    const o = this.overlay(`<h2>Paused</h2><div class="row"><button class="brass-btn" id="o-res">Resume</button><button class="brass-btn ghost" id="o-help" style="color:#24160a">Controls</button><button class="brass-btn ghost" id="o-quit" style="color:#24160a">Abandon ship</button></div>`);
    o.querySelector('#o-res').onclick = () => this.app.resume(); o.querySelector('#o-help').onclick = () => this.help(true); o.querySelector('#o-quit').onclick = () => this.app.quitToMenu();
  }

  result(w, reward) {
    const p = w.player, win = w.result.winner === (p ? p.team : 0), st = p ? p.stat : { dmg: 0, kills: 0, cit: 0, fires: 0, arcs: 0, torps: 0 };
    const o = this.overlay(`<h2 style="color:${win ? '#2c6b3a' : '#a3262a'}">${win ? 'VICTORY' : 'DEFEAT'}</h2><p>${esc(String(w.result.reason))}</p>
      <table><tr><td>Damage dealt</td><td>${Math.round(st.dmg)}</td></tr><tr><td>Ships downed</td><td>${st.kills}</td></tr><tr><td>Aether Core hits</td><td>${st.cit}</td></tr>
      <tr><td>Fires set</td><td>${st.fires}</td></tr><tr><td>Sky-torpedo / Arc uses</td><td>${st.torps + st.arcs}</td></tr>
      ${w.mode.id === 'domination' ? `<tr><td>Final points</td><td>${Math.floor(w.score[0])} : ${Math.floor(w.score[1])}</td></tr>` : ''}
      <tr><td><b>Brass Sovereigns</b></td><td><b>+${reward.sov}</b></td></tr><tr><td><b>Aether XP</b></td><td><b>+${reward.xp}</b></td></tr></table>
      <div class="row"><button class="brass-btn" id="o-again">Again</button><button class="brass-btn ghost" id="o-dock" style="color:#24160a">Drydock</button><button class="brass-btn ghost" id="o-menu" style="color:#24160a">Menu</button></div>`);
    o.querySelector('#o-again').onclick = () => this.app.startMatch(w.mode.id); o.querySelector('#o-dock').onclick = () => this.app.enterDock(); o.querySelector('#o-menu').onclick = () => this.app.quitToMenu();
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
        <tr><td>M · P / Esc · F9</td><td>Mute · pause · hot-reload .glb models</td></tr>
      </table><p class="fine" style="color:#5a4416">Touch: left slider = rudder, right lever = throttle, ▲▼ = altitude, 1/2/3 fire, 🔍 spyglass, drag the sky to look.</p>
      <div class="row"><button class="brass-btn" id="o-ok">${fromPause ? 'Back' : 'Close'}</button></div>`);
    o.querySelector('#o-ok').onclick = () => { if (fromPause) this.pause(); else this.close(); };
  }
}
