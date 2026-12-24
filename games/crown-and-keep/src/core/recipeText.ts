/** Words of «The Lost Recipe»: title, two paragraphs of briefing, the page found at the end, and what is true in the story. */
import type { Trust } from './civText';

type Pair = readonly [en: string, it: string];
interface Chapter {
  name: Pair;
  brief: readonly [Pair, Pair];
  end: Pair;
  lore: readonly [Trust, Pair];
}

export const CHAPTERS: Record<string, Chapter> = {
  'r-pot': {
    name: ['A Very Large Pot', 'Una pentola molto grande'],
    brief: [
      ['The recipe of the Great Broth has vanished: eight pages, scattered along the roads. Tobia, kitchen boy at the inn of the Borgo, sets out with an empty pot on his head. It is raining.', 'La ricetta del Gran Brodo è sparita: otto pagine, sparse per le strade. Tobia, garzone di cucina alla locanda del Borgo, parte con una pentola vuota in testa. Piove.'],
      ['The people of Fidenza will help him, but first the pilgrims need a roof. And the geese of the next farm have already found the first page, and sit on it.', 'La gente di Fidenza lo aiuterà, ma prima ai pellegrini serve un tetto. E le oche della cascina accanto hanno già trovato la prima pagina, e ci si sono sedute sopra.'],
    ],
    end: ['Under the last goose, still warm, lies page one: «Take a pot. Larger. No, larger than that.»', 'Sotto l’ultima oca, ancora tiepida, c’è la prima pagina: «Prendi una pentola. Più grande. No, più grande di così.»'],
    lore: ['fact', ['Archbishop Sigeric’s diary of 990 counts eighty stages from Rome to the Channel, about 1,700 kilometres. He wrote down only the way back.', 'Il diario dell’arcivescovo Sigerico, del 990, conta ottanta tappe da Roma alla Manica, circa 1.700 chilometri. Annotò solo il viaggio di ritorno.']],
  },
  'r-salt': {
    name: ['A Pinch of Salt', 'Un pizzico di sale'],
    brief: [
      ['Page two says «salt», and salt means Salsomaggiore. The bath attendants welcome Tobia, take his muddy boots away and hand him a bathrobe.', 'La seconda pagina dice «sale», e sale vuol dire Salsomaggiore. I bagnini accolgono Tobia, gli portano via gli stivali infangati e gli danno un accappatoio.'],
      ['The dwarves claim that whatever lies under the hill is theirs. Dig out the stone, raise the Palace of the Baths, and invite them for a soak. Firmly.', 'I nani sostengono che tutto ciò che sta sotto la collina è loro. Cava la pietra, innalza il Palazzo delle Terme e invitali a fare il bagno. Con fermezza.'],
    ],
    end: ['The dwarves come out of the water pink and very polite. In the towel of the eldest: page two. «Salt: a pinch. Whose hand, I am not saying.»', 'I nani escono dall’acqua rosa e molto educati. Nell’asciugamano del più vecchio c’è la seconda pagina: «Sale, un pizzico. Di chi sia la mano, non lo dico.»'],
    lore: ['fact', ['The Palazzo Berzieri in Salsomaggiore opened in 1923. Its tiles, frescoes and golden figures are by Galileo Chini, who had also painted a throne hall in Bangkok.', 'Il Palazzo Berzieri di Salsomaggiore aprì nel 1923. Ceramiche, affreschi e figure dorate sono di Galileo Chini, che aveva dipinto anche una sala del trono a Bangkok.']],
  },
  'r-siege': {
    name: ['The City of Victory', 'La città della vittoria'],
    brief: [
      ['Outside the walls of Parma somebody has built another city, all of wood, and has called it Victory before winning. In its kitchens, they say, hangs page three.', 'Fuori dalle mura di Parma qualcuno ha costruito un’altra città, tutta di legno, e l’ha chiamata Vittoria prima di vincere. Nelle sue cucine, dicono, è appesa la terza pagina.'],
      ['The besiegers swear they are the emperor’s men. They speak Latin, and ask everybody the way to Placentia. Hold out for five minutes, then go and return the visit.', 'Gli assedianti giurano di essere uomini dell’imperatore. Parlano latino, e chiedono a tutti la strada per Placentia. Resisti cinque minuti, poi ricambia la visita.'],
    ],
    end: ['Page three was used to wedge a table: «Beef, hen, and a piece of sausage. They will not agree at first. Give them time.»', 'La terza pagina teneva fermo un tavolo: «Manzo, gallina e un pezzo di salsiccia. All’inizio non andranno d’accordo. Dagli tempo.»'],
    lore: ['fact', ['It happened. In 1247 Frederick II besieged Parma and built a wooden city, Vittoria. On 18 February 1248, while he was out hunting, the people of Parma came out, burned it and took his treasure.', 'È successo davvero. Nel 1247 Federico II assediò Parma e costruì una città di legno, Vittoria. Il 18 febbraio 1248, mentre lui era a caccia, i parmigiani uscirono, la bruciarono e presero il tesoro.']],
  },
  'r-garden': {
    name: ['Three Vegetables', 'Tre verdure'],
    brief: [
      ['Page four, by all accounts, is in an elven kitchen garden: watered at moonlight, sung to at dawn, forbidden to everyone. Tobia asks politely. Twice.', 'La quarta pagina, a quanto pare, è in un orto elfico: annaffiato al chiaro di luna, cullato di canti all’alba, vietato a tutti. Tobia chiede per favore. Due volte.'],
      ['Then he meets some Vikings looking for the sea. They know nothing of cooking, but plenty about gardens that are forbidden to everyone. Bring down the mill and two houses.', 'Poi incontra dei Vichinghi che cercano il mare. Di cucina non sanno niente, ma di orti vietati a tutti sì. Abbatti il mulino e due case.'],
    ],
    end: ['Page four was the scarecrow’s hat: «One carrot, one onion, one stick of celery.» The Vikings expected treasure. One of them asks for a cutting of the celery.', 'La quarta pagina era il cappello dello spaventapasseri: «Una carota, una cipolla, una costa di sedano.» I Vichinghi si aspettavano un tesoro. Uno chiede una talea di sedano.'],
    lore: ['fact', ['In 1943 the helmet of Gjermundbu came out of a Norwegian field: it is from the Viking age, it has a guard around the eyes like spectacles, and no trace of horns.', 'Nel 1943 da un campo norvegese uscì l’elmo di Gjermundbu: è dell’età vichinga, ha una protezione attorno agli occhi che sembra un paio di occhiali, e di corna nemmeno l’ombra.']],
  },
  'r-clock': {
    name: ['Over a Low Flame', 'A fuoco lento'],
    brief: [
      ['Page five is about time, and nobody keeps time like the Clockwork Court. «How long must it simmer?» asks Tobia. The brass servants look at one another and begin to whirr.', 'La quinta pagina parla del tempo, e il tempo nessuno lo tiene come la Corte degli Automi. «Quanto deve sobbollire?» chiede Tobia. I servitori d’ottone si guardano e cominciano a ronzare.'],
      ['Around the lakes the skeletons dance, and invite whoever is standing still. Build the Elephant Clock and reach the last Age before the music finds you.', 'Attorno ai laghi gli scheletri ballano, e invitano chiunque stia fermo. Costruisci l’Orologio dell’Elefante e arriva all’ultima Età prima che la musica ti trovi.'],
    ],
    end: ['The clock strikes, the dance stops, everybody claps, with a dry sort of sound. From the elephant’s mouth comes page five: «Six hours. Do not lift the lid. I will know.»', 'L’orologio suona, la danza si ferma, tutti applaudono, con un rumore un po’ secco. Dalla bocca dell’elefante esce la quinta pagina: «Sei ore. Non alzare il coperchio. Me ne accorgo.»'],
    lore: ['fact', ['Al-Jazari’s elephant clock really existed on paper, in 1206: every half hour a bird whistled, a ball dropped into a dragon’s mouth and the driver struck the elephant.', 'L’orologio dell’elefante di al-Jazari esisteva davvero, sulla carta, nel 1206: ogni mezz’ora un uccello fischiava, una palla cadeva in bocca a un drago e il conducente batteva sull’elefante.']],
  },
  'r-margin': {
    name: ['In the Margins', 'Ai margini del foglio'],
    brief: [
      ['Page six ended up in a scriptorium, bound by mistake into a very serious book. In its margins live the snail knights, who have been fighting there for a hundred years, at their own pace.', 'La sesta pagina è finita in uno scriptorium, rilegata per sbaglio dentro un libro molto serio. Nei margini vivono i cavalieri lumaca, che ci combattono da cent’anni, con calma.'],
      ['The cats of the monastery consider every open book a bed. Line up the lances along the river, and defend the parchment from paws. And from worse.', 'I gatti del monastero considerano letto ogni libro aperto. Schiera le lance lungo il fiume e difendi la pergamena dalle zampe. E da peggio.'],
    ],
    end: ['Page six is safe, but in the middle there is a stain, and next to it a drawing of a cat. «Then add the secret, that is to say the…» The rest cannot be read.', 'La sesta pagina è salva, ma in mezzo c’è una macchia, e accanto il disegno di un gatto. «Poi aggiungi il segreto, cioè il…» Il resto non si legge.'],
    lore: ['told', ['In 1962 the scholar Lilian Randall suggested that the snails of the margins made fun of the Lombards, who had a poor name as knights. Others have proposed dozens of other explanations.', 'Nel 1962 la studiosa Lilian Randall propose che le lumache dei margini prendessero in giro i Lombardi, che come cavalieri avevano una pessima fama. Altri hanno proposto decine di spiegazioni diverse.']],
  },
  'r-flour': {
    name: ['Flour, Eggs and Feathers', 'Farina, uova e piume'],
    brief: [
      ['For the dough you need the grannies. They look Tobia over, decide that he is too thin, and sit him down. Page seven is under the tablecloth, but nobody gets up from the table before the cheese.', 'Per la sfoglia servono le nonne. Squadrano Tobia, decidono che è troppo magro e lo mettono a sedere. La settima pagina è sotto la tovaglia, ma nessuno si alza da tavola prima del formaggio.'],
      ['In the meantime, tall shapes move in the wheat. Sow six fields, put fifteen hundred of food in the larder, and keep the birds off it. An army has already tried.', 'Intanto, nel grano, si muovono delle sagome alte. Semina sei campi, metti millecinquecento di cibo in dispensa e tieni lontani gli uccelli. Un esercito ci ha già provato.'],
    ],
    end: ['Page seven, with a ring of wine: «Roll it thin, so thin that you can read the recipe through it.» The emus leave, undefeated, with a parcel of leftovers.', 'La settima pagina, con un cerchio di vino: «Tirala sottile, tanto sottile da leggerci attraverso la ricetta.» Gli emù se ne vanno, imbattuti, con un pacchetto di avanzi.'],
    lore: ['told', ['Major Meredith reported 986 emus felled with 9,860 rounds: ten each, exactly. Many doubt such tidy arithmetic.', 'Il maggiore Meredith dichiarò 986 emù abbattuti con 9.860 colpi: dieci a testa, esatti. Di un conto così preciso molti dubitano.']],
  },
  'r-stamp': {
    name: ['In Triplicate', 'In triplice copia'],
    brief: [
      ['So that is who took it. The Ministry of the Stamp had filed the recipe under «Liquids, hot, unauthorised». Page eight is in the archive. The counter opens on Tuesdays. Not this one.', 'Ecco chi l’aveva presa. Il Ministero del Timbro aveva archiviato la ricetta sotto «Liquidi caldi non autorizzati». L’ottava pagina è in archivio. Lo sportello apre il martedì. Non questo.'],
      ['The Anolini answer the call: it is their broth, after all. They march in step, pinched at the edges, ready to dive. Bring down the Ministry’s hall. No appointment.', 'Rispondono all’appello gli Anolini: in fondo il brodo è il loro. Marciano al passo, pizzicati sui bordi, pronti a tuffarsi. Abbatti la sala del Ministero. Senza appuntamento.'],
    ],
    end: ['The last drawer opens by itself. Page eight is the shortest of all: «Set one more place.»', 'L’ultimo cassetto si apre da solo. L’ottava pagina è la più corta di tutte: «Apparecchia per uno in più.»'],
    lore: ['fact', ['Building sites have always stalled. The pink marble of the Baptistery of Parma, begun in 1196, stopped coming from Verona over a political quarrel: the upper storeys had to wait until 1249.', 'I cantieri si sono sempre fermati. Il marmo rosa del Battistero di Parma, cominciato nel 1196, smise di arrivare da Verona per una lite politica: i piani alti dovettero aspettare il 1249.']],
  },
};

export const RECIPE_TEXT: Record<string, Pair> = {
  ...Object.fromEntries(
    Object.entries(CHAPTERS).flatMap(([id, c]) => [
      [`s.${id}`, c.name],
      [`s.${id}.1`, c.brief[0]],
      [`s.${id}.2`, c.brief[1]],
      [`s.${id}.end`, c.end],
      [`lore.${id}`, c.lore[1]],
    ]),
  ),
  's.recipe.epilogue.1': ['Six hours later nobody has lifted the lid. Geese, dwarves, legionaries, elves, skeletons, cats, emus and two clerks sit at the same table, which is really eleven tables pushed together.', 'Sei ore dopo nessuno ha alzato il coperchio. Oche, nani, legionari, elfi, scheletri, gatti, emù e due impiegati siedono alla stessa tavola, che poi sono undici tavoli accostati.'],
  's.recipe.epilogue.2': ['«And the secret?» asks Tobia. «The word under the stain?» The eldest granny tastes, thinks it over, and pours him another ladle. «Eat,» she says. «It gets cold.»', '«E il segreto?» chiede Tobia. «La parola sotto la macchia?» La nonna più anziana assaggia, ci pensa su e gli versa un altro mestolo. «Mangia,» dice. «Che si fredda.»'],
  's.recipe.epilogue.3': ['The recipe was never copied out again. Whoever wants it has to come here, sit down and help with the washing-up. One place is always laid. It could be yours.', 'La ricetta non è mai più stata ricopiata. Chi la vuole deve venire qui, sedersi e poi aiutare coi piatti. C’è sempre un posto apparecchiato in più. Potrebbe essere il tuo.'],
};
