/* The fight screen: runs the simulation at a fixed 60 Hz, feeds it the player's input and the CPU,
   and draws it with the 3D stage (or the 2D fallback). Everything visible comes from sim state and events. */
import { createFight, step, telegraph, TPS } from '../sim/fight.js';
import { GEAR } from '../content/roosters.js';
import { t, L } from '../content/strings.js';
import { createInput } from './input.js';
import * as audio from './audio.js';

const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

function bar(cls) { const b = el('div', `bar ${cls}`); const fill = el('i'); b.append(fill); return { b, fill }; }

export function fightScreen({ host, cfg, sources, makeStage, speed = 1, readSide = 1, playerSide = 0, left = false, onEnd, onTick, hooks = {} }) {
  const root = el('div', `fight${left ? ' lefty' : ''}`);
  const canvas = el('canvas', 'stage'); canvas.setAttribute('aria-label', 'Arena');
  const hud = el('div', 'hud');
  const side = (s) => {
    const box = el('div', `side s${s}`);
    const name = el('div', 'nm', cfg[s ? 'b' : 'a'].name || '');
    const hp = bar('hp'), st = bar('st'), mt = bar('mt');
    const pips = el('div', 'pips', '<b></b><b></b>');
    box.append(name, hp.b, st.b, mt.b, pips);
    return { box, name, hp, st, mt, pips };
  };
  const S = [side(0), side(1)];
  const timer = el('div', 'timer', '40');
  const top = el('div', 'top'); top.append(S[0].box, timer, S[1].box);
  const callout = el('div', 'callout'); callout.setAttribute('aria-live', 'polite');
  const pauseBtn = el('button', 'pausebtn', '❚❚'); pauseBtn.setAttribute('aria-label', t('paused'));
  const hint = el('div', 'hint');
  hud.append(top, callout, hint, pauseBtn);
  const pad = el('div', 'pad');
  const human = sources[playerSide] === 'human';
  if (human) {
    pad.innerHTML = `
      <div class="col def">
        <button data-act="guard" class="btn guard"><span>🛡</span>${t('guard')}</button>
        <button data-act="dodge" data-dir="l" class="btn dodge"><span>💨</span>${t('dodge')}</button>
      </div>
      <div class="col mid">
        <button data-act="special" class="btn special" disabled><span>✨</span>${t('special')}</button>
        <button data-act="taunt" class="btn taunt"><span>🕺</span>${t('taunt')}</button>
      </div>
      <div class="col atk">
        <button data-act="heavy" class="btn heavy"><span>💥</span>${t('heavy')}</button>
        <button data-act="jab" class="btn jab"><span>👊</span>${t('jab')}</button>
      </div>`;
  } else pad.classList.add('watch');
  root.append(canvas, hud, pad);
  host.append(root);

  const f = createFight({ gearDefs: GEAR, ...cfg });
  let stage = null, stageError = null;
  try { stage = makeStage(canvas); } catch (e) { stageError = e; }
  if (stage) { stage.readSide = readSide; }
  const input = human ? createInput({ buttons: pad.querySelectorAll('button'), surface: canvas, onAny: () => audio.unlock() }) : null;
  const srcs = sources.map((s) => (s === 'human' ? () => input.read() : s));

  let raf = 0, last = 0, acc = 0, paused = false, ended = false, hitstop = 0, frames = 0, fpsT = 0, fps = 60;
  const fpsLog = [];
  const resize = () => { const r = canvas.getBoundingClientRect(); stage?.resize(Math.max(1, r.width), Math.max(1, r.height)); };
  const ro = new ResizeObserver(resize); ro.observe(canvas);

  let calloutT = 0;
  const say = (txt, cls = '') => { callout.textContent = txt; callout.className = `callout show ${cls}`; calloutT = 0.9; };

  function handleEvents(events) {
    for (const e of events) {
      const mine = e.side === playerSide, tgtMine = e.target === playerSide;
      switch (e.type) {
        case 'round': say(t('round', { n: e.round }), 'big'); audio.play('bell'); break;
        case 'fight': say(t('go'), 'big'); audio.play('crowd', 0.6); break;
        case 'windup': if (e.side === readSide || readSide === 'both') { const k = telegraph(f.fighters[e.side])?.kind; if (k && k !== 'taunt') audio.play('tele', k); } if (e.move === 'special') { audio.play('special'); say(L(f.fighters[e.side].def.specialName), 'sp'); } break;
        case 'hit': audio.play(e.big ? 'heavy' : 'jab'); if (e.big) hitstop = 5; if (e.counterHit) say(t('counter'), 'good'); break;
        case 'block': audio.play('block'); break;
        case 'whiff': audio.play('whoosh'); break;
        case 'dodge': audio.play('whoosh'); break;
        case 'counter': audio.play('counter'); say(t('counter'), mine ? 'good' : 'bad'); hitstop = 6; break;
        case 'interrupt': say(t('interrupt'), mine ? 'good' : 'bad'); break;
        case 'guardbreak': say(t('guardBreak'), tgtMine || e.side === playerSide ? 'bad' : 'good'); audio.play('heavy'); break;
        case 'feint': if (!mine) say(t('feint'), 'bad'); break;
        case 'reflect': say(t('reflect'), e.side === playerSide ? 'good' : 'bad'); break;
        case 'winded': if (mine) say(t('winded'), 'bad'); break;
        case 'taunted': audio.play('crow'); audio.play('crowd', 0.5); break;
        case 'ko': say(t('ko'), 'big'); audio.play('ko'); audio.play('crowd', 1.4); hitstop = 10; break;
        case 'timeup': say(t('timeUp'), 'big'); audio.play('bell'); break;
      }
      hooks.onEvent?.(e, f);
    }
  }

  function updateHud() {
    for (let s = 0; s < 2; s++) {
      const F = f.fighters[s], H = S[s];
      H.hp.fill.style.transform = `scaleX(${F.hp / F.hpMax})`;
      H.st.fill.style.transform = `scaleX(${F.st / F.stMax})`;
      H.mt.fill.style.transform = `scaleX(${F.meter / 100})`;
      H.mt.b.classList.toggle('full', F.meter >= 100);
      H.st.b.classList.toggle('low', F.winded);
      H.pips.children[0].classList.toggle('on', f.wins[s] >= 1);
      H.pips.children[1].classList.toggle('on', f.wins[s] >= 2);
    }
    const left = Math.max(0, Math.ceil((f.roundTicks - f.roundTick) / TPS));
    timer.textContent = f.roundTicks > 99 * TPS ? '∞' : f.phase === 'intro' ? Math.round(f.roundTicks / TPS) : left;
    timer.classList.toggle('low', left <= 10 && f.phase === 'fight');
    if (human) {
      const me = f.fighters[playerSide];
      const sp = pad.querySelector('.special'); sp.disabled = me.meter < 100; sp.classList.toggle('ready', me.meter >= 100);
      pad.querySelector('.dodge').disabled = me.winded;
    }
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!last) last = now;
    let dt = Math.min(0.1, (now - last) / 1000); last = now;
    frames++; fpsT += dt; if (fpsT >= 1) { fps = frames / fpsT; fpsLog.push(fps); frames = 0; fpsT = 0; hooks.onFps?.(fps); }
    if (paused || ended) return;
    acc += dt * speed;
    let n = 0;
    const maxSteps = Math.max(8, Math.ceil(speed * 8));
    while (acc >= 1 / TPS && n < maxSteps) {
      acc -= 1 / TPS; n++;
      if (hitstop > 0 && speed <= 1) { hitstop--; continue; }
      const inputs = [srcs[0](f, 0), srcs[1](f, 1)];
      step(f, inputs);
      if (f.events.length) { handleEvents(f.events); stage?.onEvents(f.events, f); }
      onTick?.(f);
      if (f.phase === 'over') { finish(); break; }
    }
    if (acc > 0.5) acc = 0;
    if (calloutT > 0) { calloutT -= dt; if (calloutT <= 0) callout.classList.remove('show'); }
    updateHud();
    if (stage) { stage.update(f, dt * Math.min(speed, 3)); stage.render(); }
  }

  function finish() {
    if (ended) return; ended = true;
    input?.setEnabled(false);
    const me = f.fighters[playerSide];
    setTimeout(() => onEnd?.({ fight: f, won: f.winner === playerSide, stats: me.stats, wins: f.wins.slice(), roundWinners: f.roundWinners.slice(), fpsLog }), speed > 1 ? 50 : 900);
  }

  function pause(v = true) {
    if (ended || paused === v) return; paused = v;
    input?.setEnabled(!v);
    root.classList.toggle('paused', v);
    hooks.onPause?.(v);
  }
  pauseBtn.addEventListener('click', () => pause(true));
  const onVis = () => { if (document.hidden) pause(true); };
  document.addEventListener('visibilitychange', onVis);

  if (stageError) hooks.onStageError?.(stageError);
  updateHud(); resize();
  raf = requestAnimationFrame(frame);

  return {
    fight: f, stage, root, pause, input,
    resume: () => { last = 0; pause(false); },
    destroy() { cancelAnimationFrame(raf); ro.disconnect(); input?.destroy(); document.removeEventListener('visibilitychange', onVis); stage?.dispose?.(); root.remove(); },
    hint(text) { hint.textContent = text || ''; hint.classList.toggle('show', !!text); },
    setPaused(v) { paused = v; },
  };
}
