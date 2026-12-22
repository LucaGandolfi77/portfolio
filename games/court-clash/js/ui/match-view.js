/* Live match: fixed-step loop, input (tap / drag / keys), HUD, juice and tutorial hooks. */

import { createMatch, step, play, DT, canPlay, drainEvents, timeLeft, MAX_CHARGE, unitById, COURT } from '../sim/match.js';
import { createBot, botThink, DIFFICULTY } from '../sim/bot.js';
import { CARD_BY_ID } from '../data/cards.js';
import { CourtRenderer } from '../render/court.js';
import { portrait } from '../render/portrait.js';
import { t } from '../i18n.js';

const $ = (sel, root = document) => root.querySelector(sel);

/**
 * opts: { seed, playerDeck, playerLevels, captainLevel, opp:{coach, level, difficulty}, audio, reduceMotion,
 *         spectate:{a,b,names}, tutorial:bool, onEnd(result), onTutorialDone }
 */
export function startMatch(root, opts) {
  const spectate = !!opts.spectate;
  const oppDiff = DIFFICULTY[opts.opp?.difficulty || 'normale'];
  const decks = spectate ? [opts.spectate.a.deck, opts.spectate.b.deck] : [opts.playerDeck, opts.opp.coach.deck];
  const levels = spectate ? [lv(opts.spectate.a), lv(opts.spectate.b)] : [opts.playerLevels, Object.fromEntries(opts.opp.coach.deck.map(id => [id, opts.opp.level]))];
  const m = createMatch({
    seed: opts.seed, decks, levels,
    captainLevel: spectate ? [opts.spectate.a.level, opts.spectate.b.level] : [opts.captainLevel || 1, opts.opp.level],
    chargeMult: spectate ? [1, 1] : [1, opts.tutorial ? 0.35 : oppDiff.charge]
  });
  const bots = spectate
    ? [createBot(0, opts.spectate.a.style, 'normale', opts.seed + 11), createBot(1, opts.spectate.b.style, 'normale', opts.seed + 23)]
    : [null, createBot(1, opts.opp.coach.style, opts.tutorial ? 'facile' : opts.opp.difficulty, opts.seed + 23)];

  root.innerHTML = `
    <div class="mv">
      <div class="mv-top">
        <div class="mv-team opp"><span class="mv-emoji">${spectate ? '' : opts.opp.coach.emoji}</span><span class="mv-name">${spectate ? opts.spectate.names[1] : opts.opp.coach.name}</span><span class="mv-fire" data-fire="1">🔥</span></div>
        <div class="mv-score"><b data-s="0">0</b><span class="mv-clock"><i data-clock>2:00</i><small data-phase></small></span><b data-s="1">0</b></div>
        <div class="mv-team me"><span class="mv-name">${spectate ? opts.spectate.names[0] : t('hud.you')}</span><span class="mv-fire" data-fire="0">🔥</span></div>
        <button class="mv-pause" type="button" aria-label="${t('hud.pause')}">II</button>
      </div>
      <div class="mv-stage"><canvas class="mv-canvas" aria-label="court"></canvas><div class="mv-toast" aria-live="polite"></div><div class="mv-tip hidden"></div></div>
      <div class="mv-bottom ${spectate ? 'spect' : ''}">
        ${spectate ? `<div class="mv-spect"><button type="button" data-speed>${t('hud.speed')} ×1</button><button type="button" data-exit>${t('close')}</button></div>` : `
        <div class="mv-charge" aria-label="charge"><div class="mv-charge-fill"></div><div class="mv-charge-ticks">${'<i></i>'.repeat(MAX_CHARGE)}</div><b data-charge>5</b></div>
        <div class="mv-hand">
          <div class="mv-next"><small>${t('hud.next')}</small><img alt="" data-next></div>
          ${[0, 1, 2, 3].map(i => `<button class="mv-card" type="button" data-i="${i}"><img alt=""><span class="cost"></span><span class="nm"></span><kbd>${i + 1}</kbd></button>`).join('')}
        </div>`}
      </div>
      <div class="mv-pausemenu hidden"><div class="panel"><h2>${t('hud.pause')}</h2><button class="btn primary" data-resume>${t('hud.resume')}</button><button class="btn" data-forfeit>${t('hud.forfeit')}</button></div></div>
    </div>`;

  const canvas = $('.mv-canvas', root);
  const r = new CourtRenderer(canvas);
  const ui = { selected: null, deploying: false, hover: null, valid: true };
  let paused = false, ended = false, acc = 0, last = performance.now(), raf = 0, speed = 1;
  let lastBounce = 0;
  const audio = opts.audio;
  const tut = opts.tutorial ? { step: 1, wait: 'ok' } : null;
  if (tut) paused = true;

  const onResize = () => r.resize();
  window.addEventListener('resize', onResize);
  const onVis = () => { if (document.hidden && !ended && !spectate && !paused && !(tut && tut.wait)) togglePause(); if (document.hidden) audio?.stopMusic(); else if (!ended) audio?.startMusic(m.ot || m.t > m.duration - 30); };
  document.addEventListener('visibilitychange', onVis);

  /* ---- input ---- */
  function select(i) {
    if (spectate || ended) return;
    const id = m.hands[0].hand[i]; const c = CARD_BY_ID[id];
    if (!c) return;
    ui.selected = ui.selected === i ? null : i;
    ui.deploying = ui.selected != null;
    ui.radius = c.effect === 'press' ? c.radius : 0;
    audio?.click();
    if (tut && tut.step === 2 && ui.selected != null) setTut(3);
    paint();
  }
  function tryPlayAt(px, py) {
    if (ui.selected == null) return false;
    const p = r.toCourt(px, py);
    const c = CARD_BY_ID[m.hands[0].hand[ui.selected]];
    // global tactics don't need a valid zone point
    const x = c.kind === 'tactic' && c.effect !== 'press' ? 7.5 : p.x; const y = c.kind === 'tactic' && c.effect !== 'press' ? 7 : p.y;
    const chk = canPlay(m, 0, ui.selected, c.effect === 'press' ? Math.min(14.5, Math.max(0.5, x)) : x, c.effect === 'press' ? 7 : y);
    if (c.effect === 'press') { // press can target anywhere on court
      if (p.x < 0 || p.x > COURT.w || p.y < 0 || p.y > COURT.h) return fail('zone');
      if (m.charge[0] < c.cost) return fail('charge');
      if (tut && tut.step !== 0 && tut.step < 4) return false;
      play(m, 0, ui.selected, p.x, p.y); afterPlay();
      return true;
    }
    if (!chk.ok) return fail(chk.why);
    play(m, 0, ui.selected, x, y); afterPlay();
    return true;
  }
  function afterPlay() {
    ui.selected = null; ui.deploying = false; ui.hover = null;
    if (tut && tut.step === 3) setTut(4);
    paint();
  }
  function fail(why) {
    audio?.invalid();
    toast(why === 'charge' ? t('needCharge') : why === 'noball' ? t('needBall') : t('zone'), 'warn');
    const btn = root.querySelector(`.mv-card[data-i="${ui.selected}"]`); btn?.classList.remove('shake'); void btn?.offsetWidth; btn?.classList.add('shake');
    return false;
  }
  root.querySelectorAll('.mv-card').forEach(b => {
    b.addEventListener('pointerdown', e => { e.preventDefault(); select(+b.dataset.i); dragging = ui.selected != null ? { id: e.pointerId } : null; });
  });
  let dragging = null;
  const pt = e => { const rc = canvas.getBoundingClientRect(); return { x: e.clientX - rc.left, y: e.clientY - rc.top, inside: e.clientX >= rc.left && e.clientX <= rc.right && e.clientY >= rc.top && e.clientY <= rc.bottom }; };
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  function onMove(e) {
    if (ui.selected == null) return;
    const p = pt(e); if (!p.inside) { ui.hover = null; return; }
    const c = r.toCourt(p.x, p.y); ui.hover = c;
    const card = CARD_BY_ID[m.hands[0].hand[ui.selected]];
    ui.valid = card?.effect === 'press' ? true : canPlay(m, 0, ui.selected, c.x, c.y).ok || card?.kind === 'tactic';
  }
  function onUp(e) {
    if (!dragging) return;
    const p = pt(e); dragging = null;
    if (p.inside && ui.selected != null) tryPlayAt(p.x, p.y);
  }
  canvas.addEventListener('pointerdown', e => { const p = pt(e); onMove(e); if (ui.selected != null) tryPlayAt(p.x, p.y); });
  const onKey = e => {
    if (ended) return;
    if (e.key >= '1' && e.key <= '4') select(+e.key - 1);
    else if (e.key === 'Escape') { if (ui.selected != null) { ui.selected = null; ui.deploying = false; paint(); } else togglePause(); }
    else if (e.key === ' ' && ui.selected != null) { const c = CARD_BY_ID[m.hands[0].hand[ui.selected]]; if (c?.kind === 'tactic' && c.effect !== 'press') tryPlayAt(0, 0); }
  };
  window.addEventListener('keydown', onKey);
  $('.mv-pause', root).addEventListener('click', togglePause);
  $('[data-resume]', root).addEventListener('click', togglePause);
  $('[data-forfeit]', root).addEventListener('click', () => { m.score[1] = Math.max(m.score[1], m.score[0] + 1); m.over = true; m.winner = 1; m.forfeit = true; finish(); });
  if (spectate) {
    $('[data-speed]', root).addEventListener('click', e => { speed = speed === 1 ? 2 : speed === 2 ? 4 : 1; e.target.textContent = `${t('hud.speed')} ×${speed}`; });
    $('[data-exit]', root).addEventListener('click', () => { ended = true; cleanup(); opts.onEnd?.(null); });
  }
  function togglePause() { if (ended || (tut && tut.wait)) return; paused = !paused; $('.mv-pausemenu', root).classList.toggle('hidden', !paused); if (!paused) last = performance.now(); }

  /* ---- tutorial ---- */
  function setTut(n) {
    if (!tut) return;
    tut.step = n; const tip = $('.mv-tip', root);
    const needsOk = n === 1 || n === 4 || n === 5 || n === 6;
    tut.wait = needsOk ? 'ok' : null;
    paused = needsOk;
    if (n === 0) { tip.classList.add('hidden'); paused = false; return; }
    tip.className = `mv-tip tip-${n}`;
    tip.innerHTML = `<p>${t('tut.t' + n)}</p><div>${needsOk ? `<button class="btn primary" data-ok>${t('tut.ok')}</button>` : ''}${n === 1 ? `<button class="btn ghost" data-skip>${t('tut.skip')}</button>` : ''}</div>`;
    root.querySelector('.mv-charge')?.classList.toggle('glow', n === 1 || n === 6);
    root.querySelector('.mv-hand')?.classList.toggle('glow', n === 2);
    tip.querySelector('[data-ok]')?.addEventListener('click', () => { last = performance.now(); setTut(n === 1 ? 2 : n === 4 ? 5 : 0); });
    tip.querySelector('[data-skip]')?.addEventListener('click', () => { tut.skipped = true; last = performance.now(); setTut(0); });
  }
  if (tut) setTimeout(() => setTut(1), 300);

  /* ---- HUD ---- */
  const els = { s0: $('[data-s="0"]', root), s1: $('[data-s="1"]', root), clock: $('[data-clock]', root), phase: $('[data-phase]', root), charge: $('[data-charge]', root), fill: $('.mv-charge-fill', root), f0: $('[data-fire="0"]', root), f1: $('[data-fire="1"]', root), next: $('[data-next]', root) };
  let lastHand = '';
  function paint() {
    els.s0.textContent = m.score[0]; els.s1.textContent = m.score[1];
    const tl = timeLeft(m); els.clock.textContent = `${Math.floor(tl / 60)}:${String(Math.floor(tl % 60)).padStart(2, '0')}`;
    els.phase.textContent = m.ot ? t('hud.ot') : m.t > m.duration - 30 ? t('hud.hot') : '';
    root.querySelector('.mv').classList.toggle('hot', m.ot || m.t > m.duration - 30);
    els.f0.classList.toggle('on', m.fire[0]); els.f1.classList.toggle('on', m.fire[1]);
    if (spectate) return;
    const ch = m.charge[0]; els.charge.textContent = Math.floor(ch); els.fill.style.width = `${ch / MAX_CHARGE * 100}%`;
    const key = m.hands[0].hand.join() + '|' + ui.selected;
    root.querySelectorAll('.mv-card').forEach(b => {
      const i = +b.dataset.i; const c = CARD_BY_ID[m.hands[0].hand[i]];
      if (key !== lastHand) { b.querySelector('img').src = portrait(c, 96); b.querySelector('.cost').textContent = c.cost; b.querySelector('.nm').textContent = c.name.split(' ')[0]; b.title = c.name; b.classList.toggle('tactic', c.kind === 'tactic'); }
      b.classList.toggle('sel', ui.selected === i);
      b.classList.toggle('off', c.cost > ch);
      b.style.setProperty('--pct', `${Math.min(1, ch / c.cost) * 100}%`);
    });
    if (key !== lastHand) { const nx = CARD_BY_ID[m.hands[0].queue[0]]; if (nx) els.next.src = portrait(nx, 64); lastHand = key; }
  }
  function toast(text, cls = '') {
    const el = $('.mv-toast', root); el.textContent = text; el.className = `mv-toast show ${cls}`;
    clearTimeout(toast.h); toast.h = setTimeout(() => el.classList.remove('show'), 900);
  }

  /* ---- events → juice + sound ---- */
  function handle(ev) {
    for (const e of ev) {
      switch (e.type) {
        case 'score': {
          const h = e.team === 0 ? { x: 7.5, y: COURT.h - 1.6 } : { x: 7.5, y: 1.6 };
          r.addFx('text', h.x, h.y, `+${e.pts}${e.fire ? ' 🔥' : ''}`, e.team === 0 ? '#21d4c2' : '#ff7a3d');
          if (!opts.reduceMotion) { r.addFx('confetti', h.x, h.y); r.shake = e.dunk || e.pts >= 3 ? 0.6 : 0.3; r.flash = e.fire ? 0.8 : 0.3; }
          audio?.score(e.pts, e.fire);
          if (e.lit) { toast(t('hud.fire'), 'fire'); }
          const sEl = e.team === 0 ? els.s0 : els.s1; sEl.classList.remove('pop'); void sEl.offsetWidth; sEl.classList.add('pop');
          break;
        }
        case 'steal': toast(t('hud.steal'), e.team === 0 ? 'good' : 'bad'); audio?.steal(); break;
        case 'block': toast(t('hud.block'), e.team === 0 ? 'good' : 'bad'); audio?.block(); if (!opts.reduceMotion) r.shake = 0.35; break;
        case 'miss': audio?.rim(); break;
        case 'violation': toast(t('hud.violation'), e.team === 1 ? 'good' : 'bad'); audio?.buzzer(); break;
        case 'deploy': audio?.deploy(); break;
        case 'tactic': audio?.tactic(); r.addFx('text', e.x ?? 7.5, e.y ?? COURT.h / 2, CARD_BY_ID[e.card]?.name || '', e.team === 0 ? '#21d4c2' : '#ff7a3d'); break;
        case 'overtime': toast(t('hud.otToast'), 'fire'); audio?.buzzer(); break;
        case 'end': audio?.buzzer(); break;
      }
    }
  }

  /* ---- loop ---- */
  function frame(now) {
    raf = requestAnimationFrame(frame);
    let dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (!paused && !ended) {
      acc += dt * speed;
      while (acc >= DT && !m.over) {
        for (const b of bots) if (b) botThink(b, m, DT);
        const wasHot = m.t > m.duration - 30;
        step(m); acc -= DT;
        if (!wasHot && m.t > m.duration - 30 && !m.ot) { toast(t('hud.hot'), 'fire'); audio?.startMusic(true); if (tut && !tut.skipped && tut.step === 0) setTut(6); }
        handle(drainEvents(m));
      }
      if (m.ball.state === 'held' && now - lastBounce > 420) { lastBounce = now; audio?.bounce(); }
      if (m.over) finish();
    }
    r.draw(m, ui, paused ? 0 : dt);
    paint();
  }
  raf = requestAnimationFrame(frame);
  audio?.startMusic(false);
  paint();

  function finish() {
    if (ended) return; ended = true;
    setTimeout(() => {
      cleanup();
      const result = m.winner === 0 ? 'win' : m.winner === 1 ? 'loss' : 'draw';
      opts.onEnd?.({ result, score: m.score.slice(), stats: m.stats[0], fires: m.stats[0].fires, forfeit: !!m.forfeit, tutorialSkipped: !!tut?.skipped });
    }, m.forfeit ? 0 : 1400);
  }
  function cleanup() {
    cancelAnimationFrame(raf); audio?.stopMusic();
    window.removeEventListener('resize', onResize); window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); window.removeEventListener('keydown', onKey); document.removeEventListener('visibilitychange', onVis);
  }
  return { match: m, stop: () => { ended = true; cleanup(); } , _debug: { ui, select, tryPlayAt, renderer: r, setPaused: v => { paused = v; } } };
}

function lv(side) { return Object.fromEntries(side.deck.map(id => [id, side.level || 1])); }
export { unitById };
