/* ============================================================
   MIRAGGIO HOTEL — contenuti narrativi (story-data.js)
   Carica DOPO data.js e PRIMA di story.js.
   Espone window.MIRAGGIO_STORY_DATA (e module.exports in node).

   Formato scene (compilato da scene(id, righe, meta)):
     ['lola', "testo", {if:[...], fx:{...}, e:'💬', id:'etichetta', end:true}]
     ['?', [ ["etichetta scelta", {r:[righe di reazione], fx:{...}, if:[...], goto:'etichetta'}], ... ]]
     ['fx', {...}]   effetto invisibile
     ['card', "Capitolo N · Titolo", {e:'📖'}]  schermata titolo
   Parlanti: id bot | 'p' (giocatore) | '_' (narratore) | 'card'
   Effetti fx: aff, coins, xp, acc, set, unset, inc, choice, diary, toast, emoji, ending, chain, mem
   Condizioni if: "flag.x" "!flag.x" "lvl.bot>=2" "chapter>=3" "tod=notte|sera" "room=atrio"
                  "weather=rain" "season=inverno" "ending=stay" "!ending" "choice.k=v" "seen.id" "n.counter>=2" "bot.leo" "pl>=3"
   ============================================================ */
(function (root) {
  "use strict";

  const SD = {
    scenes: {}, chapters: [], voice: {}, daily: {}, levels: {}, lore: [], post: {},
    ambient: {}, banter: [], chat: {}, dimension: {}
  };
  const SC = SD.scenes;

  /* ---------- compilatore del mini-linguaggio ---------- */
  function compile(id, rows, meta) {
    const nodes = {};
    const labels = {};
    function nodeId(prefix, i) { return prefix + i; }
    function build(rs, prefix, tail) {
      const ids = rs.map((r, i) => nodeId(prefix, i));
      rs.forEach((r, i) => {
        const o = (r[0] === '?' ? r[2] : r[2]) || {};
        if (o.id) labels[o.id] = ids[i];
      });
      rs.forEach((r, i) => {
        const nid = ids[i];
        const o = r[2] || {};
        const next = o.end ? null : (i + 1 < ids.length ? ids[i + 1] : tail);
        if (r[0] === '?') {
          const ch = r[1].map((c, k) => {
            const opt = c[1] || {};
            const out = { t: c[0] };
            if (opt.if) out.if = opt.if;
            if (opt.fx) out.fx = opt.fx;
            if (opt.goto) out.gotoLabel = opt.goto;
            else if (opt.r && opt.r.length) out.go = build(opt.r, nid + 'r' + k + '_', opt.end ? null : next);
            else if (next) out.go = next;
            else out.end = true;
            if (opt.end && !out.go && !out.gotoLabel) out.end = true;
            return out;
          });
          nodes[nid] = { ch: ch };
          if (o.if) nodes[nid].if = o.if;
          if (o.fx) nodes[nid].fx = o.fx;
        } else if (r[0] === 'fx') {
          nodes[nid] = { fx: r[1] };
          if (next) nodes[nid].next = next; else nodes[nid].end = true;
        } else {
          const nd = { s: r[0], t: r[1] };
          if (o.e) nd.e = o.e;
          if (o.if) nd.if = o.if;
          if (o.fx) nd.fx = o.fx;
          if (next) nd.next = next; else nd.end = true;
          nodes[nid] = nd;
        }
      });
      return ids[0];
    }
    const start = build(rows, 'n', null);
    // risolvi le etichette
    Object.keys(nodes).forEach(k => {
      const nd = nodes[k];
      if (nd.ch) nd.ch.forEach(c => {
        if (c.gotoLabel) { c.go = labels[c.gotoLabel]; delete c.gotoLabel; delete c.end; }
      });
    });
    const sc = { id: id, start: start, nodes: nodes };
    if (meta) Object.keys(meta).forEach(k => { sc[k] = meta[k]; });
    return sc;
  }
  function scene(id, rows, meta) { SC[id] = compile(id, rows, meta); return SC[id]; }
  SD.scene = scene;

  /* ---------- voci: tic verbale per bot (usato da ambient/level/daily) ---------- */
  SD.voice = {
    lola:   { tic: "*ding* ",           sig: "Annoto." },
    pino:   { tic: "Eh. ",              sig: "Eh." },
    leo:    { tic: "GG. ",              sig: "GG." },
    guest2: { tic: "Sipario! ",         sig: "Sipario!" },
    rigo:   { tic: "Fischio! ",         sig: "Fischio!" },
    max:    { tic: "Drop! ",            sig: "Drop!" },
    nina:   { tic: "Shh, ascolta. ",    sig: "Shh." },
    guest1: { tic: "…zzz… ",            sig: "…zzz…" },
    gigi:   { tic: "Spritzettino? ",    sig: "Offre la casa… forse." },
    stella: { tic: "Fascinante. ",      sig: "Fascinante." },
    tino:   { tic: "Squaw! ",           sig: "Squaw!" },
    sergio: { tic: "Mamma mia! ",       sig: "Assaggia!" },
    ombra:  { tic: "… ",                sig: "…" },
    veil:   { tic: "Affare. ",          sig: "Affare fatto." },
    erica:  { tic: "Rapporto: ",        sig: "Rapporto chiuso." }
  };

  /* ---------- capitoli: obiettivi, beat, ricompense ---------- */
  // goal.kind: flag | rooms | room | emote | minigame | mystery | clues | level | flags | pet
  // beat: { bot, scene, needs:[goalId], cond:[if], wait:"riga di attesa" }
  SD.chapters = [
    {
      id: 'c1', title: 'Il Nome nel Registro', emoji: '📖', intro: 'c1_intro',
      hint: "Gira un po' per l'hotel (almeno tre stanze), poi parla con Pino sul divano e infine torna da Lola.",
      goals: [
        { id: 'giro', text: "Esplora 3 stanze oltre all'Atrio", kind: 'rooms', n: 3, list: ['sala_giochi', 'piscina', 'discoteca', 'giardino', 'bar', 'terrazza', 'cucina'], obj: "Visita almeno 3 stanze: Sala Giochi, Piscina, Giardino, Bar…" },
        { id: 'pino', text: "Ascolta Pino e la sua valigia", kind: 'flag', flag: 'c1_pino', obj: "Parla con Pino, sul divano dell'Atrio" },
        { id: 'lola', text: "Torna da Lola con le novità", kind: 'flag', flag: 'c1_lola', obj: "Torna da Lola alla reception" }
      ],
      beats: [
        { bot: 'pino', scene: 'c1_pino', needs: ['giro'], wait: "Eh. Prima fai un giro, {nick}. Le storie si ascoltano meglio dopo aver camminato." },
        { bot: 'lola', scene: 'c1_lola', needs: ['giro', 'pino'], wait: "*ding* Prima il giro e la chiacchierata con Pino, {nick}. Poi il Registro. Annoto: ordine alfabetico delle cose da fare." }
      ],
      reward: { coins: 25, xp: 40, flag: 'key_nome', toast: "🗝️ Chiave del Nome ottenuta!" },
      recap: "Il tuo nome era già scritto nel Registro prima del tuo arrivo. Il Miraggio sfarfalla perché gli ospiti hanno smesso di raccontare storie vere: ognuno custodisce una chiave. Lola ti ha affidato la prima."
    },
    {
      id: 'c2', title: 'La Chiave del Gioco', emoji: '🕹️', intro: 'c2_intro',
      hint: "Nella Sala Giochi: parla con Leo, gioca a un minigioco, poi balla (🕺) vicino a Bibi e parlale. Infine torna da Leo.",
      goals: [
        { id: 'leo', text: "Accetta la sfida di Leo", kind: 'flag', flag: 'c2_leo_a', obj: "Parla con Leo, in Sala Giochi" },
        { id: 'gioco', text: "Gioca a un minigioco", kind: 'minigame', n: 1, obj: "Gioca a un qualsiasi minigioco (Memoria, Gabbiano, Slot…)" },
        { id: 'ballo', text: "Balla vicino a Bibi", kind: 'emote', id2: 'dance', near: 'guest2', n: 1, obj: "Balla 🕺 vicino a Bibi, in Sala Giochi" },
        { id: 'bibi', text: "Ascolta il segreto di Bibi", kind: 'flag', flag: 'c2_bibi', obj: "Parla con Bibi" },
        { id: 'leo2', text: "Torna da Leo per la Chiave", kind: 'flag', flag: 'c2_leo2', obj: "Torna da Leo" }
      ],
      beats: [
        { bot: 'leo', scene: 'c2_leo', needs: [] },
        { bot: 'guest2', scene: 'c2_bibi', needs: ['ballo'], wait: "Sipario! Un attimo, non sono ancora in scena. Fammi un ballo, 🕺, e ti dico tutto. Anzi, no: prima il ballo, poi la verità. È la regola del teatro." },
        { bot: 'leo', scene: 'c2_leo2', needs: ['leo', 'gioco', 'bibi'], wait: "GG. Prima il tutorial: una partita a un minigioco e una chiacchierata con Bibi. Poi apro il file." }
      ],
      reward: { coins: 35, xp: 60, flag: 'key_gioco', toast: "🗝️ Chiave del Gioco ottenuta!" },
      recap: "Il record di Bibi non lo ha visto nessuno, e questo è il suo segreto più grande. Il gioco di Leo è la mappa del Miraggio: manca solo l'ultimo livello, «USCITA»."
    },
    {
      id: 'c3', title: 'La Chiave delle Radici', emoji: '🌱', intro: 'c3_intro',
      hint: "Fai un tuffo 🤿 vicino a Rigo in Piscina e parlagli. Poi in Giardino sussurra a Ugo e infine parla con Nina.",
      goals: [
        { id: 'tuffo', text: "Fai un tuffo davanti a Rigo", kind: 'emote', id2: 'dive', near: 'rigo', n: 1, obj: "Fai un tuffo 🤿 vicino a Rigo, in Piscina" },
        { id: 'rigo', text: "Ascolta Rigo", kind: 'flag', flag: 'c3_rigo', obj: "Parla con Rigo" },
        { id: 'ugo', text: "Parla a Ugo (piano!)", kind: 'flag', flag: 'c3_ugo', obj: "Parla con Ugo, in Giardino (senza svegliarlo)" },
        { id: 'nina', text: "Scopri cosa sa Nina", kind: 'flag', flag: 'c3_nina', obj: "Parla con Nina, in Giardino" }
      ],
      beats: [
        { bot: 'rigo', scene: 'c3_rigo', needs: ['tuffo'], wait: "Fischio! Regola n.3: in piscina il discorso lo fanno i tuffi. Mostrami un 🤿 e poi parliamo." },
        { bot: 'guest1', scene: 'c3_ugo', needs: [] },
        { bot: 'nina', scene: 'c3_nina', needs: ['rigo', 'ugo'], wait: "Shh, ascolta. Il giardino non risponde ancora. Parla con Rigo e con Ugo, e poi torna: le piante vogliono i fatti." }
      ],
      reward: { coins: 40, xp: 70, flag: 'key_radici', toast: "🗝️ Chiave delle Radici ottenuta!" },
      recap: "Sotto la piscina c'è una porta verso altri Miraggi. Il giardino cresce coi sogni di Ugo, e finché lui dorme il Miraggio resta ancorato al mondo."
    },
    {
      id: 'c4', title: 'La Chiave del Gusto', emoji: '🍝', intro: 'c4_intro',
      hint: "Sergio ha bisogno di tre ingredienti-ricordo: l'oliva di Gigi (Bar), il basilico di Nina (Giardino) e la patatina di Tino (gioca prima a Whack-a-Tino!).",
      goals: [
        { id: 'oliva', text: "Prendi l'oliva di Gigi", kind: 'flag', flag: 'c4_oliva', obj: "Parla con Gigi, al Bar" },
        { id: 'basilico', text: "Prendi il basilico di Nina", kind: 'flag', flag: 'c4_basilico', obj: "Parla con Nina, in Giardino" },
        { id: 'gabbiano', text: "Gioca a Whack-a-Tino", kind: 'minigame', id2: 'gabbiano', n: 1, obj: "Gioca a Whack-a-Tino (il gabbiano), poi parla con Tino" },
        { id: 'patatina', text: "Prendi la patatina di Tino", kind: 'flag', flag: 'c4_patatina', obj: "Parla con Tino, in Terrazza" },
        { id: 'sergio', text: "Porta tutto a Sergio", kind: 'flag', flag: 'c4_sergio', obj: "Porta gli ingredienti a Sergio, in Cucina" }
      ],
      beats: [
        { bot: 'gigi', scene: 'c4_gigi', needs: [] },
        { bot: 'nina', scene: 'c4_nina', needs: [] },
        { bot: 'tino', scene: 'c4_tino', needs: ['gabbiano'], wait: "Squaw! Una patatina si guadagna: una partita a Whack-a-Tino. Il gabbiano capo non fa credito." },
        { bot: 'sergio', scene: 'c4_sergio', needs: ['oliva', 'basilico', 'patatina'], wait: "Mamma mia, senza ingredienti non cucino neanche un'idea! Servono l'oliva di Gigi, il basilico di Nina e la patatina di Tino." }
      ],
      reward: { coins: 45, xp: 80, flag: 'key_gusto', toast: "🗝️ Chiave del Gusto ottenuta!" },
      recap: "La salsa segreta di Sergio non ha ingredienti: ha una persona seduta davanti al piatto. Il Miraggio ha il sapore di chi lo abita."
    },
    {
      id: 'c5', title: 'La Chiave delle Stelle', emoji: '🔭', intro: 'c5_intro',
      hint: "Sali sulla Terrazza quando fa buio. Parla con Stella, saluta la stella con 👋, ascolta Tino e poi torna da Stella.",
      goals: [
        { id: 'notte', text: "Sali in Terrazza di notte", kind: 'room', room: 'terrazza', tod: ['sera', 'notte'], obj: "Vai in Terrazza quando è sera o notte" },
        { id: 'stella', text: "Parla con Stella", kind: 'flag', flag: 'c5_a', obj: "Parla con Stella, di notte" },
        { id: 'saluto', text: "Saluta la stella Caffè", kind: 'emote', id2: 'wave', near: 'stella', n: 1, obj: "Fai un saluto 👋 vicino a Stella" },
        { id: 'tino', text: "Ascolta la confessione di Tino", kind: 'flag', flag: 'c5_tino', obj: "Parla con Tino, sulla ringhiera" },
        { id: 'stella2', text: "Torna da Stella", kind: 'flag', flag: 'c5_end', obj: "Torna da Stella" }
      ],
      beats: [
        { bot: 'stella', scene: 'c5_stella', needs: ['notte'], cond: ['tod=sera|notte'], wait: "Ipotesi: di giorno la stella Caffè è timida e non si lascia vedere. Torna quando il cielo si fa scuro. Fascinante, ma serve il buio." },
        { bot: 'tino', scene: 'c5_tino', needs: ['saluto'], wait: "Squaw! Prima fai quel saluto alla stella, poi ti dico una cosa grossa. Il gabbiano capo ha i suoi tempi." },
        { bot: 'stella', scene: 'c5_stella2', needs: ['saluto', 'tino'], wait: "Fascinante… ma c'è ancora qualcosa da fare, prima: il saluto alla stella, e Tino ha una cosa da dirti." }
      ],
      reward: { coins: 50, xp: 90, flag: 'key_stelle', toast: "🗝️ Chiave delle Stelle ottenuta!" },
      recap: "La stella «Caffè» è il faro del Miraggio: guida chi si è perso fin qui. E il Professore dei misteri è Tino: li inventa perché chi cerca indizi racconta storie."
    },
    {
      id: 'c6', title: 'La Valigia', emoji: '🧳', intro: 'c6_intro',
      hint: "Trova almeno 3 indizi nei misteri e risolvine uno (Lente d'ingrandimento nei menu). Poi apri la valigia con Pino.",
      goals: [
        { id: 'lola', text: "Parla con Lola della valigia", kind: 'flag', flag: 'c6_lola', obj: "Parla con Lola, all'Atrio" },
        { id: 'indizi', text: "Trova 3 indizi nei misteri", kind: 'clues', n: 3, obj: "Trova almeno 3 indizi (tocca gli oggetti che brillano e apri i Misteri)" },
        { id: 'mistero', text: "Risolvi un mistero", kind: 'mystery', n: 1, obj: "Risolvi un mistero del Miraggio" },
        { id: 'pino', text: "Apri la valigia con Pino", kind: 'flag', flag: 'c6_pino', obj: "Siediti con Pino e apri la valigia" }
      ],
      beats: [
        { bot: 'lola', scene: 'c6_lola', needs: [] },
        { bot: 'pino', scene: 'c6_pino', needs: ['lola', 'indizi', 'mistero'], wait: "Eh. Non ce la faccio ancora. Servono almeno tre indizi e un mistero risolto: i lucchetti, {nick}. Vai. Io qui sto benissimo. Malissimo, ma costante." }
      ],
      reward: { coins: 60, xp: 100, flag: 'key_pianta', toast: "🗝️ Chiave della Pianta ottenuta!" },
      recap: "Nella valigia c'era la Pianta del Miraggio, disegnata da Pino a otto anni. L'hotel è nato dal desiderio di un amico che lo capisse: quell'amico sei tu."
    },
    {
      id: 'c7', title: 'Il Blackout', emoji: '🌑', intro: 'c7_intro',
      hint: "Parla con Max in Discoteca, poi balla 🕺 tre volte. Ascolta i racconti di almeno 3 ospiti (Stella, Gigi, Sergio, Nina, Leo, Rigo) e torna da Lola.",
      goals: [
        { id: 'max', text: "Parla con Max in Discoteca", kind: 'flag', flag: 'c7_max', obj: "Parla con Max, in Discoteca" },
        { id: 'balli', text: "Balla 3 volte per tenere il ritmo", kind: 'emote', id2: 'dance', n: 3, obj: "Balla 🕺 tre volte (ovunque: il ritmo è ovunque)" },
        { id: 'racconti', text: "Raccogli 3 storie vere", kind: 'flags', prefix: 'c7_s_', n: 3, obj: "Ascolta la storia di 3 ospiti (Stella, Gigi, Sergio, Nina, Leo, Rigo)" },
        { id: 'lola', text: "Torna da Lola", kind: 'flag', flag: 'c7_lola', obj: "Torna da Lola, all'Atrio" }
      ],
      beats: [
        { bot: 'max', scene: 'c7_max', needs: [] },
        { bot: 'stella', scene: 'c7_s_stella', needs: [] },
        { bot: 'gigi', scene: 'c7_s_gigi', needs: [] },
        { bot: 'sergio', scene: 'c7_s_sergio', needs: [] },
        { bot: 'nina', scene: 'c7_s_nina', needs: [] },
        { bot: 'leo', scene: 'c7_s_leo', needs: [] },
        { bot: 'rigo', scene: 'c7_s_rigo', needs: [] },
        { bot: 'lola', scene: 'c7_lola', needs: ['max', 'balli', 'racconti'], wait: "*ding* Il battito non è ancora tornato, {nick}. Servono Max con il suo ritmo, tre balli e tre storie vere. Annoto: chi balla e racconta, salva." }
      ],
      reward: { coins: 70, xp: 120, flag: 'key_ritmo', toast: "🗝️ Chiave del Ritmo ottenuta!" },
      recap: "Per tre secondi il Miraggio si è spento. Musica e storie vere lo hanno riacceso. Domani il Registro aprirà l'ultima pagina."
    },
    {
      id: 'c8', title: 'La Scelta', emoji: '🗝️', intro: 'c8_intro',
      hint: "Saluta almeno 4 ospiti e ascolta il loro desiderio. Poi parla con Lola: l'ultima pagina del Registro ti aspetta.",
      goals: [
        { id: 'addii', text: "Ascolta i desideri di 4 ospiti", kind: 'flags', prefix: 'c8_w_', n: 4, obj: "Parla con almeno 4 ospiti: ognuno ha un desiderio" },
        { id: 'scelta', text: "Compi la tua scelta con Lola", kind: 'ending', obj: "Parla con Lola: l'ultima pagina del Registro" }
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
      reward: { coins: 150, xp: 250, flag: 'key_tua', toast: "🗝️ La tua chiave: la tua storia." },
      recap: "Hai scritto l'ultima pagina del Registro."
    }
  ];

  SD.endings = {
    stay:  { id: 'stay',  title: "Il Nuovo Host",    emoji: '🏨', scene: 'ep_stay',  desc: "Rimani e tieni in piedi il Miraggio con ogni racconto." },
    leave: { id: 'leave', title: "Tutti a casa",     emoji: '🧳', scene: 'ep_leave', desc: "Aiuti ognuno a tornare alla propria vita: il Miraggio diventa un ricordo con un indirizzo." },
    open:  { id: 'open',  title: "Porte aperte",     emoji: '🚪', scene: 'ep_open',  desc: "Rendi il Miraggio vero, con un numero civico e una porta per tutti." }
  };

  /* =====================================================================
     CAPITOLO 1 — IL NOME NEL REGISTRO
     ===================================================================== */
  scene('c1_intro', [
    ['card', "Capitolo 1 · Il Nome nel Registro", { e: '📖' }],
    ['_', "Le porte scorrevoli si aprono da sole, con l'educazione di chi stava aspettando proprio te."],
    ['lola', "*ding* Un attimo, controllo il Registro prima di darle il benvenuto."],
    ['lola', "Ecco qua: «{nick}». Pagina uno, riga uno. Scritto a penna, inchiostro già asciutto. Arrivo: avvenuto. Partenza: da definire."],
    ['pino', "Eh. Fa sempre quest'effetto. Poi uno resta vent'anni."],
    ['lola', "Pino, non spaventi l'ospite. {nick}, il Registro lo tengo da una vita e un nome prima dell'arrivo non c'era mai stato. Il suo sì. Come se qualcuno l'avesse… aspettata. Aspettato. Aspettat*. Insomma: atteso."],
    ['?', [
      ["Sarà un errore di battitura", { r: [['lola', "Annoto: «ospite scettico». Un classico, ne ho tre pagine."]] }],
      ["Chi mi aspettava?", { r: [['lola', "Ottima domanda. La risposta è su una pagina che sta sbiadendo. Non è un modo di dire."]] }],
      ["Intanto, posso vedere la stanza?", { r: [['lola', "La numero… una qualsiasi, sono tutte allegre. Ma prima guardi qui."]] }]
    ]],
    ['_', "Le luci dell'Atrio vanno e vengono come un respiro corto. La pianta in vaso sparisce per un secondo e poi ricompare, con l'aria di chi non c'entra niente."],
    ['lola', "Sfarfalla da tre settimane. Il Miraggio è un hotel che compare solo a chi ha bisogno di appartenere a un posto, e si regge sui racconti: storie vere, dette ad alta voce. Da un po' nessuno racconta più niente di sé, e lui si sbiadisce."],
    ['pino', "Colpa mia, forse. Eh."],
    ['lola', "Colpa di tutti, Pino. Ognuno custodisce una chiave: un pezzo di verità che tiene in tasca. {nick}, mi aiuta a farli parlare? Giri per le stanze, ascolti. Il Miraggio ha bisogno di qualcuno di nuovo che sappia ascoltare."],
    ['?', [
      ["Ci sto", { r: [['lola', "*ding* Annotato con inchiostro indelebile. Lo dico sul serio: ho cambiato penna."]] }],
      ["Ci provo (ma ho fame)", { r: [['lola', "Il Bar ha patatine illimitate. Annoto la fame, alla voce «motivazione»."]] }],
      ["Prima: chi sei davvero?", { r: [['lola', "La receptionist. Diciamo la voce del posto. Il resto… più avanti, quella pagina è ancora bianca."]] }]
    ]],
    ['_', "Intanto, da qualche parte, una valigia aspetta di arrivare. Ma questa è un'altra storia. La stessa, in realtà.", { fx: { set: 'c1_intro_done', diary: "📖 Nel Registro del Miraggio il tuo nome c'era già, scritto prima del tuo arrivo." } }]
  ], { cut: true, kind: 'intro', ch: 1 });

  scene('c1_pino', [
    ['pino', "Eh. L'ospite nuovo. Siediti, il divano è di tutti. Quasi."],
    ['pino', "Vedi quel trolley? Non è mio, nel senso che non è arrivato. Dal 2003. Ma io sono qui, quindi qualcuno ha pensato che servissi."],
    ['pino', "Sai cosa ho imparato in vent'anni di divano? Il Miraggio non perde le persone. Le persone si perdono quando smettono di raccontarsi."],
    ['?', [
      ["E nella valigia, cosa c'è?", { r: [['pino', "Eh. Se lo sapessi non aspetterei. Dico a tutti «un costume e un dizionario di emoji». Non è vero. Ma suona bene."]] }],
      ["Posso aspettare con te?", { fx: { aff: 1 }, r: [['pino', "…Nessuno me l'aveva mai chiesto. Eh. Resta pure. Anche in silenzio. Soprattutto in silenzio."]] }],
      ["Perché non vai a cercarla?", { r: [['pino', "Perché se vado, nel frattempo arriva. È la logica dell'attesa: devi esserci quando non succede niente."]] }]
    ]],
    ['pino', "Vai dagli altri, {nick}. Ognuno ha una chiave. E se senti freddo nei corridoi… è il Miraggio che sbadiglia.", { fx: { set: 'c1_pino' } }]
  ]);

  scene('c1_lola', [
    ['lola', "*ding* Rieccola. Annoto: tre stanze, una conversazione con Pino e nessun incidente. Un record."],
    ['lola', "Mentre girava, il Registro ha scritto una riga nuova. Guardi."],
    ['_', "Sotto il tuo nome, in una grafia incerta, è comparsa una frase: «Ha ascoltato.» E la pagina, per un momento, smette di sbiadire."],
    ['lola', "Funziona. Funziona, {nick}! Non molto, ma funziona. Tenga: la Chiave del Nome. Apre la prima porta che non sapeva di avere."],
    ['?', [
      ["Grazie, la custodirò", { fx: { aff: 1 }, r: [['lola', "Lo annoto con la penna buona. Quella blu. Quella dei giorni importanti."]] }],
      ["È una chiave vera o una metafora?", { r: [['lola', "Entrambe. La metafora però scatta meglio."]] }],
      ["Quante chiavi ne servono?", { r: [['lola', "Otto. L'ultima la scrive lei. Non mi guardi così, non è un indovinello: è burocrazia."]] }]
    ]],
    ['lola', "Prossima tappa: Sala Giochi. Leo custodisce il record del Miraggio e un livello che non dice a nessuno. Mi risulta anche che Bibi abbia smesso di contare i suoi sguardi confusi. È gravissimo.", { fx: { set: 'c1_lola' } }]
  ]);

  /* =====================================================================
     CAPITOLO 2 — LA CHIAVE DEL GIOCO
     ===================================================================== */
  scene('c2_intro', [
    ['card', "Capitolo 2 · La Chiave del Gioco", { e: '🕹️' }],
    ['_', "Un *ding* attraversa tutto l'hotel: l'altoparlante della reception gracchia."],
    ['lola', "Avviso agli ospiti: la Sala Giochi comunica che il record di Space Blaster è ancora 9.999. Si ricorda che nessuno l'ha mai battuto. E che nessuno ne parla più."],
    ['leo', "(dall'altoparlante) Non se ne parla perché è un'opera d'arte, Lola. GG."],
    ['guest2', "(dall'altoparlante, peggio) SIPARIO! Annuncio: stasera il mio numero. Pubblico previsto: chiunque passi."],
    ['lola', "Il microfono dovrebbe essere spento."],
    ['leo', "Lo è. Questo è il nostro intercom segreto."],
    ['lola', "Annoto: intercom segreto, non più segreto."],
    ['_', "Eppure qualcosa, sotto le battute, suona vero: tra una frase e l'altra c'è una pausa lunga quanto una canzone."],
    ['lola', "{nick}, passi di là. Quei due si nascondono dietro le battute. Faccia in modo che le tolgano."]
  ], { cut: true, kind: 'intro', ch: 2 });

  scene('c2_leo', [
    ['leo', "Player two ha raggiunto il server! Livello 1: dimostrami che sai giocare. Un minigioco qualsiasi: memoria, gabbiano, slot… vale anche il tuo punteggio peggiore."],
    ['leo', "Non è per il record. È che quando uno gioca, il Miraggio si ricarica: +2% di solidità a partita. Lo vedo dalla barra."],
    ['?', [
      ["Barra? Quale barra?", { r: [['leo', "Quella che ho nascosto io dall'interfaccia, per non far venire il panico a tutti. Spoiler: è al 40%."]] }],
      ["Ok, giochiamo", { r: [['leo', "Ecco il giocatore giusto. Il resto è tutorial."]] }],
      ["E il record dei 9.999?", { r: [['leo', "Fatto con gli occhi chiusi. Dormendo. Non so come, e da allora non l'ho più rifatto. Ma non dirlo a Bibi."]] }]
    ]],
    ['leo', "Vai: un minigioco, poi balla qualcosa a Bibi. Lei finge di non guardare. Guarda sempre. GG.", { fx: { set: 'c2_leo_a' } }]
  ]);

  scene('c2_bibi', [
    ['guest2', "Ti ho sentito ballare dall'altra stanza. Non mi avevi mai vista e già ballavi come se mi avessi aspettata. Mi vengono i brividi. Sipario… a metà."],
    ['guest2', "Posso dirti una cosa? Non farmi la faccia compassionevole, quella la reggo male: ieri ho perso la parrucca e l'ho presa meglio."],
    ['guest2', "Il record… quello dei 47 sguardi confusi, delle emote al minuto… non l'ho mai battuto. Cioè sì, ma nessuno guardava. Contavo io, da sola, dietro il distributore."],
    ['?', [
      ["Io ti ho guardata. Adesso.", { fx: { aff: 2 }, r: [['guest2', "…Cinquantatré. Tu sei il numero cinquantatré, e vale doppio. Sipario, adesso sul serio."]] }],
      ["Anche i record solitari contano", { fx: { aff: 1 }, r: [['guest2', "Dici? Allora sono detentrice mondiale. Del mio piccolo mondo."]] }],
      ["(Fai una faccia confusa apposta)", { fx: { aff: 1, xp: 5 }, r: [['guest2', "AH! Ecco, QUELLA! Quarantotto! Sei crudele e meraviglioso."]] }]
    ]],
    ['guest2', "Ho paura che se smettono di guardarmi, il Miraggio si dimentichi anche di me. E poi di tutti. Io ho il corno, ma non ho un piano B.", { fx: { set: 'c2_bibi' } }]
  ]);

  scene('c2_leo2', [
    ['leo', "Ho visto Bibi ridere come non rideva da mesi. La barra sale: 52%. Questo è il tuo premio, {nick}: apri il file."],
    ['_', "Leo ti gira lo schermo: un gioco a stanze, ogni livello è un'ala del Miraggio, coi nomi giusti, le piante giuste, perfino Tino che bara."],
    ['leo', "È la mappa. L'ho disegnata a forza di perdere tempo qua dentro. Tutti i livelli sono pronti. Manca l'ultimo: nel file c'è scritto solo «USCITA». Non riesco a disegnarla."],
    ['?', [
      ["Perché?", { r: [['leo', "Perché nessuno qui ha mai voluto andarsene. E io non so disegnare una porta che nessuno userebbe."]] }],
      ["Magari non serve una porta", { r: [['leo', "…E se fosse un'ultima stanza? Una dove tornare. Mi hai fregato una settimana di lavoro, GG."]] }],
      ["Magari qualcuno la userebbe", { fx: { aff: 1 }, r: [['leo', "Ecco. Questo è il tipo di frase che sblocca i livelli segreti."]] }]
    ]],
    ['leo', "Chiave del Gioco: un joystick d'oro che non funziona sulla console. Funziona sulle porte, pare. Livello 2 completato. Prossimo checkpoint: Piscina e Giardino. Rigo ha una faccia da bagnino che nasconde qualcosa di profondo. Letteralmente.", { fx: { set: 'c2_leo2' } }]
  ]);

  /* =====================================================================
     CAPITOLO 3 — LA CHIAVE DELLE RADICI
     ===================================================================== */
  scene('c3_intro', [
    ['card', "Capitolo 3 · La Chiave delle Radici", { e: '🌱' }],
    ['_', "Il Miraggio ha un respiro, e oggi è affannato: le piastrelle dell'Atrio sono umide e profumano di menta e cloro."],
    ['lola', "Segnalazione da Piscina e Giardino: acqua che brontola, piante che non rispondono. La parola esatta è «malumore»."],
    ['nina', "(dal Giardino) Mario ha una foglia ingiallita. Non ingiallisce mai. Nemmeno quando lo trascuro, e lo trascuro, a volte."],
    ['rigo', "(da un fischietto lontano) Fischio! Avviso del bagnino: oggi il fondo della piscina è più lontano del solito."],
    ['pino', "Eh. Succede quando qualcuno ha un segreto troppo grosso e prova a sedercisi sopra."],
    ['lola', "{nick}, Piscina e Giardino. Una cosa alla volta. Cominci da chi ha più paura: di solito è chi fischia."]
  ], { cut: true, kind: 'intro', ch: 3 });

  scene('c3_rigo', [
    ['rigo', "Fischio! Ti ho visto tuffarti. Zero esitazioni. Nemmeno un «e se». Io, in vent'anni di piscina, un «e se» l'ho sempre avuto."],
    ['rigo', "Ti dico una cosa che non sta nel regolamento. Sul fondo, nel punto dove l'azzurro cambia, c'è una porta. Non è un modo di dire: c'è una porta. Dall'altra parte c'è un altro Miraggio. Uno che non abbiamo vissuto."],
    ['?', [
      ["Hai provato ad aprirla?", { r: [['rigo', "Una volta. Ho messo la mano sulla maniglia ed era calda, come se qualcuno dall'altra parte stesse facendo lo stesso. Mai più."]] }],
      ["Hai paura di ciò che c'è dall'altra parte?", { fx: { aff: 1 }, r: [['rigo', "Ho paura di ciò che torna. Chi attraversa torna col suo sorriso, ma con un'altra faccia sotto. Come uno con le tasche piene di un'altra vita."]] }],
      ["Un bagnino con una porta sul fondo: ottimo incipit", { r: [['rigo', "Lo dicevo a Stella. Lei ha risposto: «Ipotesi: stai bene?». Non sapevo che dire."]] }]
    ]],
    ['rigo', "Questo è il mio frammento: la porta. Tienilo tu, io il fondo l'ho guardato abbastanza. L'altra metà della chiave ce l'ha Nina. E sotto un albero dorme chi la tiene ferma. Fischio!", { fx: { set: 'c3_rigo' } }]
  ]);

  scene('c3_ugo', [
    ['_', "Ugo dorme sulla panchina con la bocca socchiusa e un sorriso da bambino che ha appena vinto. Sul petto, un cuscino a forma di margherita."],
    ['?', [
      ["Sussurri piano: «Ugo?»", { fx: { aff: 1 }, r: [['guest1', "…zzz… la porta… ha il numero… il sette… zzz…"]] }],
      ["Gridi «SVEGLIA!»", { r: [['_', "Ugo non si muove. In compenso tutte le margherite intorno si girano verso di te con aria di rimprovero. Da lontano Nina: «Shh!»"], ['guest1', "…zzz… bel tentativo… zzz…"]] }]
    ]],
    ['guest1', "…zzz… c'è una via… con un fornaio… e un campanello che dice Miraggio… zzz… non dirlo a Nina…"],
    ['_', "Il giardino, intorno a te, è cresciuto di dieci centimetri. Giurato.", { fx: { set: 'c3_ugo' } }]
  ]);

  scene('c3_nina', [
    ['nina', "Hai parlato con Rigo e con Ugo. Si sente: il giardino ha ricominciato a rispondere. Poco, ma risponde."],
    ['nina', "Ti spiego una cosa e non ridere: Mario non è un fiore. Né un pomodoro, come dicono i maligni. È un orecchio."],
    ['nina', "Le piante non parlano, {nick}. Ripetono. Ripetono quello che sogna Ugo. Per questo cresce tutto quando russa. E finché lui dorme, le radici tengono il Miraggio attaccato al mondo."],
    ['?', [
      ["Quindi Ugo sta lavorando?", { r: [['nina', "Dorme a tempo pieno. È il lavoro più duro e peggio pagato dell'hotel."]] }],
      ["Non glielo dici?", { r: [['nina', "Se lo sapesse, per paura di sbagliare, non dormirebbe più. Un guardiano insonne non regge. Serve un po' di ingenuità, in questo mestiere."]] }],
      ["E se Ugo si svegliasse?", { fx: { aff: 1 }, r: [['nina', "Allora ci inventiamo un'altra radice. Per questo ti servono tutte le chiavi: per non appendere il mondo a un pisolino."]] }]
    ]],
    ['nina', "Tieni la Chiave delle Radici: un seme di Mario. Piantalo dove vuoi: da qualche parte, prima o poi, crescerà una porta. Non guardarmi così, me l'ha detto lui. Mario.", { fx: { set: 'c3_nina' } }]
  ]);

  /* =====================================================================
     CAPITOLO 4 — LA CHIAVE DEL GUSTO
     ===================================================================== */
  scene('c4_intro', [
    ['card', "Capitolo 4 · La Chiave del Gusto", { e: '🍝' }],
    ['_', "Dalla cucina arriva un odore strano: non di bruciato, non di buono. Di niente. Il Miraggio ha perso il profumo."],
    ['sergio', "(gridando da lontano) Nessuno entri! Ho assaggiato la salsa e sa di… di… NIENTE! Mamma mia, quarant'anni di carriera!"],
    ['gigi', "(dal Bar) Anche il mio Spritz sa un po' d'acqua frizzante. E io sono un uomo di parola."],
    ['tino', "Squaw! Le patatine hanno il gusto di un cartone gentile. Il gabbiano capo è a rapporto: situazione gravissima."],
    ['lola', "{nick}, il gusto di casa sta sparendo. Sergio dice che servono tre ingredienti-ricordo, e che si trovano solo dove qualcuno ci tiene davvero."]
  ], { cut: true, kind: 'intro', ch: 4 });

  scene('c4_gigi', [
    ['gigi', "Un attimo, che sto lucidando il bancone. Il bancone ascolta, sai: se lo lucidi male, si offende."],
    ['gigi', "Sergio ha bisogno di tre cose, ho sentito tutto. Ti presto la mia olive preferita: quella che ha visto tutto. Si chiama Oliviero."],
    ['?', [
      ["Cos'ha visto Oliviero?", { r: [['gigi', "La notte del Fantasma del Bar. Non parla, ha dei principi. Ma quando la guardi, trema."]] }],
      ["Non posso toglierla, è una star", { fx: { aff: 1 }, r: [['gigi', "Infatti la presto. A tempo… diciamo «determinato». Sergio mi deve due olive da dieci anni."]] }]
    ]],
    ['gigi', "Dillo a Sergio: Gigi non regala, affida. E qui si lavora per fiducia. Spritzettino per la strada?", { fx: { set: 'c4_oliva', toast: "🫒 Oliviero, l'oliva testimone, è con te." } }]
  ]);

  scene('c4_nina', [
    ['nina', "Sergio vuole del basilico? Prendi quello d'angolo, il più timido. Gli ho parlato tre mesi prima che profumasse."],
    ['nina', "Coglilo piano. Le piante sentono se il pensiero è «utile» o «affettuoso»: cambia tutto, per l'aroma."],
    ['?', [
      ["Lo porto con affetto", { fx: { aff: 1 }, r: [['nina', "Ecco, già profuma di più."]] }],
      ["Posso portargli anche Mario?", { r: [['nina', "Mario è un orecchio, non un condimento! …E poi crudo è peggio? No. Fermati."]] }]
    ]],
    ['nina', "Vai. E digli che il basilico vuole essere assaggiato per ultimo: ha un carattere.", { fx: { set: 'c4_basilico', toast: "🌿 Un basilico timido, ma profumato." } }]
  ]);

  scene('c4_tino', [
    ['tino', "Squaw! Non male, non male: hai preso più punti di me, al mio stesso gioco. L'unico a farlo: nessuno, finora."],
    ['tino', "Ho una patatina di riserva. La tengo da diciassette giorni in un nido sopra la cucina. È la più buona del Miraggio: ha dentro un ricordo."],
    ['?', [
      ["Che ricordo?", { fx: { aff: 1 }, r: [['tino', "Il mio primo giorno qui. Un signore con un panino mi lanciò una crosta e disse: «Resta, c'è posto.» Era Pino. Non dirglielo, ha un'immagine da proteggere."]] }],
      ["Non è poco igienica?", { r: [['tino', "Squaw! È storica, non igienica. Sono due scuole di pensiero."]] }]
    ]],
    ['tino', "Portala a Sergio. E digli che il gabbiano capo accetta la ricevuta.", { fx: { set: 'c4_patatina', toast: "🍟 La patatina storica di Tino." } }]
  ]);

  scene('c4_sergio', [
    ['sergio', "Ecco gli ingredienti! Un'oliva con un nome, un basilico timido, una patatina storica. Mamma mia, che spesa strana."],
    ['sergio', "Ora ascoltami, perché questa non la dico mai. Quando ho aperto questa cucina volevo rifare la ricetta di mia nonna. Non ci sono mai riuscito. Il profumo c'è, il nome c'è, il sapore scappa."],
    ['sergio', "Allora faccio un esperimento. Dimmi qual è il sapore di casa, per te. Non importa cosa: una frase, un piatto, una domenica."],
    ['?', [
      ["Il pane appena sfornato", { fx: { aff: 1 }, r: [['sergio', "Pane. Semplice, vero, caldo. Sì, sì, lo sento. Mamma mia, mi tremano i polsi."]] }],
      ["Una pasta a mezzanotte, in compagnia", { fx: { aff: 1 }, r: [['sergio', "Pasta di mezzanotte! La più sincera. Perché alle due non si mente a nessuno."]] }],
      ["Non so… forse è proprio questo posto", { fx: { aff: 2 }, r: [['sergio', "…Ah. Eh. Sì. Aspetta, devo guardare fuori dalla finestra un attimo. Mi è entrata una cipolla nell'occhio. Una cipolla metaforica."]] }]
    ]],
    ['sergio', "Ecco il punto: la ricetta di mia nonna non ha ingredienti. Ha una persona seduta davanti al piatto. Il gusto di casa non è nella pentola, è in chi mangia. Per questo la salsa segreta finisce sempre: la faccio per ognuno, con quello che gli serve."],
    ['_', "Sergio assaggia. La cucina, per la prima volta in una settimana, profuma: di pane, di basilico, di una domenica lontana. Dal bancone del Bar arriva un applauso."],
    ['sergio', "Tieni, {nick}: la Chiave del Gusto. Un cucchiaio di legno. Apre porte, frigoriferi e certi cuori. Ma solo con la salsa giusta.", { fx: { set: 'c4_sergio' } }]
  ]);


  /* =====================================================================
     CAPITOLO 5 — LA CHIAVE DELLE STELLE
     ===================================================================== */
  scene('c5_intro', [
    ['card', "Capitolo 5 · La Chiave delle Stelle", { e: '🔭' }],
    ['_', "Quando scende la sera, il tetto del Miraggio sembra più vicino al cielo del resto del paese."],
    ['stella', "(dalla Terrazza) Fascinante. La stella Caffè ha acceso un secondo filamento. E stavolta non è un riflesso sul telescopio."],
    ['tino', "Squaw! Il gabbiano capo segnala traffico aereo anomalo: stelle che fanno l'occhiolino."],
    ['lola', "{nick}, salga in Terrazza quando fa buio. Stella ha visto qualcosa che riguarda anche chi inventa i misteri qui dentro."]
  ], { cut: true, kind: 'intro', ch: 5 });

  scene('c5_stella', [
    ['stella', "Guarda qui dentro, {nick}. Non guardare la luna: guarda tre dita più a destra, vicino a quella macchiolina color espresso."],
    ['stella', "La chiamo «Caffè» perché la vedo solo quando ho finito il turno di notte. È ferma lì da quando esiste il Miraggio. Non ruota con le altre."],
    ['?', [
      ["È una stella finta?", { r: [['stella', "Ipotesi respinta con affetto. È vera, solo che punta qui. Come un faro che non gira."]] }],
      ["Chi la guarda da lassù?", { fx: { aff: 1 }, r: [['stella', "Qualcuno che aveva paura che ci perdessimo la strada di casa. O la strada per tornare qui."]] }]
    ]],
    ['stella', "Falle un saluto con la mano, 👋. Sembra sciocco, ma i fari rispondono ai gesti piccoli. E poi senti Tino: ha la coda di paglia.", { fx: { set: 'c5_a' } }]
  ]);

  scene('c5_tino', [
    ['tino', "Squaw! Ok, ok, abbasso le piume. Prima che lo scopra Stella col telescopio: il «Professore» dei bigliettini misteriosi… sono io."],
    ['?', [
      ["Un gabbiano scrive i misteri?!", { r: [['tino', "Col becco e tanta pazienza! E una penna rubata a Lola nel 2019. Mai beccato."]] }],
      ["Perché lo fai?", { fx: { aff: 1 }, r: [['tino', "Perché quando uno cerca un indizio, parla con gli altri. Chiede: «Hai visto niente?». E così l'hotel non si spegne."]] }]
    ]],
    ['tino', "Non dirlo in giro, rovini il marchio. Ma dillo a Stella che il faro stanotte l'ho lucidato io a forza di voli radenti. Squaw!", { fx: { set: 'c5_tino', diary: "🔭 Scoperto il segreto del Professore: è Tino a lasciare gli indizi per far parlare gli ospiti." } }]
  ]);

  scene('c5_stella2', [
    ['stella', "Hai salutato Caffè. E hai parlato col nostro «Professore» con le ali. Fascinante: tutti i pezzi del cielo stasera tornano a terra."],
    ['_', "Sulla lente del telescopio appare per un attimo una costellazione a forma di chiave."],
    ['stella', "Ecco la Chiave delle Stelle, {nick}. Una bussola che non segna il nord: segna dove ti stanno aspettando.", { fx: { set: 'c5_end' } }]
  ]);

  /* =====================================================================
     CAPITOLO 6 — LA VALIGIA
     ===================================================================== */
  scene('c6_intro', [
    ['card', "Capitolo 6 · La Valigia", { e: '🧳' }],
    ['_', "Un rumore secco nell'Atrio: il vecchio trolley di Pino ha fatto un mezzo giro su una rotella, da solo."],
    ['pino', "Eh?! Non l'ho toccata io. Non la tocco dal 2003."],
    ['lola', "*ding* Il Registro segna un movimento alla voce «Bagagli smarriti». {nick}, credo che sia arrivato il momento di aprire quella valigia."]
  ], { cut: true, kind: 'intro', ch: 6 });

  scene('c6_lola', [
    ['lola', "La valigia di Pino ha tre vecchi lucchetti. Non si aprono con le chiavi di ferro: si aprono con l'attenzione."],
    ['lola', "Cerchi almeno tre indizi nei misteri dell'hotel e ne risolva almeno uno. Quando la lente d'ingrandimento avrà lavorato abbastanza, i lucchetti cederanno. Poi si sieda con Pino."],
    ['?', [
      ["Pino lo sa cosa c'è dentro?", { r: [['lola', "Ha paura di scoprirlo. È per questo che serviva lei, {nick}."]] }],
      ["Vado subito a indagare", { fx: { aff: 1 }, r: [['lola', "Annoto: investigatore in servizio. Buona caccia agli indizi."]] }]
    ]],
    ['lola', "Quando è pronto, torni sul divano dell'Atrio.", { fx: { set: 'c6_lola' } }]
  ]);

  scene('c6_pino', [
    ['pino', "Eh. I lucchetti sono scattati tutti e tre. Non pensavo di sentire quel suono in vita mia."],
    ['_', "Pino appoggia le mani sul coperchio consumato. Tu gli siedi accanto. La cerniera cede con un sospiro di stoffa vecchia."],
    ['_', "Dentro non ci sono vestiti. C'è un quaderno a quadretti con la copertina azzurra e un disegno a pastelli: un hotel con una piscina, un giardino, una terrazza e un'insegna storta con scritto MIRAGGIO."],
    ['pino', "L'ho disegnato a otto anni. Ero in una sala d'aspetto, aspettavo che qualcuno finisse di litigare. Ho disegnato un posto dove nessuno dovesse mai aspettare da solo."],
    ['?', [
      ["L'hai costruito davvero", { fx: { aff: 2 }, r: [['pino', "No, {nick}. L'abbiamo costruito insieme a chi ci è entrato. Tu compreso."]] }],
      ["Chi era l'amico che aspettavi?", { fx: { aff: 1 }, r: [['pino', "Uno che sapesse ascoltare senza guardare l'orologio. Mi sa che è appena arrivato."]] }]
    ]],
    ['pino', "Tieni la pagina centrale del quaderno: è la Chiave della Pianta. Senza questa, le stanze non sanno dove stare.", { fx: { set: 'c6_pino', diary: "🧳 Nella valigia di Pino c'era il disegno originale del Miraggio, fatto a otto anni." } }]
  ]);

  /* =====================================================================
     CAPITOLO 7 — IL BLACKOUT
     ===================================================================== */
  scene('c7_intro', [
    ['card', "Capitolo 7 · Il Blackout", { e: '🌑' }],
    ['_', "Per tre secondi esatti ogni lampadina del Miraggio si spegne. Anche il sole fuori sembra trattenere il fiato."],
    ['max', "(dalla Discoteca) Yo! Il beat è saltato! Zero corrente, zero luci, solo il silenzio!"],
    ['lola', "*ding* …Il campanello ha suonato senza corrente. {nick}, il Miraggio sta finendo la carica. Corra da Max e tenga vivo il ritmo, poi raccolga almeno tre storie vere dagli ospiti!"]
  ], { cut: true, kind: 'intro', ch: 7 });

  scene('c7_max', [
    ['max', "Drop! Non c'è corrente nei cavi, ma il ritmo non sta nei cavi: sta nei piedi. Balla tre volte, ovunque nell'hotel, per far ripartire il battito!"],
    ['?', [
      ["Basta ballare per riaccendere tutto?", { r: [['max', "Il ritmo tiene insieme le stanze quando la luce vacilla. Fidati del DJ!"]] }],
      ["Si parte!", { fx: { aff: 1 }, r: [['max', "Questo è lo spirito! Tre balli e tre storie vere degli ospiti, poi da Lola!"]] }]
    ]],
    ['max', "Vai {nick}, muovi l'aria!", { fx: { set: 'c7_max' } }]
  ]);

  scene('c7_s_stella', [
    ['stella', "Vuoi una storia vera? Prima di venire qui misuravo solo errori di calcolo. Qui ho imparato che le cose più importanti non stanno nei grafici."],
    ['stella', "La prima notte che ho visto Caffè, ho pianto di sollievo senza sapere perché. È abbastanza vera, come storia?", { fx: { set: 'c7_s_stella', aff: 1 } }]
  ]);

  scene('c7_s_gigi', [
    ['gigi', "Una storia vera? Dietro il bancone tengo una foto sbiadita di mio fratello. Non è mai venuto al Miraggio, ma ogni Spritz che preparo bene è come offrirne uno a lui."],
    ['gigi', "Non lo dico spesso. Ma stasera serve tenere accese le luci.", { fx: { set: 'c7_s_gigi', aff: 1 } }]
  ]);

  scene('c7_s_sergio', [
    ['sergio', "Mamma mia… la verità? Avevo paura di aprire un ristorante vero perché temevo che nessuno tornasse il giorno dopo. Qui tornano tutti, anche solo per l'odore del sugo."],
    ['sergio', "È la mia casa, questa cucina. Non la cambierei con nessuna stella Michelin.", { fx: { set: 'c7_s_sergio', aff: 1 } }]
  ]);

  scene('c7_s_nina', [
    ['nina', "La mia storia vera è corta: prima del Miraggio non riuscivo a far sopravvivere nemmeno un cactus. Qui ho capito che alle piante, come alle persone, serve solo qualcuno che resti."],
    ['nina', "Shh. Anche Mario annuisce.", { fx: { set: 'c7_s_nina', aff: 1 } }]
  ]);

  scene('c7_s_leo', [
    ['leo', "GG… senza scherzi stavolta. Fuori da qui mi sentivo sempre in ritardo su tutto. Qui dentro il tempo va alla velocità giusta per me. Non voglio perderlo."],
    ['leo', "Ecco la mia scheda di memoria più preziosa, {nick}.", { fx: { set: 'c7_s_leo', aff: 1 } }]
  ]);

  scene('c7_s_rigo', [
    ['rigo', "Fischio… piano stavolta. Ho passato anni a salvare gente in mare, ma non sapevo nuotare fuori dall'acqua. Qui ho imparato a stare fermo sul bordo senza paura."],
    ['rigo', "Scrivilo pure nel Registro.", { fx: { set: 'c7_s_rigo', aff: 1 } }]
  ]);

  scene('c7_lola', [
    ['lola', "*ding* Le luci sono tornate stabili! Il Registro vibra sotto le mie dita: sette chiavi su otto sono al loro posto."],
    ['lola', "Ecco la Chiave del Ritmo, {nick}. Domani… no, adesso: il Registro ha aperto l'ultima pagina. È bianca. Aspetta la sua firma.", { fx: { set: 'c7_lola' } }]
  ]);

  /* =====================================================================
     CAPITOLO 8 — LA SCELTA & EPILOGHI
     ===================================================================== */
  scene('c8_intro', [
    ['card', "Capitolo 8 · La Scelta", { e: '🗝️' }],
    ['_', "L'aria dell'hotel è limpida come vetro. Tutte le porte hanno smesso di tremolare."],
    ['lola', "{nick}, prima di scrivere l'ultima pagina del Registro, ascolti i desideri di almeno quattro ospiti. Il futuro del Miraggio riguarda tutti."]
  ], { cut: true, kind: 'intro', ch: 8 });

  scene('c8_w_pino',   [['pino',   "Eh. Il mio desiderio? Che qualunque cosa scegli, {nick}, questo divano resti comodo per chi ha bisogno di riposare.", { fx: { set: 'c8_w_pino', aff: 1 } }]]);
  scene('c8_w_leo',    [['leo',    "GG. Il mio desiderio è che l'ultimo livello si chiami «Continua», non «Game Over».", { fx: { set: 'c8_w_leo', aff: 1 } }]]);
  scene('c8_w_guest2', [['guest2', "Sipario! Vorrei un pubblico vero, anche solo di due persone che applaudono col cuore.", { fx: { set: 'c8_w_guest2', aff: 1 } }]]);
  scene('c8_w_rigo',   [['rigo',   "Fischio! Vorrei che l'acqua restasse calma, e che nessuno avesse paura della porta sul fondo.", { fx: { set: 'c8_w_rigo', aff: 1 } }]]);
  scene('c8_w_max',    [['max',    "Drop! Vorrei una pista dove si balla fino a mattina senza mai spegnere le casse.", { fx: { set: 'c8_w_max', aff: 1 } }]]);
  scene('c8_w_nina',   [['nina',   "Shh, ascolta. Vorrei che il giardino mettesse radici così profonde da non temere più l'inverno.", { fx: { set: 'c8_w_nina', aff: 1 } }]]);
  scene('c8_w_guest1', [['guest1', "…zzz… vorrei un cuscino nuovo… e un fornaio vicino… zzz…", { fx: { set: 'c8_w_guest1', aff: 1 } }]]);
  scene('c8_w_gigi',   [['gigi',   "Spritzettino! Vorrei brindare con te sapendo che domani ci sei ancora, o che comunque ci rivediamo.", { fx: { set: 'c8_w_gigi', aff: 1 } }]]);
  scene('c8_w_stella', [['stella', "Fascinante. Vorrei continuare a guardare il cielo senza chiedermi se domani scomparirà.", { fx: { set: 'c8_w_stella', aff: 1 } }]]);
  scene('c8_w_tino',   [['tino',   "Squaw! Vorrei patatine croccanti e nuovi misteri da inventare per i prossimi ospiti!", { fx: { set: 'c8_w_tino', aff: 1 } }]]);
  scene('c8_w_sergio', [['sergio', "Mamma mia! Vorrei una tavolata lunga quanto tutta la cucina, con tutti seduti insieme.", { fx: { set: 'c8_w_sergio', aff: 1 } }]]);

  scene('c8_lola', [
    ['lola', "*ding* Eccoci all'ultima pagina, {nick}. Tutte e sette le chiavi brillano sul bancone. L'ottava è la tua decisione."],
    ['lola', "Come vuoi che continui la storia del Miraggio Hotel?"],
    ['?', [
      ["Resto qui come nuovo Host del Miraggio (Finale: Il Nuovo Host)", { fx: { ending: 'stay', chain: 'ep_stay' } }],
      ["Aiuto tutti a tornare alla propria vita (Finale: Tutti a casa)", { fx: { ending: 'leave', chain: 'ep_leave' } }],
      ["Apro le porte del Miraggio al mondo reale (Finale: Porte aperte)", { fx: { ending: 'open', chain: 'ep_open' } }]
    ]]
  ]);

  scene('ep_stay', [
    ['card', "Epilogo · Il Nuovo Host", { e: '🏨' }],
    ['_', "Prendi la penna blu di Lola e firmi l'ultima pagina: «Resto»."],
    ['lola', "*ding* Benvenuto in servizio permanente, {nick}. Il campanello suonerà sempre per chi ha bisogno di una storia."],
    ['pino', "Eh. Finalmente qualcuno che sa aspettare con me. Il divano è anche tuo."],
    ['_', "Le luci dell'Atrio brillano calde e ferme. Il Miraggio è vivo, e tu ne sei il cuore.", { fx: { diary: "🏨 Hai scelto di restare come Nuovo Host del Miraggio Hotel." } }]
  ], { cut: true, kind: 'ending' });

  scene('ep_leave', [
    ['card', "Epilogo · Tutti a casa", { e: '🧳' }],
    ['_', "Firmi l'ultima pagina con una parola semplice: «Partenza»."],
    ['lola', "*ding* È giusto così, {nick}. Un buon hotel non trattiene: prepara al viaggio."],
    ['sergio', "Mamma mia, ho preparato i panini per la strada a tutti! Nessuno parte a stomaco vuoto!"],
    ['_', "Uno dopo l'altro, gli ospiti varcano la soglia portando con sé ciò che hanno trovato qui. Il Miraggio resta un ricordo luminoso con un indirizzo preciso nel cuore.", { fx: { diary: "🧳 Hai aiutato gli ospiti del Miraggio a ritrovare la strada di casa." } }]
  ], { cut: true, kind: 'ending' });

  scene('ep_open', [
    ['card', "Epilogo · Porte aperte", { e: '🚪' }],
    ['_', "Disegni una porta aperta sull'ultima pagina del Registro."],
    ['nina', "Guarda fuori! Il vialetto del giardino ora sbuca su una vera strada asfaltata, con un numero civico!"],
    ['tino', "Squaw! Numero 7, Via del Miraggio! Arrivano già i primi curiosi!"],
    ['_', "Il Miraggio non è più un segreto che sfarfalla: è un luogo vero, aperto a chiunque bussi.", { fx: { diary: "🚪 Hai aperto le porte del Miraggio al mondo reale." } }]
  ], { cut: true, kind: 'ending' });

  /* =====================================================================
     SCENE AMICIZIA (SD.levels)
     ===================================================================== */
  const FRIENDSHIP_BOTS = [
    ['lola', "La penna blu", "Ho tenuto un diario segreto su ogni ospite, {nick}. Il tuo ha già due segnalibri.", "Essere la memoria del Miraggio stanca, ma con te è più leggero.", "Prendi questo fermaglio d'ottone: per me sei di casa."],
    ['pino', "Il divano", "Eh. Sai perché non mi alzo quasi mai? Perché da qui vedo tutti passare.", "Da quando sei arrivato tu, il cuscino a destra sembra meno vuoto.", "Se mai avrai bisogno di non fare niente, il posto è tuo."],
    ['leo', "Il livello bonus", "GG! Ho sbloccato una cartella nascosta col tuo nickname.", "Sai che hai battuto il mio record di pazienza? Vale più di 9.999.", "Ti nomino co-sviluppatore ufficioso della Sala Giochi!"],
    ['guest2', "Fuori scena", "Sipario! Ma solo per te: senza maschera ho un po' di timidezza.", "Quando applaudi tu, mi sembra di stare su un palco vero.", "Siamo la coppia teatrale migliore dell'hotel, {nick}!"],
    ['rigo', "Acque calme", "Fischio! Ti insegno a leggere le increspature dell'acqua prima che arrivi il vento.", "Non lo dico a nessuno, ma vicino a te non ho bisogno del fischietto.", "Hai il brevetto onorario di bagnino delle storie."],
    ['max', "Il vinile raro", "Drop! Ascolta questo B-side: non lo metto mai quando c'è folla.", "Il tuo passo ha il BPM esatto del Miraggio, {nick}.", "Stasera la console è tua quando vuoi!"],
    ['nina', "La talea", "Shh, ascolta. Anche le foglie si piegano verso di te quando entri.", "Ti ho preparato una piccola talea di menta che non appassisce mai.", "Il giardino si fida di te più che di me, quasi."],
    ['guest1', "Sogno lucido", "…zzz… oh, sei tu {nick}… oggi sogno più nitido…", "…zzz… nel mio sogno c'è sempre una sedia per te…", "…zzz… grazie di non avermi mai svegliato di colpo… zzz…"],
    ['gigi', "Dietro il bancone", "Spritzettino speciale: ricetta senza nome, solo per gli amici veri.", "Sai tenere un segreto meglio di Oliviero, {nick}.", "Da oggi al Bar il tuo bicchiere è sempre pronto."],
    ['stella', "Coordinate", "Fascinante. Ho aggiunto il tuo nome accanto alla stella Caffè nei miei appunti.", "Non è superstizione: da quando ci sei, il cielo è più nitido.", "Guarda nel telescopio quando vuoi: le stelle migliori sono per gli amici."],
    ['tino', "Il nido alto", "Squaw! Ti porto sulla ringhiera dove si vede tutta la costa.", "Sei l'unico umano a cui non rubo le patatine. Quasi mai.", "Il gabbiano capo ti concede il saluto alato ufficiale!"],
    ['sergio', "La ricetta", "Mamma mia! Vieni ai fornelli, ti insegno il punto esatto del soffritto.", "Quando assaggi tu, cucino senza paura di sbagliare.", "Questa cucina ha sempre un posto a capotavola per te, {nick}!"],
    ['ombra', "L'eco scura", "…Anche nel buio distingui i passi amici, {nick}.", "…Non tutti temono l'ombra; tu la ascolti.", "…Tra le crepe del sotterraneo, la tua luce è benvenuta."],
    ['veil', "Segnale pulito", "Affare. I tuoi pacchetti dati passano senza rumore.", "Affare fatto: ti apro una corsia preferenziale nella rete neon.", "Connessione stabilita al 100%, {nick}."],
    ['erica', "Archivio vapore", "Rapporto: la pressione degli ingranaggi è stabile quando passi tu.", "Ho registrato la tua voce nei cilindri d'ottone.", "Rapporto chiuso: alleato affidabile confermato."]
  ];

  FRIENDSHIP_BOTS.forEach(([bid, title, l2, l4, l6]) => {
    SD.levels[bid] = [];
    [[2, l2], [4, l4], [6, l6]].forEach(([lvl, line]) => {
      const sid = `lvl_${bid}_${lvl}`;
      scene(sid, [
        [bid, `${title} — ${line}`, { fx: { aff: 1, xp: 10 } }],
        ['?', [
          ["Mi fa piacere sentirtelo dire", { fx: { aff: 1 }, r: [[bid, "Anche a me, {nick}. Davvero."]] }],
          ["Siamo una bella squadra", { fx: { xp: 5 }, r: [[bid, "La migliore che il Miraggio abbia visto."]] }]
        ]]
      ]);
      SD.levels[bid].push({ lvl: lvl, id: sid });
    });
  });

  /* =====================================================================
     CHIACCHIERE GIORNALIERE A ROTAZIONE (SD.daily)
     ===================================================================== */
  SD.daily = {
    lola: [
      { id: 'd_lola_1', lines: [['lola', "*ding* Oggi il Registro profuma di carta nuova. Annoto: buon auspicio."]] },
      { id: 'd_lola_2', cond: ['tod=mattina'], lines: [['lola', "Buongiorno {nick}! Ho già temperato tre matite e contato le chiavi."]] },
      { id: 'd_lola_3', cond: ['tod=notte|sera'], lines: [['lola', "Di sera l'Atrio si calma e il campanello sembra quasi fare le fusa."]] }
    ],
    pino: [
      { id: 'd_pino_1', lines: [['pino', "Eh. Anche oggi il divano ha tenuto botta. E pure io."]] },
      { id: 'd_pino_2', cond: ['weather=rain'], lines: [['pino', "Quando piove sulle vetrate, aspettare diventa quasi un'arte."]] },
      { id: 'd_pino_3', lines: [['pino', "Se passi di fretta, rallenta due secondi: il corridoio non scappa."]] }
    ],
    leo: [
      { id: 'd_leo_1', lines: [['leo', "GG! Oggi i cabinati non fanno nemmeno mezzo pixel di lag."]] },
      { id: 'd_leo_2', lines: [['leo', "Ho provato a battere il mio record a occhi aperti. Niente, è più difficile."]] },
      { id: 'd_leo_3', cond: ['tod=notte|sera'], lines: [['leo', "Di notte i neon della Sala Giochi sembrano stelle quadrate."]] }
    ],
    guest2: [
      { id: 'd_b_1', lines: [['guest2', "Sipario! Sto provando una nuova entrata teatrale dietro la pianta."]] },
      { id: 'd_b_2', lines: [['guest2', "Oggi mi sento protagonista di una commedia brillante. Serve solo un applauso."]] },
      { id: 'd_b_3', lines: [['guest2', "Se trovi la mia parrucca di riserva, non fare domande: fa parte del copione."]] }
    ],
    rigo: [
      { id: 'd_rigo_1', lines: [['rigo', "Fischio! Temperatura dell'acqua perfetta, zero onde anomale."]] },
      { id: 'd_rigo_2', cond: ['weather=rain'], lines: [['rigo', "Piove in piscina: l'acqua da sopra e l'acqua da sotto si salutano."]] },
      { id: 'd_rigo_3', lines: [['rigo', "Ricorda: prima il tuffo, poi i pensieri profondi."]] }
    ],
    max: [
      { id: 'd_max_1', lines: [['max', "Drop! Sto testando un giro di basso che fa vibrare pure i bicchieri del Bar."]] },
      { id: 'd_max_2', cond: ['tod=notte|sera'], lines: [['max', "La notte è il momento giusto per far girare i vinili buoni!"]] },
      { id: 'd_max_3', lines: [['max', "Se hai un ritmo in testa, portalo in pista!"]] }
    ],
    nina: [
      { id: 'd_nina_1', lines: [['nina', "Shh, ascolta. Oggi le foglie di menta sono di ottimo umore."]] },
      { id: 'd_nina_2', cond: ['season=primavera|estate'], lines: [['nina', "Con questa luce il giardino cresce a vista d'occhio."]] },
      { id: 'd_nina_3', lines: [['nina', "Mario ha messo una fogliolina nuova. Non dirgli che l'ho notato, si monta la testa."]] }
    ],
    guest1: [
      { id: 'd_ugo_1', lines: [['guest1', "…zzz… oggi sogno una panchina ancora più morbida… zzz…"]] },
      { id: 'd_ugo_2', lines: [['guest1', "…zzz… c'è profumo di pane nell'aria… zzz…"]] }
    ],
    gigi: [
      { id: 'd_gigi_1', lines: [['gigi', "Spritzettino? Oggi il ghiaccio tintinna con una nota di sol maggiore."]] },
      { id: 'd_gigi_2', lines: [['gigi', "Oliviero stamattina ha fatto l'occhiolino a un cliente. Sta prendendo confidenza."]] },
      { id: 'd_gigi_3', cond: ['tod=sera|notte'], lines: [['gigi', "L'ora dell'aperitivo al Miraggio dura quanto serve per fare amicizia."]] }
    ],
    stella: [
      { id: 'd_stella_1', lines: [['stella', "Fascinante. Anche oggi gli appunti sul cielo occupano mezzo quaderno."]] },
      { id: 'd_stella_2', cond: ['tod=sera|notte'], lines: [['stella', "Il cielo notturno di stasera è così limpido da sembrare disegnato."]] },
      { id: 'd_stella_3', cond: ['tod=mattina|pomeriggio'], lines: [['stella', "Di giorno controllo le lenti: un telescopio pulito vede anche le intenzioni."]] }
    ],
    tino: [
      { id: 'd_tino_1', lines: [['tino', "Squaw! Pattugliamento ringhiera completato: zero briciole sfuggite."]] },
      { id: 'd_tino_2', lines: [['tino', "Il gabbiano capo oggi è generoso: ti concede un saluto gratis."]] },
      { id: 'd_tino_3', lines: [['tino', "Ho nascosto una patatina in un posto così segreto che l'ho scordato pure io. Squaw!"]] }
    ],
    sergio: [
      { id: 'd_sergio_1', lines: [['sergio', "Mamma mia! Oggi il sugo borbotta con una convinzione meravigliosa!"]] },
      { id: 'd_sergio_2', lines: [['sergio', "Hai già mangiato, {nick}? Qui in cucina non si passa senza assaggiare."]] },
      { id: 'd_sergio_3', lines: [['sergio', "Sto sperimentando un dolce che sa di domenica mattina."]] }
    ],
    ombra: [
      { id: 'd_ombra_1', lines: [['ombra', "…Il sotterraneo custodisce gli echi di tutto ciò che succede di sopra."]] }
    ],
    veil: [
      { id: 'd_veil_1', lines: [['veil', "Affare. I circuiti neon oggi scorrono senza interferenze."]] }
    ],
    erica: [
      { id: 'd_erica_1', lines: [['erica', "Rapporto: valvole lubrificate, pressione nominale."]] }
    ]
  };

  /* =====================================================================
     LORE, POST-FINALE, DIMENSIONI
     ===================================================================== */
  SD.lore = [
    { id: 'lore_registro', title: "Il Registro di Lola", text: "Le pagine si scrivono da sole quando un ospite ascolta davvero qualcun altro." },
    { id: 'lore_caffe', title: "La Stella Caffè", text: "Un faro fisso sul tetto del Miraggio che guida chi cerca un posto dove stare." },
    { id: 'lore_quaderno', title: "Il Quaderno Azzurro", text: "Pino disegnò la pianta dell'hotel a otto anni, in una sala d'aspetto." }
  ];

  SD.post = {
    stay:  "Da quando sei il Nuovo Host, le luci dell'hotel non sfarfallano più.",
    leave: "Anche se molti hanno ripreso il viaggio, al Miraggio resta il profumo di chi ci è stato bene.",
    open:  "Fuori dal giardino ora passa una strada vera: il numero 7 di Via del Miraggio."
  };

  SD.dimension = {
    dark:  "L'aria della dimensione oscura sa di inchiostro antico e misteri sepolti.",
    neon:  "Nella dimensione neon ogni frase lascia una scia di pixel luminosi.",
    steam: "Tra gli ingranaggi a vapore, ogni storia muove una ruota d'ottone."
  };

  /* =====================================================================
     AMBIENT LINES CONTEXT-AWARE (SD.ambient)
     ===================================================================== */
  SD.ambient = {
    byBot: {
      lola:   ["*ding* Annoto tutto nel Registro.", "La penna blu oggi scorre benissimo.", "Un nuovo ospite porta sempre aria buona."],
      pino:   ["Eh. Il divano non tradisce mai.", "Aspettare in compagnia pesa la metà.", "Guardo chi passa e imparo qualcosa."],
      leo:    ["GG! Ho quasi finito di mappare il livello.", "Qualcuno vuole sfidarmi a Space Blaster?", "Zero lag oggi, puro spettacolo."],
      guest2: ["Sipario! Tutto il corridoio è un palcoscenico.", "Sto provando la mia espressione drammatica n.14.", "Un applauso al giorno toglie l'oblio di torno."],
      rigo:   ["Fischio! Acqua calma, corsia libera.", "Sul fondo oggi riflette una luce strana.", "Nessun tuffo è troppo piccolo."],
      max:    ["Drop! Sentite questo basso?", "Il ritmo tiene su le pareti.", "Chi mette il prossimo vinile?"],
      nina:   ["Shh, ascolta. Le foglie stanno chiacchierando.", "Il basilico oggi profuma fino all'Atrio.", "Mario si è girato verso il sole."],
      guest1: ["…zzz… che bel pisolino… zzz…", "…zzz… il fornaio ha sfornato… zzz…", "…zzz… non svegliatemi… zzz…"],
      gigi:   ["Spritzettino? Il bancone ascolta sempre.", "Oliviero veglia sul Bar.", "Un brindisi alle storie vere!"],
      stella: ["Fascinante. La curva delle stelle è perfetta.", "Caffè brilla anche quando c'è foschia.", "Ho annotato tre nuove ipotesi."],
      tino:   ["Squaw! Occhi aperti sulle patatine!", "Dalla ringhiera si vede mezzo mondo.", "Il gabbiano capo approva questa brezza."],
      sergio: ["Mamma mia! Il sugo canta in pentola!", "Profumo di casa in arrivo!", "Chi ha fame passi in cucina!"],
      ombra:  ["…L'ombra ricorda ciò che la luce dimentica.", "…Silenzio perfetto quaggiù."],
      veil:   ["Affare. Banda larga al massimo.", "Segnale stabile nei corridoi neon."],
      erica:  ["Rapporto: pressione caldaie ottimale.", "Ogni ingranaggio gira al suo posto."]
    },
    byTod: {
      mattina:    ["Buongiorno! L'aria del mattino sa di caffè e pagine nuove."],
      pomeriggio: ["Pomeriggio tranquillo: l'ora perfetta per esplorare le stanze."],
      sera:       ["La sera accende le lampade calde del Miraggio."],
      notte:      ["Di notte l'hotel sussurra i suoi segreti migliori."]
    },
    byWeather: {
      rain: ["La pioggia tamburella sui vetri come una vecchia canzone.", "Con questo temporale si sta benissimo al coperto."],
      snow: ["Fiocchi lenti fuori dalla finestra: il Miraggio sembra dentro una palla di vetro."],
      sun:  ["Sole pieno sulla terrazza: perfino Ugo sorride nel sonno."]
    },
    bySeason: {
      primavera: ["Aria di primavera: Nina non smette di sorridere alle piante."],
      estate:    ["Estate al Miraggio: la piscina chiama!"],
      autunno:   ["Foglie dorate in giardino e profumo di cucina."],
      inverno:   ["Inverno fuori, ma dentro il Registro scalda come un camino."]
    }
  };

  /* =====================================================================
     BANTER NPC <-> NPC (SD.banter, >= 14 coppie)
     ===================================================================== */
  SD.banter = [
    { bots: ['lola', 'pino'], rooms: ['atrio'], lines: [['lola', "*ding* Pino, hai spostato il trolley di tre centimetri?"], ['pino', "Eh. Si è spostato lui. Io sono innocente dal 2003."]] },
    { bots: ['leo', 'guest2'], rooms: ['sala_giochi'], lines: [['guest2', "Sipario! Leo, hai visto la mia ultima entrata?"], ['leo', "Vista! 10/10 per lo stile, GG."]] },
    { bots: ['nina', 'guest1'], rooms: ['giardino'], lines: [['nina', "Shh, Ugo sta sognando un giardino fiorito."], ['guest1', "…zzz… anche le margherite… zzz…"]] },
    { bots: ['gigi', 'sergio'], rooms: ['bar', 'cucina'], lines: [['sergio', "Mamma mia, Gigi, mi presti un'oliva?"], ['gigi', "Tutte tranne Oliviero! Quella ha un contratto."]] },
    { bots: ['stella', 'tino'], rooms: ['terrazza'], lines: [['stella', "Tino, sei finito di nuovo davanti all'obiettivo del telescopio."], ['tino', "Squaw! Controllavo se la stella Caffè era lucida!"]] },
    { bots: ['max', 'leo'], rooms: ['discoteca', 'sala_giochi'], lines: [['max', "Drop! Leo, mi campioni il suono di Space Blaster?"], ['leo', "Solo se ci metti un beat da boss finale!"]] },
    { bots: ['rigo', 'nina'], rooms: ['piscina', 'giardino'], lines: [['rigo', "Fischio! Le radici di Nina arrivano quasi fino alle piastrelle della piscina."], ['nina', "Cercano solo un po' di fresco, Rigo."]] },
    { bots: ['lola', 'sergio'], rooms: ['atrio', 'cucina'], lines: [['sergio', "Lola, ho fatto troppe lasagne!"], ['lola', "*ding* Annoto: emergenza gastronomica, intervengo subito."]] },
    { bots: ['pino', 'gigi'], rooms: ['atrio', 'bar'], lines: [['gigi', "Spritzettino, Pino?"], ['pino', "Eh. Portamelo qui che non voglio perdere il posto."]] },
    { bots: ['rigo', 'stella'], rooms: ['piscina', 'terrazza'], lines: [['stella', "Fascinante: il riflesso dell'acqua distorce la luce esattamente come una lente."], ['rigo', "Fischio! Io ci nuoto e basta, Stella."]] },
    { bots: ['tino', 'sergio'], rooms: ['terrazza', 'cucina'], lines: [['tino', "Squaw! Sergio, sono cadute patatine per terra?"], ['sergio', "Mamma mia, Tino, il pavimento è più pulito di te!"]] },
    { bots: ['max', 'guest2'], rooms: ['discoteca', 'sala_giochi'], lines: [['guest2', "Max, metti una musica drammatica per il mio monologo!"], ['max', "Drop! Ecco il synth epico, vai!"]] },
    { bots: ['lola', 'stella'], rooms: ['atrio', 'terrazza'], lines: [['lola', "Stella, hai segnato l'ora dell'eclissi sul Registro?"], ['stella', "Fascinante: l'avevi già scritta tu prima che accadesse."]] },
    { bots: ['pino', 'nina'], rooms: ['atrio', 'giardino'], lines: [['nina', "Pino, ti ho portato una foglia di menta."], ['pino', "Eh. Profuma di calma. Grazie, Nina."]] },
    { bots: ['gigi', 'max'], rooms: ['bar', 'discoteca'], lines: [['max', "Gigi, stasera dj-set al Bar!"], ['gigi', "Spritzettino! Basta che non mi fai saltare i bicchieri."]] },
    { bots: ['leo', 'tino'], rooms: ['sala_giochi', 'terrazza'], lines: [['leo', "Tino, smetti di premere i tasti col becco mentre gioco!"], ['tino', "Squaw! Era una combo strategica!"]] },
    { bots: ['ombra', 'veil'], lines: [['ombra', "…Il tuo neon fa troppo rumore nel buio."], ['veil', "Affare. È solo segnale ad alta frequenza, Ombra."]] },
    { bots: ['erica', 'lola'], lines: [['erica', "Rapporto: tutti gli ingranaggi del piano inferiore sono in sincronia."], ['lola', "*ding* Annoto: manutenzione impeccabile, Erica."]] }
  ];

  /* =====================================================================
     INTENTI CHAT (SD.chat, >= 30 intenti, word-boundary + accent-insensitive)
     ===================================================================== */
  SD.chat = {
    intents: [
      { id: 'saluto', keys: ['ciao', 'salve', 'buongiorno', 'buonasera', 'buonanotte', 'ehi', 'hey', 'hola'], replies: {
        lola: "*ding* Ben arrivato, {nick}! Il Registro è aperto per te.",
        pino: "Eh. Ciao {nick}. Prendi fiato.",
        leo: "GG, {nick}! Pronto per una partita?",
        _def: "Ehilà {nick}! Che bello vederti da queste parti."
      }},
      { id: 'come_stai', keys: ['come stai', 'tutto bene', 'come va', 'stai bene'], replies: {
        lola: "*ding* Tutto in ordine alfabetico, {nick}! E tu?",
        pino: "Eh. Seduto, quindi sto benone.",
        _def: "Alla grande, {nick}! Al Miraggio non ci si annoia mai."
      }},
      { id: 'chi_sei', keys: ['chi sei', 'tuo nome', 'come ti chiami', 'presentati'], replies: {
        lola: "Sono Lola, la receptionist e la custode del Registro.",
        pino: "Pino. Professione: attesa sul divano dal 2003.",
        _def: "Sono {bot}, e questo è il mio angolo preferito del Miraggio!"
      }},
      { id: 'miraggio', keys: ['miraggio', 'hotel', 'albergo', 'posto', 'storia'], replies: {
        lola: "Il Miraggio compare a chi ha bisogno di un posto dove appartenere, {nick}.",
        pino: "È nato da un disegno su un quaderno a quadretti, sai.",
        _def: "Il Miraggio vive delle storie vere che ci raccontiamo qui dentro."
      }},
      { id: 'chiavi', keys: ['chiave', 'chiavi', 'otto chiavi', 'serrature'], replies: {
        lola: "Servono otto chiavi per tenere saldo l'hotel: sette degli ospiti, l'ottava è tua.",
        _def: "Ogni chiave è un pezzo di verità custodito da qualcuno qui al Miraggio."
      }},
      { id: 'valigia', keys: ['valigia', 'trolley', 'bagaglio', 'lucchetti'], replies: {
        pino: "Eh… quella valigia è chiusa dal 2003. Ma forse con te si apre.",
        lola: "*ding* Il trolley di Pino è registrato alla voce «attesa».",
        _def: "La valigia di Pino nell'Atrio incuriosisce tutto l'hotel!"
      }},
      { id: 'misteri', keys: ['mistero', 'misteri', 'indizio', 'indizi', 'lente', 'professore'], replies: {
        tino: "Squaw! Il Professore? Mai sentito! …Chi ti ha detto che scrive col becco?!",
        stella: "Fascinante: qualcuno lascia bigliettini in giro per farci parlare tra noi.",
        _def: "Usa la lente d'ingrandimento sugli oggetti che brillano per scoprire i misteri!"
      }},
      { id: 'cibo', keys: ['fame', 'mangiare', 'cibo', 'pasta', 'sugo', 'cena', 'pranzo', 'cucina', 'ricetta'], replies: {
        sergio: "Mamma mia! Passa in cucina che il sugo è sempre caldo, {nick}!",
        tino: "Squaw! Se avanzi delle patatine, il gabbiano capo è disponibile!",
        _def: "Se hai fame, Sergio in Cucina prepara sempre qualcosa di speciale."
      }},
      { id: 'bere', keys: ['bere', 'sete', 'spritz', 'cocktail', 'bar', 'drink', 'caffe'], replies: {
        gigi: "Spritzettino al volo? Il bancone del Bar è sempre aperto!",
        stella: "Caffè? È anche il nome della mia stella preferita!",
        _def: "Al Bar Gigi ha sempre qualcosa di fresco pronto per te."
      }},
      { id: 'gioco', keys: ['gioco', 'giochi', 'minigioco', 'minigiochi', 'console', 'record', 'partita'], replies: {
        leo: "GG! Vai in Sala Giochi: Memoria, Gabbiano o Slot, scegli tu la sfida!",
        _def: "In Sala Giochi Leo sfida chiunque a battere i suoi record!"
      }},
      { id: 'musica', keys: ['musica', 'canzone', 'ballo', 'ballare', 'dj', 'vinile', 'ritmo', 'discoteca'], replies: {
        max: "Drop! In Discoteca i bassi non dormono mai, {nick}!",
        guest2: "Sipario! Adoro ballare quando c'è un buon pubblico!",
        _def: "In Discoteca Max tiene vivo il battito dell'hotel."
      }},
      { id: 'piscina', keys: ['piscina', 'acqua', 'nuoto', 'nuotare', 'tuffo', 'bagnino'], replies: {
        rigo: "Fischio! Acqua limpida oggi, proviamo un tuffo?",
        _def: "La Piscina è il regno di Rigo: attento solo a cosa c'è sul fondo!"
      }},
      { id: 'giardino', keys: ['giardino', 'piante', 'fiori', 'mario', 'erba', 'alberi', 'basilico'], replies: {
        nina: "Shh, ascolta. Le piante ti sentono già prima che tu parli.",
        _def: "Nina cura il Giardino con tanta pazienza… e Mario ascolta tutto."
      }},
      { id: 'stelle', keys: ['stella', 'stelle', 'cielo', 'luna', 'telescopio', 'terrazza', 'notte'], replies: {
        stella: "Fascinante! Sali in Terrazza di sera e guarda Caffè nel telescopio.",
        _def: "Dalla Terrazza Stella osserva il cielo ogni notte."
      }},
      { id: 'sonno', keys: ['dormire', 'sonno', 'stanco', 'stanchezza', 'pisolino', 'letto', 'camera'], replies: {
        guest1: "…zzz… la panchina del giardino è comodissima… zzz…",
        pino: "Eh. Se sei stanco, c'è sempre posto sul divano.",
        _def: "Puoi riposare in Camera o sul divano dell'Atrio quando vuoi."
      }},
      { id: 'grazie', keys: ['grazie', 'gentile', 'ti ringrazio', 'mitico', 'grande'], replies: {
        lola: "*ding* Prego, {nick}! È un piacere averti qui.",
        _def: "Di nulla, {nick}! Tra amici al Miraggio ci si aiuta."
      }},
      { id: 'amicizia', keys: ['amico', 'amici', 'amicizia', 'bene', 'affetto', 'cuore'], replies: {
        pino: "Eh. Un amico vero è chi resta anche quando non succede niente.",
        _def: "Mi fa davvero piacere parlare con te, {nick}!"
      }},
      { id: 'aiuto', keys: ['aiuto', 'aiutami', 'cosa devo fare', 'missione', 'capitolo', 'obiettivo', 'perso'], replies: {
        lola: "*ding* Controlla il Registro o il chip della storia in alto, {nick}: lì ci sono tutti i passi del capitolo!",
        _def: "Se cerchi la prossima tappa, guarda gli obiettivi del capitolo o chiedi a Lola!"
      }},
      { id: 'tempo', keys: ['meteo', 'pioggia', 'piove', 'sole', 'neve', 'freddo', 'caldo', 'tempo'], replies: {
        rigo: "Fischio! Qualunque tempo faccia fuori, qui dentro si sta bene.",
        nina: "Un po' di pioggia fa solo bene alle radici del giardino.",
        _def: "Che ci sia sole, pioggia o neve, il Miraggio ha sempre il suo fascino."
      }},
      { id: 'segreto', keys: ['segreto', 'segreti', 'nascosto', 'porta', 'sotterraneo', 'ombra'], replies: {
        ombra: "…I segreti migliori stanno sotto le piastrelle, {nick}.",
        rigo: "Fischio… non parlare troppo forte della porta sul fondo.",
        _def: "Ogni ospite qui custodisce un piccolo segreto."
      }},
      { id: 'neon', keys: ['neon', 'cyber', 'futuro', 'pixel', 'codice', 'dati'], replies: {
        veil: "Affare. I flussi neon sono tutti attivi.",
        leo: "GG! I pixel migliori brillano al buio!",
        _def: "Le dimensioni parallele del Miraggio nascondono sorprese incredibili."
      }},
      { id: 'vapore', keys: ['vapore', 'steam', 'ingranaggi', 'ottone', 'macchina', 'orologio'], replies: {
        erica: "Rapporto: tutti gli ingranaggi girano senza attrito.",
        _def: "Nella dimensione vapore tutto funziona a suon di ottone e sbuffi!"
      }},
      { id: 'soldi', keys: ['monete', 'soldi', 'coins', 'ricco', 'negozio', 'comprare'], replies: {
        gigi: "Spritzettino? Gioca ai minigiochi o risolvi misteri per guadagnare monete!",
        _def: "Con i minigiochi e i capitoli della storia guadagni un sacco di monete!"
      }},
      { id: 'animali', keys: ['pet', 'animale', 'animali', 'cucciolo', 'gabbiano', 'gatto', 'cane'], replies: {
        tino: "Squaw! Il gabbiano capo è l'animale più elegante dell'hotel!",
        nina: "Anche i cuccioli adorano correre tra le aiuole del giardino.",
        _def: "I pet portano sempre allegria nei corridoi del Miraggio!"
      }},
      { id: 'teatro', keys: ['teatro', 'sipario', 'spettacolo', 'palco', 'applauso', 'recitare'], replies: {
        guest2: "Sipario! Finalmente qualcuno che parla la mia lingua!",
        _def: "Bibi è sempre pronta a trasformare l'Atrio in un palcoscenico!"
      }},
      { id: 'foto', keys: ['foto', 'fotografia', 'selfie', 'camera', 'ricordo', 'album'], replies: {
        lola: "*ding* Ogni momento bello merita una foto nell'album del Miraggio!",
        _def: "Un bello scatto fissa i ricordi prima che sbiadiscano."
      }},
      { id: 'fantasma', keys: ['fantasma', 'fantasmi', 'spettro', 'paura', 'buio'], replies: {
        gigi: "Il Fantasma del Bar? Oliviero l'ha visto e non parla ancora!",
        ombra: "…I fantasmi qui sono solo ricordi che cercano compagnia.",
        _def: "Qualche ombra gira per l'hotel di notte, ma sono quasi tutte amichevoli!"
      }},
      { id: 'risata', keys: ['haha', 'ahah', 'lol', 'divertente', 'ridere', 'scherzo', 'battuta'], replies: {
        guest2: "Sipario! Una risata vale doppio applauso!",
        leo: "GG! Questa era bella!",
        _def: "Ahah, fa bene ridere un po' insieme, {nick}!"
      }},
      { id: 'amore', keys: ['ti voglio bene', 'amore', 'cuoricino', 'adoro', 'carino'], replies: {
        lola: "*ding* Annoto sul Registro: giornata piena di affetto!",
        _def: "Che dolce che sei, {nick}! Il Miraggio ti vuole bene!"
      }},
      { id: 'casa', keys: ['casa', 'famiglia', 'restare', 'partire', 'uscire', 'uscita'], replies: {
        pino: "Eh. A volte casa non è un indirizzo, è chi ti aspetta sul divano.",
        sergio: "Casa è dove qualcuno ti mette il piatto davanti con affetto.",
        _def: "Qui al Miraggio c'è sempre un posto che sa di casa, {nick}."
      }},
      { id: 'oliva', keys: ['oliva', 'oliviero', 'patatina', 'patatine'], replies: {
        gigi: "Oliviero non si tocca, è il testimone silenzioso del Bar!",
        tino: "Squaw! Hai detto patatine?! Dove?!",
        _def: "Tra Oliviero e le patatine di Tino, al Bar non ci si annoia mai!"
      }},
      { id: 'addio', keys: ['ciao ciao', 'a dopo', 'ci vediamo', 'vado', 'arrivederci'], replies: {
        lola: "*ding* A presto, {nick}! Il Registro ti aspetta.",
        pino: "Eh. Vai pure, io resto qui a tenere il posto.",
        _def: "A dopo, {nick}! Fai buon giro!"
      }}
    ],
    fallbacks: [
      "Interessante, {nick}! Raccontami di più appena hai un attimo.",
      "Annotato mentalmente, {nick}! Al Miraggio ogni frase conta.",
      "Sai che hai sempre un punto di vista curioso, {nick}?",
      "Eh, detta così suona proprio come una storia del Miraggio, {nick}!"
    ]
  };

  root.MIRAGGIO_STORY_DATA = SD;
  if (typeof module !== 'undefined' && module.exports) module.exports = SD;
})(typeof window !== 'undefined' ? window : globalThis);
