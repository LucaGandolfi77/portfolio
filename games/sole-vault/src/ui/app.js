/* The app: state, saving, HUD, navigation and the full-screen 3D moments.
 * Game rules live in src/logic; this file only wires them to the screen. */
import { Stage, T } from '../render/stage.js';
import { AssetManager } from '../render/assets.js';
import { Thumbs } from '../render/thumbs.js';
import { makeCard } from '../render/cardmat.js';
import { Carousel } from '../render/carousel.js';
import { RipScene } from '../render/rip.js';
import { CrateScene } from '../render/crates.js';
import { CardView } from '../render/cardview.js';
import { Inspector } from '../render/inspector.js';
import { Diorama } from '../render/diorama.js';
import { indexCatalog, rarityRank, atLeast } from '../logic/catalog.js';
import { makeRng } from '../logic/rng.js';
import { openPack, openCrate } from '../logic/drops.js';
import { makeStore } from '../logic/save.js';
import { refreshCharges, spendRip, msToNextCharge, canRip, addXp, addCards, levelProgress, formatDuration } from '../logic/economy.js';
import { ensureDaily, track } from '../logic/missions.js';
import { refreshRaffle } from '../logic/raffle.js';
import { unlock, checkCollection, ACHIEVEMENTS } from '../logic/achievements.js';
import { hasUv, leagueFine, SMELL_LINES } from '../logic/eggs.js';
import { flairOf } from '../logic/flair.js';
import { $, $$, h, toast, openModal, closeModal, kinetic, tile } from './dom.js';
import { sfx, sound, unlockAudio } from './audio.js';
import { tilt, enableMotion, passiveMotion } from './tilt.js';
import { motion } from './spring.js';

const CRATE_NAMES = { cardboard: 'Orange Shoebox', acrylic: 'Acrylic Drop-Front', flight: 'Aluminium Flight Case', vault: 'Backdoor Vault' };

export class App {
  constructor({ catalog, silhouettes, archive }) {
    this.cat = indexCatalog(catalog);
    this.sil = silhouettes;
    this.archive = archive;
    this.store = makeStore(localStorage, this.cat);
    const { state, status } = this.store.load(Date.now());
    this.state = state;
    this.loadStatus = status;
    this.rng = makeRng(Date.now() ^ (Math.random() * 1e9));
    this.views = {};
    this.view = null;
    this.scene = null;
    this.sceneStack = [];
  }

  async init(views) {
    this.applySettings();
    this.stage = new Stage($('#stage'), { tier: this.state.settings.quality });
    this.assets = new AssetManager({ catalog: this.cat, silhouettes: this.sil, tier: this.stage.quality });
    this.stage.onQuality((q) => { this.assets.tier = q; });
    this.thumbs = new Thumbs(this.assets, this.stage.envMap);
    this.tick(true);
    for (const [name, View] of Object.entries(views)) this.views[name] = new View(this);
    this.bindChrome();
    passiveMotion();
    tilt.onShake = () => this.onShake();
    if (this.state.settings.tilt) document.addEventListener('pointerdown', () => enableMotion(), { once: true });
    this.go(location.hash.replace('#', '') || 'drops');
    setInterval(() => this.tick(), 1000);
    if (this.loadStatus === 'corrupt') toast('Your save could not be read, so a fresh vault was started. The old data was kept aside.');
    if (!this.state.tutorialDone) this.welcome();
    // warm the thumbnail cache for owned shoes in the background
    const owned = Object.keys(this.state.collection);
    setTimeout(() => owned.slice(0, 12).forEach((s) => this.thumbs.get(s, this.flairOf(s))), 1500);
  }

  /* ---------- state ---------- */
  save() {
    clearTimeout(this.saveT);
    this.saveT = setTimeout(() => this.store.save(this.state), 120);
  }

  flairOf(sku) { return flairOf(this.state, sku); }

  tick(force = false) {
    const now = Date.now();
    const before = this.state.charges;
    refreshCharges(this.state, this.cat, now);
    const newDay = ensureDaily(this.state, this.cat, now);
    refreshRaffle(this.state, now);
    if (before !== this.state.charges || newDay) this.save();
    this.renderHud();
    if (force || before !== this.state.charges || newDay) this.views.drops?.refresh?.();
    this.views[this.view]?.tick?.(now);
  }

  renderHud() {
    const s = this.state;
    const set = (id, v) => {
      const b = $(`#${id} b`);
      if (b.textContent !== String(v)) { b.textContent = v; $(`#${id}`).classList.remove('bump'); void $(`#${id}`).offsetWidth; $(`#${id}`).classList.add('bump'); }
    };
    set('hud-charges', s.charges);
    set('hud-tokens', s.tokens);
    set('hud-tickets', s.tickets);
    $('#level-num').textContent = `LV ${s.level}`;
    $('#level-bar').style.width = `${Math.round(levelProgress(s, this.cat) * 100)}%`;
  }

  ripStatus() {
    const s = this.state;
    const next = msToNextCharge(s, this.cat, Date.now());
    if (s.charges > 0) return `${s.charges} free rip${s.charges > 1 ? 's' : ''} ready${next ? ` · next in ${formatDuration(next)}` : ''}`;
    if (s.tokens > 0) return `Uses 1 Drop Token (${s.tokens} left) · free rip in ${formatDuration(next)}`;
    return `Next free rip in ${formatDuration(next)} · earn Drop Tokens from missions`;
  }

  xp(kind, mult = 1) {
    const crates = addXp(this.state, this.cat, this.cat.progression.xp[kind] * mult);
    for (const c of crates) toast(`Level ${this.state.level}! ${CRATE_NAMES[c]} added to your crates.`, { gold: true });
    this.renderHud();
  }

  event(name, n = 1) {
    const done = track(this.state, this.cat, name, n);
    for (const id of done) toast(`Mission complete: ${this.cat.missions.find((m) => m.id === id).text}. Claim it on Drops.`);
    if (done.length) this.views.drops?.refresh?.();
  }

  achieve(id) {
    if (unlock(this.state, id)) {
      const a = ACHIEVEMENTS.find((x) => x.id === id);
      toast(`Achievement · ${a.name}`, { gold: true });
      this.save();
    }
  }

  applySettings() {
    const st = this.state.settings;
    document.documentElement.dataset.theme = st.theme === 'offwhite' ? 'offwhite' : 'obsidian';
    $('meta[name="theme-color"]').content = st.theme === 'offwhite' ? '#f2efe7' : '#0b0b0d';
    const reduce = st.motion === 'reduce' || (st.motion === 'auto' && matchMedia('(prefers-reduced-motion: reduce)').matches);
    motion.reduced = reduce;
    document.documentElement.classList.toggle('reduce-motion', reduce);
    sound.on = st.sound;
  }

  /* ---------- navigation ---------- */
  bindChrome() {
    $$('#tabs button').forEach((b) => b.addEventListener('click', () => { sfx.tap(); this.go(b.dataset.view); }));
    $('#theme-btn').addEventListener('click', () => {
      this.state.settings.theme = this.state.settings.theme === 'offwhite' ? 'obsidian' : 'offwhite';
      this.applySettings();
      this.save();
    });
    $('#settings-btn').addEventListener('click', () => this.settings());
    $('#modal-close').addEventListener('click', closeModal);
    $('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal') closeModal(); });
    $('#scene-close').addEventListener('click', () => this.closeScene());
    addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (!$('#modal').hidden) closeModal();
      else if (this.scene) this.closeScene();
    });
    $('#uv-btn').addEventListener('click', () => {
      const on = $('#uv-btn').getAttribute('aria-pressed') !== 'true';
      $('#uv-btn').setAttribute('aria-pressed', String(on));
      this.scene?.setUv?.(on);
      if (on) { this.state.stats.uv++; this.achieve('uv'); }
    });
    document.addEventListener('pointerdown', unlockAudio, { once: true });
    addEventListener('hashchange', () => { const v = location.hash.replace('#', ''); if (this.views[v] && v !== this.view) this.go(v); });
    addEventListener('resize', () => this.moveInk());
  }

  go(name) {
    if (!this.views[name]) name = 'drops';
    if (this.scene) this.closeScene(true);
    for (const v of Object.keys(this.views)) $(`#view-${v}`).hidden = v !== name;
    $$('#tabs button').forEach((b) => (b.dataset.view === name ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
    const prev = this.view;
    this.view = name;
    if (location.hash !== `#${name}`) history.replaceState(null, '', `#${name}`);
    const head = $(`#view-${name} .kinetic`);
    if (head && prev !== name) kinetic(head, head.dataset.text ?? head.textContent);
    this.views[name].show?.();
    this.moveInk();
    this.syncStage();
    if (prev !== name) scrollTo(0, 0);
  }

  moveInk() {
    const b = $('#tabs button[aria-current="page"]');
    if (!b) return;
    const ink = $('#tab-ink');
    ink.style.width = `${b.offsetWidth}px`;
    ink.style.transition = motion.reduced ? 'none' : 'transform 0.45s cubic-bezier(.3,1.5,.5,1), width 0.3s';
    ink.style.transform = `translateX(${b.offsetLeft}px)`;
  }

  syncStage() {
    if (this.scene) { document.body.classList.add('stage-on'); return; }
    if (this.view === 'drops') {
      this.carousel ??= this.views.drops.makeCarousel();
      this.stage.use(this.carousel);
      document.body.classList.add('stage-on');
    } else {
      this.stage.use(null);
      document.body.classList.remove('stage-on');
    }
  }

  /* ---------- full-screen scenes ---------- */
  openScene(ctrl, { title = '', panel = null, uv = false } = {}) {
    if (this.scene && this.scene !== ctrl) this.scene.dispose?.();
    if (this.stage.ctrl === this.carousel) this.stage.ctrl = null;    // keep the carousel alive
    this.scene = ctrl;
    this.stage.use(ctrl);
    document.body.classList.add('scene-open', 'stage-on');
    $('#scene-ui').hidden = false;
    $('#scene-title').textContent = title;
    this.setPanel(panel);
    $('#uv-btn').hidden = !uv;
    $('#uv-btn').setAttribute('aria-pressed', 'false');
    $('#stamp').hidden = true;
    this.hint('');
    $('#scene-close').focus({ preventScroll: true });
  }

  setPanel(panel) {
    const p = $('#scene-panel');
    p.replaceChildren(...(panel ? [h('div', { class: 'inner' }, panel)] : []));
  }

  hint(text) { $('#scene-hint').textContent = text; }

  closeScene(silent = false) {
    if (!this.scene) return;
    const s = this.scene;
    this.scene = null;
    this.stage.ctrl = null;
    s.dispose?.();
    document.body.classList.remove('scene-open', 'sirens');
    $('#scene-ui').hidden = true;
    $('#uv-btn').hidden = true;
    if (!silent) { this.syncStage(); this.views[this.view]?.refresh?.(); }
    this.save();
  }

  async cardFor(sku) {
    const flair = this.flairOf(sku);
    const art = await this.thumbs.get(sku, flair);
    return makeCard(this.cat, this.cat.get(sku), art?.canvas, { flair, tier: this.stage.quality });
  }

  vibrate(p) { try { navigator.vibrate?.(p); } catch { /* not supported */ } }

  flash(times = 1) {
    if (motion.reduced) return;
    const f = $('#flash');
    for (let i = 0; i < times; i++) {
      setTimeout(() => {
        f.animate([{ opacity: 0.85 }, { opacity: 0 }], { duration: 260, easing: 'ease-out' });
      }, i * 220);
    }
  }

  revealHooks(cardsMeta) {
    return {
      hint: (t) => this.hint(t),
      vibrate: (p) => this.vibrate(p),
      godPack: () => this.godPack(),
      silica: () => {
        this.state.stats.silica++;
        toast('DO NOT EAT — Silica Gel. It was in the box. Nobody knows why it is always in the box.', { ms: 4500 });
        this.achieve('silica');
      },
      onReveal: (card, i) => {
        const s = this.cat.get(card.sku);
        const r = rarityRank(s.rarity);
        sfx.flip();
        $('#stamp').hidden = true;
        if (r >= 1) setTimeout(() => sfx.holoShimmer(Math.min(3, r)), 120);
        if (r >= 3) { this.flash(1); this.vibrate([20, 40, 20]); }
        const meta = cardsMeta[i];
        $('#scene-title').textContent = `${i + 1} / ${cardsMeta.length} · ${s.rarity === 'FNF' ? 'F&F' : s.rarity === 'T0' ? 'TIER ZERO' : s.rarity === 'GRAIL' ? '1-OF-1 GRAIL' : s.rarity}${meta.fresh ? ' · NEW' : ''}`;
        if (leagueFine(s)) {
          setTimeout(() => {
            $('#stamp').hidden = false;
            sfx.stamp();
            this.vibrate(60);
            this.state.stats.fines++;
            this.achieve('league-fine');
          }, 450);
        }
        this.hint(s.rarity === 'GRAIL' ? 'Hold the card to step inside · tap for next' : i + 1 < cardsMeta.length ? 'Tap for the next card' : 'Tap to see them all');
      },
      onHold: (sku) => this.grail(sku),
      onDone: () => this.summary(cardsMeta),
      onOpen: (sku) => this.viewCard(sku),
    };
  }

  async godPack() {
    this.state.stats.gods++;
    this.achieve('god-pack');
    document.body.classList.add('sirens');
    sfx.siren();
    this.hint('GOD PACK');
    for (let i = 0; i < 6; i++) setTimeout(() => { sfx.flashbulb(); this.flash(1); }, 300 + i * 330);
    await new Promise((r) => setTimeout(r, 2600));
    document.body.classList.remove('sirens');
  }

  summary(cardsMeta) {
    this.hint('Tap a card to look closer');
    $('#scene-title').textContent = 'Your pull';
    const row = h('div', { class: 'summary' }, cardsMeta.map((m) => tile(this, m.sku, { count: 0, extra: m.fresh ? h('span', { class: 'count' }, 'NEW') : null, onClick: () => this.viewCard(m.sku) })));
    const more = canRip(this.state) && this.lastPack != null
      ? h('button', { class: 'primary', type: 'button', onclick: () => { this.closeScene(); this.rip(this.lastPack); } }, 'Rip another')
      : null;
    this.setPanel([row, h('div', { class: 'row' }, h('button', { class: 'secondary', type: 'button', onclick: () => this.closeScene() }, 'Done'), more)]);
  }

  /** Spend a rip, roll the pack, store the cards, then play the rip scene. */
  rip(packIndex) {
    const def = this.cat.packs[packIndex];
    const spent = spendRip(this.state, this.cat, Date.now());
    if (!spent) { toast('No rips left. A free one comes back every 12 hours; missions give Drop Tokens.'); return; }
    unlockAudio();
    const bent = this.carousel?.packs[packIndex]?.bent ?? null;
    const res = openPack(this.cat, def.id, this.rng, { bentCorner: !!bent });
    const { fresh } = addCards(this.state, this.cat, res.cards);
    this.state.stats.rips++;
    this.lastPack = packIndex;
    this.afterPull(res.cards);
    this.xp('rip');
    this.event('rip');
    this.achieve('first-rip');
    if (this.state.stats.rips >= 10) this.achieve('ten-rips');
    this.save();
    this.carousel?.replace(packIndex);
    const seen = new Set();
    const meta = res.cards.map((sku) => { const f = fresh.includes(sku) && !seen.has(sku); seen.add(sku); return { sku, fresh: f }; });
    const cardsPromise = Promise.all(res.cards.map((sku) => this.cardFor(sku)));
    const ctrl = new RipScene({ cat: this.cat, packDef: def, bent, input: $('#stage'), cardsPromise, god: res.god, hooks: this.revealHooks(meta) });
    this.openScene(ctrl, { title: def.name });
    ctrl.hooks.hint('Swipe across the top seal to tear it open');
  }

  afterPull(skus) {
    if (skus.some((s) => atLeast(this.cat.get(s).rarity, 'QS'))) this.event('pullQS');
    for (const id of checkCollection(this.state, this.cat, Date.now())) this.achieve(id);
  }

  async openCrate(index) {
    const id = this.state.crates[index];
    if (!id) return;
    this.state.crates.splice(index, 1);
    const res = openCrate(this.cat, id, this.rng);
    const { fresh } = addCards(this.state, this.cat, res.cards);
    this.state.stats.crates++;
    this.afterPull(res.cards);
    this.xp('crate');
    this.achieve('first-crate');
    this.save();
    this.lastPack = null;
    const seen = new Set();
    const meta = res.cards.map((sku) => { const f = fresh.includes(sku) && !seen.has(sku); seen.add(sku); return { sku, fresh: f }; });
    const cardsPromise = Promise.all(res.cards.map((sku) => this.cardFor(sku)));
    const model = await this.assets.crate(id);
    const ctrl = new CrateScene({ cat: this.cat, crateId: id, model, input: $('#stage'), cardsPromise, silica: res.silica, hooks: this.revealHooks(meta) });
    this.openScene(ctrl, { title: CRATE_NAMES[id] });
    ctrl.hooks.hint({ cardboard: 'Tap to lift the lid', acrylic: 'Tap to drop the front panel', flight: 'Tap to dial the combination', vault: 'Tap to spin the wheel' }[id]);
  }

  cardPanel(sku) {
    const s = this.cat.get(sku);
    const brand = this.cat.brands[s.brand];
    const collab = s.collab ? this.cat.collabs[s.collab] : null;
    const entry = this.state.collection[sku];
    const stats = h('div', { class: 'stats' }, [['HYPE', 'hype'], ['HERITAGE', 'heritage'], ['COMFORT', 'comfort'], ['CRAFT', 'craft']].map(([l, k]) => h('div', {}, h('b', {}, s.stats[k]), h('small', {}, l))));
    const flairs = this.state.flairUnlocked.length
      ? h('div', { class: 'flairs', role: 'group', 'aria-label': 'Flair' }, this.state.flairUnlocked.map((fid) => {
        const def = this.cat.flair.find((f) => f.id === fid);
        const on = entry?.flair.includes(fid);
        return h('button', { type: 'button', 'aria-pressed': String(!!on), onclick: () => this.toggleFlair(sku, fid) }, def.name);
      }))
      : h('p', { class: 'muted small' }, 'Duplicates earn lace points for flair (Binder → Lace Swap).');
    return [
      h('h3', {}, `${s.name}`),
      h('p', { class: 'sub' }, `“${s.colourway}” · ${collab ? `${brand.name} × ${collab.name}` : brand.name} · ${s.year} · ${this.cat.designers[s.designer].name}`),
      stats,
      h('p', { class: 'small' }, `${s.synergy} · ${this.sil.types[s.silhouette].label} · ${s.retail ? `retail $${s.retail}` : 'never sold'} · ${s.sku}${entry ? ` · owned ×${entry.n}` : ''}`),
      h('p', {}, s.lore),
      flairs,
      h('div', { class: 'row' },
        h('button', { class: 'primary', type: 'button', onclick: () => this.inspect(sku) }, 'Inspect in 3D'),
        s.rarity === 'GRAIL' ? h('button', { class: 'secondary', type: 'button', onclick: () => this.grail(sku) }, 'Step inside') : null,
        entry ? h('button', { class: 'secondary', type: 'button', onclick: () => this.views.wall.placeFromCard(sku) }, 'Put on Wall') : null),
    ];
  }

  async toggleFlair(sku, fid) {
    const { toggleFlair } = await import('../logic/flair.js');
    const on = toggleFlair(this.state, sku, fid);
    if (on) { this.event('flair'); this.achieve('flair'); }
    this.thumbs.forget(sku);
    this.save();
    if (this.scene instanceof CardView) this.viewCard(sku);
    else if (this.scene instanceof Inspector) this.inspect(sku, false);
  }

  async viewCard(sku) {
    const s = this.cat.get(sku);
    const card = await this.cardFor(sku);
    const ctrl = new CardView({
      card, sneaker: s, input: $('#stage'),
      onFlip: () => this.inspect(sku),
      onHold: () => this.grail(sku),
    });
    this.openScene(ctrl, { title: s.name, panel: this.cardPanel(sku), uv: hasUv(s) });
    this.hint(s.rarity === 'GRAIL' ? 'Tap to flip · hold to step inside' : 'Tilt it · tap to flip into 3D');
  }

  async inspect(sku, intro = true) {
    const s = this.cat.get(sku);
    const shoe = await this.assets.shoe(sku, { flair: this.flairOf(sku) });
    const ctrl = new Inspector({ shoe, sneaker: s, input: $('#stage'), intro, onSmell: () => this.smell() });
    this.openScene(ctrl, { title: `${s.name} “${s.colourway}”`, panel: this.cardPanel(sku).slice(0, 4) });
    this.hint('Drag to turn · pinch or scroll to zoom');
    this.state.stats.inspects++;
    this.event('inspect');
    this.save();
  }

  async grail(sku) {
    const s = this.cat.get(sku);
    const shoe = await this.assets.shoe(sku, { flair: this.flairOf(sku) });
    const ctrl = new Diorama({
      kind: s.diorama, shoe, input: $('#stage'),
      onDone: () => {
        this.hint('');
        this.setPanel([h('h3', {}, `${s.name} “${s.colourway}”`), h('p', {}, s.lore), h('button', { class: 'primary', type: 'button', onclick: () => this.inspect(sku) }, 'Inspect in 3D')]);
      },
    });
    this.openScene(ctrl, { title: '1-of-1' });
    this.hint('Tap to skip');
    sfx.whoosh();
  }

  smell() {
    const line = SMELL_LINES[Math.floor(Math.random() * SMELL_LINES.length)];
    toast(line, { gold: true, ms: 4200 });
    this.state.stats.smells++;
    this.achieve('smell');
  }

  onShake() {
    if (this.scene instanceof Inspector) { sfx.sniff(); this.smell(); }
  }

  /* ---------- sheets ---------- */
  welcome() {
    openModal('Welcome to the Vault', [
      h('p', {}, 'Collect invented sneakers on cards, from 80s court shoes to one-of-one grails.'),
      h('ul', {},
        h('li', {}, 'Two free rips; each one comes back after 12 hours. Missions pay Drop Tokens for extra rips.'),
        h('li', {}, 'Tap a pack, then swipe across the top seal to tear the foil.'),
        h('li', {}, 'Tap any card to tilt it and flip it into a 3D turntable.'),
        h('li', {}, 'Raffle other collectors’ packs, build your Wall, and battle a rival each weekday.')),
      h('p', { class: 'muted small' }, 'No money, no ads, nothing to buy. Every brand, designer and shoe here is made up; the real history is in the Archive.'),
      h('button', { class: 'primary', type: 'button', onclick: closeModal }, 'Let’s rip'),
    ], { onClose: () => { this.state.tutorialDone = true; this.save(); } });
  }

  settings() {
    const st = this.state.settings;
    const sel = (label, key, opts, apply) => h('label', { class: 'opt' }, label, h('select', {
      onchange: (e) => { st[key] = e.target.value; apply?.(e.target.value); this.applySettings(); this.save(); },
    }, opts.map(([v, t]) => { const o = h('option', { value: v }, t); if (String(st[key]) === v) o.selected = true; return o; })));
    const motionBtn = h('button', { class: 'secondary', type: 'button', onclick: async () => {
      const ok = await enableMotion();
      st.tilt = ok;
      this.save();
      motionBtn.textContent = ok ? 'Motion sensors on' : 'Not available (pointer tilt stays on)';
    } }, tilt.gyro ? 'Motion sensors on' : 'Use motion sensors for tilt');
    const ach = ACHIEVEMENTS.map((a) => {
      const got = this.state.achievements[a.id];
      return h('div', { class: `ach${got ? '' : ' locked'}` }, h('b', {}, got || !a.secret ? a.name : '???'), h('span', {}, got ? '✓' : ''), h('small', { class: 'muted' }, got || !a.secret ? a.about : 'A secret.'));
    });
    openModal('Settings', [
      sel('Theme', 'theme', [['obsidian', 'Obsidian (dark)'], ['offwhite', 'Off-white (light)']]),
      sel('Sound', 'sound', [['true', 'On'], ['false', 'Off']], (v) => { st.sound = v === 'true'; }),
      sel('Motion', 'motion', [['auto', 'Follow the system'], ['reduce', 'Reduced'], ['full', 'Full']]),
      sel('3D quality', 'quality', [['auto', 'Auto (adapts to frame rate)'], ['low', 'Low'], ['med', 'Medium'], ['high', 'High']], (v) => this.stage.setTier(v)),
      h('div', { class: 'opt' }, 'Card tilt', motionBtn),
      h('p', { class: 'muted small' }, `Renderer: ${this.stage.quality.name} tier · ~${Math.round(this.stage.fps)} fps · models: ${Object.keys(this.assets.manifest.shoes ?? {}).length} Blender shoes, the rest procedural.`),
      h('h3', {}, 'Achievements'),
      ...ach,
      h('h3', {}, 'About'),
      h('p', { class: 'small' }, 'SOLE // VAULT is an original game. All sneakers, brands, collaborators, designers and leagues in it are invented. The Archive tells the real history in text only. No purchases, no ads, no tracking; your vault stays on this device.'),
      h('button', { class: 'secondary', type: 'button', onclick: () => {
        if (confirm('Erase your whole vault on this device? This cannot be undone.')) { this.store.reset(); location.reload(); }
      } }, 'Reset progress'),
    ]);
  }
}
