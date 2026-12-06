/* MAISON // ZERO — boot and screen router. */
import { load, save as persist, wipe as wipeSave } from './logic/save.js';
import { currentEvent } from './logic/season.js';
import { Score } from './audio/score.js';
import { esc, money, bind } from './ui/dom.js';
import { title, studio, rivals, legacy, settings, onCollar } from './ui/screens.js';
import { atelier } from './ui/atelier.js';
import { showrunner, frontrow, runway, review } from './ui/show.js';
import { lookbook } from './ui/lookbook.js';

const SCREENS = { title, studio, atelier, showrunner, frontrow, runway, review, lookbook, rivals, legacy, settings };
const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);

const app = {
  state: null,
  saved: load(localStorage),
  stage: null,
  assets: null,
  score: new Score(),
  ui: {},
  panel: $('panel'),
  devHint: params.has('dev'),
  screen: 'title',

  go(name, args) {
    if (name !== 'title' && !app.state) name = 'title';
    app.screen = name;
    document.body.className = `screen-${name === 'runway' ? 'show' : name}`;
    app.panel.scrollTop = 0;
    app.kpis();
    SCREENS[name](app, args || {});
    if (name !== 'runway') $('panel').focus({ preventScroll: true });
  },
  save() {
    if (app.state) persist(localStorage, app.state);
  },
  wipe() {
    wipeSave(localStorage);
    app.state = null;
    app.saved = null;
    app.go('title');
  },
  sfx(name) { app.score.sfx(name); },
  overlay(html) {
    const fps = params.has('fps') ? '<div class="fps" id="fps"></div>' : '';
    $('overlay').innerHTML = html + fps;
  },
  toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(app.toastT);
    app.toastT = setTimeout(() => t.classList.remove('on'), 3600);
  },
  modal(html, { handlers = {}, alarm = false } = {}) {
    const body = $('modal-body');
    body.className = `sheet${alarm ? ' alarm' : ''}`;
    body.innerHTML = html;
    bind(body, handlers);
    $('modal').hidden = false;
    body.querySelector('button')?.focus();
  },
  closeModal() { $('modal').hidden = true; },
  kpis(delta) {
    const s = app.state;
    if (!s) { $('kpis').innerHTML = ''; return; }
    const e = currentEvent(s);
    const d = (k, f = v => v) => delta && delta[k] ? `<span class="delta">${delta[k] > 0 ? '+' : '−'}${f(Math.abs(delta[k]))}</span>` : '';
    $('kpis').innerHTML = `
      <div class="kpi"><b>Prestige</b><span>${Math.round(s.prestige)} ${d('prestigeDelta')}</span></div>
      <div class="kpi"><b>Hype</b><span>${Math.round(s.hype)} ${d('hypeDelta')}</span></div>
      <div class="kpi"><b>Cash</b><span>${money(s.cash)}</span></div>
      <div class="kpi"><b>Archive<i class="wide"> // ${esc(e.code)}</i></b><span>${s.archive}</span></div>`;
  }
};
window.__maison = app;   // for the browser tests

$('brand').onclick = () => app.state && app.screen !== 'runway' && app.go('studio');
$('menu-btn').onclick = () => {
  if (app.screen === 'runway') return;
  if (!app.state) return app.go('title');
  app.modal(`
    <div class="block ink"><span class="mono">MENU</span></div>
    ${[['studio', 'Studio & calendar'], ['atelier', 'Atelier'], ['rivals', 'The rivals'], ['lookbook', 'Lookbook'], ['legacy', 'Legacy'], ['settings', 'Settings'], ['title', 'Title screen']]
      .map(([id, label]) => `<button class="btn wide" style="border-width:0 0 1px;text-align:left;padding:16px 18px" data-act="go" data-id="${id}">${label}</button>`).join('')}
    <button class="btn wide" style="border:0" data-act="close">Close</button>`, {
    handlers: {
      go: el => { app.closeModal(); if (el.dataset.id === 'title') app.saved = app.state; app.go(el.dataset.id); },
      close: () => app.closeModal()
    }
  });
};
$('modal').addEventListener('click', e => { if (e.target === $('modal') && !$('modal-body').classList.contains('alarm')) app.closeModal(); });
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('modal').hidden && !$('modal-body').classList.contains('alarm')) app.closeModal(); });

async function boot() {
  if (app.saved) app.score.setEnabled(app.saved.settings.sound);
  // the 3D stage is optional: the game is fully playable without WebGL
  try {
    const probe = document.createElement('canvas');
    if (!(probe.getContext('webgl2') || probe.getContext('webgl'))) throw new Error('no webgl');
    const [{ Stage }, { AssetLoader }] = await Promise.all([import('./render/stage.js'), import('./render/assets.js')]);
    app.assets = await new AssetLoader().init();
    app.stage = new Stage($('stage'), {
      assets: app.assets,
      quality: app.saved?.settings.quality || 'auto',
      onSecret: (kind, fromBehind) => onCollar(app, fromBehind),
      onFps: (fps, tier) => { const el = $('fps'); if (el) el.textContent = `${Math.round(fps)} FPS // ${tier.toUpperCase()}`; }
    });
    // .glb hot-swap: drop a file on the stage
    const wrap = $('stage-wrap');
    wrap.addEventListener('dragover', e => e.preventDefault());
    wrap.addEventListener('drop', async e => {
      e.preventDefault();
      const file = [...e.dataTransfer.files].find(f => /\.glb$/i.test(f.name));
      if (!file) return;
      const slot = app.ui.drawer || 'outerwear';
      const look = app.state?.draft?.looks?.[app.ui.look || 0];
      try {
        const r = await app.assets.hotSwap(await file.arrayBuffer(), look?.[slot] || 'opera');
        app.stage.refreshAssets();
        app.toast(r.kind === 'mannequin' ? `Mannequin replaced by ${file.name}.` : `${file.name} now stands in for ${r.id}.`);
      } catch {
        app.toast(`${file.name} could not be read.`);
      }
    });
  } catch (err) {
    console.warn('3D disabled:', err.message);
    $('no3d').hidden = false;
  }
  app.go('title');
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('./sw.js').catch(() => {});
}
boot();
