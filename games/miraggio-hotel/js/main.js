/* Miraggio Hotel 0.2 — avvio, ciclo, attori, input. La simulazione è in js/sim (senza DOM), il disegno in js/render. */
import { Game, REST_FROM } from './sim/game.js';
import { loadGame, saveGame } from './sim/save.js';
import { dayKey } from './sim/state.js';
import { findPath } from './sim/path.js';
import { beatFor } from './sim/story.js';
import { ROOMS, PROPS, footprint, blockedTiles, isSwim } from './content/rooms.js';
import { GUESTS, PHASES } from './content/guests.js';
import { WISHES } from './content/wishes.js';
import { CharArt } from './render/chars.js';
import { View } from './render/view.js';
import { toScreen, rectOfProp } from './render/iso.js';
import { UI, $ } from './ui/ui.js';
import { Panels } from './ui/panels.js';
import { Games } from './ui/games.js';
import { Audio } from './ui/audio.js';

const params = new URLSearchParams(location.search);
const DEV = params.has('dev');
let dayOffset = Number(params.get('day') || 0);
const today = () => dayKey(new Date(Date.now() + dayOffset * 86400000));
const PHASE_SECONDS = 300;
const EMOTE_ANIM = { wave: 'wave', dance: 'dance', clap: 'clap', laugh: 'laugh', heart: 'heart', jump: 'jump', sad: 'sad' };

const store = (() => { try { localStorage.setItem('miraggio_probe', '1'); localStorage.removeItem('miraggio_probe'); return localStorage; } catch (e) { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; } })();
const loaded = loadGame(store);
const G = new Game(loaded.state, { today });
const S = G.state;
const audio = new Audio(S.settings);
const chars = new CharArt();
const view = new View($('#view'), chars);
const ui = new UI(G, {
  sfx: (n) => audio.sfx(n),
  voice: (who) => audio.voice(who && GUESTS[who] ? GUESTS[who].voice : who === 'player' ? 'player' : null),
  onDialogEnd: () => { save(); queueMicrotask(drain); },
  playerName: () => S.nick || 'Tu'
});

/* ---------------- attori ---------------- */
const player = { id: 'player', c: 3.5, r: 5.5, look: S.look, anim: 'idle', view: 'f', mirror: false, path: [], speed: 3.6, phase: 0 };
const guests = new Map();
let busy = false;           // dialogo, pannello o minigioco aperto
let pendingArrive = null;

function actAnim(act) { return { idle: 'idle', sit: 'sit', talk: 'talk', dance: 'dance', serve: 'serve', swim: 'swim', sleep: 'sleep' }[act] || 'idle'; }
let friendVisit = null;      // { name, items } quando visiti la camera di un amico (solo da guardare)
function roomProps() {
  if (S.room === 'camera' && friendVisit) return friendVisit.items.map((p, i) => ({ ...p, i, friend: true }));
  if (S.room === 'camera') return S.camera.map((p, i) => ({ ...p, i }));
  return ROOMS[S.room].props.map((p, i) => ({ ...p, i }));
}
function blockedSet() { return blockedTiles(ROOMS[S.room], roomProps()); }
function inWater(c, r) { return isSwim(ROOMS[S.room], c, r); }
function tileOf(a) { return [Math.floor(a.c), Math.floor(a.r)]; }
function walkTo(a, c, r, opts = {}) {
  const R = ROOMS[S.room];
  const blocked = blockedSet();
  const from = tileOf(a);
  const path = findPath(R.size[0], R.size[1], blocked, from, [c, r], opts.canEnd || (() => true));
  if (!path) return false;
  a.path = path;
  // tratti lunghi: si va di corsa
  a.pace = a.gull ? 1 : path.length > 6 ? 1.55 : 1;
  a.sitOn = null; a.lift = 0;
  return true;
}
function faceTo(a, c, r) {
  const [dx, dy] = toScreen(c - a.c, r - a.r);
  a.view = dy >= 0 ? 'f' : 'b';
  a.mirror = dx < 0;
}
function stepActor(a, dt) {
  if (!a.path || !a.path.length) return false;
  const [tc, tr] = a.path[0];
  const x = tc + 0.5, y = tr + 0.5;
  const dx = x - a.c, dy = y - a.r;
  const d = Math.hypot(dx, dy);
  const sp = (a.speed || 2.4) * (a.pace || 1) * (a.swim ? 0.75 : 1) * dt;
  faceTo(a, x, y);
  const wet = !a.gull && inWater(Math.floor(a.c), Math.floor(a.r));
  if (wet && !a.swim && a === player) audio.sfx('splash');
  a.swim = wet;
  a.anim = a.gull ? 'idle' : wet ? 'swim' : 'walk';
  a.moving = true;
  if (d <= sp) {
    a.c = x; a.r = y;
    a.path.shift();
    if (!a.path.length) { a.moving = false; return true; }
  } else { a.c += dx / d * sp; a.r += dy / d * sp; }
  return false;
}

/* ---------------- stanze ---------------- */
function doorTile(d) { return d.spawn; }
/* posizione salvata, se esiste ancora nella pianta attuale (le stanze possono cambiare tra una versione e l'altra) */
function startTile(id) {
  const R = ROOMS[id], p = S.pos;
  if (!p || p.room !== id || !(p.c >= 0 && p.r >= 0 && p.c < R.size[0] && p.r < R.size[1])) return R.playerStart;
  const blocked = blockedSet();
  if (!blocked.has(p.r * R.size[0] + p.c)) return [p.c, p.r];
  const n = adjacentTo(p.c, p.r);
  return n ? [n[0], n[1]] : R.playerStart;
}
/* l'uscita aperta più vicina a una casella: da lì entrano ed escono gli ospiti */
function nearDoor(c, r) {
  return ROOMS[S.room].doors.filter((d) => !d.lock || G.roomOpen(d.to)).sort((a, b) => Math.hypot(a.spawn[0] - c, a.spawn[1] - r) - Math.hypot(b.spawn[0] - c, b.spawn[1] - r))[0];
}
async function showRoom(id, from) {
  busy = true;
  $('#fade').classList.add('on');
  await view.loadRoom(id);
  view.setRoom(id);
  const R = ROOMS[id];
  const d = from && R.doors.find((x) => x.to === from);
  const [c, r] = d ? doorTile(d) : startTile(id);
  player.c = c + 0.5; player.r = r + 0.5; player.path = []; player.sitOn = null; player.swim = false; player.anim = 'idle';
  player.view = 'f'; player.mirror = false;
  if (id !== 'camera') friendVisit = null;
  guests.clear();
  syncGuests(false);
  await chars.retain([S.look, ...[...guests.values()].filter((g) => !g.gull).map((g) => g.look)]);
  view.follow(...feet(player), 0, { snap: true });
  $('#roomName').textContent = friendVisit && id === 'camera' ? friendVisit.name : R.name;
  audio.music(id, G.phaseName());
  ui.hud();
  setTimeout(() => $('#fade').classList.remove('on'), 60);
  busy = false;
  save();
}
function feet(a) { const m = view.roomMeta[S.room]; const [x, y] = toScreen(a.c, a.r); return [m.ox + x, m.oy + y]; }
function goThrough(d) {
  if (d.lock && !G.roomOpen(d.to)) { ui.toast(lockText(d.to)); audio.sfx('nope'); return; }
  const from = S.room;
  if (!G.enterRoom(d.to)) return;
  audio.sfx('door');
  showRoom(d.to, from);
}
function lockText(id) { return id === 'terrazza' ? 'La porta della Terrazza è chiusa. Si aprirà con la Chiave del Gioco.' : id === 'cucina' ? 'La Cucina di Sergio è chiusa, per ora.' : 'Questa porta è chiusa.'; }
function syncGuests(animated) {
  const want = new Set(G.roomGuests());
  const R = ROOMS[S.room];
  for (const [id, a] of guests) {
    if (!want.has(id)) {
      if (!animated) { guests.delete(id); continue; }
      const d = nearDoor(a.c, a.r);
      a.leaving = true;
      if (!walkTo(a, ...d.spawn)) guests.delete(id);
    }
  }
  for (const id of want) {
    const p = G.guestPlace(id);
    const def = GUESTS[id];
    let a = guests.get(id);
    if (!a) {
      a = { id, name: def.name, look: def.look, gull: !!def.gull, anim: 'idle', view: p.dir || 'f', mirror: false, path: [], speed: def.gull ? 2 : 2.2, phase: Math.random() * 3 };
      if (animated && R.doors.length) {
        const d = nearDoor(p.c, p.r);
        a.c = d.spawn[0] + 0.5; a.r = d.spawn[1] + 0.5;
        walkTo(a, p.c, p.r, { canEnd: () => true });
      } else { a.c = p.c + 0.5; a.r = p.r + 0.5; }
      guests.set(id, a);
    } else if (Math.floor(a.c) !== p.c || Math.floor(a.r) !== p.r) {
      a.leaving = false;
      walkTo(a, p.c, p.r, { canEnd: () => true });
    }
    a.spot = p;
    if (!a.path.length) settleGuest(a);
  }
  chars.retain([S.look, ...[...guests.values()].filter((g) => !g.gull).map((g) => g.look)]);
}
function settleGuest(a) {
  const p = a.spot;
  if (!p) return;
  a.anim = a.gull ? 'idle' : actAnim(p.act);
  a.view = p.dir || 'f';
  a.mirror = false;
  a.swim = p.act === 'swim';
  const sit = p.act === 'sit' || p.act === 'sleep' ? roomProps().find((q) => PROPS[q.id] && PROPS[q.id].sit && footprint(q).some(([c, r]) => c === p.c && r === p.r)) : null;
  if (sit) { a.sitOn = sit; a.sitRect = rectOfProp(sit, PROPS[sit.id].foot); a.lift = 6; } else { a.sitOn = null; a.lift = 0; }
}

/* ---------------- interazioni ---------------- */
function adjacentTo(c, r) {
  const R = ROOMS[S.room];
  const blocked = blockedSet();
  const [pc, pr] = tileOf(player);
  let best = null;
  for (const [dc, dr] of [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const x = c + dc, y = r + dr;
    if (x < 0 || y < 0 || x >= R.size[0] || y >= R.size[1] || blocked.has(y * R.size[0] + x)) continue;
    const d = Math.hypot(x - pc, y - pr) + (Math.abs(dc) + Math.abs(dr) === 2 ? 0.3 : 0);
    if (!best || d < best[2]) best = [x, y, d];
  }
  return best;
}
function approach(c, r, then) {
  const [pc, pr] = tileOf(player);
  if (Math.max(Math.abs(pc - c), Math.abs(pr - r)) <= 1 && !(pc === c && pr === r)) { faceTo(player, c + 0.5, r + 0.5); then(); return; }
  const t = adjacentTo(c, r);
  if (!t) { then(); return; }
  if (walkTo(player, t[0], t[1])) pendingArrive = () => { faceTo(player, c + 0.5, r + 0.5); then(); };
  else then();
}
async function talkTo(id) {
  const a = guests.get(id);
  if (!a) return;
  approach(Math.floor(a.c), Math.floor(a.r), async () => {
    G.setPlayerTile(...tileOf(player));
    if (!a.gull) { faceTo(a, player.c, player.r); if (!a.sitOn && !a.swim) a.anim = 'talk'; }
    const r = G.talk(id);
    busy = true;
    const acts = guestActions(id);
    if (r.runner) await ui.dialog(r.runner, acts);
    else await ui.line(id, r.line, acts);
    settleGuest(a);
    busy = false;
  });
}
function guestActions(id) {
  const out = [];
  if (Object.keys(S.gifts).length) out.push({ label: '🎁 Regala…', fn: () => giftPicker(id) });
  if (id === 'leo') out.push({ label: '🃏 Memoria', fn: () => playGame('memoria') });
  if (id === 'tino') out.push({ label: '🐦 Gabbiani', fn: () => playGame('gabbiani') });
  if (id === 'max') out.push({ label: '🥁 Ritmo', fn: () => playGame('ritmo') });
  if (id === 'nina') out.push({ label: '🌼 Fiori', fn: () => panels.shop('giardino') });
  if (id === 'gigi') out.push({ label: '🍹 Bancone', fn: () => panels.shop('bar') });
  if (id === 'sergio' && G.roomOpen('cucina') && S.room === 'cucina') out.push({ label: '🍝 Cucina', fn: () => panels.shop('cucina') });
  return out;
}
function giftPicker(id) {
  panels.giftPicker(id, async (giftId) => {
    const r = G.gift(id, giftId);
    if (!r.ok && r.reason !== 'today') return;
    audio.sfx(r.kind === 'love' ? 'love' : 'tap');
    const a = guests.get(id);
    if (a && r.kind === 'love') { a.bubble = '💖'; setTimeout(() => { a.bubble = null; }, 1800); }
    busy = true;
    await ui.line(id, r.line);
    busy = false;
  });
}
async function playGame(game) {
  busy = true;
  audio.duck(true);
  const res = await games.play(game);
  audio.duck(false);
  if (res) {
    const out = G.gameResult(game, res.score, { stars: res.stars });
    ui.toast('+' + out.coins + ' monete' + (out.record ? ' — nuovo record!' : '') + (out.first ? ' (bonus del giorno)' : ''));
    audio.sfx('coin');
  }
  busy = false;
  save();
  drain();
}
function tapProp(p) {
  const def = PROPS[p.id];
  const fp = footprint(p);
  if (def.sit) {
    // siediti sulla casella libera più vicina del mobile
    const [pc, pr] = tileOf(player);
    fp.sort((a, b) => Math.hypot(a[0] - pc, a[1] - pr) - Math.hypot(b[0] - pc, b[1] - pr));
    const [c, r] = fp[0];
    const t = adjacentTo(c, r);
    const sitHere = () => {
      player.path = [];
      player.c = c + 0.5; player.r = r + 0.5;
      player.anim = 'sit'; player.sitOn = p; player.sitRect = rectOfProp(p, def.foot); player.lift = 6;
      player.view = p.dir === 1 ? 'f' : 'f'; player.mirror = p.dir === 1 ? false : true;
      G.setPlayerTile(c, r);
      G.sit();
      audio.sfx('sit');
      if (p.id === 'letto' && S.room === 'camera') restPrompt();
      drain();
    };
    if (t && walkTo(player, t[0], t[1])) pendingArrive = sitHere; else sitHere();
    return;
  }
  const [c, r] = fp[0];
  approach(c, r, () => {
    G.setPlayerTile(...tileOf(player));
    if (p.id === 'tavolo_giochi' || p.id === 'cabinato' || p.id === 'cabinato_b') { playGame(p.id === 'tavolo_giochi' ? 'memoria' : 'memoria'); return; }
    if (p.id === 'registro') { panels.open('diario'); return; }
    if (p.id === 'console_dj' || p.id === 'cassa') { playGame('ritmo'); return; }
    const res = G.tapProp(S.room, p.i);
    if (res && res.fresh) audio.sfx('sparkle'); else audio.sfx('tap');
    const lines = { telescopio: 'Le stelle sembrano più vicine, da qui.', giradischi: 'Il giradischi gira piano.', fontana: 'L\'acqua canta sottovoce.', pianola: 'Do, re, mi… suona ancora bene.', aiuola: 'Annaffi l\'aiuola. Profuma di terra bagnata.',
      fontana_grande: 'Lanci un sassolino. La fontana ringrazia con uno schizzo.', biliardo: 'Una palla in buca. L\'altra ci sta pensando.', libreria: 'Tutti i libri si intitolano «Miraggio». Cambiano solo i finali.',
      frigo: 'Dentro c\'è una torta con un biglietto: «di Sergio, guardare e non toccare».', dispensa: 'Barattoli in fila: origano, capperi, pazienza.', barca: 'Si chiama «Domani». È asciutta da parecchio.',
      torretta: 'Da quassù Rigo vede tutto. Quasi tutto.', falo: S.changes.spiaggia_falo ? 'Il falò si accende da solo, al tramonto.' : 'Cenere fredda. Qui ci vorrebbe un fuoco.', castello: 'Un castello di sabbia con la reception. Ha anche il campanello.',
      scoglio: 'Un granchio ti saluta e se ne va.', salvagente: 'C\'è scritto: «Hotel Miraggio, mare compreso».', carretto: 'Gelati: limone, mandorla, nuvola. Oggi la nuvola è finita.',
      insegna: S.changes.insegna ? 'MIRAGGIO. La O è storta, ed è giusto così.' : 'All\'insegna mancano tre lettere.', cartello: 'Frecce verso ' + ROOMS[S.room].doors.map((x) => ROOMS[x.to].name).join(', ') + '.',
      cancello: S.story.ending ? 'Il cancello adesso si apre. Ma si sta bene qui.' : 'Oltre il cancello la strada finisce nella nebbia.', faro: S.changes.faro_acceso ? 'Lassù la lampada gira piano.' : 'Il faro è spento. La scala profuma di sale.', mappamondo: 'Lo fai girare. Il Miraggio non c\'è, ma manca proprio un pezzetto di mare.' };
    if (lines[p.id]) ui.toast(lines[p.id]);
    drain();
  });
}
function restPrompt() {
  const next = PHASES[(S.clock.phase + 1) % 4];
  busy = true;
  ui.line(null, 'Il letto è morbido. Vuoi riposare fino a ' + (next === 'mattina' ? 'domattina' : next === 'notte' ? 'notte' : next) + '?', [{ label: '😴 Riposa', fn: () => { G.rest(); audio.sfx('rest'); } }]).then(() => { busy = false; });
}
function tryCollect(gl) {
  approach(gl.c, gl.r, () => {
    if (G.collect(gl.id)) { audio.sfx('sparkle'); drain(); }
  });
}
function doorAt(rx, ry) {
  const m = view.roomMeta[S.room];
  for (const d of ROOMS[S.room].doors) {
    const [x, y] = d.wall === 'R' ? toScreen(d.at + 0.5, 0) : toScreen(0, d.at + 0.5);
    const cx = m.ox + x, cy = m.oy + y;
    if (d.wall === 'G') {
      const [gx, gy] = toScreen(d.spawn[0] + 0.5, d.spawn[1] + 0.5);
      if (Math.abs(rx - m.ox - gx) < 62 && ry > m.oy + gy - 84 && ry < m.oy + gy + 34) return d;
      continue;
    }
    if (Math.abs(rx - cx) < 56 && ry < cy + 20 && ry > cy - 200) return d;
  }
  return null;
}
async function drain() {
  if (busy || ui.busy) return;
  const p = G.takePending();
  if (!p) return;
  busy = true;
  if (p.scene) await ui.dialog(G.startScene(p.scene, null));
  else if (p.wish) await ui.dialog(G.finishWish(p.wish));
  busy = false;
  if (S.story.ending && !S.story.flags.ending_seen_ui) { S.story.flags.ending_seen_ui = true; panels.ending(); }
  drain();
}

function onTap(x, y) {
  if (busy || ui.busy || panels.isOpen()) return;
  audio.unlock();
  const hit = view.hitTest(x, y);
  pendingArrive = null;
  if (hit.kind === 'actor') {
    if (hit.ref === player) { panels.emotes(); return; }
    return talkTo(hit.ref.id);
  }
  if (hit.kind === 'glint') return tryCollect(hit.ref);
  const [rx, ry] = view.screenToRoom(x, y);
  const d = doorAt(rx, ry);
  if (d) {
    const [c, r] = d.spawn;
    const [pc, pr] = tileOf(player);
    if (pc === c && pr === r) goThrough(d);
    else if (walkTo(player, c, r)) pendingArrive = () => goThrough(d);
    return;
  }
  if (hit.kind === 'prop') { if (hit.ref.friend) { ui.toast('È la camera di un amico: si guarda e non si tocca.'); return; } return tapProp(hit.ref); }
  const R = ROOMS[S.room];
  let c = Math.floor(hit.c), r = Math.floor(hit.r);
  const out = c < 0 || r < 0 || c >= R.size[0] || r >= R.size[1];
  if (out && !R.outdoor) return;
  // all'aperto si tocca anche il paesaggio: si cammina fin dove si può, in quella direzione
  c = Math.max(0, Math.min(R.size[0] - 1, c)); r = Math.max(0, Math.min(R.size[1] - 1, r));
  if (walkTo(player, c, r)) view.mark = player.path.length ? player.path[player.path.length - 1] : null;
}

/* ---------------- ciclo ---------------- */
let last = performance.now();
let saveT = 0, markT = 0, slow = 0, frames = 0, perfT = 0;
function markers() {
  for (const [id, a] of guests) {
    const ready = WISHES.find((w) => w.who === id && S.wishes[w.id] && S.wishes[w.id].state === 'ready');
    const b = beatFor(G, id);
    a.marker = ready ? 'ready' : ((b && b.scene) || G.askableWish(id)) ? 'talk' : null;
  }
}
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!document.hidden) {
    if (!busy && !ui.busy && !panels.isOpen() && !games.active) G.tick(dt);
    if (stepActor(player, dt)) {
      player.anim = 'idle';
      const [c, r] = tileOf(player);
      G.setPlayerTile(c, r);
      view.mark = null;
      const nowWater = inWater(c, r);
      if (nowWater) { player.swim = true; G.swim(); } else player.swim = false;
      const f = pendingArrive; pendingArrive = null;
      if (f) f();
      drain();
    }
    if (player.swim && !player.path.length) player.anim = 'swim';
    if (player.emoteT > 0) { player.emoteT -= dt; player.animT = (player.animT || 0) + dt; if (player.emoteT <= 0) { player.anim = player.swim ? 'swim' : player.sitOn ? 'sit' : 'idle'; player.animT = 0; } }
    for (const [id, a] of guests) {
      if (stepActor(a, dt)) { if (a.leaving) guests.delete(id); else settleGuest(a); }
    }
    markT -= dt;
    if (markT <= 0) { markT = 0.5; markers(); }
    if (view.cur) {
      view.follow(...feet(player), dt, { moving: !!player.path.length, dragging: view.dragging });
      view.draw({
        room: S.room, phase: G.phaseName(), t: S.clock.t, len: PHASE_SECONDS,
        props: roomProps(), actors: [player, ...guests.values()], glints: G.glints(), changes: S.changes,
        flicker: G.flicker(), highlight: view.mark, open: (id) => G.roomOpen(id)
      }, dt);
    }
    saveT += dt;
    if (saveT > 20) { saveT = 0; save(); }
    // qualità automatica: se per 3 secondi i frame superano ~22 ms, si riduce la risoluzione
    perfT += dt; frames++;
    if (dt > 0.022) slow++;
    if (perfT > 3) {
      if (S.settings.quality === 'auto' && view.quality === 1 && slow / frames > 0.5) { view.quality = 0.75; view.resize(); }
      perfT = 0; frames = 0; slow = 0;
    }
  }
  requestAnimationFrame(frame);
}
function save() {
  S.pos = { room: S.room, c: Math.floor(player.c), r: Math.floor(player.r) };
  saveGame(store, S);
}

/* ---------------- input ---------------- */
function bindInput() {
  const cv = $('#view');
  let down = null;
  // tocco: cammina o interagisci. Trascinamento: guarda in giro; la camera torna sul protagonista quando cammina.
  cv.addEventListener('pointerdown', (e) => { if (!e.isPrimary) { down = null; view.dragging = false; return; } down = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, drag: false }; });
  cv.addEventListener('pointermove', (e) => {
    if (!down || !e.isPrimary) return;
    if (!down.drag && Math.hypot(e.clientX - down.x, e.clientY - down.y) >= 14) { down.drag = view.dragging = true; down.lx = e.clientX; down.ly = e.clientY; }
    if (down.drag) { view.cam.drag(e.clientX - down.lx, e.clientY - down.ly); down.lx = e.clientX; down.ly = e.clientY; }
  });
  const release = (e, tap) => {
    if (!down || !e.isPrimary) return;
    const d = down;
    down = null; view.dragging = false;
    if (tap && !d.drag) onTap(e.clientX, e.clientY);
  };
  cv.addEventListener('pointerup', (e) => release(e, true));
  cv.addEventListener('pointercancel', (e) => release(e, false));
  window.addEventListener('resize', () => { view.resize(); if (view.cur) view.follow(...feet(player), 0, { snap: true }); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); audio.suspend(); } else { last = performance.now(); audio.resume(); } });
  window.addEventListener('pagehide', save);
  $('#objective').addEventListener('click', () => {
    const who = $('#objective').dataset.who;
    if (!who) { panels.open('diario'); return; }
    const a = guests.get(who);
    if (a) talkTo(who);
    else { const p = G.guestPlace(who); ui.toast(GUESTS[who].name + ' è in ' + ROOMS[p.room].name + '.'); }
  });
  for (const b of document.querySelectorAll('[data-dock]')) b.addEventListener('click', () => { audio.unlock(); audio.sfx('tap'); dock(b.dataset.dock); });
  const mq = matchMedia('(prefers-reduced-motion: reduce)');
  const setMotion = () => { view.reduced = S.settings.motion === 'reduce' || (S.settings.motion === 'auto' && mq.matches); document.body.classList.toggle('reduced', view.reduced); };
  mq.addEventListener && mq.addEventListener('change', setMotion);
  setMotion();
  panels.onSettings = setMotion;
}
function dock(what) {
  if (busy || ui.busy) return;
  if (what === 'emote') panels.emotes();
  else if (what === 'chat') panels.chat();
  else panels.open(what);
}
function doEmote(id) {
  player.anim = EMOTE_ANIM[id] || 'wave';
  player.animT = 0;
  player.emoteT = 1.6;
  G.setPlayerTile(...tileOf(player));
  const rs = G.emote(id);
  audio.sfx('emote');
  for (const r of rs) {
    const a = guests.get(r.id);
    if (!a) continue;
    a.bubble = r.like ? '😊' : '🙂';
    setTimeout(() => { a.bubble = null; }, 1600);
  }
  drain();
}
function doChat(text) {
  const t = String(text || '').trim().slice(0, 120);
  if (!t) return;
  player.bubble = t.length > 28 ? t.slice(0, 27) + '…' : t;
  setTimeout(() => { player.bubble = null; }, 2600);
  const rep = G.chat(t);
  if (!rep) return;
  setTimeout(() => {
    const a = guests.get(rep.who);
    if (a) { a.bubble = rep.text.length > 30 ? rep.text.slice(0, 29) + '…' : rep.text; setTimeout(() => { a.bubble = null; }, 3200); }
    ui.toast(GUESTS[rep.who].name + ': ' + rep.text);
    audio.voice(GUESTS[rep.who].voice);
  }, 600);
}

/* ---------------- avvio ---------------- */
const panels = new Panels(G, ui, {
  sfx: (n) => audio.sfx(n), save, emote: doEmote, chat: doChat, travel: (id) => { if (id !== S.room && G.enterRoom(id)) showRoom(id, null); },
  setBusy: (b) => { busy = b; }, refreshLook: () => { player.look = S.look; chars.retain([S.look, ...[...guests.values()].filter((g) => !g.gull).map((g) => g.look)]); },
  audio, chars, view, roomChanged: () => syncGuests(false),
  visitFriend: (r) => { friendVisit = { name: r.name, items: r.items }; if (S.room === 'camera') showRoom('camera', null); else if (G.enterRoom('camera')) showRoom('camera', null); ui.toast('Stai visitando «' + r.name + '». Esci dalla porta per tornare.'); }
});
const games = new Games(audio);

async function boot() {
  if ('serviceWorker' in navigator && !DEV) navigator.serviceWorker.register('sw.js').catch(() => {});
  view.resize();
  bindInput();
  try {
    await Promise.all([chars.init(), view.init()]);
  } catch (e) {
    $('#loading').textContent = 'Non riesco a caricare l\'hotel. Controlla la connessione e riprova.';
    return;
  }
  ui.bindHud();
  G.on('phase', () => { syncGuests(true); audio.music(S.room, G.phaseName()); });
  G.on('room', () => {});
  G.on('change', () => markers());
  G.on('camera', () => syncGuests(false));
  if (!G.roomOpen(S.room)) S.room = 'atrio';
  await showRoom(S.room, null);
  $('#loading').classList.add('off');
  if (loaded.source === 'v1') ui.toast('Bentornato! Il tuo salvataggio della 0.1 è stato portato nella nuova versione.');
  if (!S.nick) await panels.welcome();
  if (!S.story.seen.c1_intro) G.pending.push({ scene: 'c1_intro' });
  G.checkGoalsAndWishes();
  drain();
  requestAnimationFrame(frame);
  if (DEV) {
    window.__MH = {
      G, S, player, guests, view, panels, ui, games, REST_FROM, showRoom, onTap, talkTo, save, playGame, drain,
      nextDay: () => { dayOffset++; G.checkGoalsAndWishes(); drain(); },
      autoplay: async (opts = {}) => {
        const { playToEnd } = await import('./sim/autoplay.js');
        G._nextDay = () => { dayOffset++; };
        const r = playToEnd(G, opts);
        await showRoom(S.room, null);
        return r;
      },
      setPhase: (i) => { S.clock.phase = i; S.clock.t = 0; syncGuests(false); audio.music(S.room, G.phaseName()); ui.hud(); },
      busy: () => busy || ui.busy || panels.isOpen() || !!games.active
    };
  }
}
boot();
