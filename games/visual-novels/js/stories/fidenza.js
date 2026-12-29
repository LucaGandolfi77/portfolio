import {
  say, narr, show, hide, scene, chapter, memory, flag, fx, sfx, effect,
  goto, ending, branch, option, choice, music
} from '../story-kit.js';

const story = {
  id: 'fidenza',
  order: 1,
  number: 'I',
  title: { it: 'Fidenza’s Roundabout', en: 'Fidenza’s Roundabout' },
  subtitle: { it: 'L’uscita mai presa', en: 'The Exit Never Taken' },
  blurb: {
    it: 'Una telefonata, la pioggia sull’A1 e una rotonda che continua a riportarti al punto di partenza. Matteo ha una notte per decidere da che parte uscire.',
    en: 'One phone call, rain on the road, and a roundabout that keeps bringing you back. Matteo has one night to choose which exit to take.'
  },
  kind: { it: 'Storia originale', en: 'Original story' },
  duration: { it: '≈ 10 min', en: '≈ 10 min' },
  cover: './covers/fidenza.png',
  accent: '#ffb86b',
  scenes: ['round-sunset', 'round-night', 'round-dawn', 'car-night', 'hospital', 'home', 'wheat', 'island'],
  characters: {
    matteo: { name: { it: 'Matteo', en: 'Matteo' }, color: '#7fe3e0' },
    enzo: { name: { it: 'Enzo', en: 'Enzo' }, color: '#f3c37a' },
    giulia: { name: { it: 'Giulia', en: 'Giulia' }, color: '#f0a0b8' },
    madre: { name: { it: 'Rosa', en: 'Rosa' }, color: '#c3a7ef' },
    padre: { name: { it: 'Nonno Aldo', en: 'Grandpa Aldo' }, color: '#9fb7ff' },
    infermiera: { name: { it: 'Infermiera', en: 'Nurse' }, color: '#7fd6c2' }
  },
  memories: {
    volante: {
      title: { it: 'Il volante', en: 'The Steering Wheel' },
      text: { it: '«La rotonda non è un labirinto, Matteo. È una scelta che continui a rimandare.»', en: '“A roundabout is not a maze, Matteo. It is a choice you keep postponing.”' }
    },
    cena: {
      title: { it: 'La tavola apparecchiata', en: 'The Set Table' },
      text: { it: 'In via Roma la luce della cucina restava accesa anche quando tutti avevano già mangiato.', en: 'On Via Roma the kitchen light stayed on even after everyone had finished eating.' }
    },
    stazione: {
      title: { it: 'Il binario due', en: 'Platform Two' },
      text: { it: 'A diciannove anni sei partito senza voltarti. Tua padre ha alzato la mano solo quando il treno era già lontano.', en: 'At nineteen you left without looking back. Your father raised his hand only when the train was already far away.' }
    },
    grano: {
      title: { it: 'Il grano di giugno', en: 'June Wheat' },
      text: { it: 'Diceva che il grano va tagliato quando è pronto, non quando hai tempo.', en: 'He used to say wheat must be cut when it is ready, not when you have time.' }
    },
    isola: {
      title: { it: 'L’isola', en: 'The Island' },
      text: { it: 'Dietro il campo c’era un fosso, e in mezzo al fosso un pezzo di terra che sembrava un’isola. Da lì si vedeva tutto il paese.', en: 'Behind the field there was a ditch, and in the middle of the ditch a patch of land that looked like an island. From there you could see the whole town.' }
    }
  },
  endings: {
    uscita: {
      title: { it: 'La terza uscita', en: 'The Third Exit' },
      text: {
        it: 'Alla terza uscita Matteo mise la freccia. La pioggia smise di battere sul tetto come un pugno. In corsia, la mano di suo padre era più leggera di quanto ricordasse, ma era calda. «Sei arrivato», disse Enzo. «Ho fatto un giro lungo», rispose Matteo. Fuori, sopra il grano, cominciava il giorno.',
        en: 'At the third exit Matteo signalled. The rain stopped drumming on the roof like a fist. In the ward, his father’s hand was lighter than he remembered, but warm. “You made it,” said Enzo. “I took the long way round,” Matteo answered. Outside, over the wheat, morning was beginning.'
      }
    },
    isola: {
      title: { it: 'L’isola', en: 'The Island' },
      text: {
        it: 'Matteo spense il motore e restò sull’isola. Lì il tempo non chiedeva niente: il grano non cresceva, la pioggia non bagnava, e suo padre non era né vivo né assente. Quando tornò in città, la notte era finita da un pezzo. A volte si sceglie un ricordo perché è l’unico posto in cui non si arriva tardi.',
        en: 'Matteo switched off the engine and stayed on the island. There time asked for nothing: the wheat did not grow, the rain did not fall, and his father was neither alive nor gone. When he came back to the city, the night had long ended. Sometimes we choose a memory because it is the only place where we cannot be late.'
      }
    },
    ritorno: {
      title: { it: 'Il binario due', en: 'Platform Two' },
      text: {
        it: 'Matteo prese l’autostrada verso nord senza passare dall’ospedale. Scrisse una lettera su un tovagliolo del distributore e la spedì l’indomani. Suo padre la lesse ad alta voce a Giulia, due volte. «Ha trovato la sua strada», disse. Forse era vero. Forse, per una volta, lo era per entrambi.',
        en: 'Matteo took the motorway north without stopping at the hospital. He wrote a letter on a service-station napkin and posted it the next day. His father read it aloud to Giulia, twice. “He has found his road,” he said. Maybe it was true. Maybe, for once, it was true for both of them.'
      }
    }
  },
  defaultEnding: 'uscita',
  labels: {
    start: [
      chapter('01', 'La rotonda', 'The Roundabout'),
      scene('car-night'),
      music('rain'),
      narr('La pioggia sull’A1 non smetteva di picchiare sul parabrezza. Sei tornato a Fidenza con un borsone e mezza giornata di ferie.', 'The rain on the A1 kept hammering the windshield. You came back to Fidenza with one duffel bag and half a day off.'),
      narr('Il telefono vibra sul sedile. È Giulia. Non risponde da due anni, ma il nome è ancora lì, con la vecchia foto della rotonda.', 'The phone buzzes on the seat. It is Giulia. You have not answered in two years, but her name is still there, with the old photo of the roundabout.'),
      { effect: 'phone' },
      say('giulia', 'Matteo. Papà è in ospedale. Niente di nuovo: il cuore, i polmoni, l’età. Però stavolta i medici hanno detto di venire.', 'Matteo. Dad is in hospital. Nothing new: his heart, his lungs, his age. But this time the doctors told us to come.'),
      say('matteo', 'Ho preso il primo treno. Sono a dieci minuti.', 'I took the first train. I’m ten minutes away.'),
      say('giulia', 'Sono passati quattro anni, Matteo.', 'It’s been four years, Matteo.'),
      say('matteo', 'Tre.', 'Three.'),
      say('giulia', 'Quattro, se conti anche quel Natale. Senti... non importa. L’ospedale è dopo la rotonda, seconda uscita. Non sbagliare.', 'Four, if you count that Christmas too. Listen... never mind. The hospital is past the roundabout, second exit. Don’t miss it.'),
      narr('Riattacca. La radio si perde in una scarica di fruscio.', 'She hangs up. The radio dissolves into a burst of static.'),
      scene('round-night'),
      { effect: 'shake' },
      sfx('brake'),
      narr('La rotonda di notte è un anello di lampioni bagnati. Entri. Conti le uscite: la prima, la seconda... e poi la strada ricomincia da capo.', 'At night the roundabout is a ring of wet streetlamps. You enter. You count the exits: the first, the second... and then the road starts over.'),
      show('padre', 'left'),
      say('padre', 'Ti ho insegnato a guidare qui. Ti ricordi?', 'I taught you to drive here. Remember?'),
      say('matteo', 'Nonno Aldo. Sei...', 'Grandpa Aldo. You’re...'),
      say('padre', 'Un ricordo. Non fare storie. Guarda la strada.', 'A memory. Don’t make a fuss. Watch the road.'),
      say('padre', 'Una rotonda non è un labirinto. È una scelta che continui a rimandare. Finché giri, nessuno ti può dire che hai sbagliato.', 'A roundabout is not a maze. It is a choice you keep postponing. As long as you keep circling, nobody can say you chose wrong.'),
      memory('volante'),
      say('matteo', 'Non sapevo quale uscita fosse giusta.', 'I didn’t know which exit was right.'),
      say('padre', 'E adesso?', 'And now?'),
      hide('padre'),
      choice('La seconda uscita è l’ospedale. Che fai?', 'The second exit is the hospital. What do you do?', [
        option('Prendi la seconda uscita.', 'Take the second exit.', 'ospedale', { flag: 'ospedale' }),
        option('Continua a girare. Non sei pronto.', 'Keep circling. You are not ready.', 'giro', { flag: 'giro' })
      ])
    ],

    giro: [
      scene('round-sunset'),
      narr('Fai un altro giro. Poi un altro. I lampioni scorrono via come fotogrammi.', 'You go round again. Then again. The streetlamps slide past like film frames.'),
      show('padre', 'left'),
      say('padre', 'Quando è nato tuo padre, avevo paura di non saper guidare. Così uscivo di notte e facevo il giro di questa rotonda finché non trovavo il coraggio di tornare a casa.', 'When your father was born, I was afraid I could not drive. So I came out at night and circled this roundabout until I found the courage to go home.'),
      say('matteo', 'Non mi hai mai detto niente.', 'You never told me anything.'),
      say('padre', 'Le cose importanti si dicono guidando. Altrimenti ci si guarda negli occhi e si mente.', 'Important things are said while driving. Otherwise you look each other in the eye and lie.'),
      say('padre', 'Sei tornato tardi, ma sei tornato. L’ospedale è lì. Non è un’uscita difficile.', 'You came back late, but you came back. The hospital is there. It is not a hard exit.'),
      memory('stazione'),
      hide('padre'),
      narr('Alla quinta volta la strada si apre. La seconda uscita è ancora lì, ad aspettarti.', 'On the fifth pass the road opens. The second exit is still there, waiting for you.'),
      goto('ospedale')
    ],

    ospedale: [
      chapter('02', 'La stanza 14', 'Room 14'),
      scene('hospital'),
      music('hospital'),
      narr('Il corridoio odora di disinfettante e caffè cattivo. Giulia è fuori dalla stanza 14, con la giacca ancora addosso.', 'The corridor smells of disinfectant and bad coffee. Giulia is outside room 14, still wearing her coat.'),
      show('giulia', 'left'),
      say('giulia', 'Ci sono i medici. Hanno detto che stanotte può dormire. O che può non svegliarsi. Non capiscono perché un uomo di settantun anni si ostini a raccogliere il timo a novembre.', 'The doctors are with him. They said he may sleep through the night. Or not wake up. They cannot understand why a seventy-one-year-old man insists on picking thyme in November.'),
      say('matteo', 'È sempre stato così.', 'He’s always been like that.'),
      say('giulia', 'No, Matteo. È sempre stato così con te. Con noi faceva il padre.', 'No, Matteo. He was always like that with you. With us he was a father.'),
      show('infermiera', 'right'),
      say('infermiera', 'Scusate. Il signor Enzo si è svegliato. È confuso, ma vi cerca.', 'Excuse me. Mr Enzo has woken up. He is confused, but he is asking for you.'),
      hide('infermiera'),
      narr('Entri. Enzo è piccolo dentro il letto, come se la burocrazia del corpo avesse deciso di smontarlo un pezzo alla volta.', 'You step in. Enzo looks small in the bed, as if the paperwork of the body had decided to take him apart piece by piece.'),
      show('enzo', 'center'),
      say('enzo', 'Sei tu. Quello che scrive su internet.', 'It’s you. The one who writes on the internet.'),
      say('matteo', 'Faccio il grafico, papà.', 'I’m a graphic designer, Dad.'),
      say('enzo', 'Ah. Credevo che «grafico» volesse dire che metti i grafici belli.', 'Ah. I thought “graphic” meant you make the graphs pretty.'),
      narr('Ride, e la risata gli si incaglia nel petto. Giulia volta la faccia verso la finestra.', 'He laughs, and the laugh catches in his chest. Giulia turns her face to the window.'),
      say('enzo', 'Tua sorella dice che non rispondi al telefono.', 'Your sister says you never answer the phone.'),
      say('matteo', 'Rispondo poco.', 'I don’t answer much.'),
      say('enzo', 'Nemmeno a me. Però il numero è sempre lo stesso. Non l’ho mai cambiato.', 'Not even to me. But the number is still the same. I never changed it.'),
      say('enzo', 'Hai fame? In cucina c’è... tua madre aveva acceso il forno. O forse era tua nonna. Non ricordo più chi cucina, in casa.', 'Are you hungry? In the kitchen... your mother had turned the oven on. Or maybe it was your grandmother. I can’t remember who cooks at home anymore.'),
      memory('cena'),
      say('giulia', 'Papà, riposati. Matteo torna domani.', 'Dad, rest. Matteo will come back tomorrow.'),
      narr('Enzo allunga la mano sul lenzuolo. È una mano che ha firmato bollette, tagliato piante, stretto troppe poche volte la tua.', 'Enzo reaches out across the sheet. It is a hand that signed bills, pruned trees, and held yours too few times.'),
      choice('La mano di tuo padre è lì.', 'Your father’s hand is right there.', [
        option('Prendila. Resta finché si addormenta.', 'Take it. Stay until he falls asleep.', 'mano', { flag: 'mano' }),
        option('Esci sul corridoio a prendere aria.', 'Step out into the corridor for some air.', 'corridoio', { flag: 'aria' })
      ])
    ],

    mano: [
      narr('La stringi. È ruvida dove la pelle si è spaccata in settant’anni di campi. Enzo chiude gli occhi, come se avesse aspettato solo quello.', 'You hold it. It is rough where the skin has cracked over seventy years of fields. Enzo closes his eyes, as if that was all he had been waiting for.'),
      say('enzo', 'La terza uscita...', 'The third exit...'),
      say('matteo', 'Quale terza uscita, papà?', 'Which third exit, Dad?'),
      say('enzo', 'Quella dopo l’ospedale. Porta a casa. Non prenderla stanotte. Prima porta a casa te stesso.', 'The one after the hospital. It leads home. Don’t take it tonight. First bring yourself home.'),
      goto('dopo_ospedale')
    ],

    corridoio: [
      narr('Esci. Il corridoio è lungo e bianco. Senti il rumore dei tuoi passi come se fossero di qualcun altro.', 'You step out. The corridor is long and white. You hear your footsteps as if they belonged to someone else.'),
      say('giulia', 'Sei sempre stato bravo a uscire dalle stanze.', 'You have always been good at leaving rooms.'),
      say('matteo', 'Non è giusto.', 'That’s not fair.'),
      say('giulia', 'No. Però è vero. Torniamo domani. O stasera, se trovi il coraggio di tornare.', 'No. But it’s true. We’ll come back tomorrow. Or tonight, if you find the courage to come back.'),
      narr('Non rispondi. Il vetro della finestra riflette un uomo che somiglia a tuo padre da giovane, e che non è più giovane.', 'You don’t answer. The window reflects a man who looks like your father when he was young, and who is no longer young.'),
      goto('dopo_ospedale')
    ],

    dopo_ospedale: [
      chapter('03', 'La luce in cucina', 'The Kitchen Light'),
      scene('home'),
      music('home'),
      narr('Prendi la macchina e guidi piano fino a via Roma. La chiave entra ancora nella toppa.', 'You take the car and drive slowly to Via Roma. The key still fits the lock.'),
      show('madre', 'center'),
      say('madre', 'Chi è? ... Matteo. Oddio, Matteo.', 'Who is it? ... Matteo. Oh God, Matteo.'),
      say('matteo', 'Ciao, mamma.', 'Hi, Mum.'),
      say('madre', 'Hai mangiato? No, non hai mangiato. Siediti. C’è la tavola apparecchiata.', 'Have you eaten? No, you haven’t eaten. Sit down. The table is set.'),
      narr('La tavola è apparecchiata per tre. Come ogni sera da quando sei andato via, dice senza dirlo.', 'The table is set for three. As it has been every evening since you left, she says without saying it.'),
      say('madre', 'Tuo padre diceva che prima o poi saresti tornato per la trebbiatura.', 'Your father used to say you would come back for the harvest sooner or later.'),
      say('matteo', 'Non lavoro nei campi, mamma.', 'I don’t work in the fields, Mum.'),
      say('madre', 'Lo sapeva. Diceva che saresti tornato lo stesso.', 'He knew that. He said you would come back anyway.'),
      narr('Su una sedia c’è il cappello di nonno Aldo. Lo prendi in mano. Sotto c’è un vecchio mazzo di chiavi con un portachiavi di latta: una rotonda.', 'On a chair lies Grandpa Aldo’s cap. You pick it up. Underneath is an old bunch of keys with a tin keyring: a roundabout.'),
      memory('stazione'),
      say('madre', 'Tuo padre non ha mai buttato niente. Nemmeno le cose che facevano male.', 'Your father never threw anything away. Not even the things that hurt.'),
      choice('La notte è ancora lunga. Dove vai?', 'The night is still long. Where do you go?', [
        option('Guarda le foto sul mobile.', 'Look at the photos on the sideboard.', 'foto', { flag: 'foto' }),
        option('Esci. Hai bisogno di guidare.', 'Go out. You need to drive.', 'fuga', { flag: 'fuga' })
      ])
    ],

    foto: [
      narr('Sei mesi d’estate in una cornice. Tu e Giulia nel grano, alti fino alla vita. Enzo ride con la falce in spalla. Nonno Aldo guarda altrove, come se stesse già per dire qualcosa.', 'Six months of summer in one frame. You and Giulia in the wheat, waist-high. Enzo laughs with a sickle on his shoulder. Grandpa Aldo looks away, as if he were about to say something.'),
      say('madre', 'Quell’anno volevi fare l’agronomo. Poi hai visto un documentario su Milano e hai cambiato idea.', 'That year you wanted to be an agronomist. Then you saw a documentary about Milan and changed your mind.'),
      say('matteo', 'Non è colpa di Milano.', 'It’s not Milan’s fault.'),
      say('madre', 'Nessuno ha detto che lo sia. Ma il grano si taglia anche quest’anno. Tuo padre non ce la fa. Ci sono io. Ci sono i vicini. Ma non è la stessa cosa.', 'Nobody said it was. But the wheat has to be cut this year too. Your father can’t do it. There’s me. There are the neighbours. But it’s not the same thing.'),
      memory('grano'),
      goto('campo')
    ],

    fuga: [
      narr('Sali in macchina. Le mani trovano il volante prima della testa. Via Roma, il ponte, la strada che porta fuori paese.', 'You get in the car. Your hands find the wheel before your head does. Via Roma, the bridge, the road out of town.'),
      say('madre', 'Matteo!', 'Matteo!'),
      narr('La voce di tua madre resta nello specchietto. Acceleri, poi rallenti. I campi sono neri e la luna ci sta sopra come una moneta.', 'Your mother’s voice stays in the rear-view mirror. You speed up, then slow down. The fields are black and the moon sits over them like a coin.'),
      memory('grano'),
      goto('campo')
    ],

    campo: [
      chapter('04', 'Il grano e l’isola', 'The Wheat and the Island'),
      scene('wheat'),
      music('field'),
      narr('Il campo di famiglia comincia dove finisce l’asfalto. È novembre, ma il grano sembra sempre giugno. Forse perché stai ricordando.', 'The family field begins where the asphalt ends. It is November, but the wheat always looks like June. Maybe because you are remembering.'),
      narr('In fondo al campo c’è il fosso. In mezzo al fosso, l’isola.', 'At the far end of the field there is the ditch. In the middle of the ditch, the island.'),
      scene('island'),
      show('padre', 'left'),
      say('padre', 'Da qui si vedono le luci del paese. Quando eri piccolo dicevi che era il posto più lontano dal mondo.', 'From here you can see the lights of the town. When you were small you used to say it was the farthest place in the world.'),
      say('matteo', 'Era il posto più vicino a casa.', 'It was the closest place to home.'),
      say('padre', 'Anche. Le due cose, a volte, coincidono.', 'That too. Sometimes the two things coincide.'),
      say('padre', 'Adesso devi decidere. Non importa quale uscita scegli. Importa che smetti di girare a vuoto.', 'Now you have to decide. It does not matter which exit you choose. What matters is that you stop going round in circles.'),
      memory('isola'),
      hide('padre'),
      narr('La macchina è ancora accesa. Il contagiri sale e scende. In lontananza, un clacson. Poi un altro.', 'The car is still running. The rev counter rises and falls. In the distance, a horn. Then another.'),
      narr('Domani è lunedì. L’ospedale ha una corsia lunga. Al bivio della rotonda, tre uscite aspettano.', 'Tomorrow is Monday. The hospital has a long corridor. At the roundabout there are three exits waiting.'),
      choice('Da che parte esci?', 'Which way do you exit?', [
        option('Torna indietro e prendi l’uscita per l’ospedale.', 'Turn back and take the exit to the hospital.', 'fine_uscita', { needFlag: 'mano', lockText: { it: 'Hai lasciato la stanza senza prendere la mano di tuo padre.', en: 'You left the room without taking your father’s hand.' } }),
        option('Resta sull’isola. Nessuno ti chiederà più niente.', 'Stay on the island. Nobody will ask you anything anymore.', 'fine_isola'),
        option('Prendi l’autostrada verso nord.', 'Take the motorway north.', 'fine_ritorno')
      ])
    ],

    fine_uscita: [
      scene('round-dawn'),
      narr('Alla terza uscita metti la freccia. Per la prima volta in tutta la notte, la strada continua.', 'At the third exit you signal. For the first time all night, the road continues.'),
      ending('uscita')
    ],

    fine_isola: [
      scene('island'),
      narr('Spegni il motore. Il paese si spegne con te, una luce alla volta.', 'You switch off the engine. The town goes dark with you, one light at a time.'),
      ending('isola')
    ],

    fine_ritorno: [
      scene('car-night'),
      narr('Lasci la rotonda alle spalle. Nello specchietto resta un anello di lampioni, e una chiamata che non hai più voglia di ascoltare.', 'You leave the roundabout behind. In the mirror an orbit of streetlamps remains, and a call you no longer want to answer.'),
      ending('ritorno')
    ]
  }
};

export default story;
