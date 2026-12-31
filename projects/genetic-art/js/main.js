/* Genetic Art — bootstrap, state, evolution orchestration, stage/UI/audio wiring */
import {
  MAX_LINEAGE, TURNTABLE_PATH, STATE_ART, TYPE_IDS, TRAIT_KEYS, DEFAULT_SETTINGS
} from './config.js';
import { detect, initLang, getLang, t } from './i18n.js';
import {
  randomGenome, crossover, mutate, decodeGenome, featuresOf, fitnessOf, updateTasteWeights,
  nameOf, domHueOf, encodeGenome, tryDecodeGenome, parseGenomeFile, genomeFileObject,
  strokesToGenome, mutatedSegsOf
} from './genome.js';
import {
  loadSave, saveProfile, capLineage, sanitizeSettings
} from './storage.js';
import { createAudio } from './audio.js';
import { createStage } from './stage.js';
import { initTurntable } from './turntable.js';
import * as glass from './glass.js';
import { svgFromGenome, downloadDataUrl, downloadBlob } from './export.js';
import {
  initUI, toast, renderHero, showHero, renderTop, renderDock, renderDetails, setModeUI,
  openHelp, openDraw, confirmReset, dialogOpen, showSpec,
  renderOffline, showWebglFallback, refreshStatic, esc
} from './ui.js';
import { clamp } from './rng.js';

const $ = (id) => document.getElementById(id);

const state = {
  individuals: [],
  nextId: 1,
  gen: 0,
  taste: [1, 1, 1, 1, 1, 1],
  favs: [],
  diorama: [],
  settings: { ...DEFAULT_SETTINGS },
  currentGen: [],
  dock: [],
  selectedId: null,
  mode: 'evo',
  compareChildId: null,
  autopilot: false,
  heroOpen: true,
  freshWorld: false
};

let audio = null;
let stage = null;
let turntable = null;
let saveTimer = 0;
let autoTimer = 0;
let nextAutoAt = 0;
let ambientTimer = 0;
let hoverRaf = 0;

/* ------------------------------------------------------------------ profile */

function find(id) {
  return state.individuals.find((i) => i.id === id) || null;
}

function deriveCurrentGen() {
  const maxGen = Math.max(0, ...state.individuals.map((i) => i.gen));
  let list = state.individuals.filter((i) => i.gen === maxGen).sort((a, b) => a.id - b.id);
  if (!list.length) list = state.individuals.slice().sort((a, b) => a.id - b.id).slice(-state.settings.pop);
  state.currentGen = list.slice(0, state.settings.pop).map((i) => i.id);
}

function loadProfile() {
  const { data } = loadSave();
  state.individuals = data.lineage.individuals;
  state.nextId = data.lineage.nextId;
  state.gen = data.lineage.gen;
  state.taste = data.taste;
  state.favs = data.favs;
  state.diorama = data.diorama;
  state.settings = sanitizeSettings(data.settings);
  if (state.individuals.length) deriveCurrentGen();
  // Recompute fitness for the loaded taste so bars match the current profile.
  for (const ind of state.individuals) {
    ind.fe = featuresOf(ind.g);
    ind.f = fitnessOf(ind.fe, state.taste);
  }
}

function snapshot() {
  return {
    v: 2,
    lineage: { individuals: state.individuals, nextId: state.nextId, gen: state.gen },
    taste: state.taste,
    favs: state.favs,
    diorama: state.diorama,
    settings: state.settings
  };
}

function saveNow() {
  if (saveTimer) { clearTimeout(saveTimer); saveTimer = 0; }
  const ok = saveProfile(snapshot());
  if (!ok) toast(t('storageFull'), 'warn');
  return ok;
}

function scheduleSave() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => { saveTimer = 0; if (!saveProfile(snapshot())) toast(t('storageFull'), 'warn'); }, 350);
}

function trimLineage() {
  if (state.individuals.length <= MAX_LINEAGE) return;
  state.individuals = capLineage(state.individuals, state.favs, state.diorama, MAX_LINEAGE);
  const kept = new Set(state.individuals.map((i) => i.id));
  state.favs = state.favs.filter((id) => kept.has(id));
  state.diorama = state.diorama.filter((id) => kept.has(id));
}

/* ------------------------------------------------------------------ genome pipeline */

function makeIndividual(genome, parents, gen, opts = {}) {
  const fe = featuresOf(genome);
  const f = fitnessOf(fe, state.taste);
  const ind = {
    id: state.nextId++, g: Array.from(genome), p: parents.slice(), n: nameOf(genome),
    gen, f, fe, domHue: domHueOf(genome)
  };
  if (opts.fx) ind.fx = { mutated: opts.fx.mutated || [] };
  state.individuals.push(ind);
  return ind;
}

function topN(n) {
  return state.currentGen.map(find).filter(Boolean).sort((a, b) => b.f - a.f).slice(0, n);
}

function makeChild(p1, p2) {
  const cross = crossover(p1.g, p2.g, Math.random);
  const m = mutate(cross, state.settings.mutRate, Math.random);
  return makeIndividual(m.g, [p1.id, p2.id], state.gen, { fx: { mutated: m.mutated } });
}

function seedGeneration(genomes, bump) {
  const pop = state.settings.pop;
  const gs = genomes && genomes.length ? genomes.slice(0, pop) : [];
  while (gs.length < pop) gs.push(randomGenome());
  if (bump) state.gen++;
  const fresh = gs.map((g) => makeIndividual(g, [], state.gen));
  state.currentGen = fresh.map((k) => k.id);
  state.dock = [];
  state.selectedId = null;
  state.compareChildId = null;
  trimLineage();
  saveNow();
  if (state.mode === 'evo') renderCurrentMode();
  else setMode('evo');
  refreshUI();
}

function autoSelect() {
  state.dock = topN(2).map((i) => i.id);
}

function evolve() {
  if (state.heroOpen) return;
  if (state.dock.length < 1) { toast(t('selectParentHint'), 'warn'); return; }
  const parents = state.dock.map(find).filter(Boolean);
  if (!parents.length) return;
  const pop = state.settings.pop;
  const elite = topN(2);
  const kids = [];
  let guard = 0;
  state.gen++;
  while (kids.length < pop - 3 && guard++ < 80) {
    const p1 = parents[Math.floor(Math.random() * parents.length)];
    const candidates = parents.length > 1 ? parents : (topN(3).length ? topN(3) : parents);
    const p2 = candidates[Math.floor(Math.random() * candidates.length)] || p1;
    kids.push(makeChild(p1, p2));
  }
  for (const e of elite) kids.push(makeIndividual(e.g, [e.id], state.gen));
  kids.push(makeIndividual(randomGenome(), [], state.gen));
  state.currentGen = kids.map((k) => k.id);
  state.dock = [];
  state.selectedId = null;
  state.compareChildId = null;
  trimLineage();
  saveNow();
  audio?.evolve();
  if (state.mode === 'evo') renderCurrentMode();
  else setMode('evo');
  toast(t('evolved', { g: state.gen, n: kids.length }), 'ok');
  refreshUI();
}

/* ------------------------------------------------------------------ selection & actions */

function handleCreatureClick(id) {
  if (state.heroOpen) return;
  const ind = find(id);
  if (!ind) return;
  state.selectedId = id;
  if (state.mode === 'evo') {
    if (!state.dock.includes(id)) {
      if (state.dock.length >= 2) state.dock.shift();
      state.dock.push(id);
    }
    audio?.select(ind);
  } else if (state.mode === 'detail') {
    audio?.select(ind);
  }
  refreshUI();
}

function handleTreeSelect(id) {
  const ind = find(id);
  if (!ind) return;
  state.selectedId = id;
  stage?.expandTree(ind);
  audio?.select(ind);
  refreshUI();
}

function removeParent(id) {
  state.dock = state.dock.filter((x) => x !== id);
  refreshUI();
}

function selectParent(id) {
  if (!find(id)) return;
  if (state.dock.includes(id)) {
    state.dock = state.dock.filter((x) => x !== id);
  } else {
    if (state.dock.length >= 2) state.dock.shift();
    state.dock.push(id);
  }
  refreshUI();
}

function updateTaste(ind, dir) {
  if (!ind) return;
  state.taste = updateTasteWeights(state.taste, ind.fe, ind.f, dir);
  for (const id of state.currentGen) {
    const k = find(id);
    if (k) { k.fe = featuresOf(k.g); k.f = fitnessOf(k.fe, state.taste); }
  }
  scheduleSave();
}

function toggleFavorite(id) {
  const ind = find(id);
  if (!ind) return;
  const i = state.favs.indexOf(id);
  if (i >= 0) {
    state.favs.splice(i, 1);
    toast(t('favRemoved'));
    audio?.nope();
  } else {
    state.favs.push(id);
    toast(t('favSaved'), 'ok');
    audio?.like();
    updateTaste(ind, +1);
  }
  saveNow();
  if (state.mode === 'evo' || state.mode === 'compare') renderCurrentMode();
  refreshUI();
}

function dislike(id) {
  const ind = find(id);
  if (!ind) return;
  updateTaste(ind, -1);
  toast(t('disliked'));
  audio?.nope();
  saveNow();
  if (state.mode === 'evo' || state.mode === 'compare') renderCurrentMode();
  refreshUI();
}

function toggleDiorama(id) {
  if (!find(id)) return;
  const i = state.diorama.indexOf(id);
  if (i >= 0) {
    state.diorama.splice(i, 1);
    toast(t('dioramaRemoved'));
  } else {
    state.diorama.push(id);
    toast(t('dioramaAdded'), 'ok');
  }
  scheduleSave();
  if (state.mode === 'diorama') renderCurrentMode();
  refreshUI();
}

function deselect() {
  if (state.mode === 'detail' || state.mode === 'compare') {
    state.selectedId = null;
    setMode('evo');
    return;
  }
  state.selectedId = null;
  refreshUI();
}

function handleDetailAction(act, id) {
  const ind = find(id);
  if (!ind) return;
  switch (act) {
    case 'fav': toggleFavorite(id); break;
    case 'dislike': dislike(id); break;
    case 'parent': selectParent(id); break;
    case 'png': exportPNG(id); break;
    case 'svg': exportSVG(id); break;
    case 'link': copyLink(id); break;
    case 'file': exportGenomeFile(id); break;
    case 'import': $('genomeFile')?.click(); break;
    case 'compare':
      if (ind.p.some((pid) => find(pid))) setMode('compare', { childId: id });
      else toast(t('compareNeedsParents'), 'warn');
      break;
    case 'back': setMode('evo'); break;
    case 'diorama': toggleDiorama(id); break;
    case 'see': state.selectedId = id; setMode('detail', { id }); break;
    default: break;
  }
}

/* ------------------------------------------------------------------ modes */

function setMode(mode, opts = {}) {
  if (state.heroOpen) return;
  if (mode === 'compare') {
    const ind = find(opts.childId || state.selectedId);
    if (!ind || !ind.p.some((pid) => find(pid))) { toast(t('compareNeedsParents'), 'warn'); return; }
    state.compareChildId = ind.id;
    state.selectedId = ind.id;
  } else if (mode === 'detail') {
    const ind = find(opts.id || state.selectedId) || find(state.currentGen[0]);
    if (!ind) return;
    state.selectedId = ind.id;
  } else if (!['evo', 'tree', 'diorama'].includes(mode)) {
    return;
  }
  state.mode = mode;
  renderCurrentMode();
}

function renderCurrentMode() {
  if (!stage) { uiModeOnly(); return; }
  const inds = state.currentGen.map(find).filter(Boolean);
  if (state.mode === 'evo') {
    stage.showEvolution(inds);
    for (const i of inds) i.fx = null;
    setModeUI('evo');
  } else if (state.mode === 'tree') {
    stage.showTree(state.individuals, state.selectedId);
    const sel = find(state.selectedId);
    if (sel) stage.expandTree(sel);
    setModeUI('tree');
  } else if (state.mode === 'diorama') {
    stage.showDiorama(state.diorama.map(find).filter(Boolean));
    setModeUI('diorama');
  } else if (state.mode === 'detail') {
    const ind = find(state.selectedId) || inds[0];
    if (ind) {
      state.selectedId = ind.id;
      stage.showDetail(ind);
      setModeUI('detail');
    } else {
      state.mode = 'evo';
      stage.showEvolution(inds);
      setModeUI('evo');
    }
  } else if (state.mode === 'compare') {
    const ind = find(state.compareChildId) || find(state.selectedId);
    const parents = ind ? ind.p.map(find).filter(Boolean) : [];
    if (ind && parents.length) {
      state.selectedId = ind.id;
      stage.showCompare(ind, parents, {
        parent1: t('parent1'), parent2: t('parent2'), parent1Single: t('parent1Single'),
        child: t('child'), childSeed: t('childSeed')
      });
      setModeUI('compare');
      showSpec(ind, parents.map((p) => p.g));
    } else {
      state.mode = 'evo';
      stage.showEvolution(inds);
      setModeUI('evo');
    }
  }
  refreshUI();
}

function uiModeOnly() {
  setModeUI(state.mode);
  if (state.mode === 'compare') {
    const ind = find(state.compareChildId);
    const parents = ind ? ind.p.map(find).filter(Boolean) : [];
    if (ind) showSpec(ind, parents.map((p) => p.g));
  }
  refreshUI();
}

/* ------------------------------------------------------------------ exports & sharing */

function safeName(ind) {
  return String(ind.n || 'creature').replace(/\s+/g, '_');
}

function exportPNG(id) {
  const ind = find(id);
  if (!ind) { toast(t('noSelection'), 'warn'); return; }
  if (!stage) { toast(t('webglUnavailable'), 'warn'); return; }
  const url = stage.exportPNG(ind);
  if (!url) { toast(t('noSelection'), 'warn'); return; }
  downloadDataUrl(url, safeName(ind) + '.png');
  toast(t('pngExported'), 'ok');
}

function exportSVG(id) {
  const ind = find(id);
  if (!ind) { toast(t('noSelection'), 'warn'); return; }
  const svg = svgFromGenome(ind.g, { name: ind.n, gen: ind.gen, fit: ind.f });
  downloadDataUrl('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg), safeName(ind) + '.svg');
  toast(t('svgExported'), 'ok');
}

function exportGenomeFile(id) {
  const ind = find(id);
  if (!ind) { toast(t('noSelection'), 'warn'); return; }
  const blob = new Blob([JSON.stringify(genomeFileObject(ind), null, 2)], { type: 'application/json' });
  downloadBlob(blob, safeName(ind) + '.ga.json');
  toast(t('genomeExported'), 'ok');
}

function fallbackCopy(text) {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;top:-1000px;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch (e) {
    return false;
  }
}

async function copyLink(id) {
  const ind = find(id);
  if (!ind) { toast(t('noSelection'), 'warn'); return; }
  const url = location.origin + location.pathname + '#' + encodeGenome(ind.g);
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url);
      toast(t('linkCopied'), 'ok');
      return;
    }
  } catch (e) { /* fall through */ }
  const ok = fallbackCopy(url);
  toast(ok ? t('linkCopied') : t('copyFail'), ok ? 'ok' : 'warn');
}

function importGenome(genome, source = 'file') {
  const ind = makeIndividual(genome, [], state.gen);
  state.currentGen.unshift(ind.id);
  state.selectedId = ind.id;
  if (!state.favs.includes(ind.id)) state.favs.push(ind.id);
  trimLineage();
  saveNow();
  audio?.birth(ind);
  state.mode = 'detail';
  renderCurrentMode();
  toast(t(source === 'link' ? 'importedLink' : 'importedFile', { name: ind.n }), 'ok');
}

function importFile(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(String(reader.result));
      const g = parseGenomeFile(data);
      if (!g) throw new Error('invalid');
      if (state.heroOpen) start();
      importGenome(g, 'file');
    } catch (e) {
      toast(t('invalidFile'), 'warn');
    }
  };
  reader.onerror = () => toast(t('readError'), 'warn');
  reader.readAsText(file);
}

/* ------------------------------------------------------------------ settings */

function setSetting(key, value) {
  const next = { ...state.settings, [key]: value };
  state.settings = sanitizeSettings(next);
  if (key === 'speed' && state.autopilot) nextAutoAt = Date.now() + state.settings.speed;
  scheduleSave();
  refreshUI();
}

function toggleSound() {
  state.settings.sound = !state.settings.sound;
  audio?.setEnabled(state.settings.sound);
  if (state.settings.sound) audio?.unlock();
  scheduleSave();
  refreshUI();
}

function toggleAutopilot() {
  state.autopilot = !state.autopilot;
  nextAutoAt = Date.now() + state.settings.speed;
  if (state.autopilot) toast(t('autopilotOn'), 'ok');
  refreshUI();
}

function resetWorld() {
  confirmReset().then((ok) => {
    if (!ok) return;
    try { localStorage.removeItem('pf.genetic.save.v2'); } catch (e) { /* ignore */ }
    state.individuals = [];
    state.nextId = 1;
    state.gen = 0;
    state.dock = [];
    state.selectedId = null;
    state.compareChildId = null;
    state.autopilot = false;
    state.taste = [1, 1, 1, 1, 1, 1];
    state.favs = [];
    state.diorama = [];
    state.settings = { ...DEFAULT_SETTINGS, sound: state.settings.sound };
    state.freshWorld = true;
    audio?.setEnabled(state.settings.sound);
    if (location.hash) {
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* ignore */ }
    }
    seedGeneration(null, false);
    setMode('evo');
    toast(t('resetDone'), 'ok');
  });
}

/* ------------------------------------------------------------------ UI refresh */

function refreshUI() {
  const dockInds = state.dock.map(find).filter(Boolean);
  const hasSave = !state.freshWorld && state.individuals.length > 0;
  renderTop({ gen: state.gen, count: state.currentGen.length, favs: state.favs.length, autopilot: state.autopilot, sound: state.settings.sound, mode: state.mode });
  renderDock({ dock: dockInds, gen: state.gen, settings: state.settings });
  renderDetails(find(state.selectedId), { favs: state.favs, dock: state.dock, diorama: state.diorama, mode: state.mode });
  renderHero({ hasSave, gen: state.gen, count: state.currentGen.length });
}

function refreshAllAfterLang() {
  refreshStatic();
  refreshUI();
  if (state.mode === 'compare' || state.mode === 'detail' || state.mode === 'tree') renderCurrentMode();
  else refreshUI();
}

/* ------------------------------------------------------------------ stage wiring */

function handleHover(payload) {
  const tip = $('tip');
  if (!tip) return;
  if (!payload || !payload.ray) { tip.style.display = 'none'; return; }
  const hits = payload.ray();
  let cid = null;
  for (const h of hits) {
    let x = h.object;
    while (x) {
      if (x.userData && x.userData.cid !== undefined) { cid = x.userData.cid; break; }
      x = x.parent;
    }
    if (cid !== null) break;
  }
  const ind = cid !== null ? find(cid) : null;
  if (!ind) { tip.style.display = 'none'; return; }
  tip.innerHTML = `<b>${esc(ind.n)}</b> · Gen ${ind.gen} · Fit ${ind.f.toFixed(2)}`;
  tip.style.display = 'block';
  tip.style.left = Math.min(window.innerWidth - 220, payload.x + 14) + 'px';
  tip.style.top = Math.min(window.innerHeight - 60, payload.y + 14) + 'px';
  void hoverRaf;
}

function initStage() {
  let reduced = false;
  try { reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* ignore */ }
  stage = createStage({
    mount: $('stage'),
    reducedMotion: reduced,
    callbacks: {
      onCreatureClick: handleCreatureClick,
      onTreeSelect: handleTreeSelect,
      onHover: handleHover
    }
  });
  if (!stage) showWebglFallback();
  try {
    window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', (e) => stage?.setReducedMotion(e.matches));
  } catch (e) { /* older browsers */ }
}

function onDialogChange(open) {
  stage?.setPaused(!!open || state.heroOpen);
}

/* ------------------------------------------------------------------ hero & start */

function start() {
  if (!state.heroOpen) return;
  state.heroOpen = false;
  state.freshWorld = false;
  showHero(false);
  audio?.unlock();
  if (!state.dock.length && state.mode === 'evo') autoSelect();
  stage?.setPaused(false);
  stage?.resize();
  renderCurrentMode();
  refreshUI();
}

function onHome() {
  state.heroOpen = true;
  showHero(true);
  renderHero({ hasSave: !state.freshWorld && state.individuals.length > 0, gen: state.gen, count: state.currentGen.length });
  stage?.setPaused(true);
}

/* ------------------------------------------------------------------ timers */

function startTimers() {
  autoTimer = setInterval(() => {
    if (!state.autopilot) return;
    if (state.heroOpen || state.mode !== 'evo' || dialogOpen() || document.hidden) return;
    if (Date.now() < nextAutoAt) return;
    nextAutoAt = Date.now() + state.settings.speed;
    autoSelect();
    evolve();
  }, 250);

  ambientTimer = setInterval(() => {
    if (state.mode !== 'diorama' || !state.settings.sound || !state.diorama.length) return;
    const hues = state.diorama.map((id) => find(id)?.domHue ?? 160);
    audio?.ambientTick(hues[Math.floor(Math.random() * hues.length)]);
  }, 1500);

  window.addEventListener('offline', () => renderOffline(true));
  window.addEventListener('online', () => renderOffline(false));
  window.addEventListener('pagehide', () => { if (saveTimer) saveNow(); });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && state.heroOpen) return;
  });
}

/* ------------------------------------------------------------------ boot */

function boot() {
  initLang(detect());
  loadProfile();
  audio = createAudio();
  audio.setEnabled(state.settings.sound);

  initUI({
    onStart: start,
    onHome,
    setMode,
    toggleSound,
    toggleAutopilot,
    resetWorld,
    evolve,
    seeds: () => { seedGeneration(null, true); toast(t('seedsToast'), 'ok'); },
    onDraw: (strokes) => {
      const g = strokesToGenome(strokes, 520, 360, Math.random);
      seedGeneration([g], true);
      toast(t('drawConverted'), 'ok');
    },
    setSetting,
    removeParent,
    deselect,
    onDetailAction: handleDetailAction,
    hasIndividual: (id) => !!find(id),
    onDialogChange,
    importFile,
    shortcutMode: (n) => {
      const modes = ['evo', 'tree', 'diorama', 'compare', 'detail'];
      let mode = modes[n - 1] || 'evo';
      if (mode === 'compare' && !find(state.selectedId)) {
        const child = state.individuals.slice().reverse().find((i) => i.p.some((pid) => find(pid)));
        if (child) state.selectedId = child.id;
      }
      setMode(mode);
    }
  });

  initTurntable($('helixStage'));
  renderOffline(navigator.onLine === false);

  if (!state.individuals.length) {
    state.freshWorld = true;
    seedGeneration(null, false);
  }

  initStage();
  if (stage) stage.setPaused(true);

  // Deep link: #<base64url genome>
  const hash = location.hash && location.hash.length > 1 ? location.hash.slice(1) : '';
  const linked = hash ? tryDecodeGenome(hash) : null;
  if (linked) {
    state.heroOpen = false;
    showHero(false);
    stage?.setPaused(false);
    importGenome(linked, 'link');
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* ignore */ }
  } else {
    state.heroOpen = true;
    showHero(true);
    renderHero({ hasSave: !state.freshWorld && state.individuals.length > 0, gen: state.gen, count: state.currentGen.length });
    renderCurrentMode();
  }

  startTimers();
  window.addEventListener('genetic:langchange', refreshAllAfterLang);
  window.addEventListener('popstate', () => { /* URL state is hash-based */ });
  requestAnimationFrame(() => glass.enhance(document));
}

boot();

/* ------------------------------------------------------------------ debug / test hook */

window.__genetic = {
  get state() { return state; },
  snapshot() {
    return {
      gen: state.gen, nextId: state.nextId, lineage: state.individuals.length,
      currentGen: state.currentGen.slice(), dock: state.dock.slice(), selectedId: state.selectedId,
      mode: state.mode, autopilot: state.autopilot, heroOpen: state.heroOpen,
      favs: state.favs.slice(), diorama: state.diorama.slice(), taste: state.taste.slice(),
      settings: { ...state.settings }, count: state.currentGen.length
    };
  },
  find,
  start,
  evolve,
  seeds: () => { seedGeneration(null, true); },
  setMode,
  select: handleCreatureClick,
  selectParent,
  handleTreeSelect,
  deselect,
  toggleSound,
  setSetting,
  toggleAutopilot,
  toggleFavorite,
  selectAllTop: () => { autoSelect(); refreshUI(); },
  exportSVGString(id) { const ind = find(id); return ind ? svgFromGenome(ind.g, { name: ind.n, gen: ind.gen, fit: ind.f }) : null; },
  encode(id) { const ind = find(id); return ind ? encodeGenome(ind.g) : null; },
  decode(str) { return tryDecodeGenome(str); },
  importData(data) { const g = parseGenomeFile(data); if (!g) return null; importGenome(g, 'file'); return state.selectedId; },
  stageInfo() { return stage ? stage.info : null; },
  stateArt: STATE_ART,
  turntablePath: TURNTABLE_PATH,
  typeIds: TYPE_IDS,
  traitKeys: TRAIT_KEYS,
  openHelp,
  openDraw,
  resetWorld
};
