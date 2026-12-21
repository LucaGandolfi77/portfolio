/* Exploration controller: input (keys / touch stick / gamepad), HUD, minimap, and the events of one floor.
   Resolves with { t: 'leave' | 'stairs' | 'cleared' | 'lose' }. Encounters, chests and menus are delegated to ctx callbacks. */
import { h, $ } from './ui.js';
import { t } from './strings.js';
import { stepExplore, nearbyInteractable, defeatMob, repelMob, CELL, toWorld } from './dungeon.js';
import { DUNGEONS } from './data/dungeons.js';
import * as AUDIO from './music.js';

export function runFloor({ V, F, E, ctx }) {
  return new Promise((resolve) => {
    const keys = new Set(), stick = { x: 0, z: 0, on: false, id: null }; let crouchToggle = false, busy = false, actQueued = false, done = false, stepT = 0;
    const pal = DUNGEONS[F.dg].palette;
    // ---- HUD ----
    const mm = h('canvas', { class: 'mm', width: 132, height: 132, 'aria-hidden': 'true' }), mmc = mm.getContext('2d');
    const alertBar = h('i'), alertWrap = h('div', { class: 'alertbar', role: 'img', 'aria-label': t('xp.alert') }, alertBar);
    const prompt = h('button', { class: 'actbtn', onclick: () => { actQueued = true; AUDIO.init(); } }, 'ACT');
    const crouchBtn = h('button', { class: 'crbtn', 'aria-pressed': 'false', onclick: () => { crouchToggle = !crouchToggle; crouchBtn.setAttribute('aria-pressed', crouchToggle); crouchBtn.classList.toggle('on', crouchToggle); AUDIO.sfx('tap'); } }, t('xp.crouch'));
    const menuBtn = h('button', { class: 'menubtn', 'aria-label': t('fl.pause'), onclick: () => pause() }, '☰');
    const stickEl = h('div', { class: 'stick' }, h('i'));
    const hud = h('section', { class: 'screen clear explore', style: { '--acc': pal.accent } },
      h('div', { class: 'xp-top' }, h('div', { class: 'xp-name' }, h('small', null, t('dg.' + F.dg)), h('b', null, `${F.floor}F · ${F.name}`)), mm, menuBtn),
      alertWrap, h('div', { class: 'xp-hint' }, h('span', { id: 'hint' }, '')), stickEl, crouchBtn, prompt);
    $('#ui').replaceChildren(hud); V.start('explore'); V.mode = 'explore';
    const hint = $('#hint', hud);
    // first visit: a short card with the controls; it leaves once the player has walked a bit (or taps it)
    let coach = null, coachT = 0;
    if (ctx.coach) {
      const touch = matchMedia('(pointer:coarse)').matches;
      const bye = () => { if (!coach) return; coach.classList.add('gone'); const c = coach; coach = null; setTimeout(() => c.remove(), 400); ctx.coach(); };
      coach = h('button', { class: 'xp-coach', onclick: bye }, h('b', null, t('xp.coach_t')), h('span', null, t(touch ? 'xp.coach_touch' : 'xp.coach_keys')), h('small', null, t('xp.coach_ok')));
      coach.bye = bye; hud.append(coach);
    }

    // ---- input ----
    const kd = (e) => { if (e.repeat && ['e', ' ', 'Enter'].includes(e.key)) return; const k = e.key.toLowerCase(); if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault(); keys.add(k); if (k === 'e' || k === ' ' || k === 'enter') actQueued = true; if (k === 'c') { crouchToggle = !crouchToggle; crouchBtn.classList.toggle('on', crouchToggle); } if (k === 'escape' || k === 'tab' || k === 'm') { e.preventDefault(); pause(); } AUDIO.init(); };
    const ku = (e) => keys.delete(e.key.toLowerCase());
    addEventListener('keydown', kd); addEventListener('keyup', ku);
    const sc = stickEl; const R0 = 56;
    const sp = (e) => { const r = sc.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let dx = e.clientX - cx, dy = e.clientY - cy; const d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / R0); stick.x = dx / d * k; stick.z = dy / d * k; sc.firstChild.style.transform = `translate(${stick.x * R0 * 0.7}px,${stick.z * R0 * 0.7}px)`; };
    sc.addEventListener('pointerdown', (e) => { stick.on = true; stick.id = e.pointerId; sc.setPointerCapture(e.pointerId); sp(e); AUDIO.init(); });
    sc.addEventListener('pointermove', (e) => { if (stick.on && e.pointerId === stick.id) sp(e); });
    const rel = (e) => { if (e.pointerId !== stick.id) return; stick.on = false; stick.x = stick.z = 0; sc.firstChild.style.transform = ''; };
    sc.addEventListener('pointerup', rel); sc.addEventListener('pointercancel', rel);
    let padAct = false;
    function readInput() {
      let mx = 0, mz = 0;
      if (keys.has('a') || keys.has('arrowleft')) mx -= 1; if (keys.has('d') || keys.has('arrowright')) mx += 1; if (keys.has('w') || keys.has('arrowup')) mz -= 1; if (keys.has('s') || keys.has('arrowdown')) mz += 1;
      let run = keys.has('shift'), mag = 1;
      if (stick.on) { mx = stick.x; mz = stick.z; mag = Math.hypot(mx, mz); run = mag > 0.93; }
      const gp = (navigator.getGamepads?.() || [])[0];
      if (gp) { const ax = gp.axes[0] || 0, az = gp.axes[1] || 0; if (Math.hypot(ax, az) > 0.25) { mx = ax; mz = az; } if (gp.buttons[0]?.pressed && !padAct) actQueued = true; padAct = !!gp.buttons[0]?.pressed; if (gp.buttons[1]?.pressed) run = true; if (gp.buttons[2]?.pressed && !gp._c) { crouchToggle = !crouchToggle; crouchBtn.classList.toggle('on', crouchToggle); } gp._c = gp.buttons[2]?.pressed; }
      return { mx, mz, crouch: crouchToggle, run: run && !crouchToggle, act: false, mag };
    }
    // ---- minimap ----
    function drawMap() {
      const g = mmc, W = 132, s = W / F.w; g.clearRect(0, 0, W, W); g.fillStyle = 'rgba(14,20,36,.82)'; g.fillRect(0, 0, W, W);
      for (let y = 0; y < F.h; y++) for (let x = 0; x < F.w; x++) if (E.seen[y * F.w + x] && F.tiles[y * F.w + x]) { g.fillStyle = '#f4ead2'; g.globalAlpha = 0.5; g.fillRect(x * s, y * s, s, s); }
      g.globalAlpha = 1; const dot = (c, col, r = 2.6) => { g.fillStyle = col; g.beginPath(); g.arc((c[0] + 0.5) * s, (c[1] + 0.5) * s, r, 0, 7); g.fill(); };
      const see = (c) => E.seen[Math.floor(c[1]) * F.w + Math.floor(c[0])];
      if (see(F.safe)) dot(F.safe, '#2ea89b'); if (F.stairs && see(F.stairs)) dot(F.stairs, '#ffffff'); if (F.bossdoor && see(F.bossdoor)) dot(F.bossdoor, '#c4412b', 3.4);
      F.chests.forEach((c, i) => { if (!E.openChests.has(i) && see([c.x, c.y])) dot([c.x, c.y], '#f2c230', 1.8); });
      for (const m of E.mobs) { const c = [m.x / CELL - 0.5, m.z / CELL - 0.5]; if (see(c)) dot(c, m.state === 'chase' ? '#ff4a30' : '#c4412b', 2.2); }
      dot([E.px / CELL - 0.5, E.pz / CELL - 0.5], '#f7b500', 3.2);
    }
    // ---- pause menu ----
    async function pause() {
      if (busy || done) return; busy = true; const r = await ctx.pause(F, E); busy = false;
      if (r === 'leave') finish({ t: 'leave' });
    }
    // ---- events ----
    async function onEvent(ev) {
      if (ev.t === 'spotted') { AUDIO.sfx('alert'); return; }
      if (ev.t === 'chest') { busy = true; V.openChest(ev.idx); AUDIO.sfx('chest'); await ctx.chest(ev.tier, ev.idx, F); busy = false; return; }
      if (ev.t === 'safe') { busy = true; AUDIO.sfx('door'); const r = await ctx.safe(F, E); busy = false; if (r === 'leave') finish({ t: 'leave' }); return; }
      if (ev.t === 'stairs') { busy = true; const ok = await ctx.stairs(F); busy = false; if (ok) finish({ t: 'stairs' }); return; }
      if (ev.t === 'boss') { busy = true; const r = await ctx.boss(F, E); busy = false; if (r === 'win') finish({ t: 'cleared' }); else if (r === 'lose') finish({ t: 'lose' }); return; }
      if (ev.t === 'encounter') {
        busy = true; stick.x = stick.z = 0; const r = await ctx.fight(ev.mob, ev.adv, F);
        if (r === 'win') { defeatMob(E, ev.mob); V.removeMob(ev.mob.id); ctx.save(F, E); } else if (r === 'run') repelMob(E, ev.mob); else if (r === 'lose') { finish({ t: 'lose' }); return; }
        E.cooldown = Math.max(E.cooldown, 1.6); $('#ui').replaceChildren(hud); V.mode = 'explore'; V.start('explore'); busy = false;
      }
    }
    function finish(r) { if (done) return; done = true; V.setLoop(null); removeEventListener('keydown', kd); removeEventListener('keyup', ku); resolve(r); }
    // ---- frame ----
    V.setLoop((dt) => {
      if (done) return;
      if (busy) { V.syncExplore(E, 0); return; }
      const inp = readInput(); inp.act = actQueued; actQueued = false;
      if (document.querySelector('.veil')) { inp.mx = inp.mz = 0; inp.act = false; }
      const evs = stepExplore(E, dt, inp); V.syncExplore(E, dt);
      if (coach && E.moving && (coachT += dt) > 3) coach.bye();
      if (E.moving) { stepT -= dt; if (stepT <= 0) { AUDIO.sfx('step'); stepT = inp.run ? 0.25 : E.crouch ? 0.6 : 0.36; } }
      const n = nearbyInteractable(E); const label = !n ? '' : n.type === 'attack' ? t('xp.ambush') : t('xp.' + n.type);
      prompt.classList.toggle('show', !!n); if (n) prompt.textContent = label; hint.textContent = E.hidden ? t('xp.hidden') : E.alertMax > 0.2 ? t('xp.careful') : '';
      alertBar.style.width = Math.round(E.alertMax * 100) + '%'; alertWrap.classList.toggle('hot', E.mobs.some((m) => m.state === 'chase'));
      drawMap(); for (const ev of evs) { onEvent(ev); break; }
    });
    if (ctx.onReady) ctx.onReady(hud);
  });
}
