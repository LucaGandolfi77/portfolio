/* DOM layer: panels (with focus handling), HUD, toasts, trophy list, options form. Writes only when a value changed. */
import { TROPHIES } from './core/trophies.js';

const $ = (id) => document.getElementById(id);
const FOCUSABLE = 'button:not([disabled]), input, summary, a[href]';

export function createUI() {
  const el = {};
  for (const id of ['app', 'camWrap', 'cam', 'camCanvas', 'handsDot', 'handsLabel', 'gameCanvas', 'gameWrap', 'hud', 'scoreBox', 'scoreVal', 'comboBadge', 'ringVal', 'levelVal', 'timeVal',
    'staminaBox', 'staminaFill', 'soundBtn', 'pauseBtn', 'altFill', 'altVal', 'marker', 'markerDist', 'badge', 'warn', 'speedlines', 'count', 'stick', 'diveBtn', 'toast', 'toastText', 'hint',
    'startOverlay', 'startBtn', 'camBtn', 'status', 'recordLine', 'trophyBtn', 'trophyMini', 'optsBtn', 'pauseOverlay', 'resumeBtn', 'againBtn', 'menuBtn',
    'gameOverOverlay', 'overTitle', 'overSub', 'medal', 'finalLine', 'finalStats', 'newRec', 'restartBtn', 'overMenuBtn', 'trophyPanel', 'trophyCount', 'trophyList', 'trophyClose',
    'optsPanel', 'optsClose', 'optSound', 'optHaptics', 'optYaw', 'optClimb', 'optRoll', 'optSens', 'sensVal']) el[id] = $(id);

  const cache = new Map();
  const setText = (k, node, v) => { if (cache.get(k) !== v) { cache.set(k, v); node.textContent = v; } };
  const setStyle = (k, node, prop, v) => { if (cache.get(k) !== v) { cache.set(k, v); node.style[prop] = v; } };
  const setClass = (k, node, cls, on) => { if (cache.get(k) !== on) { cache.set(k, on); node.classList.toggle(cls, on); } };

  const overlays = [el.startOverlay, el.pauseOverlay, el.gameOverOverlay, el.trophyPanel, el.optsPanel];
  const openers = new Map();
  let toastTimer = 0, hintTimer = 0;

  function open(panel, opener) {
    if (opener) openers.set(panel, opener);
    panel.classList.remove('hidden');
    const first = panel.querySelector('.primary:not([disabled])') || panel.querySelector(FOCUSABLE);
    if (first) setTimeout(() => first.focus({ preventScroll: true }), 30);
  }
  function close(panel) {
    panel.classList.add('hidden');
    const o = openers.get(panel); openers.delete(panel);
    if (o && !o.hidden && document.contains(o)) o.focus({ preventScroll: true });
  }
  const anyOpen = () => overlays.some((p) => !p.classList.contains('hidden'));
  for (const p of overlays) p.addEventListener('keydown', (e) => {          // keep Tab inside the dialog
    if (e.key !== 'Tab') return;
    const f = [...p.querySelectorAll(FOCUSABLE)].filter((x) => x.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  function toast(msg, ms = 2200) {
    el.toastText.textContent = msg; el.toast.classList.remove('hidden');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.toast.classList.add('hidden'), ms);
  }
  function hint(msg, ms = 9000) {
    clearTimeout(hintTimer);
    if (!msg) { el.hint.classList.add('hidden'); return; }
    el.hint.textContent = msg; el.hint.classList.remove('hidden'); hintTimer = setTimeout(() => el.hint.classList.add('hidden'), ms);
  }

  function buildTrophies(unlocked) {
    el.trophyList.textContent = '';
    for (const t of TROPHIES) {
      const on = unlocked.has(t.id), li = document.createElement('li');
      li.className = 'trophy' + (on ? ' on' : '');
      const ic = document.createElement('span'); ic.className = 'tic'; ic.textContent = t.icon; ic.setAttribute('aria-hidden', 'true');
      const tt = document.createElement('div'); tt.className = 'tt';
      const b = document.createElement('b'); b.textContent = t.name + (on ? ' ✓' : '');
      const s = document.createElement('small'); s.textContent = t.desc + (on ? ' — ottenuto' : ' — da ottenere');
      tt.append(b, s); li.append(ic, tt); el.trophyList.appendChild(li);
    }
    const n = unlocked.size + '/' + TROPHIES.length;
    el.trophyCount.textContent = n; el.trophyMini.textContent = n;
  }

  function syncOptions(o) {
    el.optSound.checked = o.sound; el.optHaptics.checked = o.haptics; el.optYaw.checked = o.invYaw; el.optClimb.checked = o.invClimb; el.optRoll.checked = o.invRoll;
    el.optSens.value = String(Math.round(o.sensitivity * 100)); el.sensVal.textContent = Math.round(o.sensitivity * 100) + '%';
    el.soundBtn.textContent = o.sound ? '🔊' : '🔇'; el.soundBtn.setAttribute('aria-pressed', String(o.sound));
  }

  /** HUD, called every frame with plain numbers. */
  function hud(s) {
    setText('score', el.scoreVal, String(s.score)); setText('rings', el.ringVal, String(s.rings)); setText('level', el.levelVal, String(s.level));
    setText('time', el.timeVal, Math.floor(s.time) + 's');
    const st = Math.round(s.stamina);
    setStyle('stam', el.staminaFill, 'width', st + '%'); setClass('stamlow', el.staminaBox, 'low', st < 25);
    if (cache.get('stamv') !== st) { cache.set('stamv', st); el.staminaBox.setAttribute('aria-valuenow', String(st)); }
    setStyle('alt', el.altFill, 'height', Math.round(Math.min(1, Math.max(0, (s.alt - 2) / 190)) * 100) + '%');
    setText('altv', el.altVal, String(Math.round(s.alt)));
    if (s.combo >= 2) { setText('combo', el.comboBadge, 'x' + s.combo); setClass('combov', el.comboBadge, 'hidden', false); } else setClass('combov', el.comboBadge, 'hidden', true);
    setClass('badgeh', el.badge, 'hidden', !s.badge);
    if (s.badge) { setText('badge', el.badge, s.badge); setClass('badgegood', el.badge, 'good', !!s.badgeGood); }
    setStyle('warn', el.warn, 'opacity', String(s.warn));
    setStyle('lines', el.speedlines, 'opacity', String(s.lines));
  }

  function marker(on, x, y, edge, rot, dist) {
    setClass('mk', el.marker, 'on', on);
    if (!on) return;
    setClass('mkedge', el.marker, 'edge', edge);
    el.marker.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    if (edge) el.marker.style.setProperty('--rot', rot.toFixed(0) + 'deg');
    setText('mkd', el.markerDist, Math.round(dist) + ' m');
  }

  function flashScore() { el.scoreBox.classList.add('flash'); setTimeout(() => el.scoreBox.classList.remove('flash'), 280); }
  function countdown(text) {
    if (!text) { el.count.classList.add('hidden'); return; }
    el.count.textContent = text; el.count.classList.remove('hidden', 'pop'); void el.count.offsetWidth; el.count.classList.add('pop');
  }
  function setCamera(on) { el.app.classList.toggle('mode-camera', on); el.app.classList.toggle('mode-touch', !on); el.camWrap.hidden = !on; el.diveBtn.hidden = on; }

  function showOver(d) {
    el.overTitle.textContent = d.title; el.overSub.textContent = d.sub;
    el.medal.className = 'medal' + (d.medal ? ' ' + d.medal.id : ' hidden'); el.medal.textContent = d.medal ? '🏅 ' + d.medal.name : '';
    el.finalLine.textContent = d.run.score + ' P';
    el.finalStats.textContent = '';
    for (const [k, v] of [['Anelli', d.run.rings], ['Tempo', Math.round(d.run.time) + ' s'], ['Livello', d.run.level], ['Combo max', 'x' + Math.min(d.run.bestCombo, 8)]]) {
      const li = document.createElement('li'); li.textContent = k; const b = document.createElement('b'); b.textContent = v; li.appendChild(b); el.finalStats.appendChild(li);
    }
    el.newRec.classList.toggle('hidden', !d.record);
    open(el.gameOverOverlay);
  }

  return { el, open, close, anyOpen, toast, hint, buildTrophies, syncOptions, hud, marker, flashScore, countdown, setCamera, showOver, overlays };
}
