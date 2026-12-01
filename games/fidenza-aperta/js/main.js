/**
 * FIDENZA APERTA — an original open-world game on the real streets of
 * Fidenza, built on the Blender model of Fidenza 3D. This file ties the
 * pieces together: loading, the main loop, what the action button does,
 * markers and the navigator, offences, saving.
 */
import {
  Vector3, Mesh, CylinderGeometry, MeshBasicMaterial, Sprite, SpriteMaterial, CanvasTexture, AdditiveBlending, Group, Timer,
} from '../vendor/three.js';
import { Engine, defaultQuality, phone } from './engine.js';
import { World, loadGLB } from './world.js';
import { Assets } from './assets.js';
import { Input } from './input.js';
import { Player, CameraRig, pushBoxes } from './player.js';
import { Parked } from './parked.js';
import { Traffic } from './traffic.js';
import { Interiors } from './interiors.js';
import { Missions, STORY, WHO } from './missions.js';
import { Events } from './events.js';
import { Hud } from './hud.js';
import { Phone } from './phone.js';
import { Audio } from './audio.js';
import { danceOff, biliardino } from './minigames.js';
import { NAMES } from './vehicles.js';
import {
  SAVE_KEY, newSave, cleanSave, isOpen, opensIn, clockText, untilTime, euro, addHeat, OFFENCE, fineFor, hash, DAY, minuteOfDay,
} from './logic.js';

const $ = (s) => document.querySelector(s);
const loader = $('#loader');
const status = (t, p) => { loader.querySelector('.status').textContent = t; if (p != null) loader.querySelector('.track i').style.width = `${p}%`; };

/* -------------------------------------------------------------------- menus of the bars */
const MENU = {
  bar: [
    { id: 'caffe', label: 'Caffè', price: 1.2, note: '+1 caffè ristretto (X: rallenta il tempo)', coffee: 1, energy: 5 },
    { id: 'cappuccino', label: 'Cappuccino e brioche', price: 2.8, note: '+40 energia', energy: 40 },
    { id: 'panino', label: 'Panino al culatello', price: 5, note: '+55 energia', energy: 55 },
    { id: 'aperitivo', label: 'Aperitivo analcolico', price: 5, note: '+2 fama · solo 18–21', fame: 2, energy: 10, hours: [18, 21] },
  ],
  ice_cream: [
    { id: 'cono', label: 'Cono due gusti', price: 2.8, note: '+30 energia', energy: 30 },
    { id: 'coppa', label: 'Coppa con panna', price: 4.5, note: '+45 energia, +1 fama', energy: 45, fame: 1 },
  ],
  fast_food: [
    { id: 'piadina', label: 'Piadina', price: 5, note: '+45 energia', energy: 45 },
    { id: 'pizza', label: 'Pizza al taglio', price: 3.5, note: '+35 energia', energy: 35 },
    { id: 'caffe', label: 'Caffè', price: 1.2, note: '+1 caffè ristretto', coffee: 1, energy: 5 },
  ],
  osteria: [
    { id: 'anolini', label: 'Anolini in brodo', price: 12, note: '+70 energia, +1 fama', energy: 70, fame: 1 },
    { id: 'tortafritta', label: 'Torta fritta e salumi', price: 10, note: '+60 energia', energy: 60 },
    { id: 'tortelli', label: 'Tortelli d\'erbetta', price: 11, note: '+65 energia', energy: 65 },
    { id: 'caffe', label: 'Caffè', price: 1.5, note: '+1 caffè ristretto', coffee: 1, energy: 5 },
  ],
};
const GOSSIP = [
  'Dicono che l\'ingegner Valcavi abbia comprato mezzo quartiere. Di notte, con la nebbia, si vede il suo furgone in giro.',
  'Mio cugino giura che dall\'alto Fidenza sembra un orologio. Bisognerebbe salire su quell\'ultraleggero.',
  'Il mercoledì e il sabato mattina c\'è il mercato in Piazza Garibaldi. Si trova di tutto, anche i ladri di formaggio.',
  'Alla Notte Bianca del sabato c\'è chi balla sul palco fino alle due. Io no, ho la schiena.',
  'La domenica mattina in Piazza Duomo arrivano le auto d\'epoca. E all\'alba, al campo volo, la mongolfiera!',
  'Quando c\'è nebbia, guida piano: i vigili non ti vedono, ma nemmeno tu vedi loro.',
  'Se i vigili ti inseguono, entra in un bar. Nessuno ha mai fatto una multa davanti a un cappuccino.',
];

/* -------------------------------------------------------------------- beacons */
function beacon(color, glyph, h = 28) {
  const g = new Group();
  const col = new Mesh(new CylinderGeometry(0.5, 0.5, h, 10, 1, true),
    new MeshBasicMaterial({ color, transparent: true, opacity: 0.32, blending: AdditiveBlending, depthWrite: false, fog: false }));
  col.position.y = h / 2;
  g.add(col);
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = color;
  x.beginPath(); x.arc(64, 64, 54, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#fff'; x.font = '700 64px system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(glyph, 64, 68);
  const s = new Sprite(new SpriteMaterial({ map: new CanvasTexture(c), depthTest: false, fog: false }));
  s.scale.setScalar(2.2);
  s.position.y = 3.4;
  s.renderOrder = 10;
  g.add(s);
  g.icon = s;
  return g;
}
function label(text, color = '#1d1f24') {
  const c = document.createElement('canvas');
  const x = c.getContext('2d');
  x.font = '600 40px system-ui';
  const w = Math.ceil(x.measureText(text).width) + 40;
  c.width = w; c.height = 64;
  x.font = '600 40px system-ui';
  x.fillStyle = 'rgba(255,250,240,.92)';
  x.beginPath(); x.roundRect(0, 0, w, 64, 18); x.fill();
  x.fillStyle = color; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(text, w / 2, 34);
  const s = new Sprite(new SpriteMaterial({ map: new CanvasTexture(c), fog: true }));
  s.scale.set(w / 64 * 0.7, 0.7, 1);
  return s;
}

/* -------------------------------------------------------------------- the game */
class Game {
  constructor() {
    this.time = 0;
    this.dt = 0.016;
    this.paused = true;
    this.talking = false;
    this.extras = [];     // people of the story to animate
    this.movers = [];     // scripted vehicles to update
    this.watchers = [];   // where the vigili on foot stand
    this.mark = null;
    this.gps = { line: null, target: null, clear: () => { this.gps.line = null; this.gps.target = null; } };
    this.careBar = $('#care');
    window.__aperta = this;
  }

  async boot() {
    let quality = defaultQuality();
    try { quality = localStorage.getItem('fidenza-aperta.quality') || quality; } catch { /* private mode */ }
    try { this.engine = new Engine($('#view'), quality); } catch {
      loader.classList.add('error');
      status('Questo dispositivo non riesce a mostrare grafica 3D (WebGL).');
      return;
    }
    this.input = new Input($('#view'));
    this.audio = new Audio();
    this.save = this.load();
    status('Carico la mappa di Fidenza…', 5);
    const data = await fetch('data/world.json').then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
    this.world = new World(data);
    status('Carico personaggi, veicoli e interni…', 20);
    this.assets = new Assets();
    await this.assets.load();
    status('Costruisco la città…', 45);
    await this.world.loadCity(this.engine.scene, (e) => status('Costruisco la città…', 45 + Math.min(50, (e.loaded / (e.total || 3.7e6)) * 50)));
    this.world.outskirts.then(() => { document.documentElement.dataset.outskirts = '1'; });
    this.player = new Player(this);
    this.rig = new CameraRig(this);
    this.parked = new Parked(this);
    this.traffic = new Traffic(this);
    this.interiors = new Interiors(this);
    this.events = new Events(this);
    this.missions = new Missions(this);
    this.hud = new Hud(this);
    this.phone = new Phone(this);
    this.setupWorld();
    this.place();
    status('Pronto!', 100);
    document.documentElement.dataset.ready = '1';
    loader.classList.add('done');
    setTimeout(() => loader.remove(), 700);
    this.bindUi();
    this.showTitle();
    this.timer = new Timer();
    this.timer.connect?.(document);
    this.engine.renderer.setAnimationLoop((t) => this.frame(t));
  }

  /* ---------------------------------------------------------------- saving */
  load() {
    try { return cleanSave(JSON.parse(localStorage.getItem(SAVE_KEY))); } catch { return newSave(); }
  }
  persist() {
    const s = this.save;
    if (!this.interior && !this.player?.flying) {
      const p = this.player.vehicle ? this.player.vehicle.exitPoint(this.world) : this.player.pos;
      s.pos = [Math.round(p.x * 10) / 10, 0, Math.round(p.z * 10) / 10];
    }
    s.radio = this.audio.station;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch { /* storage full or blocked */ }
  }
  reset() {
    try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
    location.reload();
  }
  setQuality(q) {
    this.engine.setQuality(q);
    try { localStorage.setItem('fidenza-aperta.quality', q); } catch { /* ignore */ }
  }
  toggleSound() { this.audio.setOn(!this.audio.on); }

  /* ---------------------------------------------------------------- the world at start */
  setupWorld() {
    const af = this.missions.airfield();
    this.parked.add('ultraleggero', af.start.x, af.start.z, af.yaw, { fixed: true, tag: 'ultraleggero' });
    this.parked.add('trattore', af.hangar.x + 18, af.hangar.z - 8, af.yaw + 1.2, { fixed: true, tag: 'trattore_campo' });
    const hangar = this.assets.prop('hangar');
    hangar.position.copy(af.hangar).setY(this.world.groundAt(af.hangar.x, af.hangar.z));
    hangar.rotation.y = af.yaw + Math.PI / 2;
    this.engine.scene.add(hangar);
    const sock = this.assets.prop('manica');
    sock.position.set(af.mid.x + Math.cos(af.yaw) * 30, 0, af.mid.z - Math.sin(af.yaw) * 30);
    sock.position.y = this.world.groundAt(sock.position.x, sock.position.z);
    this.engine.scene.add(sock);
    this.windsock = sock;
    // a grass strip
    const strip = new Mesh(new CylinderGeometry(1, 1, 0.05, 4), new MeshBasicMaterial({ color: '#7f9a55' }));
    strip.scale.set(14, 1, 170);
    strip.rotation.y = af.yaw + Math.PI / 4;
    strip.position.set(af.mid.x, this.world.groundAt(af.mid.x, af.mid.z) + 0.05, af.mid.z);
    this.engine.scene.add(strip);
    if (this.save.owned) this.missions.spawnNear('motocarro', 'aurora', 'motocarro', { fixed: true, paint: '#3a8f5c' });
    // the vigile on foot in Piazza Garibaldi
    const pg = this.world.byId['piazza-garibaldi'];
    const v = this.assets.person('vigile');
    v.root.position.set(pg.x + 6, this.world.groundAt(pg.x + 6, pg.z + 3), pg.z + 3);
    v.root.rotation.y = -0.6;
    this.engine.scene.add(v.root);
    this.extras.push(v);
    this.watchers.push({ x: pg.x + 6, z: pg.z + 3, p: v });
    // door frames and names on the bars, built when you get close
    this.doors = new Map();
    // beacons
    this.beacons = new Map();
  }
  place() {
    const s = this.save;
    if (s.pos && !this.world.blocked(s.pos[0], s.pos[2])) this.player.place(s.pos[0], s.pos[2]);
    else {
      const st = this.world.byId.stazione;
      this.player.place(st.x - 8, st.z + 12, Math.PI);
    }
    this.audio.station = s.radio || 0;
    this.rig.yaw = this.player.yaw + Math.PI;
  }
  get focus() { return this.player?.vehicle ? this.player.vehicle.pos : this.player.pos; }

  /* ---------------------------------------------------------------- title, pause, ending */
  showTitle() {
    const t = $('#title');
    t.hidden = false;
    const cont = t.querySelector('[data-continue]');
    cont.hidden = !(this.save.story > 0 || this.save.money !== 30);
    const go = async (fresh) => {
      this.audio.start();
      if (fresh && (this.save.story > 0 || this.save.deliveries)) {
        if (!confirm('Iniziare una nuova partita? Il salvataggio attuale verrà cancellato.')) return;
        this.save = newSave();
        this.parked.clearAll();
        this.setupWorld();
        this.place();
      }
      t.hidden = true;
      this.paused = false;
      this.hud.ticker(this.audio.stations[this.audio.station]);
      if (this.save.story === 0 && !this.missions.active) {
        await this.hud.say('Zia Rina', 'Nico? Sei arrivato in stazione? Ti aspetto al Bar Aurora, in Piazza Garibaldi. Sì, quello del nonno. Vieni, ti spiego tutto.');
        this.missions.start(STORY[0]);
      }
    };
    t.querySelector('[data-new]').onclick = () => go(true);
    cont.onclick = () => go(false);
  }
  showEnding() {
    const e = $('#ending');
    e.hidden = false;
    this.paused = true;
    e.querySelector('button').onclick = () => { e.hidden = true; this.paused = false; this.persist(); };
  }
  pause(on) {
    const p = $('#pause');
    p.hidden = !on;
    this.paused = on;
    this.audio.suspend(on);
  }
  bindUi() {
    $('#pause [data-resume]').onclick = () => this.pause(false);
    $('#pause [data-save]').onclick = () => { this.persist(); this.hud.toast('Partita salvata'); this.pause(false); };
    $('#pause [data-phone]').onclick = () => { this.pause(false); this.hud.toggle('phone'); this.phone.tab = 'opzioni'; this.phone.render(); };
    $('#map [data-close]').onclick = () => this.hud.close();
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.persist(); if (!this.paused && $('#title').hidden) this.pause(true); } });
    addEventListener('pagehide', () => this.persist());
    addEventListener('pointerdown', () => this.audio.start(), { once: true });
    setInterval(() => { if (!this.paused) this.persist(); }, 20000);
  }

  /* ---------------------------------------------------------------- the loop */
  frame(t) {
    this.timer.update(t);
    let dt = Math.min(0.05, this.timer.getDelta());
    const inp = this.input;
    inp.poll();
    if (inp.pressed('pause')) {
      if (this.hud.open) this.hud.close();
      else if ($('#title').hidden && $('#ending').hidden) this.pause(!$('#pause').hidden ? false : true);
    }
    const blocked = this.paused || this.talking || !$('#mini-game').hidden;
    if (!blocked) {
      if (this.slowmo > 0) { this.slowmo -= dt; dt *= 0.45; if (this.slowmo <= 0) { document.body.classList.remove('slowmo'); this.hud.toast('Fine dell\'effetto caffè'); } }
      this.dt = dt;
      this.time += dt;
      this.save.clock += dt * (this.interior?.sitting ? 20 : 1);
      this.save.energy = Math.max(0, this.save.energy - dt * 0.012);
      this.step(dt);
    } else if (this.hud.open === 'map') this.hud.drawMap();
    else if (this.talking && this.player) { this.rig.update(0, inp); this.hud.update(0); }
    if (inp.pressed('map') && $('#title').hidden && !this.talking) this.hud.toggle('map');
    if (inp.pressed('phone') && $('#title').hidden && !this.talking) this.hud.toggle('phone');
    this.engine.setTime(this.save.clock, this.focus);
    this.audio.tick(!this.paused && (!!this.player.vehicle || this.events.on.notte) && !this.interior);
    this.engine.render(this.interior ? this.interior.scene : null);
    inp.flush();
  }

  step(dt) {
    const inp = this.input, pl = this.player;
    // one-shot keys
    if (inp.pressed('horn')) { this.audio.horn(null, 1, this.save.upgrades.clacson); this.honk(); }
    if (inp.pressed('radio')) { const n = this.audio.nextStation(); this.save.radio = this.audio.station; this.hud.ticker(n); }
    if (inp.pressed('coffee')) this.drinkRistretto();
    if (inp.pressed('action')) this.action();
    if (this.talking) return;
    pl.update(dt, inp, this.rig.yaw + Math.PI);
    this.rig.update(dt, inp);
    if (this.interior) { this.interiors.update(dt); this.hud.update(dt); this.prompt(); return; }
    this.parked.update(dt);
    this.traffic.update(dt);
    this.events.update(dt);
    for (const m of [...this.movers]) m.update(dt);
    for (const p of this.extras) if (Math.hypot(p.root.position.x - this.focus.x, p.root.position.z - this.focus.z) < 120 || p.root.parent !== this.engine.scene) p.update(dt);
    this.missions.updateAnolini(dt);
    this.updateDoors();
    this.updateBeacons(dt);
    this.updateGps(dt);
    this.rules(dt);
    this.hud.update(dt);
    this.prompt();
    if (this.windsock) this.windsock.rotation.y = 0.8 + Math.sin(this.time * 0.3) * 0.2;
  }

  /* ---------------------------------------------------------------- what is within reach */
  reach() {
    const pl = this.player, p = pl.pos;
    if (this.interior) {
      const a = this.interiors.nearAct(p);
      return a ? { kind: 'act', a, text: a.label } : null;
    }
    if (pl.vehicle) {
      const v = pl.vehicle;
      const side = this.sideAt(v.pos, 6);
      if (side && v.kind !== 'plane') return side;
      if (v.airborne || Math.abs(v.speed) > 1.5) return null;
      return { kind: 'leave', text: `Scendi da: ${NAMES[v.id]}` };
    }
    const st = this.missions.available();
    if (st) {
      const sp = this.missions.startPoint(st.m);
      if (Math.hypot(sp.x - p.x, sp.z - p.z) < 3.2) {
        return st.missing.length
          ? { kind: 'locked', text: `${WHO[st.m.who]}: «${st.m.title}» · serve ${st.missing.join(' e ')}` }
          : { kind: 'mission', m: st.m, text: `Parla con ${WHO[st.m.who]} · ${st.m.title}` };
      }
    }
    const side = this.sideAt(p, 3.5);
    if (side) return side;
    const d = this.doorNear(p);
    if (d) return d;
    const v = this.parked.nearest(p);
    if (v) return { kind: 'vehicle', v, text: `Sali: ${NAMES[v.id]}${v.ai ? ' (c\'è qualcuno alla guida!)' : ''}` };
    const w = this.traffic.nearestWalker(p);
    if (w) return { kind: 'chat', w, text: 'Saluta' };
    return null;
  }
  prompt() {
    const r = this.talking ? null : this.reach();
    this.hud.prompt(r?.text || '');
  }
  doorNear(p) {
    for (const [id, d] of this.doors) {
      const pl = this.world.byId[id];
      const [x, z, yaw] = pl.door;
      const fx = x + Math.sin(yaw) * 1.0, fz = z + Math.cos(yaw) * 1.0;
      if (Math.hypot(fx - p.x, fz - p.z) > 2.4) continue;
      const open = this.canEnter(pl);
      return { kind: 'door', place: pl, open, text: open === true ? `Entra: ${pl.name}` : `${pl.name} · ${open}` };
    }
    return null;
  }
  /** true, or the reason the door is shut. */
  canEnter(pl) {
    const m = this.save.clock;
    if (pl.id === 'casa' || pl.id === 'officina') return true;
    if (pl.id === 'aurora') return this.save.story >= 1 ? true : 'chiuso da due anni';
    if (pl.id === 'duomo') { const t = minuteOfDay(m); return t > 7 * 60 && t < 19 * 60 ? true : 'apre alle 7:00'; }
    if (pl.week) return isOpen(pl.week, m) ? true : `chiuso · apre fra ${Math.round(opensIn(pl.week, m) / 6) / 10} h`;
    return 'chiuso';
  }
  openText(pl) {
    if (!pl.week) return '';
    const m = this.save.clock;
    if (!isOpen(pl.week, m)) return 'Chiuso';
    const now = Math.floor(m);
    for (let k = 1; k < 24 * 60; k++) if (!isOpen(pl.week, now + k)) return `Aperto fino alle ${clockText(now + k)}`;
    return 'Aperto';
  }
  sideAt(p, r) {
    const s = this.save, ev = this.events;
    const spots = [];
    if (s.story > 4) spots.push({ kind: 'corsa', at: this.missions.place('piazza-matteotti'), text: `Corsa di Giada ${Math.min(2, Object.keys(s.races).length) + 1} · bici da corsa` });
    if (s.story > 5) spots.push({ kind: 'volo', at: this.missions.airfield().hangar, text: `Anelli di Tullio ${Math.min(2, Object.keys(s.flights).length) + 1}` });
    if ((ev.on.notte || ev.festa) && ev.stage) spots.push({ kind: 'ballo', at: ev.stage, text: 'Sfida di ballo sul palco' });
    if (ev.on.raduno && ev.raduno_at) spots.push({ kind: 'raduno', at: ev.raduno_at, text: 'Giro della Bassa (con un\'auto d\'epoca)' });
    for (const sp of spots) if (Math.hypot(sp.at.x - p.x, sp.at.z - p.z) < r) return sp;
    return null;
  }

  /* ---------------------------------------------------------------- the action button */
  async action() {
    if (this.talking || this.busy) return;
    const r = this.reach();
    if (!r) return;
    this.busy = true;
    try {
      switch (r.kind) {
        case 'leave': this.player.leave(); break;
        case 'vehicle': this.player.enter(r.v); this.hud.toast(`${NAMES[r.v.id]}${r.v.kind === 'plane' ? ': Shift per il gas, spazio per decollare' : r.v.kind === 'balloon' ? ': spazio o SU per salire, Q o GIÙ per scendere' : ''}`); break;
        case 'mission': this.missions.start(r.m); break;
        case 'locked': this.hud.toast('Torna quando hai quello che serve: soldi con le consegne, fama con tutto il resto.'); break;
        case 'door':
          if (r.open === true) { this.hud.fade(true); await wait(220); this.interiors.enter(r.place); this.hud.fade(false); this.enteredInterior(); }
          else this.hud.toast(`${r.place.name}: ${r.open}`);
          break;
        case 'chat': this.chat(r.w); break;
        case 'act': await this.useAct(r.a); break;
        case 'corsa': this.missions.side('corsa', Math.min(2, Object.keys(this.save.races).length)).then(() => {}); this.ensureBike(); break;
        case 'volo': this.missions.side('volo', Math.min(2, Object.keys(this.save.flights).length)); this.hud.toast('Sali sull\'ultraleggero e passa negli anelli'); break;
        case 'ballo': await this.dance(); break;
        case 'raduno': await this.radunoRace(); break;
        default: break;
      }
    } finally { this.busy = false; }
  }
  ensureBike() {
    if (this.player.vehicle?.kind === 'bike') return;
    const at = this.missions.place('piazza-matteotti');
    const b = this.missions.spawnAt('bici_corsa', this.missions.offset(at, -4, 2), 'bici_giada', { paint: '#e0e0e0' });
    this.player.enter(b);
  }
  chat(w) {
    const lines = ['Buongiorno!', 'Ciao bèl!', 'Hai visto che nebbia stamattina?', 'Il Bar Aurora riapre? Era ora!', 'Vai piano con quella bici, eh.',
      'Mio nonno diceva: a Borgo tutte le strade portano al Duomo.', 'Domenica c\'è il raduno, vieni?', 'Che caldo… ci vuole un gelato.'];
    const l = this.save.story >= 3 ? lines : lines.filter((x) => !x.includes('Aurora'));
    w.chat = 2.5;
    w.p.root.rotation.y = Math.atan2(this.player.pos.x - w.pos.x, this.player.pos.z - w.pos.z);
    w.p.play('wave');
    this.hud.bubble(w.pos, l[Math.floor(Math.random() * l.length)]);
    if (!this.save.seen.includes('chat')) { this.save.seen.push('chat'); this.save.fame += 1; }
  }
  honk() {
    const pl = this.player;
    for (const w of this.traffic.people) {
      if (Math.hypot(w.pos.x - pl.focus.x, w.pos.z - pl.focus.z) < 12 && Math.random() < 0.5) { w.p.play('wave'); w.chat = 1.5; this.hud.bubble(w.pos, this.save.upgrades.clacson ? 'Bel clacson!' : 'Ciao!'); break; }
    }
  }
  drinkRistretto() {
    if (this.slowmo > 0) return;
    if (this.save.coffee <= 0) { this.hud.toast('Niente caffè in tasca: passa da un bar.'); return; }
    this.save.coffee -= 1;
    this.slowmo = 10;
    document.body.classList.add('slowmo');
    this.audio.espresso();
    this.hud.toast('☕ Caffè ristretto: il mondo rallenta per 10 secondi');
  }

  /* ---------------------------------------------------------------- inside */
  enteredInterior() {
    const t = this.traffic;
    if (t.heat) {
      // the bar hides you: nobody gets fined over a cappuccino
      t.heat = 0;
      t.calm();
      for (const v of t.vigili) v.dispose();
      t.vigili.length = 0;
      this.hud.toast('Ti nascondi dietro il bancone. I vigili tirano dritto.', 'good');
    }
    t.clear();
    this.persist();
  }
  baristaFor(place) {
    const kinds = ['npc_donna_caschetto', 'npc_uomo', 'npc_donna', 'npc_uomo_barba', 'npc_donna_gonna'];
    return kinds[hash(place.id) % kinds.length];
  }
  async useAct(a) {
    const c = this.interior, s = this.save;
    const place = c.place;
    if (a.act === 'parla') {
      const lines = {
        rina: ['L\'Aurora è di nuovo viva. Il caffè per te è sempre gratis, ricordatelo.', 'Hai mangiato? Vai a prenderti un panino, sei pelle e ossa.'],
        bruno: ['Il motore fa un rumore? Allora è vivo.', 'Ho una vernice nuova che ti starebbe benissimo.'],
        ermes: ['La pazienza è la virtù dei forti. E di chi guida dietro un trattore.', 'Lo sai che San Donnino è il patrono di Fidenza? Il 9 ottobre facciamo festa.'],
      }[a.who] || ['Ciao!'];
      await this.hud.say(WHO[a.who] || a.who, lines[Math.floor(Math.random() * lines.length)]);
      return;
    }
    if (a.act === 'bancone') return this.counter(place, c.type);
    if (a.act === 'tavolo') {
      const choice = await this.hud.menu('Siediti un po\'', 'Il tempo passa più in fretta', [
        { label: 'Un\'ora', note: 'Guardi la gente passare' }, { label: `Fino alle 18:00`, note: 'L\'ora dell\'aperitivo' }, { label: 'Fino alle 21:00', note: 'Sera' }]);
      if (!choice) return;
      const add = choice.label === 'Un\'ora' ? 60 : choice.label.includes('18') ? untilTime(s.clock, 18) : untilTime(s.clock, 21);
      this.hud.fade(true); await wait(400);
      s.clock += add;
      s.energy = Math.min(100, s.energy + add / 6);
      this.hud.fade(false);
      this.hud.toast(`Sono le ${clockText(s.clock)}`);
      return;
    }
    if (a.act === 'biliardino') {
      const goals = await biliardino(this.audio);
      if (goals >= 3) { s.money += 5; s.fame += 1; this.hud.toast('Vinto al biliardino: il perdente paga, +€ 5', 'good'); }
      return;
    }
    if (a.act === 'jukebox') { const n = this.audio.nextStation(); this.hud.ticker(n); this.hud.toast(`Jukebox: ${n}`); return; }
    if (a.act === 'letto') {
      const choice = await this.hud.menu('Il letto del nonno', 'Dormire salva la partita', [
        { label: 'Dormi fino alle 7:00', note: 'Energia piena' }, { label: 'Riposa fino alle 19:00', note: 'Per la sera' }]);
      if (!choice) return;
      this.hud.fade(true); await wait(600);
      s.clock += untilTime(s.clock, choice.label.includes('7:00') ? 7 : 19) || DAY;
      s.energy = 100;
      this.persist();
      this.hud.fade(false);
      this.hud.toast(`Buongiorno! Sono le ${clockText(s.clock)}. Partita salvata.`, 'good');
      return;
    }
    if (a.act === 'pc') { this.hud.toggle('phone'); this.phone.tab = 'me'; this.phone.render(); return; }
    if (a.act === 'moka') {
      if (s.coffee >= 5) { this.hud.toast('Hai già cinque caffè in tasca. Basta così.'); return; }
      this.audio.espresso(); s.coffee += 1; s.stats.coffees += 1;
      this.hud.toast('La moka borbotta: +1 caffè ristretto');
      return;
    }
    if (a.act === 'gatto') {
      this.audio.purr();
      const day = Math.floor(s.clock / DAY);
      if (s.cat !== day) { s.cat = day; s.fame += 1; s.energy = Math.min(100, s.energy + 15); this.hud.toast('Brodo fa le fusa. +15 energia, +1 fama', 'good'); }
      else this.hud.toast('Brodo fa le fusa, poi ti ignora.');
      return;
    }
    if (a.act === 'garage') return this.garage();
    if (a.act === 'candele') {
      if (s.money < 1) return;
      const day = Math.floor(s.clock / DAY);
      s.money -= 1;
      if (!s.seen.includes(`candela${day}`)) { s.seen.push(`candela${day}`); s.fame += 2; }
      this.audio.bell();
      this.hud.toast('Una candela accesa per il nonno. (€ 1)', 'good');
      return;
    }
    if (a.act === 'reliquia') {
      await this.hud.say('Teca di San Donnino', 'Donnino, cubiculario dell\'imperatore Massimiano, si convertì e fu martirizzato qui sulla via Emilia nel 304. Il borgo nato intorno alla sua tomba si chiamò Borgo San Donnino fino al 1927, quando tornò al nome romano: Fidentia, Fidenza.');
    }
  }
  async counter(place, type) {
    const s = this.save, m = s.clock;
    const menuKey = type === 'osteria' ? 'osteria' : MENU[place.kind] ? place.kind : 'bar';
    const reopened = place.id === 'aurora' && s.story >= 10;
    const items = MENU[menuKey].map((it) => {
      const free = reopened;
      const t = minuteOfDay(m) / 60;
      const off = it.hours && (t < it.hours[0] || t >= it.hours[1]);
      return { ...it, price: free ? 0 : it.price, disabled: off || (!free && s.money < it.price), note: off ? 'Solo dalle 18 alle 21' : it.note };
    });
    if (place.cat === 'food' && !this.missions.working && !this.missions.active) items.push({ id: 'lavoro', label: '🛵 Prendi una consegna', note: `Paga a distanza, mancia se arrivi presto${this.events.aperitivo ? ' · aperitivo: mance doppie' : ''}` });
    items.push({ id: 'gossip', label: '🗨️ Chiedi un pettegolezzo', note: 'Gratis, e a volte utile' });
    const who = place.id === 'aurora' ? (reopened ? 'Lalla' : 'Zia Rina') : 'Al banco';
    const pick = await this.hud.menu(place.name, `${who} · ${this.openText(place) || ''}`, items);
    if (!pick) return;
    if (pick.id === 'lavoro') {
      this.hud.toast('Esci dal locale: il pacco è pronto. Vai!');
      this.interiors.leave();
      this.missions.job(place);
      return;
    }
    if (pick.id === 'gossip') {
      const a = Math.random() < 0.55 ? this.missions.gossipHint(this.focus) : null;
      if (a) await this.hud.say(who, `Dicono che ${a.roof ? 'su un tetto alto' : 'vicino a ' + a.where} ci sia qualcosa che luccica. Un anolino d'oro, figurati! L'ho segnato sul tuo telefono.`);
      else await this.hud.say(who, GOSSIP[Math.floor(Math.random() * GOSSIP.length)]);
      return;
    }
    s.money -= pick.price;
    s.energy = Math.min(100, s.energy + (pick.energy || 0));
    if (pick.coffee) { s.coffee = Math.min(5, s.coffee + pick.coffee); s.stats.coffees += 1; this.audio.espresso(); }
    if (pick.fame) s.fame += pick.fame;
    const key = `bar:${place.id}`;
    if (!s.bars.includes(place.id)) { s.bars.push(place.id); s.fame += 1; this.hud.toast(`Nuovo locale: ${place.name} (+1 fama)`, 'good'); }
    this.hud.toast(`${pick.label}${pick.price ? ` · ${euro(pick.price)}` : ' · offre la casa'}`);
    void key;
  }
  async garage() {
    const s = this.save, up = s.upgrades;
    const v = this.parked.used;
    const items = [
      { id: 'ripara', label: 'Ripara l\'ultimo mezzo usato', price: 20, note: v ? `${NAMES[v.id]} · ${Math.round(v.health)}%` : 'Nessun mezzo', disabled: !v || s.money < 20 },
      { id: 'vernice', label: 'Vernice nuova', price: 60, note: 'Un colore a caso tra i più belli di Bruno', disabled: !v || v.kind !== 'car' || s.money < 60 },
      { id: 'motore', label: `Motore truccato (livello ${up.motore + 1})`, price: 250 * (up.motore + 1), note: '+12% di velocità su ogni mezzo', disabled: up.motore >= 3 || s.money < 250 * (up.motore + 1) },
      { id: 'clacson', label: 'Clacson musicale', price: 40, note: 'Fa sorridere i passanti', disabled: up.clacson || s.money < 40 },
    ];
    const pick = await this.hud.menu('Officina Bruno', 'Pagamento in contanti, grazie', items);
    if (!pick) return;
    s.money -= pick.price;
    if (pick.id === 'ripara') v.health = 100;
    if (pick.id === 'vernice') {
      const col = ['#c1121f', '#003049', '#fcbf49', '#2a9d8f', '#e76f51', '#6a4c93', '#111111'][Math.floor(Math.random() * 7)];
      v.root.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (m.name.startsWith('vernice')) m.color.set(col); });
    }
    if (pick.id === 'motore') up.motore += 1;
    if (pick.id === 'clacson') up.clacson = true;
    this.audio.coin();
    this.hud.toast(`Bruno: «Fatto. ${pick.label}.»`, 'good');
    this.persist();
  }
  async dance() {
    const r = await danceOff(this.audio);
    const fame = Math.round(r * 6);
    this.save.fame += fame;
    this.save.stats.dances += 1;
    if (fame) this.hud.toast(`+${fame} fama: la piazza applaude`, 'good');
  }
  async radunoRace() {
    const v = this.player.vehicle;
    if (!v || v.id !== 'epoca') { this.hud.toast('Sali su una delle auto d\'epoca: il proprietario te la presta.'); return; }
    const M = this.missions;
    if (M.active || M.working) return;
    M.working = 'raduno';
    try {
      const t = await M.race(M.circuit(this.events.raduno_at, 7, 900, 'raduno'), { label: 'Giro della Bassa', time: 240 });
      M.reward(80, 5);
      this.hud.toast(`Giro della Bassa in ${Math.floor(t / 60)}:${String(Math.round(t % 60)).padStart(2, '0')}`, 'good');
    } catch { this.hud.toast('Giro della Bassa: tempo scaduto', 'bad'); }
    finally { M.working = null; M.cleanup(); this.hud.objective(''); this.hud.timer(null); }
  }

  /* ---------------------------------------------------------------- doors, beacons, navigator */
  updateDoors() {
    this.doorTimer = (this.doorTimer || 0) - this.dt;
    if (this.doorTimer > 0) return;
    this.doorTimer = 0.5;
    const f = this.focus;
    const near = new Set();
    for (const p of this.world.places) {
      if (!p.door || !(p.cat === 'food' || p.cat === 'story' || p.id === 'duomo')) continue;
      if (p.id === 'cantiere') continue;
      if (Math.hypot(p.x - f.x, p.z - f.z) > 70) continue;
      near.add(p.id);
      const open = this.canEnter(p) === true;
      let d = this.doors.get(p.id);
      if (!d) {
        const [x, z, yaw] = p.door;
        const g = new Group();
        const frame = this.assets.prop('porta');
        g.add(frame);
        const l = label(p.name, p.cat === 'story' ? '#b4471f' : '#1d1f24');
        l.position.set(0, 3.3, 0.3);
        g.add(l);
        g.position.set(x, this.world.groundAt(x + Math.sin(yaw) * 0.8, z + Math.cos(yaw) * 0.8), z);
        g.rotation.y = yaw;
        this.engine.scene.add(g);
        d = { g, frame, open: null };
        this.doors.set(p.id, d);
      }
      if (d.open !== open) {
        d.open = open;
        d.frame.visible = open;
      }
    }
    for (const [id, d] of this.doors) if (!near.has(id)) { this.engine.scene.remove(d.g); this.doors.delete(id); }
  }
  updateBeacons(dt) {
    const want = new Map();
    const st = this.missions.available();
    if (st && !st.m.auto) want.set('story', { p: this.missions.startPoint(st.m), color: '#f2b705', glyph: '!' });
    if (this.mark) want.set('mark', { p: this.mark, color: '#7b4dff', glyph: '▼' });
    if (!this.missions.active && !this.missions.working) {
      const s = this.save, ev = this.events;
      if (s.story > 4) want.set('corsa', { p: this.missions.place('piazza-matteotti'), color: '#16a39a', glyph: '🚲' });
      if (s.story > 5) want.set('volo', { p: this.missions.airfield().hangar, color: '#3a86ff', glyph: '✈' });
      if ((ev.on.notte || ev.festa) && ev.stage) want.set('ballo', { p: ev.stage, color: '#e84393', glyph: '♪' });
      if (ev.on.raduno && ev.raduno_at) want.set('raduno', { p: ev.raduno_at, color: '#e76f51', glyph: '🏁' });
    }
    for (const [k, b] of this.beacons) if (!want.has(k) || b.key !== `${want.get(k).p.x},${want.get(k).p.z}`) { this.engine.scene.remove(b.g); this.beacons.delete(k); }
    for (const [k, w] of want) {
      if (this.beacons.has(k)) continue;
      const g = beacon(w.color, w.glyph);
      g.position.set(w.p.x, this.world.groundAt(w.p.x, w.p.z), w.p.z);
      this.engine.scene.add(g);
      this.beacons.set(k, { g, key: `${w.p.x},${w.p.z}` });
    }
    for (const [, b] of this.beacons) {
      b.g.icon.position.y = 3.4 + Math.sin(this.time * 3) * 0.25;
      const d = Math.hypot(b.g.position.x - this.focus.x, b.g.position.z - this.focus.z);
      b.g.icon.scale.setScalar(Math.max(1.4, d * 0.035));
      b.g.visible = d > 7;   // up close the person or the door speaks for itself
    }
    // the person who gives the next mission waits by the marker
    if (st && !st.m.auto && st.m.who !== 'valcavi') {
      const sp = this.missions.startPoint(st.m);
      if (!this.giver || this.giver.key !== st.m.id) {
        if (this.giver) { this.engine.scene.remove(this.giver.p.root); this.extras.splice(this.extras.indexOf(this.giver.p), 1); }
        const p = this.assets.person(st.m.who === 'ivo' ? 'npc_uomo_cappello' : st.m.who, 11);
        p.root.position.set(sp.x + 1.4, this.world.groundAt(sp.x + 1.4, sp.z + 0.6), sp.z + 0.6);
        p.play('idle');
        this.engine.scene.add(p.root);
        this.extras.push(p);
        this.giver = { p, key: st.m.id };
      }
      const p = this.giver.p;
      p.root.rotation.y = Math.atan2(this.focus.x - p.root.position.x, this.focus.z - p.root.position.z);
      p.play(Math.hypot(this.focus.x - sp.x, this.focus.z - sp.z) < 12 ? 'wave' : 'idle');
    } else if (this.giver) {
      this.engine.scene.remove(this.giver.p.root);
      this.extras.splice(this.extras.indexOf(this.giver.p), 1);
      this.giver = null;
    }
  }
  setWaypoint(x, z, quiet = false) {
    this.gps.target = { x, z };
    this.gps.when = 0;
    this.routeNow();
    if (!quiet) this.hud.toast('Navigatore impostato');
  }
  routeNow() {
    const t = this.gps.target;
    if (!t) return;
    const f = this.focus;
    const path = this.world.route(f.x, f.z, t.x, t.z, !!this.player.vehicle && this.player.vehicle.kind === 'car');
    this.gps.line = path ? [[f.x, f.z], ...path.map((i) => this.world.nodes[i]), [t.x, t.z]] : [[f.x, f.z], [t.x, t.z]];
  }
  updateGps(dt) {
    const t = this.gps.target;
    if (!t) return;
    const f = this.focus;
    if (Math.hypot(t.x - f.x, t.z - f.z) < 15) { this.gps.clear(); return; }
    this.gps.when -= dt;
    if (this.gps.when <= 0) { this.gps.when = 2.5; this.routeNow(); }
  }
  /** Everything the maps show. big: the full map (more labels). */
  markers(big = false) {
    const out = [];
    const f = this.focus, s = this.save;
    if (this.mark) out.push({ x: this.mark.x, z: this.mark.z, color: '#7b4dff', r: 8, glyph: '▼', glyphColor: '#fff', pulse: true, edge: true, label: this.mark.label, big: true });
    if (this.gps.target) out.push({ x: this.gps.target.x, z: this.gps.target.z, color: '#7b4dff', r: 5, edge: true });
    const st = this.missions.available();
    if (st && !this.missions.active) { const p = this.missions.startPoint(st.m); out.push({ x: p.x, z: p.z, color: '#f2b705', r: 8, glyph: '!', edge: true, label: `${WHO[st.m.who]}: ${st.m.title}`, big: true }); }
    for (const id of ['casa', 'officina']) { const p = this.world.byId[id]; out.push({ x: p.door[0], z: p.door[1], color: '#ffffff', r: 6, glyph: id === 'casa' ? '⌂' : '🔧', label: p.name, big: true }); }
    const af = this.missions.airfield().hangar;
    out.push({ x: af.x, z: af.z, color: '#3a86ff', r: 6, glyph: '✈', glyphColor: '#fff', label: 'Campo volo di Tullio', big: true, edge: big });
    const au = this.world.byId.aurora;
    out.push({ x: au.door[0], z: au.door[1], color: '#ff7a1a', r: 7, glyph: '☕', label: 'Bar Aurora', big: true });
    if (s.story > 4) { const p = this.missions.place('piazza-matteotti'); out.push({ x: p.x, z: p.z, color: '#16a39a', r: 6, glyph: '🚲', label: 'Corse di Giada' }); }
    if (this.events.stage && (this.events.on.notte || this.events.festa)) out.push({ x: this.events.stage.x, z: this.events.stage.z, color: '#e84393', r: 7, glyph: '♪', glyphColor: '#fff', label: 'Notte Bianca', big: true });
    if (this.events.raduno_at && this.events.on.raduno) out.push({ x: this.events.raduno_at.x, z: this.events.raduno_at.z, color: '#e76f51', r: 7, glyph: '🏁', label: 'Raduno d\'epoca', big: true });
    const m = s.clock;
    for (const p of this.world.places) {
      if (p.cat !== 'food' || !p.door) continue;
      const d = Math.hypot(p.x - f.x, p.z - f.z);
      if (!big && d > 400) continue;
      const open = isOpen(p.week, m);
      out.push({ x: p.door[0], z: p.door[1], color: open ? '#2fbf71' : '#9aa0a6', r: big ? 4.5 : 3.5, shape: 'square', label: big && open ? p.name : '' });
    }
    for (const a of this.missions.anolini) if ((s.hints || []).includes(a.id) && !s.anolini.includes(a.id)) out.push({ x: a.x, z: a.z, color: '#f2c14e', r: 5, glyph: '?', label: 'Anolino d\'oro', big: true });
    for (const v of this.traffic.vigili) out.push({ x: v.v.pos.x, z: v.v.pos.z, color: Math.sin(this.time * 10) > 0 ? '#3170ff' : '#ff3b3b', r: 5, edge: true });
    const own = this.parked.byTag('motocarro');
    if (own && own !== this.player.vehicle) out.push({ x: own.pos.x, z: own.pos.z, color: '#3a8f5c', r: 5, glyph: 'M', glyphColor: '#fff', label: 'Il tuo motocarro' });
    return out;
  }

  /* ---------------------------------------------------------------- rules of the road */
  offence(kind, pos) {
    const t = this.traffic;
    const seen = t.seen(pos) || (t.heat > 0);
    const before = t.heat;
    t.heat = addHeat(t.heat, kind, seen);
    if (t.heat > before) {
      t.unseen = 0;
      this.hud.toast(`🚨 ${OFFENCE[kind].text}: i vigili ti hanno visto`, 'bad');
      this.audio.siren(true);
    }
  }
  rules(dt) {
    const v = this.player.vehicle;
    if (!v || v.kind === 'plane' || v.kind === 'balloon') return;
    this.ruleTimer = (this.ruleTimer || 0) - dt;
    if (this.ruleTimer > 0) return;
    this.ruleTimer = 0.5;
    const kmh = Math.abs(v.speed) * 3.6;
    const W = this.world;
    // speeding in town, near a vigile
    const nearWatcher = this.watchers.some((w) => Math.hypot(w.x - v.pos.x, w.z - v.pos.z) < 60);
    if (kmh > 70 && nearWatcher && v.kind === 'car') this.offence('velocita', v.pos);
    // a car in the pedestrian heart of the centre
    if (v.kind === 'car' && !v.two && nearWatcher) {
      const n = W.nearestNode(v.pos.x, v.pos.z, () => true, 30);
      if (n >= 0 && W.adj[n].every(([, , ri]) => W.roads[ri][2] === 0)) this.offence('ztl', v.pos);
    }
    // the bar's own owner notices: the vigile in the square smiles at the motocarro
  }
  busted() {
    const t = this.traffic, s = this.save;
    const fine = fineFor(t.heat);
    s.money = Math.max(0, s.money - fine);
    s.stats.fines += 1;
    t.heat = 0;
    t.calm();
    for (const v of t.vigili) v.dispose();
    t.vigili.length = 0;
    t.caught = 0;
    this.hud.toast(`Fermato dai vigili: multa di ${euro(fine)}`, 'bad');
    this.hud.say('Vigile Pelosi', `Patente e libretto. Mh. Sono ${euro(fine)}, e salutami la Rina.`);
    this.audio.fail();
  }
  planeCrash(v) {
    v.crashed = false;
    const af = this.missions.airfield();
    this.hud.fade(true);
    this.audio.crash(20);
    setTimeout(() => {
      this.player.vehicle = null;
      v.unseat();
      v.airborne = false;
      v.pitch = 0; v.roll = 0; v.speed = 0; v.vel.set(0, 0, 0); v.health = 100;
      v.place(af.start.x, af.start.z, af.yaw, null, this.world);
      this.player.place(af.hangar.x + 3, af.hangar.z + 3);
      this.engine.scene.add(this.player.root);
      this.player.person.play('idle');
      this.save.money = Math.max(0, this.save.money - 50);
      this.hud.fade(false);
      this.hud.say('Tullio, il Barone', 'Atterraggio… creativo. Ti ho ripescato io col trattore. L\'aereo lo sistemo: cinquanta euro, prezzo d\'amico.');
      this.missions.abort('atterraggio brusco');
      this.audio.engine(null);
    }, 700);
  }
  radio(text) { this.hud.ticker(text); }
  onLanded(v) { if (v.kind === 'plane') this.hud.toast('Atterrato!'); }
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// keep a reference for debugging and the tests
void pushBoxes; void loadGLB; void phone;
new Game().boot().catch((e) => {
  console.error(e);
  loader.classList.add('error');
  status('Qualcosa non va nel caricamento. Ricarica la pagina.');
});
