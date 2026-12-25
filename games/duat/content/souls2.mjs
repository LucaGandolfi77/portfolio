/* The souls of hours III to XII, and what Behemoth says at the new braziers. */
import { L } from './core.mjs';
const cat = (at, first, more, tip) => ({
  entry: { if: { at, notFlag: `met_${at}` }, node: `${at}_first` },
  nodes: { [`${at}_first`]: { text: first, next: `${at}_more` }, [`${at}_more`]: { text: more, set: `met_${at}` }, [`advice_${at}`]: { text: tip } },
  choice: { label: L('Any advice?', 'Qualche consiglio?'), next: `advice_${at}`, if: { at } },
});
const C = [
  cat('h3', L('Wet grass. I want it noted that I came anyway.', 'Erba bagnata. Sia messo agli atti che sono venuto lo stesso.'), L('The sun hands out fields here to people who never owned one. It is the only land reform I have ever seen work, and it took place after death. Light the three lamps, find out what the serpent is called, and do not trust floating logs.', 'Qui il sole distribuisce campi a chi non ne ha mai avuto uno. È l’unica riforma agraria che abbia visto funzionare, ed è avvenuta dopo la morte. Accendi le tre lampade, scopri come si chiama il serpente e non fidarti dei tronchi che galleggiano.'), L('A crocodile that has just missed is slow to turn. And if an archer bothers you, walk through the reeds: they shoot what they see.', 'Un coccodrillo che ti ha appena mancato è lento a girarsi. E se un arciere ti dà noia, passa tra le canne: tirano a ciò che vedono.')),
  cat('h4', L('They built a temple to a crocodile and were surprised when it filled with water.', 'Hanno costruito un tempio per un coccodrillo e si sono stupiti quando si è riempito d’acqua.'), L('Sobek himself is perfectly civil. The thing in the inner court is not Sobek. It is called Maga, its father is Seth, and it eats arms. You have two. Budget accordingly.', 'Sobek in persona è educatissimo. Quello nella corte interna non è Sobek. Si chiama Maga, suo padre è Seth, e mangia braccia. Tu ne hai due. Regolati.'), L('When Maga raises the water, stand on a platform; wading makes you slow and lunch. If it charges, let it meet a column.', 'Quando Maga alza l’acqua, sali su una piattaforma: chi guada è lento, quindi è pranzo. Se ti carica, fagli incontrare una colonna.')),
  cat('h5', L('Sand. At last, a bathroom worthy of me. Forget I said that; this is the holiest desert in the underworld.', 'Sabbia. Finalmente una lettiera degna di me. Dimentica che l’ho detto: questo è il deserto più sacro dell’oltretomba.'), L('It belongs to Sokar, and even the sun crosses it blind. The boat turns into a snake here, because there is no water, and because gods never do anything by halves. Lamps mean firm ground. Bones mean the opposite.', 'Appartiene a Sokar, e perfino il sole lo attraversa alla cieca. Qui la barca diventa un serpente, perché non c’è acqua e perché gli dèi non fanno mai le cose a metà. Le lampade indicano terreno solido. Le ossa, il contrario.'), L('A dodge skims over quicksand; standing still does not. Heavier things than you sink faster. Invite them.', 'Una schivata sfiora le sabbie mobili; star fermi no. Chi pesa più di te affonda prima. Invitalo.')),
  cat('h6', L('Everybody wanted eternal life and nobody wanted to do the washing up. Hence this place.', 'Tutti volevano la vita eterna e nessuno voleva lavare i piatti. Da qui questo posto.'), L('They are called answerers. You call, they answer “Here I am”, and they dig your ditches for ever. One of them has started answering something else. I like him very much; do be polite.', 'Si chiamano rispondenti. Tu chiami, loro rispondono «Eccomi» e scavano i tuoi fossi per sempre. Uno di loro ha cominciato a rispondere un’altra cosa. Mi piace moltissimo: comportati bene.'), L('Break the moulds first and the servants after. The Overseer counts aloud before he strikes twice; after the second blow he has to look at his list.', 'Prima rompi gli stampi, poi i servi. Il Sorvegliante conta prima di colpire due volte; dopo il secondo colpo deve ricontrollare la lista.')),
  cat('h7', L('Unfinished. The king died early, the architect died of relief, and the workers went home. It is my favourite pyramid.', 'Incompiuta. Il re morì troppo presto, l’architetto morì di sollievo e gli operai tornarono a casa. È la mia piramide preferita.'), L('It is dark, and what lives in the dark is made of it. There is one ray of sun, though, and it does what bronze tells it. I would hold your lamp, but I have paws, and also I don’t want to.', 'È buio, e ciò che vive nel buio è fatto di buio. Però c’è un raggio di sole, e obbedisce al bronzo. Ti reggerei la lampada, ma ho le zampe, e poi non mi va.'), L('Stand in the ray and let them come to you. Once lit, they stay linen for a few breaths. If you wedge a block in a corner, the lever forgives you.', 'Mettiti nel raggio e lascia che vengano loro. Una volta illuminati restano di lino per qualche respiro. Se incastri un blocco in un angolo, la leva ti perdona.')),
  cat('h8', L('Hush. This is a library. I was asked to leave it in the reign of Khufu and I have been back every night since.', 'Silenzio. È una biblioteca. Mi pregarono di uscirne sotto il regno di Cheope e da allora ci torno ogni notte.'), L('Thoth keeps every book here, including the ones nobody wrote. The bridges are stars, so they set. The big baboon further on is not a librarian, whatever he tells you.', 'Thoth conserva qui ogni libro, compresi quelli che nessuno ha scritto. I ponti sono stelle, quindi tramontano. Il grosso babbuino più avanti non è un bibliotecario, qualunque cosa ti dica.'), L('Scribes hate being approached. Approach them. Babi leaps when you are far and rages when he is hurt: stay close, and save your breath for the end.', 'Gli scribi detestano che ci si avvicini. Avvicinati. Babi salta quando sei lontano e si infuria quando è ferito: resta vicino e risparmia il fiato per la fine.')),
  cat('h11', L('Here we are. The boat of the sun, stuck on a sandbank, as it is every single night. You would think someone would move the sandbank.', 'Eccoci. La barca del sole incagliata su una secca, come ogni santa notte. Verrebbe da pensare che qualcuno possa spostare la secca.'), L('That is Apep. He is not evil in the way people are evil. He is simply against there being anything. Isis is speaking the words that move the boat. She needs time, and time is a thing you can buy with a sword.', 'Quello è Apep. Non è malvagio come lo sono le persone. È semplicemente contrario al fatto che ci sia qualcosa. Iside sta dicendo le parole che muovono la barca. Le serve tempo, e il tempo si può comprare con una spada.'), L('One blow is enough to make a little serpent forget the hull. As for the big one: his dark light passes through shields. Roll through it, toward him.', 'Basta un colpo perché un serpentello si dimentichi dello scafo. Quanto a quello grosso: la sua luce scura attraversa gli scudi. Rotolaci dentro, verso di lui.')),
];

export default {
  npcs: {
    behemoth: {
      entry: { $prepend: C.map(c => c.entry) },
      nodes: {
        ...Object.assign({}, ...C.map(c => c.nodes)), hub: { choices: { $prepend: C.map(c => c.choice) } },
        b5_tip: { text: L('People are still in it. They hold on to the edge and call. You can walk past; nearly everyone does. Beyond the lake the boat of the sun has run aground, and something is coiled round the place. But first things first.', 'Dentro c’è ancora gente. Si tengono al bordo e chiamano. Puoi tirare dritto: lo fanno quasi tutti. Oltre il lago la barca del sole si è incagliata, e qualcosa sta attorcigliato lì intorno. Ma una cosa per volta.'), set: 'met_b5' },
      },
    },
    /* III. a harvest without a harvester */
    gleaner: {
      name: L('Senet-Merit, the Gleaner', 'Senet-Merit, la Spigolatrice'), entry: [{ if: { flag: 'gleaner_done' }, node: 'after' }, { node: 'meet' }],
      nodes: {
        meet: { text: L('Mind the barley. It is the first I have ever cut for myself. All my life I gathered what others dropped. Here they measured me a field with a rope, and it was exactly as long as they said.', 'Attento all’orzo. È il primo che taglio per me. Per tutta la vita ho raccolto quel che cadeva agli altri. Qui mi hanno misurato un campo con una corda, ed era lungo proprio quanto avevano detto.'), next: 'son' },
        son: { text: L('I sow for two. My son should have come by now: he had a cough like mine. I look at everyone who gets off the boat. You came that way. Have you seen a boy with a mended ear?', 'Semino per due. Mio figlio dovrebbe essere già arrivato: aveva una tosse come la mia. Guardo chiunque scenda dalla barca. Tu vieni da lì. Hai visto un ragazzo con un orecchio ricucito?'), choices: [
          { label: L('No. Then he must still be alive.', 'No. Allora dev’essere ancora vivo.'), next: 'truth' }, { label: L('Yes, he is right behind me.', 'Sì, sta arrivando dietro di me.'), next: 'lie' }, { label: L('You have grain to spare. Give it to me.', 'Hai grano in abbondanza. Dallo a me.'), next: 'take' }] },
        truth: { text: L('She stands there with the sickle in her hand. “Still alive,” she says. She counts on her fingers, years or harvests. “He would be old. He would be... older than I am.” And she laughs until she has to sit down.', 'Resta lì con il falcetto in mano. «Ancora vivo», dice. Conta sulle dita, anni o raccolti. «Sarebbe vecchio. Sarebbe... più vecchio di me.» E ride finché non deve sedersi.'), set: 'gleaner_done', deed: 'mercy', next: 'bc' },
        lie: { text: L('“Behind you!” She smooths her dress and goes to stand by the water, very straight. She is still standing there when you look back.', '«Dietro di te!» Si liscia la veste e va a mettersi vicino all’acqua, dritta dritta. Quando ti volti è ancora lì.'), set: 'gleaner_done', deed: 'cruelWords', next: 'bc_lie' },
        take: { text: L('“Oh,” she says. She holds out the basket with both hands, the way people do who have been asked many times. “Of course.”', '«Oh», dice. Ti porge il cesto con tutte e due le mani, come fa chi se l’è sentito chiedere molte volte. «Certo.»'), set: 'gleaner_done', deed: 'stealScroll', ka: 300, next: 'bc_lie' },
        bc: { speaker: 'Behemoth', text: L('Most people come here hoping to find those they lost. She is the first I have seen overjoyed not to. Come along. There is something in my eye, and it is grass.', 'Quasi tutti vengono qui sperando di trovare chi hanno perso. È la prima che vedo felicissima di non trovarlo. Andiamo. Ho qualcosa nell’occhio, ed è erba.') },
        bc_lie: { speaker: 'Behemoth', text: L('I am a cat. I have pushed priceless things off tables while looking their owners in the face. And even I would not have done that.', 'Io sono un gatto. Ho buttato giù dai tavoli oggetti inestimabili guardando negli occhi i proprietari. E nemmeno io l’avrei fatto.') },
        after: { text: L('The barley moves although there is no wind. It does that when somebody is thinking of you.', 'L’orzo si muove anche se non c’è vento. Lo fa quando qualcuno ti pensa.') },
      },
    },
    /* IV. an echo of Casella (Purgatorio II) */
    singer: {
      name: L('Kasel-Ra, the Singer', 'Kasel-Ra, il Cantore'), entry: [{ if: { flag: 'singer_done' }, node: 'after' }, { node: 'meet' }],
      nodes: {
        meet: { text: L('The ferryman left me on the bank three times. I never minded. Water carries a voice so well. I had a friend who used to write the words, and I would find where they wanted to go. Will you hear one?', 'Il traghettatore mi ha lasciato a riva tre volte. Non me la sono mai presa. L’acqua porta così bene la voce. Avevo un amico che scriveva le parole, e io trovavo dove volevano andare. Ne vuoi sentire una?'), choices: [
          { label: L('Sit down and listen.', 'Siediti e ascolta.'), next: 'song' }, { label: L('Sorry. The night is short.', 'Mi dispiace. La notte è breve.'), next: 'hurry' }, { label: L('Give me the instrument.', 'Dammi lo strumento.'), next: 'steal' }] },
        song: { text: L('“Love, who speaks to me inside my mind”, it begins. You do not notice when it ends. The crocodiles have come to the edge and are holding perfectly still. When you stand up you feel as if you had slept.', '«Amore, che mi parla nella mente», comincia. Non ti accorgi di quando finisce. I coccodrilli sono venuti al bordo e se ne stanno immobili. Quando ti alzi è come se avessi dormito.'), set: 'singer_done', deed: 'mercy', amulet: 'singers_sistrum', next: 'bc' },
        hurry: { text: L('“It always is,” he says, and he is not offended. He goes on tuning a string that was already in tune.', '«Lo è sempre», dice, e non si offende. Continua ad accordare una corda che era già accordata.'), set: 'singer_done' },
        steal: { text: L('He gives it to you. “It will not sing for you,” he says. “It is not a punishment. It is only wood.”', 'Te lo dà. «Con te non canterà», dice. «Non è una punizione. È solo legno.»'), set: 'singer_done', deed: 'stealScroll', ka: 350 },
        bc: { speaker: 'Behemoth', text: L('Somebody stern will now appear and tell us to get a move on. No? How odd. There is always somebody stern.', 'Adesso arriverà qualcuno di severo a dirci di sbrigarci. No? Strano. Qualcuno di severo c’è sempre.') },
        after: { text: L('He is humming. It goes well with the water.', 'Canticchia. Sta bene con l’acqua.') },
      },
    },
    /* V. an echo of Brunetto Latini (Inferno XV) */
    teacher: {
      name: L('Bru-Netjer, the Teacher', 'Bru-Netjer, il Maestro'), entry: [{ if: { flag: 'teacher_done' }, node: 'after' }, { node: 'meet' }],
      nodes: {
        meet: { text: L('Do not stop! If I stand still the sand has me for a hundred years. Walk beside me a little. I taught the sons of half the province to read. They grew up, they were ashamed of me, and they wrote it down in beautiful handwriting. My handwriting.', 'Non fermarti! Se resto fermo la sabbia mi tiene per cent’anni. Cammina un poco accanto a me. Ho insegnato a leggere ai figli di mezza provincia. Sono cresciuti, si sono vergognati di me e l’hanno scritto in una bellissima grafia. La mia.'), choices: [
          { label: L('Walk with him, your head bowed.', 'Cammina con lui, a capo chino.'), next: 'walk' }, { label: L('What did you do?', 'Che cosa hai fatto?'), next: 'what' }, { label: L('Then you deserved the sand.', 'Allora la sabbia te la sei meritata.'), next: 'cruel' }] },
        what: { text: L('“I loved where I was told not to, and I was good at my work. They forgave me for neither. Ask me something useful, quickly: how to hold the brush, how to begin a page.”', '«Ho amato dove mi dicevano di no, ed ero bravo nel mio lavoro. Non mi hanno perdonato né l’uno né l’altro. Chiedimi qualcosa di utile, presto: come si tiene il pennello, come si comincia una pagina.»'), next: 'offer' },
        offer: { text: L('The sand hisses at his heels.', 'La sabbia gli sibila alle calcagna.'), choices: [{ label: L('Walk with him, your head bowed.', 'Cammina con lui, a capo chino.'), next: 'walk' }, { label: L('Leave him to it.', 'Lascialo andare.'), next: 'leave' }] },
        walk: { text: L('You go up and down the firm strip together. He corrects how you hold your sword as if it were a reed pen. “There. That is how one lasts,” he says. Then he runs, and he looks like someone who is winning.', 'Andate su e giù per la striscia di terreno solido. Ti corregge la presa sulla spada come se fosse un calamo. «Ecco. È così che si resta», dice. Poi corre, e sembra uno che sta vincendo.'), set: 'teacher_done', deed: 'mercy', amulet: 'teachers_palette' },
        cruel: { text: L('“A pupil,” he says, without slowing down. “I would have known you anywhere.”', '«Parli come i miei allievi», dice, senza rallentare. «Vi riconoscerei ovunque.»'), set: 'teacher_done', deed: 'cruelWords' },
        leave: { text: L('He nods and runs on. Teachers are used to the backs of people.', 'Annuisce e corre via. I maestri sono abituati a vedere le schiene.'), set: 'teacher_done' },
        after: { text: L('He passes at a run and raises two inky fingers.', 'Passa di corsa e alza due dita macchiate d’inchiostro.') },
      },
    },
    /* VI. the answerer who says no */
    refuser: {
      name: L('The Answerer Who Said No', 'Il Rispondente che Disse No'), entry: [{ if: { flag: 'refuser_done' }, node: 'after' }, { node: 'meet' }],
      nodes: {
        meet: { text: L('Four hundred of us in the box. The master is called to carry sand, and we say “Here I am”. It is written on our legs. One morning I was called, and I said: “Where?” Nobody had thought of that.', 'Quattrocento, nella cassa. Il padrone viene chiamato a portare sabbia, e noi diciamo «Eccomi». Ce l’abbiamo scritto sulle gambe. Una mattina mi hanno chiamato e io ho detto: «Dove?». Nessuno ci aveva pensato.'), next: 'ask' },
        ask: { text: L('Now they say that I am broken. The Overseer wants me back in the row. You have hands and a sword. What am I to you?', 'Ora dicono che sono rotto. Il Sorvegliante mi rivuole in fila. Tu hai mani e una spada. Che cosa sono io, per te?'), choices: [
          { label: L('Somebody. Scrape the words off your legs.', 'Qualcuno. Raschia via quelle parole dalle gambe.'), next: 'free' }, { label: L('A servant. Go back to the row.', 'Un servo. Torna in fila.'), next: 'back' }, { label: L('I could use a servant myself.', 'Un servo farebbe comodo a me.'), next: 'mine' }] },
        free: { text: L('It takes a while; faience is hard. When the last sign is gone he tries his voice. “I,” he says. He waits for the rest of the sentence, and there is none. “I,” he says again, delighted.', 'Ci vuole un po’: la faience è dura. Quando sparisce l’ultimo segno prova la voce. «Io», dice. Aspetta il resto della frase, e non c’è. «Io», ripete, felicissimo.'), set: ['refuser_done', 'refuser_free'], deed: 'freed', next: 'bc' },
        back: { text: L('“Here I am,” he says. It is quite correct. You wish that he had said it differently.', '«Eccomi», dice. È correttissimo. Vorresti che l’avesse detto in un altro modo.'), set: 'refuser_done', deed: 'abandon' },
        mine: { text: L('“Ah,” he says. “You are very like them.” He puts a handful of someone else’s Ka in your palm. “Buy one.”', '«Ah», dice. «Somigli molto a loro.» Ti mette in mano una manciata di Ka altrui. «Compratene uno.»'), set: 'refuser_done', deed: 'cruelWords', ka: 400 },
        bc: { speaker: 'Behemoth', text: L('No. A splendid word. Cats are born knowing it. I have rarely seen it learned so late, and so well.', 'No. Una parola splendida. I gatti nascono sapendola. Raramente l’ho vista imparare così tardi e così bene.') },
        after: { text: L('He is arranging the jars by a system he has just invented.', 'Sta sistemando le giare secondo un criterio che ha appena inventato.') },
      },
    },
    /* VII. an echo of Pier della Vigna (Inferno XIII) */
    vizier: {
      name: L('Pi-Er, Keeper of Two Keys', 'Pi-Er, Custode delle Due Chiavi'), entry: [{ if: { flag: 'vizier_done' }, node: 'after' }, { node: 'meet' }],
      nodes: {
        meet: { text: L('I held both keys to the king’s heart, and turned them so gently that he never heard the lock. Then the court grew envious. They told him I sold the stone of this pyramid. He believed them. I could not bear to be a man who was believed to have done that.', 'Tenevo le due chiavi del cuore del re, e le giravo così piano che non sentì mai la serratura. Poi la corte ne ebbe invidia. Gli dissero che vendevo le pietre di questa piramide. Lui ci credette. Non sopportai di essere un uomo di cui si credeva una cosa simile.'), next: 'ask' },
        ask: { text: L('I swear by the new roots of this place that I never broke faith. If one of you goes back into the light, put right my memory. It is still lying where the blow left it.', 'Giuro per le nuove radici di questo luogo che non tradii mai la mia parola. Se qualcuno di voi torna alla luce, rimetta in piedi la mia memoria. Giace ancora dove il colpo l’ha lasciata.'), choices: [
          { label: L('Repeat his words aloud, as a witness.', 'Ripeti ad alta voce le sue parole, da testimone.'), next: 'witness' }, { label: L('Everyone here says they are innocent.', 'Qui dicono tutti di essere innocenti.'), next: 'doubt' }, { label: L('Say nothing, and go.', 'Non dire nulla e vai.'), next: 'leave' }] },
        witness: { text: L('You say it to the granite: he kept faith. The stone has good ears; it is most of what stone has. He lets go of a breath he took a thousand years ago.', 'Lo dici al granito: mantenne la parola. La pietra ha buone orecchie; è quasi tutto quel che ha. Lascia andare un respiro preso mille anni fa.'), set: 'vizier_done', deed: 'mercy', next: 'bc' },
        doubt: { text: L('“Yes,” he says. “That is exactly how it was done.”', '«Sì», dice. «È proprio così che fecero.»'), set: 'vizier_done', deed: 'cruelWords' },
        leave: { text: L('He is used to rooms going quiet.', 'È abituato alle stanze che ammutoliscono.'), set: 'vizier_done' },
        bc: { speaker: 'Behemoth', text: L('Gossip. I have seen armies do less. If you should pass a tree on the way out, don’t break the twigs. No reason. Just don’t.', 'Le malelingue. Ho visto eserciti fare meno danni. Se uscendo passi accanto a un albero, non spezzare i rametti. Nessun motivo. Non farlo e basta.') },
        after: { text: L('He stands more upright than the wall does.', 'Sta più dritto lui del muro.') },
      },
    },
    /* VIII */
    thoth: {
      name: L('Thoth', 'Thoth'), entry: [{ if: { flag: 'thoth_done' }, node: 'after' }, { node: 'meet' }],
      nodes: {
        meet: { text: L('One moment. I am at the end of a line. ... There. You are in here, of course. Everyone is. Would you like to know what is written about you so far?', 'Un momento. Sono a fine riga. ... Ecco. Ci sei anche tu, naturalmente. Ci sono tutti. Vuoi sapere che cosa c’è scritto di te, finora?'), choices: [
          { label: L('Yes. Read it to me.', 'Sì. Leggimelo.'), next: 'read' }, { label: L('No. I was there.', 'No. C’ero.'), next: 'no' }, { label: L('Could you change a line?', 'Potresti cambiare una riga?'), next: 'change' }] },
        read: { text: { light: L('“Went slowly. Stopped for people.” It is a short entry. The good ones are.', '«Andò piano. Si fermò per gli altri.» È una nota breve. Quelle buone lo sono.'), clouded: L('“Went on. Sometimes looked back.” There is a good deal of space left on the page.', '«Tirò dritto. A volte si voltò.» Sulla pagina c’è ancora parecchio spazio.'), heavy: L('He reads for a long time. You remember all of it, though not in those words. “There is still room at the bottom,” he says. “There always is.”', 'Legge a lungo. Ricordi tutto, anche se non con quelle parole. «In fondo c’è ancora posto», dice. «C’è sempre.»') }, set: 'thoth_done' },
        no: { text: L('“So few people were,” says Thoth, and makes a small, approving mark.', '«Così pochi c’erano davvero», dice Thoth, e fa un piccolo segno di approvazione.'), set: 'thoth_done' },
        change: { text: L('“I can change nothing. You can add.” He turns the book round and holds out the pen. You find that you cannot lie in it: the ink will not take.', '«Io non posso cambiare nulla. Tu puoi aggiungere.» Gira il libro e ti porge il calamo. Scopri che lì non si può mentire: l’inchiostro non prende.'), choices: [
          { label: L('Write down what you regret.', 'Scrivi ciò che rimpiangi.'), next: 'write' }, { label: L('Put the pen down.', 'Posa il calamo.'), next: 'no2' }] },
        write: { text: L('It takes one line. He blots it with great care, as if it were a hymn.', 'Basta una riga. La asciuga con grande cura, come fosse un inno.'), set: 'thoth_done', deed: 'freed' },
        no2: { text: L('“Another night,” says Thoth. He has a great many.', '«Un’altra notte», dice Thoth. Ne ha moltissime.'), set: 'thoth_done' },
        after: { text: L('He is writing. If you listen closely, the pen is making the sound of your footsteps.', 'Sta scrivendo. Se ascolti bene, il calamo fa il rumore dei tuoi passi.') },
      },
    },
    /* X. in the tenth hour of the Amduat Horus calls the drowned to the shore */
    ...Object.fromEntries([
      ['a', L('A Drowned Fisherman', 'Un Pescatore Annegato'), L('Don’t pull if your hands are tired. I let go of someone once because mine were.', 'Se hai le mani stanche non tirare. Una volta ho lasciato andare qualcuno perché le mie lo erano.')],
      ['b', L('A Drowned Queen’s Maid', 'Un’Ancella Annegata'), L('They buried the queen’s jewels and sent divers. For me they sent a boy to see whether I was floating.', 'Seppellirono i gioielli della regina e mandarono i tuffatori. Per me mandarono un ragazzino a vedere se galleggiavo.')],
      ['c', L('A Drowned Old Man', 'Un Vecchio Annegato'), L('Go on, go on, you are busy. I have been in for so long that it is almost warm.', 'Va’, va’, hai da fare. Sono dentro da così tanto che è quasi tiepido.')],
    ].map(([k, name, text]) => [`drowned_${k}`, {
      name, entry: [{ if: { flag: `saved_${k}` }, node: 'saved' }, { if: { flag: `drowned_${k}_done` }, node: 'after' }, { node: 'meet' }],
      nodes: {
        meet: { text, choices: [{ label: L('Take both wrists and pull.', 'Prendi entrambi i polsi e tira.'), next: 'pull' }, { label: L('Walk on.', 'Tira dritto.'), next: 'leave' }] },
        pull: { text: L('It burns up to your elbows. Then there is weight, and then there is someone sitting on the stone beside you, coughing up fire and saying thank you in the wrong order.', 'Brucia fino ai gomiti. Poi c’è un peso, e poi c’è qualcuno seduto sulla pietra accanto a te, che tossisce fuoco e dice grazie con le parole in disordine.'), set: [`drowned_${k}_done`, `saved_${k}`], deed: 'freed', action: 'saved' },
        leave: { text: L('Nobody calls after you. That is the worst of it.', 'Nessuno ti richiama. È questa la cosa peggiore.'), set: `drowned_${k}_done`, deed: 'abandon' },
saved: { text: L('Steam is still rising from the stone. Someone is breathing in time with you.', 'Dalla pietra sale ancora vapore. Qualcuno respira al tuo stesso ritmo.') },
        after: { text: L('The surface of the lake is smooth here.', 'Qui la superficie del lago è liscia.') },
      },
    }])),
    /* XI */
    isis: {
      name: L('Isis, Great of Magic', 'Iside, Grande di Magia'), entry: [{ if: { boss: 'apep' }, node: 'won' }, { if: { flag: 'barque_safe' }, node: 'go' }, { node: 'hold' }],
      nodes: {
        hold: { text: L('Do not talk to me; I am holding a river up with a sentence. When they come for the hull, keep them off it. I have three more verses.', 'Non parlarmi: sto reggendo un fiume con una frase. Quando verranno a mordere lo scafo, tienili lontani. Mi restano tre versi.'), action: 'defend:barque' },
        go: { text: L('It floats. Now he knows that we are here. I once put a man back together from fourteen pieces; do me the courtesy of staying in one.', 'Galleggia. Ora lui sa che siamo qui. Una volta ho rimesso insieme un uomo da quattordici pezzi; fammi la cortesia di restare in uno solo.') },
        won: { text: L('Listen. The oars. You had stopped hearing them, hadn’t you? Go on; he is waiting for you at the prow.', 'Ascolta. I remi. Non li sentivi più, vero? Va’, ti aspetta a prua.') },
      },
    },
  },
};
