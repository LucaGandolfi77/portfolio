/**
 * The story of FIDENZA APERTA, the jobs you can repeat, and the golden anolini
 * hidden around town. Missions are written as plain async scripts over a few
 * steps (go there, talk, race, follow, carry with care); a failed step throws
 * and the mission can be tried again from its marker.
 *
 * The people and the businesses of the story are invented; the streets,
 * squares and monuments are the real ones of Fidenza.
 */
import { Vector3 } from '../vendor/three.js';
import { Vehicle } from './vehicles.js';
import { rng, deliveryPay, minuteOfDay, euro, DAY } from './logic.js';

export const WHO = {
  nico: 'Nico', rina: 'Zia Rina', bruno: 'Bruno', giada: 'Giada', ermes: 'Don Ermes', valcavi: 'Ing. Valcavi',
  tullio: 'Tullio, il Barone', vigile: 'Vigile Pelosi', lalla: 'Lalla', ivo: 'Ivo del banco', radio: 'Radio Stirone',
};

class Fail extends Error {}

/* ------------------------------------------------------------------ story */
// Each mission: who gives it, where, what it needs, and its script.
export const STORY = [
  {
    id: 'ritorno', title: 'Ritorno a Borgo', who: 'rina', at: 'aurora', auto: true,
    brief: 'Nico torna a Fidenza: la zia Rina lo aspetta davanti al vecchio Bar Aurora.',
    async run(M) {
      M.objective('Raggiungi il Bar Aurora in Piazza Garibaldi');
      await M.goto(M.door('aurora'), { r: 5, label: 'Bar Aurora' });
      const R = M.npcAt('rina', 'aurora');
      await M.say('rina', 'Nico! Lasciati guardare. Sei sempre più alto e sempre più magro. Mangi?');
      await M.say('nico', 'Ciao zia. Il bar… è ancora chiuso?');
      await M.say('rina', 'Da due anni, da quando il nonno non c\'è più. E adesso l\'ingegner Valcavi lo vuole comprare per farci un parcheggio con un negozio di sigarette elettroniche.');
      await M.say('rina', 'Io però ho un\'idea: lo riapriamo noi due. Per la Festa di San Donnino.');
      const c = await M.say('nico', 'Per riaprire servono soldi e mezzo paese dalla nostra parte…', ['Allora cominciamo', 'E da dove?']);
      await M.say('rina', c ? 'Da qui. Un caffè alla volta. Tieni: le chiavi di casa del nonno, sopra Piazza Verdi. Il letto è comodo, il gatto un po\' meno.' : 'Bravo. Tieni: le chiavi di casa del nonno, sopra Piazza Verdi. Il letto è comodo, il gatto un po\' meno.');
      await M.say('rina', 'Il telefono ti dirà cosa c\'è aperto e dove. E la sera, dopo le sei, tutti i bar si riempiono per l\'aperitivo: è lì che si conosce la gente.');
      M.drop(R, 8);
      M.reward(20, 2);
      M.tip('Premi M (o MAPPA) per la mappa: toccala per tracciare un percorso. Il telefono (T) ha i bar aperti adesso.');
    },
  },
  {
    id: 'motocarro', title: 'Il motocarro del nonno', who: 'rina', at: 'aurora',
    brief: 'Bruno, il meccanico, ha rimesso in sesto il vecchio motocarro del bar.',
    async run(M) {
      await M.say('rina', 'Bruno ha finito di sistemare il motocarro del nonno. Vai a prenderlo in officina, di là dalla ferrovia. Prendi pure la bici qui davanti.');
      M.spawnNear('bici', 'aurora', 'bici_aurora');
      M.objective('Vai all\'Officina Bruno', 'Sali in bici con E (o AZIONE)');
      await M.goto(M.door('officina'), { r: 8, label: 'Officina Bruno' });
      const B = M.npcAt('bruno', 'officina');
      await M.say('bruno', 'Eccolo, il Nico! Il motocarro va come un orologio. Un orologio vecchio, ma va.');
      await M.say('bruno', 'Già che ci sei, porta al bar queste cassette di acqua minerale. E piano sulle buche: il vetro si rompe.');
      const moto = M.spawnNear('motocarro', 'officina', 'motocarro', { fixed: true, paint: '#3a8f5c' });
      M.drop(B, 4);
      M.objective('Sali sul motocarro');
      await M.until(() => M.player.vehicle === moto, 'Sali sul motocarro');
      await M.carry(M.door('aurora'), { label: 'Porta le cassette al Bar Aurora', fragile: 45 });
      M.save.owned = true;
      await M.say('rina', 'Sane e salve! Il motocarro adesso è tuo: lo trovi sempre qui davanti al bar.');
      M.reward(40, 3);
    },
  },
  {
    id: 'consegne', title: 'Il primo giro di consegne', who: 'rina', at: 'aurora',
    brief: 'Lalla, una barista del centro, cerca un rider per le consegne.',
    async run(M) {
      await M.say('rina', 'La Lalla cerca qualcuno per le consegne. È brava, è veloce, e conosce tutti. Ti aspetta in piazza.');
      const spot = M.offset(M.door('aurora'), 22, 10);
      M.objective('Trova Lalla in piazza');
      await M.goto(spot, { r: 4, label: 'Lalla' });
      const L = M.npcAt('lalla', spot);
      await M.say('lalla', 'Tu sei il nipote della Rina? Allora sei a posto. Tre consegne, tre indirizzi, il caffè non deve arrivare freddo.');
      M.drop(L, 6);
      for (let k = 0; k < 3; k++) await M.delivery({ from: spot, story: true, n: k + 1 });
      await M.say('lalla', 'Mica male! Quando riaprite l\'Aurora, al banco ci sto io. Intanto, se vuoi lavorare, chiedi una consegna in qualsiasi bar aperto.');
      M.reward(60, 5);
      M.tip('Lavoro: in ogni bar aperto, al banco, puoi prendere una consegna. All\'ora dell\'aperitivo le mance raddoppiano.');
    },
  },
  {
    id: 'grana', title: 'Il ladro di grana', who: 'ivo', at: 'piazza-garibaldi',
    brief: 'Al mercato hanno rubato una forma di Parmigiano.',
    async run(M) {
      const at = M.place('piazza-garibaldi');
      await M.say('ivo', 'Nico! Mi hanno portato via una forma intera, ventotto mesi! È scappato in scooter verso la via Emilia!');
      const thief = M.thief(at);
      M.objective('Insegui il ladro di grana', 'Avvicinati abbastanza per fermarlo');
      await M.chase(thief, { r: 5, time: 150, label: 'Ladro' });
      await M.say('nico', 'Fermo lì! Quella forma ha un proprietario.');
      thief.give();
      M.objective('Riporta la forma a Ivo');
      await M.carry(new Vector3(at.x, 0, at.z), { label: 'Ivo del banco', fragile: 0 });
      await M.say('ivo', 'Ventotto mesi, e neanche un graffio. Dì alla Rina che per l\'apertura il formaggio lo porto io. Gratis!');
      M.reward(80, 6);
    },
  },
  {
    id: 'giada', title: 'Giada in sella', who: 'giada', at: 'piazza-matteotti',
    brief: 'Giada corre in bici e ha mezzo paese che la segue sui social.',
    async run(M) {
      const at = M.place('piazza-matteotti');
      await M.say('giada', 'Ho sentito dell\'Aurora. Se mi batti in un giro del centro, faccio un video e lo vedono tutti. Se perdi… offri tu.');
      const bike = M.spawnAt('bici_corsa', M.offset(at, -4, 2), 'bici_giada', { paint: '#e0e0e0' });
      M.objective('Sali sulla bici da corsa');
      await M.until(() => M.player.vehicle === bike, 'Sali sulla bici da corsa');
      const route = M.circuit(at, 8, 520, 'centro');
      await M.race(route, { rival: 'giada', rivalSpeed: 8.6, label: 'Giro del centro', laps: 1 });
      await M.say('giada', 'Ok, ok, sei veloce. Il video sta già girando: "il nipote della Rina riapre l\'Aurora". Adesso tutti vogliono sapere quando.');
      M.reward(50, 8);
      M.tip('Le corse di Giada sono sempre aperte in Piazza Matteotti: cerca la bandierina.');
    },
  },
  {
    id: 'barone', title: 'Il Barone dell\'aria', who: 'tullio', at: 'airfield',
    brief: 'Tullio, vecchio amico del nonno, pilota un ultraleggero fuori città.',
    async run(M) {
      const af = M.airfield();
      M.objective('Raggiungi il campo volo di Tullio', 'Fuori città, verso est');
      await M.goto(af.hangar, { r: 14, label: 'Campo volo' });
      const T = M.npcAt('tullio', M.offset(af.hangar, 6, 0));
      await M.say('tullio', 'Il nipote del Gino! Tuo nonno era l\'unico che mi portava il caffè fin qui. Sali, ti insegno a volare.');
      await M.say('tullio', 'Tieni premuto CORRI (Shift) per dare gas sulla pista. Quando superi gli ottanta all\'ora, tira su (spazio o SU) e sei in aria.');
      await M.say('tullio', 'In volo: levetta su per salire, giù per scendere, ai lati per virare. Per atterrare: piano, dritto, ali in piano.');
      const plane = M.plane();
      M.drop(T, 30);
      M.objective('Sali sull\'ultraleggero');
      await M.until(() => M.player.vehicle === plane, 'Sali sull\'ultraleggero');
      const rings = M.skyRoute([af.end, M.place('duomo'), M.place('piazza-garibaldi'), M.place('stazione'), af.start], 60);
      await M.race(rings, { label: 'Anelli fino al Duomo', air: true, time: 300 });
      M.objective('Ora fotografa il cantiere di Valcavi', 'Passaci sopra sotto i 150 metri');
      const site = M.door('cantiere');
      await M.until(() => M.player.flying && Math.hypot(M.player.vehicle.pos.x - site.x, M.player.vehicle.pos.z - site.z) < 90 && M.player.vehicle.pos.y < 150,
        'Fotografa il cantiere', { mark: site, timeout: 400 });
      M.flash();
      await M.say('nico', 'Ma quello è… il plastico di un centro commerciale. Con l\'Aurora al posto dell\'ingresso!');
      M.objective('Atterra al campo volo');
      await M.until(() => M.player.vehicle === plane && !plane.airborne && Math.hypot(plane.pos.x - af.mid.x, plane.pos.z - af.mid.z) < 220 && Math.abs(plane.speed) < 2,
        'Atterra e fermati sulla pista', { mark: af.mid, timeout: 600 });
      await M.say('tullio', 'Un atterraggio da manuale. Quasi. Quando vuoi volare, l\'aereo è qui.');
      M.reward(100, 8);
      M.tip('Al campo volo puoi rifare le prove ad anelli di Tullio quando vuoi.');
    },
  },
  {
    id: 'fischietti', title: 'Fischietti', who: 'valcavi', at: 'aurora',
    brief: 'Valcavi passa al contrattacco.',
    async run(M) {
      const V = M.npcAt('valcavi', M.offset(M.door('aurora'), 6, 3));
      await M.say('valcavi', 'Ah, il ragazzo delle consegne. Ho fatto due telefonate: i vigili vogliono parlarti delle tue… manovre.');
      M.drop(V, 3);
      M.heat(3);
      M.objective('Semina i vigili', 'Fuori dalla loro vista, oppure dentro un bar');
      await M.until(() => M.game.traffic.heat === 0, 'Semina i vigili', { timeout: 400 });
      await M.say('rina', 'Ti ha mandato i vigili? Quell\'uomo ha il cuore di un parchimetro. Andiamo avanti.');
      M.reward(0, 5);
    },
  },
  {
    id: 'benedizione', title: 'La benedizione', who: 'rina', at: 'aurora', needs: { money: 400 },
    brief: 'L\'insegna nuova è pronta: serve la benedizione di Don Ermes.',
    async run(M) {
      await M.say('rina', 'L\'insegna nuova costa quattrocento euro. Bruno l\'ha fatta bellissima. E Don Ermes deve benedirla, se no porta sfortuna.');
      M.pay(400);
      M.objective('Vai a prendere Don Ermes al Duomo');
      await M.goto(M.door('duomo'), { r: 7, label: 'Duomo' });
      const E = M.npcAt('ermes', M.offset(M.door('duomo'), -3, 0));
      await M.say('ermes', 'Nico, figliolo. Vengo volentieri. Ma guida piano: ho il mal d\'auto da quando sono in seminario.');
      M.drop(E, 0.1);
      M.objective('Sali su un\'auto', 'Don Ermes viene con te');
      await M.until(() => M.player.vehicle && M.player.vehicle.kind === 'car' && !M.player.vehicle.two, 'Prendi un\'auto (non uno scooter)');
      M.passenger('ermes');
      await M.carry(M.door('aurora'), { label: 'Porta Don Ermes al Bar Aurora', fragile: 70, gentle: 14, who: 'ermes' });
      M.unpassenger();
      M.cheer('aurora', ['ermes', 'rina', 'bruno']);
      M.bells(3);
      await M.say('ermes', 'Benedico quest\'insegna, questo bancone e soprattutto la macchina del caffè. Amen.');
      await M.say('rina', 'Ecco, adesso manca solo la macchina del caffè. Quella vera, la Vittoria del nonno… è sparita dal magazzino.');
      M.reward(0, 10);
    },
  },
  {
    id: 'nebbia', title: 'Nebbia in Bassa', who: 'bruno', at: 'officina',
    brief: 'Bruno ha visto il furgone di Valcavi uscire dal cantiere con qualcosa di cromato.',
    async run(M) {
      await M.say('bruno', 'Stanotte ho visto il furgone di Valcavi caricare una macchina del caffè vecchia, rossa e cromata. Ti ricorda niente?');
      await M.say('bruno', 'Esce dal cantiere tra poco. Seguilo, ma non farti vedere. Con questa nebbia è facile perderlo.');
      M.fog(true);
      const site = M.door('cantiere');
      M.objective('Vai al cantiere di Valcavi');
      await M.goto(site, { r: 60, label: 'Cantiere' });
      const van = M.van(site);
      await M.tail(van, { min: 12, max: 95, label: 'Furgone di Valcavi' });
      M.objective('La Vittoria! Recuperala con il trattore');
      const tr = M.spawnAt('trattore', M.offset(van.v.pos, 8, 6), 'trattore', { fixed: true });
      van.park();
      await M.until(() => M.player.vehicle === tr, 'Sali sul trattore');
      await M.carry(M.door('aurora'), { label: 'Riporta la Vittoria al Bar Aurora', fragile: 60 });
      M.fog(false);
      await M.say('rina', 'La Vittoria del 1961! Il nonno la chiamava "la signora". Adesso possiamo riaprire davvero.');
      M.reward(200, 10);
    },
  },
  {
    id: 'riapertura', title: 'La Riapertura', who: 'rina', at: 'aurora', needs: { money: 1000, fame: 45 },
    brief: 'Licenza, scorte e una festa: l\'Aurora riapre per San Donnino.',
    async run(M) {
      await M.say('rina', 'Mille euro per la licenza e le scorte, e mezzo paese che ci vuole bene. Ce l\'abbiamo fatta, Nico. Stasera si riapre!');
      M.pay(1000);
      M.setClock(18, 30);
      const friends = [
        ['bruno', M.door('officina'), 'Bruno: "Arrivo, mi lavo solo le mani. Due volte."'],
        ['giada', M.place('piazza-matteotti'), 'Giada: "Faccio la diretta!"'],
        ['ermes', M.door('duomo'), 'Don Ermes: "Porto la banda della parrocchia."'],
      ];
      for (const [who, at, line] of friends) {
        M.objective(`Invita ${WHO[who]} alla riapertura`);
        await M.goto(at, { r: 9, label: WHO[who] });
        const p = M.npcAt(who, M.offset(at, 3, 2));
        await M.say(who, line.split(': ')[1].replace(/"/g, ''));
        M.drop(p, 3);
      }
      M.objective('Torna al Bar Aurora: la festa comincia');
      await M.goto(M.door('aurora'), { r: 6, label: 'Bar Aurora' });
      M.setClock(21, 0);
      M.festa();
      await M.say('rina', 'Guarda quanta gente, Nico. Il nonno sarebbe contento.');
      const V = M.npcAt('valcavi', M.offset(M.door('aurora'), 9, 6));
      await M.say('valcavi', 'Complimenti. Un bar. Che idea antiquata.');
      const c = await M.say('nico', 'Un caffè, ingegnere?', ['Offrigli un caffè', 'Indicagli la porta']);
      if (c === 0) {
        await M.say('valcavi', '…È buono. Maledettamente buono. Il parcheggio lo farò da un\'altra parte.');
        V.play('dance');
      } else {
        await M.say('valcavi', 'Me ne vado. Ma il caffè lo prendo da asporto.');
        M.drop(V, 0.1);
      }
      await M.say('radio', 'Qui Radio Stirone: stasera a Fidenza ha riaperto il Bar Aurora. Fuochi in Piazza Garibaldi alle ventidue. Ci si vede lì!');
      M.fireworks();
      M.reward(300, 15);
      M.ending();
    },
  },
];

/* ------------------------------------------------------------------ the runner */
export class Missions {
  constructor(game) {
    this.game = game;
    this.player = game.player;
    this.save = game.save;
    this.active = null;
    this.working = null;   // a job or side activity in progress
    this.npcs = [];
    this.spawned = [];
    this.anolini = this.placeAnolini();
    this.anolinoMeshes = new Map();
    this.racing = null;
  }
  get story() { return STORY[this.save.story]; }

  /* ---------------------------------------------------------- places */
  place(id) {
    if (id === 'airfield') return this.airfield().hangar;
    const p = this.game.world.byId[id];
    return new Vector3(p.x, 0, p.z);
  }
  door(id) {
    const p = this.game.world.byId[id];
    const [x, z, yaw] = p.door || [p.x, p.z, 0];
    return new Vector3(x + Math.sin(yaw) * 1.6, 0, z + Math.cos(yaw) * 1.6);
  }
  offset(p, dx, dz) {
    const out = new Vector3(p.x + dx, 0, p.z + dz);
    for (let k = 0; k < 8 && this.game.world.blocked(out.x, out.z); k++) { out.x += (Math.random() - 0.5) * 6; out.z += (Math.random() - 0.5) * 6; }
    return out;
  }
  airfield() {
    const a = this.game.world.data.airfield;
    const ux = Math.sin(a.yaw), uz = Math.cos(a.yaw);
    return {
      mid: new Vector3(a.x, 0, a.z), yaw: a.yaw,
      start: new Vector3(a.x - ux * 140, 0, a.z - uz * 140), end: new Vector3(a.x + ux * 160, 0, a.z + uz * 160),
      hangar: new Vector3(a.x + uz * 45 - ux * 120, 0, a.z - ux * 45 - uz * 120),
    };
  }
  /** Where the mission markers stand. */
  startPoint(m) {
    if (m.at === 'airfield') return this.airfield().hangar;
    if (m.at === 'aurora' || m.at === 'officina') return this.door(m.at);
    return this.place(m.at);
  }

  /* ---------------------------------------------------------- starting */
  available() {
    const m = this.story;
    if (!m || this.active) return null;
    const n = m.needs || {};
    const missing = [];
    if (n.money && this.save.money < n.money) missing.push(`${euro(n.money)}`);
    if (n.fame && this.save.fame < n.fame) missing.push(`fama ${n.fame}`);
    return { m, missing };
  }
  async start(m = this.story) {
    if (this.active || !m) return;
    this.active = m;
    this.failed = false;
    this.game.hud.toast(`Missione: ${m.title}`, 'mission');
    this.game.audio?.ok();
    try {
      await m.run(this);
      this.save.done.push(m.id);
      this.save.story += 1;
      this.game.hud.toast(`Completata: ${m.title}`, 'good');
      this.game.persist();
    } catch (e) {
      if (!(e instanceof Fail)) console.error(e);
      this.game.hud.toast(e instanceof Fail ? `Missione fallita: ${e.message}` : 'Missione interrotta', 'bad');
      this.game.audio?.fail();
    } finally {
      this.cleanup();
      this.active = null;
      this.game.hud.objective('');
      this.game.hud.timer(null);
      this.game.gps.clear();
    }
  }
  cleanup() {
    for (const n of this.npcs) n.dispose();
    this.npcs = [];
    for (const o of this.spawned) this.game.engine.scene.remove(o);
    this.spawned = [];
    this.unpassenger();
    if (this.racing) { this.racing.dispose(); this.racing = null; }
    this.game.mark = null;
    if (this.fogOn) this.fog(false);
  }
  abort(reason = 'annullata') { this.abortReason = reason; }

  /* ---------------------------------------------------------- steps */
  objective(t, extra) { this.game.hud.objective(t, extra); }
  tip(t) { setTimeout(() => this.game.hud.toast(t, 'tip'), 1500); }
  say(who, text, choices) { return this.game.hud.say(WHO[who] || who, text, choices); }
  reward(money, fame) {
    if (money) { this.save.money += money; this.game.audio?.coin(); }
    this.save.fame += fame;
    this.game.hud.toast(`${money ? `+${euro(money)}  ` : ''}+${fame} fama`, 'good');
  }
  pay(v) { this.save.money = Math.max(0, this.save.money - v); this.game.hud.toast(`-${euro(v)}`); }
  heat(n) { this.game.traffic.heat = n; this.game.traffic.unseen = 0; this.game.audio?.siren(true); }
  fog(on) { this.fogOn = on; this.game.events.forceFog = on; }
  setClock(h, m) { const s = this.save; s.clock = Math.floor(s.clock / DAY) * DAY + h * 60 + m + (minuteOfDay(s.clock) > h * 60 + m ? DAY : 0); }
  bells(n) { this.game.audio?.bells(n); }
  flash() { this.game.hud.fade(true); setTimeout(() => this.game.hud.fade(false), 120); this.game.hud.toast('📸 Foto scattata', 'good'); }
  check() {
    if (this.abortReason) { const r = this.abortReason; this.abortReason = null; throw new Fail(r); }
  }
  wait(sec) {
    return new Promise((ok) => {
      const end = this.game.time + sec;
      const t = () => (this.game.time >= end ? ok() : requestAnimationFrame(t));
      t();
    });
  }
  /** Resolves when test() is true; options: mark (a point on the maps), timeout (s). */
  until(test, label, { mark, timeout } = {}) {
    if (label) this.objective(label);
    if (mark) { this.game.mark = { x: mark.x, z: mark.z, label }; this.game.setWaypoint(mark.x, mark.z, true); }
    const start = this.game.time;
    return new Promise((ok, ko) => {
      const tick = () => {
        try { this.check(); } catch (e) { ko(e); return; }
        if (timeout) {
          const left = timeout - (this.game.time - start);
          this.game.hud.timer(left);
          if (left <= 0) { this.game.hud.timer(null); ko(new Fail('tempo scaduto')); return; }
        }
        if (!this.game.paused && test()) { this.game.hud.timer(null); if (mark) this.game.mark = null; ok(); return; }
        requestAnimationFrame(tick);
      };
      tick();
    });
  }
  goto(p, { r = 4, label = '', time } = {}) {
    return this.until(() => !this.game.interior && Math.hypot(this.game.focus.x - p.x, this.game.focus.z - p.z) < r && (!this.player.flying),
      null, { mark: Object.assign(p.clone(), { label }), timeout: time });
  }
  /** Drive somewhere with something (or someone) that must not be shaken. */
  async carry(p, { label, fragile = 0, gentle = 0, who } = {}) {
    this.objective(label, fragile ? 'Guida con attenzione' : '');
    let care = 100;
    const bar = this.game.careBar;
    bar.hidden = !fragile;
    let last = this.player.vehicle?.health ?? 100;
    let lastSpeed = 0;
    try {
      await this.until(() => {
        const v = this.player.vehicle;
        if (fragile && v) {
          const dh = last - v.health;
          if (dh > 0) care -= dh * 1.6;
          last = v.health;
          const decel = (lastSpeed - Math.abs(v.speed)) / (this.game.dt || 0.016);
          if (gentle && decel > 9) care -= 0.6;
          if (gentle && Math.abs(v.speed) > gentle) care -= 0.12;
          lastSpeed = Math.abs(v.speed);
          bar.querySelector('i').style.width = `${Math.max(0, care)}%`;
          if (care <= 0) { this.abortReason = who === 'ermes' ? 'Don Ermes è sceso a piedi, verde in faccia' : 'il carico si è rotto'; }
        }
        return Math.hypot(this.game.focus.x - p.x, this.game.focus.z - p.z) < 7;
      }, null, { mark: Object.assign(p.clone(), { label }) });
    } finally { bar.hidden = true; }
  }

  /* ---------------------------------------------------------- people */
  npcAt(who, at) {
    const g = this.game;
    const p = typeof at === 'string' ? this.door(at) : at;
    const n = g.assets.person(who);
    const pos = this.offset(p, 1.2, 0);
    n.root.position.copy(pos).setY(g.world.groundAt(pos.x, pos.z));
    n.root.rotation.y = Math.atan2(g.player.pos.x - pos.x, g.player.pos.z - pos.z);
    n.play('wave');
    g.engine.scene.add(n.root);
    g.extras.push(n);
    setTimeout(() => n.play('talk'), 1500);
    const handle = { p: n, play: (a) => n.play(a), dispose: () => { g.engine.scene.remove(n.root); g.extras.splice(g.extras.indexOf(n), 1); } };
    this.npcs.push(handle);
    return handle;
  }
  /** Lets a person of the story walk off and vanish after sec seconds. */
  drop(h, sec) {
    setTimeout(() => { h.dispose(); this.npcs.splice(this.npcs.indexOf(h), 1); }, sec * 1000);
  }
  passenger(who) {
    const v = this.player.vehicle;
    if (!v) return;
    const p = this.game.assets.person(who);
    const s = v.model.seat;
    p.root.position.set(-s.x, s.y - 0.52, s.z);
    p.play('drive');
    v.root.add(p.root);
    this.pass = { v, p };
    this.game.extras.push(p);
  }
  unpassenger() {
    if (!this.pass) return;
    this.pass.v.root.remove(this.pass.p.root);
    this.game.extras.splice(this.game.extras.indexOf(this.pass.p), 1);
    this.pass = null;
  }
  cheer(at, who) {
    const d = this.door(at);
    who.forEach((w, i) => {
      const h = this.npcAt(w, this.offset(d, -3 + i * 2.2, 3));
      h.play('cheer');
      this.drop(h, 20);
    });
  }

  /* ---------------------------------------------------------- vehicles */
  spawnAt(id, p, tag, opts = {}) {
    const old = this.game.parked.byTag(tag);
    if (old && old !== this.player.vehicle) this.game.parked.remove(old);
    if (old && old === this.player.vehicle) return old;
    const yaw = opts.yaw ?? 0;
    return this.game.parked.add(id, p.x, p.z, yaw, { ...opts, tag });
  }
  spawnNear(id, placeId, tag, opts) {
    const p = this.game.world.byId[placeId];
    const [x, z, yaw] = p.door;
    const s = this.offset(new Vector3(x + Math.sin(yaw) * 4 + Math.cos(yaw) * 3, 0, z + Math.cos(yaw) * 4 - Math.sin(yaw) * 3), 0, 0);
    return this.spawnAt(id, s, tag, { yaw: yaw + Math.PI / 2, ...opts });
  }
  plane() {
    const af = this.airfield();
    const v = this.game.parked.byTag('ultraleggero') || this.spawnAt('ultraleggero', af.start, 'ultraleggero', { yaw: af.yaw, fixed: true });
    return v;
  }
  /** A thief on a scooter that runs away along the streets. */
  thief(at) {
    const g = this.game;
    const v = new Vehicle(g.assets, 'scooter', '#20252c');
    const rider = g.assets.person('npc_ragazzo', 3);
    v.seat(rider);
    const W = g.world;
    let a = W.nearestNode(at.x + 20, at.z, W.isCarRoad), prev = -1;
    v.place(W.nodes[a][0], W.nodes[a][1], 0, null, W);
    g.engine.scene.add(v.root);
    g.extras.push(rider);
    const T = {
      v, caught: false,
      update: (dt) => {
        if (T.caught) return;
        const N = W.nodes[a];
        const d = Math.hypot(N[0] - v.pos.x, N[1] - v.pos.z);
        if (d < 4) {
          // run away from the player at every crossing
          const me = g.focus;
          const opts = W.adj[a].filter(([n, , ri]) => n !== prev && W.isCarRoad(ri));
          opts.sort((p, q) => Math.hypot(W.nodes[q[0]][0] - me.x, W.nodes[q[0]][1] - me.z) - Math.hypot(W.nodes[p[0]][0] - me.x, W.nodes[p[0]][1] - me.z));
          prev = a;
          a = (opts[Math.random() < 0.75 ? 0 : opts.length - 1] || W.adj[a][0])[0];
          return;
        }
        const want = Math.atan2(N[0] - v.pos.x, N[1] - v.pos.z);
        let dy = want - v.yaw;
        dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        const far = Math.hypot(g.focus.x - v.pos.x, g.focus.z - v.pos.z);
        const sp = far > 120 ? 6 : 12.5 * (Math.abs(dy) > 0.6 ? 0.55 : 1);
        v.update(dt, { x: -Math.max(-1, Math.min(1, dy * 2.5)), y: v.speed < sp ? 1 : -0.3 }, W);
      },
      give: () => { T.caught = true; },
      dispose: () => { g.engine.scene.remove(v.root); g.extras.splice(g.extras.indexOf(rider), 1); },
    };
    this.npcs.push(T);
    g.movers.push(T);
    const _d = T.dispose;
    T.dispose = () => { _d(); g.movers.splice(g.movers.indexOf(T), 1); };
    return T;
  }
  chase(T, { r = 5, time = 120, label }) {
    return this.until(() => {
      this.game.mark = { x: T.v.pos.x, z: T.v.pos.z, label };
      const d = Math.hypot(this.game.focus.x - T.v.pos.x, this.game.focus.z - T.v.pos.z);
      this.game.hud.objective('Insegui il ladro di grana', `${Math.round(d)} m`);
      return d < r;
    }, null, { timeout: time });
  }
  /** Valcavi's van: drives slowly from the site to a warehouse across town. */
  van(site) {
    const g = this.game, W = g.world;
    const v = new Vehicle(g.assets, 'furgone', '#2b2e35');
    const driver = g.assets.person('valcavi');
    v.seat(driver);
    g.extras.push(driver);
    const from = W.nearestNode(site.x, site.z, W.isCarRoad), to = W.nearestNode(-1049.8, 274.7, W.isCarRoad);
    const path = W.route(W.nodes[from][0], W.nodes[from][1], W.nodes[to][0], W.nodes[to][1]) || [from];
    v.place(W.nodes[from][0], W.nodes[from][1], 0, null, W);
    g.engine.scene.add(v.root);
    let i = 1, done = false;
    const T = {
      v, path, get done() { return done; },
      update: (dt) => {
        if (done || T.parked) { v.update(dt, { x: 0, y: 0, brake: true }, W); return; }
        const N = W.nodes[path[Math.min(i, path.length - 1)]];
        const d = Math.hypot(N[0] - v.pos.x, N[1] - v.pos.z);
        if (d < 5) { i++; if (i >= path.length) done = true; return; }
        const want = Math.atan2(N[0] - v.pos.x, N[1] - v.pos.z);
        let dy = want - v.yaw;
        dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        const sp = 8.5 * (Math.abs(dy) > 0.5 ? 0.5 : 1);
        v.update(dt, { x: -Math.max(-1, Math.min(1, dy * 2.5)), y: v.speed < sp ? 0.7 : -0.4 }, W);
      },
      park: () => { T.parked = true; },
      dispose: () => { g.engine.scene.remove(v.root); g.extras.splice(g.extras.indexOf(driver), 1); g.movers.splice(g.movers.indexOf(T), 1); },
    };
    this.npcs.push(T);
    g.movers.push(T);
    return T;
  }
  tail(T, { min, max, label }) {
    let close = 0, far = 0;
    const start = this.game.time;
    return this.until(() => {
      const d = Math.hypot(this.game.focus.x - T.v.pos.x, this.game.focus.z - T.v.pos.z);
      this.game.mark = { x: T.v.pos.x, z: T.v.pos.z, label };
      const dt = this.game.dt || 0.016;
      // the van is just leaving: a few seconds to drop back
      const grace = this.game.time - start < 8;
      close = d < min && !grace ? close + dt : 0;
      far = d > max ? far + dt : 0;
      this.game.hud.objective(`Segui il ${label.replace(/^F/, 'f')}`, grace && d < min ? 'Sta partendo: resta indietro!' : d < min ? 'Troppo vicino: ti vede!' : d > max ? 'Lo stai perdendo!' : `${Math.round(d)} m · distanza giusta`);
      if (close > 3) this.abortReason = 'Valcavi ti ha visto';
      if (far > 7) this.abortReason = 'l\'hai perso nella nebbia';
      return T.done;
    });
  }

  /* ---------------------------------------------------------- races */
  /** A loop of checkpoints on real streets around a point. */
  circuit(center, n, radius, seed) {
    const W = this.game.world, r = rng(seed.length * 977 + n);
    const pts = [];
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + r() * 0.3;
      const rr = radius * (0.55 + r() * 0.45);
      const node = W.nearestNode(center.x + Math.cos(a) * rr, center.z + Math.sin(a) * rr, W.isCarRoad, 200);
      pts.push(new Vector3(W.nodes[node][0], 0, W.nodes[node][1]));
    }
    pts.push(center.clone());
    return pts;
  }
  skyRoute(points, height) {
    return points.map((p, i) => new Vector3(p.x, i === 0 || i === points.length - 1 ? 30 : height + (i % 2) * 25, p.z));
  }
  /**
   * Checkpoints passed in order; with a rival who rides the same streets.
   * air: the checkpoints are rings in the sky (3D distance).
   */
  race(points, { rival, rivalSpeed = 9, label, air = false, time } = {}) {
    const g = this.game, W = g.world;
    const rings = points.map((p, i) => {
      const r = g.assets.prop('anello');
      r.position.set(p.x, air ? p.y : W.groundAt(p.x, p.z) + 0.2, p.z);
      if (!air) r.scale.setScalar(0.55);
      const nxt = points[i + 1] || points[i - 1];
      r.rotation.y = Math.atan2(nxt.x - p.x, nxt.z - p.z);
      r.visible = i < 2;
      g.engine.scene.add(r);
      this.spawned.push(r);
      return r;
    });
    let idx = 0;
    // the rival: follows the road path between checkpoints
    let R = null;
    if (rival) {
      const path = [];
      let from = W.nearestNode(g.focus.x, g.focus.z, W.isCarRoad);
      for (const p of points) {
        const to = W.nearestNode(p.x, p.z, W.isCarRoad);
        const seg = W.route(W.nodes[from][0], W.nodes[from][1], W.nodes[to][0], W.nodes[to][1]) || [to];
        for (const id of seg) path.push(new Vector3(W.nodes[id][0], 0, W.nodes[id][1]));
        from = to;
      }
      const v = new Vehicle(g.assets, 'bici_corsa', '#16a39a');
      const rider = g.assets.person(rival);
      v.seat(rider);
      g.extras.push(rider);
      v.place(g.focus.x + 2, g.focus.z + 2, g.player.vehicle?.yaw || 0, null, W);
      g.engine.scene.add(v.root);
      let j = 0;
      R = {
        v, finished: false,
        update: (dt) => {
          if (R.finished || !g.raceGo) { v.update(dt, { x: 0, y: 0, brake: true }, W); return; }
          const P = path[j];
          if (!P) { R.finished = true; return; }
          if (Math.hypot(P.x - v.pos.x, P.z - v.pos.z) < 3.5) { j++; return; }
          const want = Math.atan2(P.x - v.pos.x, P.z - v.pos.z);
          let dy = want - v.yaw;
          dy = Math.atan2(Math.sin(dy), Math.cos(dy));
          // rubber band: a fair race, never a hopeless one
          const gap = Math.hypot(g.focus.x - v.pos.x, g.focus.z - v.pos.z);
          const sp = rivalSpeed * (gap > 60 ? 0.85 : 1.03) * (Math.abs(dy) > 0.6 ? 0.6 : 1);
          v.update(dt, { x: -Math.max(-1, Math.min(1, dy * 3)), y: v.speed < sp ? 1 : -0.4 }, W);
        },
        dispose: () => { g.engine.scene.remove(v.root); g.extras.splice(g.extras.indexOf(rider), 1); g.movers.splice(g.movers.indexOf(R), 1); },
      };
      g.movers.push(R);
      this.racing = R;
    }
    return (async () => {
      g.raceGo = false;
      for (const n of ['3', '2', '1']) { g.hud.toast(n, 'count'); g.audio?.bell(); await this.wait(0.8); }
      g.hud.toast('Via!', 'count');
      g.raceGo = true;
      const t0 = g.time;
      await this.until(() => {
        const p = points[idx];
        const f = g.focus;
        const d = air ? Math.hypot(f.x - p.x, f.y - p.y, f.z - p.z) : Math.hypot(f.x - p.x, f.z - p.z);
        g.mark = { x: p.x, z: p.z, label: `${label} ${idx + 1}/${points.length}` };
        this.objective(label, `Checkpoint ${idx + 1} di ${points.length}${R ? (R.finished ? ' · Giada è arrivata!' : '') : ''}`);
        if (d < (air ? 10 : 7)) {
          rings[idx].visible = false;
          g.audio?.bell();
          idx++;
          if (rings[idx]) rings[idx].visible = true;
          if (rings[idx + 1]) rings[idx + 1].visible = true;
          if (idx >= points.length) return true;
        }
        if (R?.finished) this.abortReason = `${WHO[rival]} è arrivata prima di te`;
        return false;
      }, null, { timeout: time });
      g.raceGo = false;
      return g.time - t0;
    })();
  }

  /* ---------------------------------------------------------- deliveries */
  /** One delivery: from a bar to a door somewhere in town, against the clock. */
  async delivery({ from, story = false, n = 0, bar } = {}) {
    const g = this.game, W = g.world;
    const here = from || g.focus;
    const targets = W.places.filter((p) => p.door && p.cat !== 'district' && p.cat !== 'story' && p.cat !== 'food');
    let tgt = null;
    for (let k = 0; k < 40 && !tgt; k++) {
      const p = targets[Math.floor(Math.random() * targets.length)];
      const d = Math.hypot(p.x - here.x, p.z - here.z);
      if (d > 220 && d < (story ? 650 : 1300)) tgt = p;
    }
    tgt = tgt || targets[0];
    const [x, z, yaw] = tgt.door;
    const at = new Vector3(x + Math.sin(yaw) * 1.6, 0, z + Math.cos(yaw) * 1.6);
    const dist = Math.hypot(at.x - here.x, at.z - here.z);
    const total = Math.round(dist / 5.5 + 35);
    const box = g.assets.prop('pacco');
    box.position.set(at.x, W.groundAt(at.x, at.z), at.z);
    box.scale.setScalar(1.4);
    g.engine.scene.add(box);
    this.spawned.push(box);
    g.hud.toast(`Consegna${n ? ` ${n}/3` : ''}: ${bar ? `da ${bar} ` : ''}a ${tgt.name}`, 'mission');
    const t0 = g.time;
    await this.until(() => Math.hypot(g.focus.x - at.x, g.focus.z - at.z) < 5 && !g.player.flying,
      `Consegna a ${tgt.name}`, { mark: Object.assign(at.clone(), { label: tgt.name }), timeout: total });
    g.engine.scene.remove(box);
    const left = total - (g.time - t0);
    const pay = deliveryPay(dist, left, total, g.events.aperitivo);
    this.save.money += pay.base + pay.tip;
    this.save.deliveries += 1;
    this.save.fame += 1;
    g.audio?.coin();
    g.hud.toast(`Consegnato! ${euro(pay.base)} + mancia ${euro(pay.tip)}${g.events.aperitivo ? ' (aperitivo: mance doppie)' : ''}`, 'good');
    g.hud.bubble(at, ['Grazie!', 'Che velocità!', 'Ancora caldo, bravo!', 'Salutami la Rina!'][Math.floor(Math.random() * 4)]);
  }
  /** A delivery taken at a bar's counter, outside the story. */
  async job(bar) {
    if (this.active || this.working) return;
    this.working = bar;
    const p = bar.door ? new Vector3(bar.door[0], 0, bar.door[1]) : this.game.focus.clone();
    try { await this.delivery({ from: p, bar: bar.name }); }
    catch (e) { this.game.hud.toast(e instanceof Fail ? `Consegna fallita: ${e.message}` : 'Consegna annullata', 'bad'); this.game.audio?.fail(); }
    finally {
      this.working = null;
      this.game.hud.objective('');
      this.game.hud.timer(null);
      this.game.gps.clear();
      for (const o of this.spawned) this.game.engine.scene.remove(o);
      this.spawned = [];
      this.game.persist();
    }
  }
  /** Repeatable side activities: Giada's races and Tullio's rings. */
  async side(kind, level) {
    if (this.active || this.working) return;
    this.working = kind;
    const g = this.game;
    try {
      let t;
      if (kind === 'corsa') {
        const at = this.place('piazza-matteotti');
        t = await this.race(this.circuit(at, 6 + level * 2, 420 + level * 260, `corsa${level}`), { rival: 'giada', rivalSpeed: 8.2 + level * 0.6, label: `Corsa di Giada ${level + 1}` });
        this.save.races[level] = Math.min(this.save.races[level] || Infinity, Math.round(t));
      } else {
        const af = this.airfield();
        const sets = [
          [af.end, this.place('duomo'), this.place('teatro'), this.place('stazione'), af.start],
          [af.end, this.place('stirone'), this.place('chiesa-san-paolo'), this.place('parco-vittorio-veneto'), af.start],
          [af.end, this.door('cantiere'), this.place('parco-della-pace'), this.place('musini'), this.place('granmadre'), af.start],
        ];
        t = await this.race(this.skyRoute(sets[level], 55 + level * 20), { label: `Anelli di Tullio ${level + 1}`, air: true, time: 260 + level * 60 });
        this.save.flights[level] = Math.min(this.save.flights[level] || Infinity, Math.round(t));
      }
      const prize = 30 + level * 30;
      this.reward(prize, 3 + level);
      g.hud.toast(`Tempo: ${Math.floor(t / 60)}:${String(Math.round(t % 60)).padStart(2, '0')}`, 'good');
    } catch (e) {
      g.hud.toast(e instanceof Fail ? `Fallita: ${e.message}` : 'Interrotta', 'bad');
      g.audio?.fail();
    } finally {
      this.working = null;
      this.cleanup();
      g.hud.objective('');
      g.hud.timer(null);
      g.gps.clear();
      g.persist();
    }
  }

  /* ---------------------------------------------------------- endings and parties */
  festa() { this.game.events.festa = true; this.game.events.refresh(true); }
  fireworks() { this.game.events.fireworks(18); }
  ending() {
    setTimeout(() => this.game.showEnding(), 6000);
  }

  /* ---------------------------------------------------------- anolini d'oro */
  /**
   * 25 golden anolini: 12 near the landmarks and squares, 6 in parks and
   * outskirts, 7 on rooftops that only a flight can reach.
   */
  placeAnolini() {
    const W = this.game.world, r = rng(2026);
    const out = [];
    const landmarks = W.places.filter((p) => p.curated || p.cat === 'park' || p.cat === 'church' || p.cat === 'monument');
    for (const p of landmarks) {
      if (out.length >= 18) break;
      for (let k = 0; k < 10; k++) {
        const a = r() * Math.PI * 2, d = 6 + r() * 14;
        const x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
        if (!W.blocked(x, z) && !out.some((o) => Math.hypot(o.x - x, o.z - z) < 60)) { out.push({ id: `a${out.length}`, x, z, y: 0.9, where: p.name }); break; }
      }
    }
    const tall = W.bld.filter((b) => b.h > 16 && Math.hypot((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2) < 1400)
      .sort((a, b) => b.h - a.h);
    for (const b of tall) {
      if (out.length >= 25) break;
      const x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2;
      if (!W.blocked(x, z, b.h - 0.5) || out.some((o) => Math.hypot(o.x - x, o.z - z) < 150)) continue;
      out.push({ id: `a${out.length}`, x, z, y: W.roofAt(x, z) + 2.5, roof: true, where: 'su un tetto' });
    }
    return out;
  }
  updateAnolini(dt) {
    const g = this.game;
    if (g.interior) return;
    const f = g.focus;
    for (const a of this.anolini) {
      if (this.save.anolini.includes(a.id)) continue;
      const d = Math.hypot(a.x - f.x, a.z - f.z);
      let m = this.anolinoMeshes.get(a.id);
      if (d < 180 && !m) {
        m = g.assets.prop('anolino');
        if (a.base == null) a.base = a.roof ? 0 : g.world.groundAt(a.x, a.z);
        m.position.set(a.x, a.y + a.base, a.z);
        m.scale.setScalar(a.roof ? 3 : 1.6);
        g.engine.scene.add(m);
        this.anolinoMeshes.set(a.id, m);
      } else if (d > 220 && m) { g.engine.scene.remove(m); this.anolinoMeshes.delete(a.id); m = null; }
      if (m) {
        m.rotation.y += dt * 2;
        m.position.y = a.y + a.base + Math.sin(g.time * 2 + a.x) * 0.15;
        const dy = (g.player.vehicle ? g.player.vehicle.pos.y : g.player.pos.y) + 1 - a.y - a.base;
        if (d < (a.roof ? 7 : 1.6) && Math.abs(dy) < (a.roof ? 8 : 2)) {
          this.save.anolini.push(a.id);
          g.engine.scene.remove(m);
          this.anolinoMeshes.delete(a.id);
          const n = this.save.anolini.length;
          this.save.money += 10;
          this.save.fame += 2;
          g.audio?.ok();
          g.hud.toast(`🥟 Anolino d'oro ${n}/${this.anolini.length} (+€ 10, +2 fama)`, 'good');
          if (n === this.anolini.length) { this.save.money += 500; g.hud.toast('Tutti gli anolini d\'oro! Premio: € 500', 'good'); }
          g.persist();
        }
      }
    }
  }
  /** A barista's gossip: points at an anolino you have not found yet. */
  gossipHint(from) {
    const left = this.anolini.filter((a) => !this.save.anolini.includes(a.id));
    if (!left.length) return null;
    left.sort((a, b) => Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z));
    const a = left[0];
    this.save.hints = [...new Set([...(this.save.hints || []), a.id])];
    return a;
  }
}
