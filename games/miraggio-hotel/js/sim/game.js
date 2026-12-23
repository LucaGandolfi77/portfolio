/* Miraggio Hotel — simulazione. Nessun DOM, nessun canvas: il UI ascolta gli eventi e chiama le azioni.
   Il tempo scorre solo quando si gioca (tick). Nessuna punizione per i giorni saltati. */
import { SD } from '../content/story-data.js';
import { CHAPTERS, ENDINGS } from '../content/chapters.js';
import { WISHES, CHANGES } from '../content/wishes.js';
import { GUESTS, GUEST_ORDER, PHASES, GIFT_LINES, MEMORY_LINES } from '../content/guests.js';
import { ROOMS, PROPS, footprint } from '../content/rooms.js';
import { HAIRS, ACCS, FURNITURE, GIFTS, byId } from '../content/items.js';
import { BADGES } from '../content/badges.js';
import { SceneRunner, checkConds, applyFx, chapterOf, chapterProgress, beatFor, isGoalDone, formatText } from './story.js';
import { dayKey } from './state.js';
import { autoPlace } from './save.js';

export const PHASE_SECONDS = 300;
export const HEART_NEED = [3, 4, 5, 6, 7];
const LEVEL_AT = { 2: 2, 4: 4, 6: 5 };
/* dal capitolo 2 in poi il capitolo successivo si apre il giorno dopo */
export const REST_FROM = 2;

export class Game {
  constructor(state, opts = {}) {
    this.state = state;
    this.today = opts.today || (() => dayKey());
    this.now = opts.now || (() => Date.now());
    this.listeners = {};
    this.pending = [];          // scene da mostrare appena il giocatore è libero
    this.playerTile = [0, 0];
    this.inWater = false;
  }

  /* ---------- eventi ---------- */
  on(type, fn) { (this.listeners[type] ||= []).push(fn); return () => { this.listeners[type] = this.listeners[type].filter((f) => f !== fn); }; }
  emit(type, data) { for (const fn of this.listeners[type] || []) fn(data); for (const fn of this.listeners['*'] || []) fn(type, data); }
  toast(text) { this.emit('toast', text); }
  diary(text) {
    const d = this.state.diary;
    d.unshift({ day: this.state.clock.day, text: String(text).slice(0, 240) });
    if (d.length > 80) d.length = 80;
    this.emit('diary', text);
  }

  /* ---------- tempo ---------- */
  phaseName() { return PHASES[this.state.clock.phase]; }
  season() { const m = new Date(this.now()).getMonth() + 1; return m >= 3 && m <= 5 ? 'primavera' : m <= 8 && m >= 6 ? 'estate' : m >= 9 && m <= 11 ? 'autunno' : 'inverno'; }
  tick(dt) {
    const c = this.state.clock;
    c.t += dt;
    if (c.t >= PHASE_SECONDS) { c.t = 0; this.advancePhase(); }
  }
  advancePhase() {
    const c = this.state.clock;
    c.phase = (c.phase + 1) % 4;
    if (c.phase === 0) c.day++;
    c.t = 0;
    this.state.visitor = null;
    this.emit('phase', this.phaseName());
    if (this.phaseName() === 'notte' || this.phaseName() === 'sera') this.checkGoalsAndWishes();
  }
  /* Riposare: solo in camera, salta alla fase successiva. */
  rest() {
    if (this.state.room !== 'camera') return false;
    this.advancePhase();
    this.toast('Ti riposi un po\'. È ' + (this.phaseName() === 'mattina' ? 'mattina' : this.phaseName() === 'notte' ? 'notte' : 'il ' + this.phaseName()).replace('il sera', 'sera') + '.');
    return true;
  }

  /* ---------- ospiti ---------- */
  guestName(id) { return (GUESTS[id] && GUESTS[id].name) || id; }
  guestPlace(id) {
    const s = this.state;
    const g = GUESTS[id];
    const ph = s.clock.phase;
    if (s.visitor && s.visitor.id === id) return { room: 'camera', spot: 'visit', act: 'talk' };
    let table = g.day;
    if (id === 'sergio' && !s.story.ending && s.story.chapter < 4) table = g.closedDay;
    let [room, spot] = table[ph];
    if (id === 'guest2' && s.changes.debutto && ph === 3) [room, spot] = ['discoteca', 'floor'];
    if (id === 'sergio' && s.changes.tavolata && ph === 2) [room, spot] = ['giardino', 'path'];
    if (ROOMS[room].unlock && !this.roomOpen(room)) [room, spot] = g.closedSpot || ['bar', 'lounge2'];
    const sp = ROOMS[room].spots[spot] || { c: 2, r: 2, act: 'idle', dir: 'f' };
    let act = sp.act;
    if (id === 'guest1') act = 'sleep';
    if (id === 'rigo' && act === 'swim' && ph >= 2) act = 'idle';
    return { room, spot, act, c: sp.c, r: sp.r, dir: sp.dir };
  }
  roomGuests(room = this.state.room) { return GUEST_ORDER.filter((id) => this.guestPlace(id).room === room); }
  near(id, dist = 2.6) {
    const p = this.guestPlace(id);
    if (p.room !== this.state.room) return false;
    return Math.hypot(p.c - this.playerTile[0], p.r - this.playerTile[1]) <= dist;
  }
  nearGuests(dist) { return this.roomGuests().filter((id) => this.near(id, dist)); }
  mood(id) {
    const s = this.state;
    const g = s.guests[id];
    const p = this.guestPlace(id);
    if (p.act === 'sleep' || (this.phaseName() === 'notte' && ['pino', 'lola'].includes(id))) return 'assonnato';
    if (g.happyUntil && g.happyUntil >= this.stamp()) return 'felice';
    if (this.pendingWishFor(id)) return 'pensieroso';
    if (beatFor(this, id) && beatFor(this, id).scene) return 'impaziente';
    return 'sereno';
  }
  stamp() { return this.state.clock.day * 4 + this.state.clock.phase; }
  pendingWishFor(id) {
    return WISHES.find((w) => w.who === id && this.state.wishes[w.id] && this.state.wishes[w.id].state === 'active') || null;
  }

  addPoints(id, n) {
    const g = this.state.guests[id];
    if (!g || !n) return;
    if (n > 0) g.happyUntil = this.stamp() + 1;
    g.pts += n;
    while (g.hearts < 5 && g.pts >= HEART_NEED[g.hearts]) {
      g.pts -= HEART_NEED[g.hearts];
      g.hearts++;
      this.emit('hearts', { id, hearts: g.hearts });
      this.toast(this.guestName(id) + ': ' + '♥'.repeat(g.hearts) + ' — ' + ['', 'ti conosce', 'si fida di te', 'è tuo amico', 'ti vuole bene', 'il tuo migliore amico'][g.hearts]);
      if (g.hearts === 1) this.badge('primo_amico');
      if (g.hearts === 5) this.badge('migliore_amico');
    }
    if (g.hearts >= 5) g.pts = Math.min(g.pts, 0);
    this.checkGoalsAndWishes();
  }
  remember(id, key) {
    const g = this.state.guests[id];
    if (!g) return;
    if (!g.mem.includes(key)) g.mem.push(key);
    if (g.mem.length > 60) g.mem.splice(0, g.mem.length - 60);
  }

  /* ---------- parlare ---------- */
  /* Ritorna { runner } (scena) oppure { line } (battuta singola). */
  talk(id) {
    const s = this.state;
    const g = s.guests[id];
    const today = this.today();
    let bonus = false;
    if (g.talkDay !== today) {
      g.talkDay = today;
      bonus = true;
      this.addCoins(2, 'chiacchiera');
      this.addPoints(id, 1);
    }
    s.story.counters.talks = (s.story.counters.talks || 0) + 1;
    const beat = beatFor(this, id);
    if (beat && beat.scene) return { runner: this.startScene(beat.scene, id), bonus };
    const wdone = WISHES.find((w) => w.who === id && s.wishes[w.id] && s.wishes[w.id].state === 'ready');
    if (wdone) return { runner: this.finishWish(wdone.id), bonus };
    const ask = this.askableWish(id);
    if (ask) return { runner: this.startScene('ask_' + ask.id, id), bonus };
    const lvl = this.levelSceneFor(id);
    if (lvl) return { runner: this.startScene(lvl, id), bonus };
    if (beat && beat.wait) return { line: formatText(this, beat.wait, id), bonus };
    const active = this.pendingWishFor(id);
    if (active && Math.random() < 0.6) {
      const step = this.nextStep(active);
      if (step) return { line: formatText(this, this.wishReminder(id, active, step), id), bonus };
    }
    const mem = MEMORY_LINES.find((m) => m.who === id && g.mem.includes(m.mem) && !g.said.includes(m.mem));
    if (mem) { g.said.push(mem.mem); return { line: formatText(this, mem.text, id), bonus }; }
    if (bonus) {
      const daily = (SD.daily[id] || []).filter((d) => checkConds(this, d.cond));
      if (daily.length) {
        const d = daily[(s.clock.day + id.length) % daily.length];
        return { line: formatText(this, d.lines[0][1], id), bonus };
      }
    }
    return { line: this.ambientLine(id), bonus };
  }
  wishReminder(id, w, step) {
    const tic = (SD.voice[id] && SD.voice[id].tic) || '';
    return tic + 'Ti ricordi? ' + step.text.charAt(0).toLowerCase() + step.text.slice(1) + '.';
  }
  ambientLine(id) {
    const pool = [...((SD.ambient.byBot || {})[id] || []), ...((SD.ambient.byTod || {})[this.phaseName()] || [])];
    if (this.state.story.ending && SD.post[this.state.story.ending]) pool.push(SD.post[this.state.story.ending]);
    if (!pool.length) return '…';
    const g = this.state.guests[id];
    g.amb = ((g.amb || 0) + 1) % pool.length;
    return formatText(this, pool[g.amb], id);
  }
  levelSceneFor(id) {
    const g = this.state.guests[id];
    for (const L of SD.levels[id] || []) {
      const need = LEVEL_AT[L.lvl];
      if (g.hearts >= need && !g.levelSeen.includes(need)) { g.levelSeen.push(need); return L.id; }
    }
    return null;
  }

  startScene(sceneId, bot) {
    const runner = new SceneRunner(this, sceneId, bot, (id) => this.afterScene(id, bot));
    this.emit('scene', { id: sceneId, bot });
    return runner;
  }
  afterScene(sceneId) {
    this.checkGoalsAndWishes();
    this.emit('sceneEnd', sceneId);
  }
  takePending() { return this.pending.shift() || null; }

  /* Chat libera: risponde l'ospite più vicino, con gli intenti scritti in story-data. Testo mai interpretato come HTML. */
  chat(text) {
    const clean = String(text || '').slice(0, 120);
    const norm = clean.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const here = this.roomGuests().filter((id) => !GUESTS[id].gull || true);
    if (!here.length) return null;
    here.sort((a, b) => this.distTo(a) - this.distTo(b));
    const who = here[0];
    let reply = null;
    for (const it of SD.chat.intents || []) {
      if (it.keys.some((k) => new RegExp('(^|\\W)' + k.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(\\W|$)').test(norm))) {
        reply = it.replies[who] || it.replies._def;
        break;
      }
    }
    if (!reply) { const fb = SD.chat.fallbacks || ['…']; reply = fb[(clean.length + who.length) % fb.length]; }
    return { who, text: formatText(this, reply, who) };
  }
  distTo(id) { const p = this.guestPlace(id); return Math.hypot(p.c - this.playerTile[0], p.r - this.playerTile[1]); }

  /* ---------- stanze ---------- */
  roomOpen(id) {
    const r = ROOMS[id];
    if (!r) return false;
    return !r.unlock || !!this.state.story.flags['unlock_' + r.unlock];
  }
  enterRoom(id) {
    const s = this.state;
    if (!this.roomOpen(id)) return false;
    s.room = id;
    s.visited[id] = 1;
    if (this.phaseName() === 'notte') this.badge('nottambulo');
    const open = Object.keys(ROOMS).filter((r) => this.roomOpen(r) && r !== 'registro');
    if (open.every((r) => s.visited[r])) this.badge('esploratore');
    const vd = (s.visitDays[id + ':' + this.phaseName()] ||= []);
    if (!vd.includes(s.clock.day)) vd.push(s.clock.day);
    if (id === 'camera') this.pickVisitor();
    this.checkGoalsAndWishes();
    this.emit('room', id);
    return true;
  }
  pickVisitor() {
    const s = this.state;
    if (s.visitor && s.visitor.stamp === this.stamp()) return;
    const loved = new Set();
    for (const p of s.camera) { const f = byId(FURNITURE, p.id); if (f && f.love) f.love.forEach((x) => loved.add(x)); }
    const cands = GUEST_ORDER.filter((id) => loved.has(id) && s.guests[id].hearts >= 1 && GUESTS[id].day);
    if (!cands.length || this.phaseName() === 'notte') { s.visitor = null; return; }
    const id = cands[this.stamp() % cands.length];
    s.visitor = { id, stamp: this.stamp() };
    const g = s.guests[id];
    if (g.visitStamp !== this.stamp()) { g.visitStamp = this.stamp(); this.addPoints(id, 1); }
    this.badge('ospitale');
    this.emit('visitor', id);
  }

  /* ---------- azioni del giocatore ---------- */
  setPlayerTile(c, r) { this.playerTile = [c, r]; }
  emote(emoteId) {
    const s = this.state;
    const near = this.nearGuests(2.6);
    s.story.counters['emote_' + emoteId + '_any'] = (s.story.counters['emote_' + emoteId + '_any'] || 0) + 1;
    const reactions = [];
    for (const id of near) {
      s.story.counters['emote_' + emoteId + '_' + id] = (s.story.counters['emote_' + emoteId + '_' + id] || 0) + 1;
      const g = s.guests[id];
      if ((GUESTS[id].emote || []).includes(emoteId)) {
        reactions.push({ id, like: true });
        if (g.emoteDay !== this.today()) { g.emoteDay = this.today(); this.addPoints(id, 1); }
      } else reactions.push({ id, like: false });
    }
    this.stepEvent('emote', { emote: emoteId, near });
    this.checkGoalsAndWishes();
    return reactions;
  }
  swim() {
    const s = this.state;
    s.story.counters.swim_any = (s.story.counters.swim_any || 0) + 1;
    for (const id of this.nearGuests(3.5)) s.story.counters['swim_' + id] = (s.story.counters['swim_' + id] || 0) + 1;
    this.stepEvent('swim', { room: s.room });
    this.checkGoalsAndWishes();
  }
  sit() {
    this.stepEvent('sit', { near: this.nearGuests(1.6) });
    this.checkGoalsAndWishes();
  }
  tapProp(room, index) {
    const key = room + ':' + index;
    const prop = ROOMS[room].props[index];
    if (!prop) return null;
    let fresh = false;
    if (!this.state.tapped[key]) { this.state.tapped[key] = this.stamp(); fresh = true; }
    this.stepEvent('tap', { room, prop: prop.id, key, fresh });
    this.checkGoalsAndWishes();
    return { prop: prop.id, fresh };
  }
  /* Oggetti che luccicano in questa stanza e fase (per i desideri attivi). */
  glints(room = this.state.room) {
    const out = [];
    for (const w of WISHES) {
      const ws = this.state.wishes[w.id];
      if (!ws || ws.state !== 'active') continue;
      w.steps.forEach((st, si) => {
        if (st.kind !== 'collect' || ws.steps[si]) return;
        for (const it of st.items) {
          if (it.room === room && !this.state.collected[it.id] && (!it.tod || it.tod.includes(this.phaseName()))) out.push({ ...it, wish: w.id });
        }
      });
    }
    return out;
  }
  collect(itemId) {
    const g = this.glints().find((x) => x.id === itemId);
    if (!g) return false;
    this.state.collected[itemId] = this.stamp();
    this.toast('Hai trovato ' + g.name + '.');
    this.stepEvent('collect', { id: itemId });
    this.checkGoalsAndWishes();
    return true;
  }
  gift(id, giftId) {
    const s = this.state;
    const g = s.guests[id];
    if (!s.gifts[giftId]) return { ok: false, reason: 'none' };
    if (g.giftDay === this.today()) return { ok: false, reason: 'today', line: (SD.voice[id] ? SD.voice[id].tic : '') + 'Un regalo al giorno basta e avanza, {nick}. Domani, magari.'.replace('{nick}', s.nick || 'Ospite') };
    s.gifts[giftId]--;
    if (!s.gifts[giftId]) delete s.gifts[giftId];
    g.giftDay = this.today();
    const likes = GUESTS[id].likes;
    const kind = likes.love.includes(giftId) ? 'love' : likes.like.includes(giftId) ? 'like' : likes.nope.includes(giftId) ? 'nope' : 'like';
    this.addPoints(id, kind === 'love' ? 3 : kind === 'like' ? 1 : 0);
    this.remember(id, 'gift:' + giftId);
    if (!g.known) g.known = [];
    if (!g.known.includes(giftId + ':' + kind)) g.known.push(giftId + ':' + kind);
    const line = kind === 'love' ? GIFT_LINES.love[id] : GIFT_LINES[kind];
    this.stepEvent('gift', { who: id, item: giftId });
    this.checkGoalsAndWishes();
    return { ok: true, kind, line: formatText(this, line, id) };
  }

  /* ---------- economia: monete solo giocando ---------- */
  addCoins(n, why) {
    n = Math.round(n);
    if (!n) return;
    this.state.coins = Math.max(0, this.state.coins + n);
    if (n > 0) this.state.earned += n;
    this.emit('coins', { n, why, total: this.state.coins });
  }
  price(kind, id) {
    const list = kind === 'hair' ? HAIRS : kind === 'acc' ? ACCS : kind === 'furniture' ? FURNITURE : GIFTS;
    const it = byId(list, id);
    return it ? it.cost : null;
  }
  canBuy(kind, id) {
    const list = kind === 'hair' ? HAIRS : kind === 'acc' ? ACCS : kind === 'furniture' ? FURNITURE : GIFTS;
    const it = byId(list, id);
    if (!it || it.fixed) return { ok: false, reason: 'n/a' };
    if (kind === 'hair' && this.state.owned.hair.includes(id)) return { ok: false, reason: 'owned' };
    if (kind === 'acc' && this.state.owned.acc.includes(id)) return { ok: false, reason: 'owned' };
    if (it.unlock && !this.unlockMet(it.unlock)) return { ok: false, reason: 'locked' };
    if (it.season && new Date(this.now()).getMonth() + 1 !== it.season && !(kind === 'acc' && this.state.owned.acc.includes(id))) return { ok: false, reason: 'season' };
    if (kind === 'gift' && it.shop === 'cucina' && !this.state.changes.cucina_aperta) return { ok: false, reason: 'locked' };
    if (this.state.coins < it.cost) return { ok: false, reason: 'coins' };
    return { ok: true, cost: it.cost };
  }
  unlockMet(u) {
    const [k, a, b] = u.split(':');
    if (k === 'wish') return !!(this.state.wishes[a] && this.state.wishes[a].state === 'done');
    if (k === 'hearts') return (this.state.guests[a] ? this.state.guests[a].hearts : 0) >= Number(b);
    return true;
  }
  buy(kind, id) {
    const chk = this.canBuy(kind, id);
    if (!chk.ok) return chk;
    this.addCoins(-chk.cost, 'acquisto');
    const o = this.state.owned;
    if (kind === 'hair') o.hair.push(id);
    else if (kind === 'acc') o.acc.push(id);
    else if (kind === 'furniture') { o.furniture[id] = (o.furniture[id] || 0) + 1; }
    else this.state.gifts[id] = (this.state.gifts[id] || 0) + 1;
    this.emit('bought', { kind, id });
    return { ok: true };
  }
  /* mobili in camera */
  placedCount(id) { return this.state.camera.filter((p) => p.id === id).length; }
  freeToPlace(id) { return (this.state.owned.furniture[id] || 0) - this.placedCount(id); }
  canPlace(cand, ignoreIndex = -1) {
    const size = ROOMS.camera.size;
    const busy = new Set();
    this.state.camera.forEach((p, i) => { if (i !== ignoreIndex) footprint(p).forEach(([c, r]) => busy.add(c + ',' + r)); });
    const door = ROOMS.camera.doors.map((d) => d.spawn.join(','));
    return footprint(cand).every(([c, r]) => c >= 0 && r >= 0 && c < size[0] && r < size[1] && !busy.has(c + ',' + r) && !door.includes(c + ',' + r));
  }
  place(id, c, r, dir = 0) {
    if (this.freeToPlace(id) <= 0) return false;
    const cand = { id, c, r, dir };
    if (!this.canPlace(cand)) return false;
    this.state.camera.push(cand);
    if (this.state.camera.length - 1 >= 5) this.badge('arredatore');
    this.emit('camera');
    return true;
  }
  placeAuto(id) {
    if (this.freeToPlace(id) <= 0) return false;
    const ok = autoPlace(this.state.camera, id);
    if (ok) { if (this.state.camera.length - 1 >= 5) this.badge('arredatore'); this.emit('camera'); }
    return ok;
  }
  moveItem(index, c, r, dir) {
    const p = this.state.camera[index];
    if (!p || p.id === 'letto') return false;
    const cand = { id: p.id, c, r, dir: dir == null ? p.dir : dir };
    if (!this.canPlace(cand, index)) return false;
    this.state.camera[index] = cand;
    this.emit('camera');
    return true;
  }
  removeItem(index) {
    const p = this.state.camera[index];
    if (!p || p.id === 'letto') return false;
    this.state.camera.splice(index, 1);
    this.emit('camera');
    return true;
  }

  /* minigiochi: score grezzo, stars 0..3 per la Memoria */
  gameResult(game, score, extra = {}) {
    const s = this.state;
    const rec = s.games[game] || (s.games[game] = { best: 0, plays: 0 });
    rec.plays++;
    const value = game === 'memoria' ? (extra.stars || 0) : score;
    const record = value > rec.best;
    if (record) rec.best = value;
    if (s.playsToday.day !== this.today()) s.playsToday = { day: this.today(), n: 0, first: {} };
    s.playsToday.n++;
    let coins = game === 'memoria' ? (extra.stars ? 6 + 4 * extra.stars : 2) : game === 'gabbiani' ? Math.min(25, Math.floor(score / 2)) : Math.min(25, Math.floor(score / 5));
    if (s.playsToday.n > 6) coins = Math.ceil(coins / 2);
    const first = !(s.playsToday.first || {})[game];
    if (first) { (s.playsToday.first ||= {})[game] = true; coins += 5; }
    this.addCoins(coins, game);
    s.story.counters['game_' + game] = (s.story.counters['game_' + game] || 0) + 1;
    s.story.counters.game_any = (s.story.counters.game_any || 0) + 1;
    if (game === 'memoria' && extra.stars >= 3) this.badge('tre_stelle');
    this.stepEvent('game', { game, value });
    this.checkGoalsAndWishes();
    return { coins, record, first };
  }

  /* ---------- desideri ---------- */
  wishState(id) { return this.state.wishes[id] || null; }
  askableWish(id) {
    for (const w of WISHES) {
      if (w.who !== id || w.auto || w.silent || this.state.wishes[w.id]) continue;
      if (w.post && !this.state.story.ending) continue;
      if (checkConds(this, w.unlock)) return w;
    }
    return null;
  }
  activateWish(id) {
    const w = WISHES.find((x) => x.id === id);
    if (!w || this.state.wishes[id]) return;
    this.state.wishes[id] = { state: 'active', steps: w.steps.map(() => false), at: this.state.clock.day };
    this.emit('wish', { id, state: 'active' });
    this.toast('Nuovo desiderio: ' + w.title + ' (' + this.guestName(w.who) + ')');
    this.checkGoalsAndWishes();
  }
  nextStep(w) {
    const ws = this.state.wishes[w.id];
    if (!ws) return null;
    const i = ws.steps.findIndex((x) => !x);
    return i >= 0 ? w.steps[i] : null;
  }
  /* un evento del giocatore può completare un passo */
  stepEvent(kind, ev) {
    for (const w of WISHES) {
      const ws = this.state.wishes[w.id];
      if (!ws || ws.state !== 'active') continue;
      w.steps.forEach((st, i) => {
        if (ws.steps[i] || st.kind !== kind) return;
        if (i > 0 && !ws.steps[i - 1]) return; // in ordine
        let ok = false;
        if (kind === 'sit') ok = ev.near.includes(st.near);
        else if (kind === 'game') ok = ev.game === st.game && ev.value >= st.score;
        else if (kind === 'emote') ok = ev.emote === st.emote && ev.near.includes(st.near) && (!st.tod || st.tod.includes(this.phaseName()));
        else if (kind === 'swim') ok = ev.room === st.room && (!st.tod || st.tod.includes(this.phaseName()));
        else if (kind === 'tap') {
          if (ev.room === st.room && ev.prop === st.prop) {
            ws.taps = ws.taps || [];
            if (!ws.taps.includes(ev.key)) ws.taps.push(ev.key);
            ok = ws.taps.length >= st.n;
            if (!ok) this.toast('Fatto: ' + ws.taps.length + ' su ' + st.n + '.');
          }
        } else if (kind === 'collect') ok = st.items.every((it) => this.state.collected[it.id]);
        else if (kind === 'gift') ok = ev.who === st.who && ev.item === st.item;
        if (ok) ws.steps[i] = true;
      });
    }
  }
  /* passi che dipendono dallo stato (flag, cuori, visite) e chiusure */
  checkWishes() {
    const s = this.state;
    for (const w of WISHES) {
      const ws = s.wishes[w.id];
      if (!ws || ws.state !== 'active') continue;
      w.steps.forEach((st, i) => {
        if (ws.steps[i]) return;
        if (i > 0 && !ws.steps[i - 1]) return;
        if (st.kind === 'flag' && s.story.flags[st.flag]) ws.steps[i] = true;
        if (st.kind === 'hearts' && GUEST_ORDER.filter((g) => s.guests[g].hearts >= st.n).length >= st.count) ws.steps[i] = true;
        if (st.kind === 'visit' && (s.visitDays[st.room + ':' + (st.tod ? st.tod[0] : 'mattina')] || []).length >= st.days) ws.steps[i] = true;
        if (st.kind === 'collect' && st.items.every((it) => s.collected[it.id])) ws.steps[i] = true;
      });
      if (ws.steps.every(Boolean)) {
        if (w.silent) this.completeWish(w.id);
        else if (w.doneOnStep) { ws.state = 'ready'; this.pending.push({ wish: w.id }); }
        else { ws.state = 'ready'; this.emit('wish', { id: w.id, state: 'ready' }); this.toast(this.guestName(w.who) + ' ti aspetta: ' + w.title); }
      }
    }
  }
  finishWish(id) {
    const w = WISHES.find((x) => x.id === id);
    const runner = this.startScene(w.done, w.who);
    this.completeWish(id);
    return runner;
  }
  completeWish(id) {
    const s = this.state;
    const w = WISHES.find((x) => x.id === id);
    const ws = s.wishes[id] || (s.wishes[id] = { steps: w.steps.map(() => true) });
    if (ws.state === 'done') return;
    ws.state = 'done';
    ws.doneDay = s.clock.day;
    if (w.reward.coins) this.addCoins(w.reward.coins, 'desiderio');
    if (w.reward.aff) this.addPoints(w.who, w.reward.aff);
    this.remember(w.who, 'wish:' + id);
    if (w.change) this.applyChange(w.change);
    this.diary('Desiderio esaudito: ' + w.title + ' (' + this.guestName(w.who) + ').');
    const done = WISHES.filter((x) => s.wishes[x.id] && s.wishes[x.id].state === 'done').length;
    if (done >= 5) this.badge('desideri_5');
    if (done === WISHES.length) this.badge('tutti_i_desideri');
    this.emit('wish', { id, state: 'done' });
    this.checkGoalsAndWishes();
  }
  applyChange(id) {
    if (this.state.changes[id]) return;
    this.state.changes[id] = true;
    this.emit('change', { id, text: CHANGES[id] || id });
  }

  /* ---------- capitoli ---------- */
  checkGoalsAndWishes() {
    if (this._checking) return;
    this._checking = true;
    try {
      this.checkWishes();
      this.checkChapter();
    } finally { this._checking = false; }
  }
  checkChapter() {
    const s = this.state;
    if (s.story.ending) return;
    if (s.story.resting) {
      // Il Miraggio "ci dorme su": il capitolo dopo arriva il primo giorno nuovo in cui torni.
      if (s.story.resting === this.today()) return;
      s.story.resting = null;
      this.openNextChapter();
    }
    const ch = chapterOf(s);
    // desideri che il capitolo attiva da solo
    for (const w of WISHES) if ((w.auto || w.silent) && !s.wishes[w.id] && w.ch === s.story.chapter && checkConds(this, w.unlock)) this.activateWish(w.id);
    if (ch.id === 'c8') return; // si chiude con il finale
    const done = ch.goals.every((g) => isGoalDone(this, g));
    if (!done) return;
    this.closeChapter(ch);
  }
  closeChapter(ch) {
    const s = this.state;
    s.story.flags[ch.reward.flag] = true;
    if (ch.reward.coins) this.addCoins(ch.reward.coins, 'capitolo');
    if (ch.reward.unlock) s.story.flags['unlock_' + ch.reward.unlock] = true;
    this.diary('Capitolo ' + ch.id.slice(1) + ' chiuso: ' + ch.key + '.');
    this.emit('chapter', { id: ch.id, key: ch.key });
    if (ch.id === 'c1') this.badge('prima_chiave');
    if (s.story.chapter >= CHAPTERS.length) return;
    // il primo giorno: capitoli 1 e 2 di fila; poi un capitolo per ogni giorno in cui torni
    if (s.story.chapter >= REST_FROM) { s.story.resting = this.today(); this.emit('resting', ch.id); return; }
    this.openNextChapter();
  }
  openNextChapter() {
    const s = this.state;
    s.story.chapter++;
    const next = chapterOf(s);
    if (next.start && next.start.unlock) s.story.flags['unlock_' + next.start.unlock] = true;
    if (!s.story.seen[next.intro]) this.pending.push({ scene: next.intro });
    this.emit('chapter-open', next.id);
  }
  setEnding(e) {
    const s = this.state;
    if (!ENDINGS[e]) return;
    s.story.ending = e;
    const ch = CHAPTERS[7];
    s.story.flags[ch.reward.flag] = true;
    s.story.flags.unlock_registro = true;
    this.addCoins(ch.reward.coins, 'finale');
    this.badge('otto_chiavi');
    this.diary('Hai scritto l\'ultima pagina del Registro: ' + ENDINGS[e].title + '.');
    this.emit('ending', e);
  }
  keys() { return CHAPTERS.filter((c) => this.state.story.flags[c.reward.flag]).length; }
  /* Quanto "sfarfalla" l'hotel: 1 all'inizio, 0 dopo il finale. */
  flicker() { return this.state.story.ending ? 0 : Math.max(0, 1 - this.keys() / 8 - (this.state.changes.atrio_lampada ? 0.1 : 0)); }

  /* Cosa fare adesso, in una riga (HUD). */
  objective() {
    const s = this.state;
    if (!s.story.ending && s.story.resting) {
      const ready0 = WISHES.find((w) => s.wishes[w.id] && s.wishes[w.id].state === 'ready');
      if (ready0) return { text: 'Torna da ' + this.guestName(ready0.who) + ': ' + ready0.title, who: ready0.who };
      return { text: 'Chiave trovata! Il prossimo capitolo arriva domani: intanto passa dagli ospiti', resting: true };
    }
    if (!s.story.ending) {
      const pr = chapterProgress(this);
      // un desiderio legato all'obiettivo corrente mostra il suo passo
      if (pr.next) {
        if (pr.next.kind === 'wish') {
          const w = WISHES.find((x) => x.id === pr.next.wish);
          const st = this.state.wishes[w.id];
          if (st && st.state === 'ready') return { text: 'Torna da ' + this.guestName(w.who) + ': ' + w.title, who: w.who };
          const step = st ? this.nextStep(w) : null;
          if (step) return { text: step.text, who: w.who, wish: w.id };
        }
        return { text: pr.next.text, ch: pr.ch.id };
      }
    }
    const ready = WISHES.find((w) => s.wishes[w.id] && s.wishes[w.id].state === 'ready');
    if (ready) return { text: 'Torna da ' + this.guestName(ready.who) + ': ' + ready.title, who: ready.who };
    const act = WISHES.find((w) => s.wishes[w.id] && s.wishes[w.id].state === 'active');
    if (act) return { text: this.nextStep(act).text, who: act.who, wish: act.id };
    const ask = GUEST_ORDER.map((id) => this.askableWish(id) && id).find(Boolean);
    if (ask) return { text: this.guestName(ask) + ' vuole chiederti qualcosa', who: ask };
    return { text: s.story.ending ? 'Il Miraggio è tuo: passa a trovare gli ospiti' : 'Fai un giro e parla con gli ospiti' };
  }

  badge(id) {
    if (this.state.badges[id] || !BADGES.find((b) => b.id === id)) return;
    this.state.badges[id] = this.state.clock.day;
    const b = BADGES.find((x) => x.id === id);
    this.emit('badge', b);
  }
}

export { CHAPTERS, WISHES, GUESTS, ROOMS, PROPS, applyFx };
