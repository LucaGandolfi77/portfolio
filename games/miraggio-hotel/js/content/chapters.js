/* Miraggio Hotel — capitoli. Ogni capitolo chiede chiavi che arrivano dagli ospiti e dai loro desideri.
   goal.kind: flag | rooms | room | emote | swim | minigame | wish | flags | ending
   beat: { bot, scene, needs:[goalId], cond:[if], wait:"riga se non è ancora il momento" }
*/
import { SD } from './story-data.js';

const scene = SD.scene;

export const CHAPTERS = [
  {
    id: 'c1', title: 'Il Nome nel Registro', intro: 'c1_intro', key: 'Chiave del Nome',
    goals: [
      { id: 'pino', kind: 'flag', flag: 'c1_pino', text: 'Siediti a parlare con Pino, sul divano dell\'Atrio' },
      { id: 'lampada', kind: 'wish', wish: 'pino_lampada', text: 'Calma la lampada di Pino' },
      { id: 'giro', kind: 'rooms', n: 3, list: ['sala_giochi', 'piscina', 'discoteca', 'giardino', 'bar', 'piazzale', 'spiaggia', 'faro'], text: 'Fai un giro: visita 3 stanze oltre all\'Atrio' },
      { id: 'lola', kind: 'flag', flag: 'c1_lola', text: 'Torna da Lola alla reception' }
    ],
    beats: [
      { bot: 'pino', scene: 'c1_pino', needs: [] },
      { bot: 'lola', scene: 'c1_lola', needs: ['pino', 'lampada', 'giro'], wait: "*ding* Prima Pino e la sua lampada, poi un giro di almeno tre stanze, {nick}. Poi il Registro. Annoto: ordine alfabetico delle cose da fare." }
    ],
    reward: { coins: 25, flag: 'key_nome' }
  },
  {
    id: 'c2', title: 'La Chiave del Gioco', intro: 'c2_intro', key: 'Chiave del Gioco',
    goals: [
      { id: 'leo', kind: 'flag', flag: 'c2_leo_a', text: 'Parla con Leo, in Sala Giochi' },
      { id: 'cabinato', kind: 'wish', wish: 'leo_cabinato', text: 'Riaccendi Space Blaster: finisci una Memoria' },
      { id: 'ballo', kind: 'emote', emote: 'dance', near: 'guest2', n: 1, text: 'Balla vicino a Bibi' },
      { id: 'bibi', kind: 'flag', flag: 'c2_bibi', text: 'Ascolta il segreto di Bibi' },
      { id: 'leo2', kind: 'flag', flag: 'c2_leo2', text: 'Torna da Leo' }
    ],
    beats: [
      { bot: 'leo', scene: 'c2_leo', needs: [] },
      { bot: 'guest2', scene: 'c2_bibi', needs: ['ballo'], wait: "Sipario! Un attimo, non sono ancora in scena. Fammi un ballo, e ti dico tutto. Prima il ballo, poi la verità: è la regola del teatro." },
      { bot: 'leo', scene: 'c2_leo2', needs: ['leo', 'cabinato', 'bibi'], wait: "GG. Prima riaccendi Space Blaster con una Memoria, poi una chiacchierata con Bibi. Poi apro il file." }
    ],
    reward: { coins: 35, flag: 'key_gioco', unlock: 'terrazza' }
  },
  {
    id: 'c3', title: 'La Chiave delle Radici', intro: 'c3_intro', key: 'Chiave delle Radici',
    goals: [
      { id: 'tuffo', kind: 'swim', near: 'rigo', text: 'Fai un tuffo vicino a Rigo (mattina in Piscina, pomeriggio in Spiaggia)' },
      { id: 'rigo', kind: 'flag', flag: 'c3_rigo', text: 'Ascolta Rigo' },
      { id: 'ugo', kind: 'flag', flag: 'c3_ugo', text: 'Parla a Ugo, in Giardino (piano!)' },
      { id: 'aiuole', kind: 'wish', wish: 'nina_aiuole', text: 'Sveglia le aiuole di Nina' },
      { id: 'nina', kind: 'flag', flag: 'c3_nina', text: 'Scopri cosa sa Nina' }
    ],
    beats: [
      { bot: 'rigo', scene: 'c3_rigo', needs: ['tuffo'], wait: "Fischio! Regola n.3: in piscina il discorso lo fanno i tuffi. Entra in acqua e poi parliamo." },
      { bot: 'guest1', scene: 'c3_ugo', needs: [] },
      { bot: 'nina', scene: 'c3_nina', needs: ['rigo', 'ugo', 'aiuole'], wait: "Shh, ascolta. Il giardino non risponde ancora. Rigo, Ugo e le mie aiuole: poi torna, le piante vogliono i fatti." }
    ],
    reward: { coins: 40, flag: 'key_radici' }
  },
  {
    id: 'c4', title: 'La Chiave del Gusto', intro: 'c4_intro', key: 'Chiave del Gusto', start: { unlock: 'cucina' },
    goals: [
      { id: 'oliva', kind: 'flag', flag: 'c4_oliva', text: 'Prendi l\'oliva di Gigi, al Bar' },
      { id: 'basilico', kind: 'flag', flag: 'c4_basilico', text: 'Prendi il basilico di Nina, in Giardino' },
      { id: 'gabbiani', kind: 'minigame', game: 'gabbiani', n: 1, text: 'Gioca ai Gabbiani con Tino, in Terrazza' },
      { id: 'patatina', kind: 'flag', flag: 'c4_patatina', text: 'Prendi la patatina di Tino' },
      { id: 'sergio', kind: 'wish', wish: 'sergio_cucina', text: 'Porta tutto a Sergio, in Cucina' }
    ],
    beats: [
      { bot: 'gigi', scene: 'c4_gigi', needs: [] },
      { bot: 'nina', scene: 'c4_nina', needs: [] },
      { bot: 'tino', scene: 'c4_tino', needs: ['gabbiani'], wait: "Squaw! Una patatina si guadagna: una partita ai Gabbiani. Il gabbiano capo non fa credito." },
      { bot: 'sergio', scene: 'c4_sergio', needs: ['oliva', 'basilico', 'patatina'], wait: "Mamma mia, senza ingredienti non cucino neanche un'idea! Servono l'oliva di Gigi, il basilico di Nina e la patatina di Tino." }
    ],
    reward: { coins: 45, flag: 'key_gusto' }
  },
  {
    id: 'c5', title: 'La Chiave delle Stelle', intro: 'c5_intro', key: 'Chiave delle Stelle',
    goals: [
      { id: 'notte', kind: 'room', room: 'terrazza', tod: ['sera', 'notte'], text: 'Sali in Terrazza quando fa buio (puoi riposare in camera)' },
      { id: 'stella', kind: 'flag', flag: 'c5_a', text: 'Parla con Stella' },
      { id: 'lente', kind: 'wish', wish: 'stella_telescopio', text: 'Ritrova la lente del telescopio' },
      { id: 'saluto', kind: 'emote', emote: 'wave', near: 'stella', n: 1, text: 'Saluta la stella Caffè vicino a Stella' },
      { id: 'tino', kind: 'flag', flag: 'c5_tino', text: 'Ascolta la confessione di Tino' },
      { id: 'stella2', kind: 'flag', flag: 'c5_end', text: 'Torna da Stella' }
    ],
    beats: [
      { bot: 'stella', scene: 'c5_stella', needs: ['notte'], cond: ['tod=sera|notte'], wait: "Ipotesi: di giorno la stella Caffè è timida. Torna quando il cielo si fa scuro. Puoi riposare in camera, se hai fretta." },
      { bot: 'tino', scene: 'c5_tino', needs: ['saluto'], wait: "Squaw! Prima fai quel saluto alla stella, poi ti dico una cosa grossa. Il gabbiano capo ha i suoi tempi." },
      { bot: 'stella', scene: 'c5_stella2', needs: ['saluto', 'tino', 'lente'], wait: "Fascinante… ma manca qualcosa: la lente del telescopio, il saluto alla stella, e Tino ha una cosa da dirti." }
    ],
    reward: { coins: 50, flag: 'key_stelle' }
  },
  {
    id: 'c6', title: 'La Valigia', intro: 'c6_intro', key: 'Chiave della Pianta',
    goals: [
      { id: 'lola', kind: 'flag', flag: 'c6_lola', text: 'Parla con Lola della valigia' },
      { id: 'biglietti', kind: 'wish', wish: 'pino_valigia', text: 'Trova i tre bigliettini del Professore' },
      { id: 'pino', kind: 'flag', flag: 'c6_pino', text: 'Siediti con Pino e apri la valigia' }
    ],
    beats: [
      { bot: 'lola', scene: 'c6_lola', needs: [] },
      { bot: 'pino', scene: 'c6_pino', needs: ['lola', 'biglietti'], wait: "Eh. Non ce la faccio ancora. Servono i tre bigliettini del Professore: i lucchetti, {nick}. Vai. Io qui sto benissimo. Malissimo, ma costante." }
    ],
    reward: { coins: 60, flag: 'key_pianta' }
  },
  {
    id: 'c7', title: 'Il Blackout', intro: 'c7_intro', key: 'Chiave del Ritmo',
    goals: [
      { id: 'max', kind: 'flag', flag: 'c7_max', text: 'Parla con Max, in Discoteca' },
      { id: 'ritmo', kind: 'wish', wish: 'max_palla', text: 'Fai ripartire il battito: una partita a Ritmo con Max' },
      { id: 'racconti', kind: 'flags', prefix: 'c7_s_', n: 3, text: 'Ascolta la storia vera di 3 ospiti (Stella, Gigi, Sergio, Nina, Leo, Rigo)' },
      { id: 'lola', kind: 'flag', flag: 'c7_lola', text: 'Torna da Lola' }
    ],
    beats: [
      { bot: 'max', scene: 'c7_max', needs: [] },
      { bot: 'stella', scene: 'c7_s_stella', needs: [] },
      { bot: 'gigi', scene: 'c7_s_gigi', needs: [] },
      { bot: 'sergio', scene: 'c7_s_sergio', needs: [] },
      { bot: 'nina', scene: 'c7_s_nina', needs: [] },
      { bot: 'leo', scene: 'c7_s_leo', needs: [] },
      { bot: 'rigo', scene: 'c7_s_rigo', needs: [] },
      { bot: 'lola', scene: 'c7_lola', needs: ['max', 'ritmo', 'racconti'], wait: "*ding* Il battito non è ancora tornato, {nick}. Servono il ritmo di Max e tre storie vere. Annoto: chi suona e racconta, salva." }
    ],
    reward: { coins: 70, flag: 'key_ritmo' }
  },
  {
    id: 'c8', title: 'La Scelta', intro: 'c8_intro', key: 'La tua chiave',
    goals: [
      { id: 'addii', kind: 'flags', prefix: 'c8_w_', n: 4, text: 'Ascolta i desideri di almeno 4 ospiti' },
      { id: 'scelta', kind: 'ending', text: 'Parla con Lola: l\'ultima pagina del Registro' }
    ],
    beats: [
      { bot: 'pino', scene: 'c8_w_pino', needs: [] }, { bot: 'leo', scene: 'c8_w_leo', needs: [] },
      { bot: 'guest2', scene: 'c8_w_guest2', needs: [] }, { bot: 'rigo', scene: 'c8_w_rigo', needs: [] },
      { bot: 'max', scene: 'c8_w_max', needs: [] }, { bot: 'nina', scene: 'c8_w_nina', needs: [] },
      { bot: 'guest1', scene: 'c8_w_guest1', needs: [] }, { bot: 'gigi', scene: 'c8_w_gigi', needs: [] },
      { bot: 'stella', scene: 'c8_w_stella', needs: [] }, { bot: 'tino', scene: 'c8_w_tino', needs: [] },
      { bot: 'sergio', scene: 'c8_w_sergio', needs: [] },
      { bot: 'lola', scene: 'c8_lola', needs: ['addii'], wait: "*ding* Prima di aprire l'ultima pagina, {nick}, saluti qualcuno. Almeno quattro ospiti: ognuno ha un desiderio che il Registro vuole leggere." }
    ],
    reward: { coins: 150, flag: 'key_tua', unlock: 'registro' }
  }
];

export const ENDINGS = {
  stay: { id: 'stay', title: 'Il Nuovo Host', scene: 'ep_stay' },
  leave: { id: 'leave', title: 'Tutti a casa', scene: 'ep_leave' },
  open: { id: 'open', title: 'Porte aperte', scene: 'ep_open' }
};

/* Integrazioni alle scene 0.1.0: Pino affida il primo desiderio; gli epiloghi ricordano cosa hai fatto. */
const c1p = SD.scenes.c1_pino;
if (c1p) {
  scene('c1_pino', [
    ['pino', "Eh. L'ospite nuovo. Siediti, il divano è di tutti. Quasi."],
    ['pino', "Vedi quel trolley? Non è mio, nel senso che non è arrivato. Dal 2003. Ma io sono qui, quindi qualcuno ha pensato che servissi."],
    ['pino', "Sai cosa ho imparato in vent'anni di divano? Il Miraggio non perde le persone. Le persone si perdono quando smettono di raccontarsi."],
    ['?', [
      ["E nella valigia, cosa c'è?", { r: [['pino', "Eh. Se lo sapessi non aspetterei. Dico a tutti «un costume e un dizionario di emoji». Non è vero. Ma suona bene."]] }],
      ["Posso aspettare con te?", { fx: { aff: 2 }, r: [['pino', "…Nessuno me l'aveva mai chiesto. Eh. Resta pure. Anche in silenzio. Soprattutto in silenzio."]] }],
      ["Perché non vai a cercarla?", { r: [['pino', "Perché se vado, nel frattempo arriva. È la logica dell'attesa: devi esserci quando non succede niente."]] }]
    ]],
    ['_', "La lampada accanto al divano tremola, si spegne, si riaccende. Pino non la guarda nemmeno."],
    ['pino', "Lei trema da tre settimane. Si calma solo quando qualcuno si siede qui con me. Sembra una scusa per avere compagnia. Lo è. Ma funziona.", { fx: { set: 'c1_pino', wish: 'pino_lampada' } }]
  ]);
}

const tail = {
  ep_stay: [
    ['pino', "Eh. Il cuscino a destra adesso è prenotato. Per sempre.", { if: ['wish.pino_valigia'] }],
    ['guest2', "Sipario! Stasera replica. Il pubblico c'è: sei tu, e chiunque passi.", { if: ['wish.bibi_pubblico'] }],
    ['rigo', "Fischio. La piscina di notte resta accesa: per chi ha paura del buio e per chi no.", { if: ['wish.rigo_luci'] }]
  ],
  ep_leave: [
    ['pino', "Eh. Mi porto il quaderno azzurro. La valigia, stavolta, la riempio io.", { if: ['wish.pino_valigia'] }],
    ['stella', "Fascinante: dovunque vada, Caffè si vede anche da lì. L'ho controllato col telescopio che hai sistemato.", { if: ['wish.stella_telescopio'] }],
    ['leo', "GG. L'ultimo livello si chiama «Arrivederci». Ha un checkpoint per tornare.", { if: ['wish.leo_cabinato'] }]
  ],
  ep_open: [
    ['sergio', "Mamma mia, gente vera che bussa! Apparecchio per cento, e avanza sempre un posto.", { if: ['wish.sergio_cucina'] }],
    ['max', "Drop! La palla a specchi si vede dalla strada. Il quartiere balla.", { if: ['wish.max_palla'] }],
    ['nina', "Le aiuole sono arrivate fino al marciapiede. Il comune non sa se multarci o premiarci.", { if: ['wish.nina_aiuole'] }]
  ]
};
for (const [id, lines] of Object.entries(tail)) {
  const sc = SD.scenes[id];
  if (!sc || sc._patched) continue;
  const rows = sc._rows ? sc._rows.slice() : null;
  if (!rows) continue;
  const last = rows.pop();
  scene(id, [...rows, ...lines, last, ['_', "Il Registro si chiude da solo, piano. Sulla copertina, adesso, c'è anche il tuo nome. Il Miraggio resta aperto: puoi continuare a viverlo.", { fx: { set: 'ending_seen' } }]], { cut: true, kind: 'ending' });
}
