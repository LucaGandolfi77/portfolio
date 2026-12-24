/**
 * Things to overhear. Places are real, voices are invented: no line refers to a real person, shop or event.
 * when: hours, seasons, weathers in which a line can be heard. The most particular one wins.
 */
const L = (it, en, when) => ({ it, en, when });
const DAY = ['morning', 'noon', 'golden'], EVE = ['dusk', 'night'], COLD = ['autumn', 'winter'], WARM = ['spring', 'summer'];
export const SPOTS = [
  { id: 'sagrato', x: -303, z: 3, r: 11, snd: 'steps', g: 0.5, lines: [
    L('Un bambino conta i leoni del portale. Due. Li riconta, nel caso ne fosse arrivato un altro.', 'A child counts the lions at the door. Two. Counts them again, in case another has turned up.', { h: DAY }),
    L('Il mattone in alto aspetta il suo marmo da secoli. Con questa luce sembra che non gli serva più.', 'The bare brick up there has been waiting centuries for its marble. In this light it no longer seems to need it.', { h: ['golden'] }),
    L('Un pellegrino posa lo zaino, guarda la facciata, si slaccia una scarpa. L’ordine giusto.', 'A pilgrim puts down the rucksack, looks up at the front, unties one shoe. The right order.', { s: ['spring', 'summer'] }),
    L('La nebbia si è presa le torri. Restano le porte, a misura di chi arriva.', 'The fog has taken the towers. The doors are left, just the size of whoever arrives.', { w: ['fog'] }),
    L('Di notte la piazza è una stanza col soffitto altissimo. Qualcuno abbassa la voce senza sapere perché.', 'At night the square is a room with a very high ceiling. Someone lowers their voice without knowing why.', { h: EVE })] },
  { id: 'abside', x: -234, z: 5, r: 9, snd: 'doves', g: 0.8, when: { w: ['clear', 'veiled', 'fog'] }, lines: [
    L('Dietro il Duomo le tortore parlano sempre della stessa cosa. Oggi sembrano quasi d’accordo.', 'Behind the cathedral the doves always discuss the same thing. Today they nearly agree.'),
    L('L’abside prende il primo sole. La pietra ci mette un po’, poi si scalda e lo tiene fino a sera.', 'The apse gets the first sun. The stone takes its time, then warms and keeps it till evening.', { h: ['dawn', 'morning'] })] },
  { id: 'porta', x: -316, z: -72, r: 10, snd: 'leaves', g: 0.7, lines: [
    L('Sotto la passerella, il ponte romano. Il torrente ha cambiato strada, il ponte è rimasto ad aspettarlo.', 'Under the footbridge, the Roman bridge. The stream changed its course; the bridge stayed and waited.'),
    L('Due ragazzi si danno appuntamento: «Alla Porta». Nessuno dei due dice quale.', 'Two teenagers arrange to meet: “At the Gate.” Neither says which one.', { h: ['golden', 'dusk'] }),
    L('Un signore attraversa la passerella e saluta la torre con due dita sul cappello. Ogni mattina, da quando è in pensione.', 'A man crosses the footbridge and greets the tower with two fingers to his hat. Every morning, since he retired.', { h: ['dawn', 'morning'] })] },
  { id: 'radio', x: -204, z: -62, r: 9, snd: 'radio', g: 0.75, lines: [
    L('Primo piano, persiana socchiusa. La radio suona un valzer e qualcuno lava i piatti a tempo di tre.', 'First floor, shutter ajar. The radio plays a waltz and someone does the dishes in three-time.', { h: ['noon', 'golden', 'dusk'] }),
    L('La radio è accesa per il gatto, che non sopporta il silenzio. Così dice la vicina.', 'The radio is on for the cat, who can’t stand silence. That’s what the neighbour says.', { h: ['morning', 'dawn'] }),
    L('A quest’ora il volume è al minimo. Si sente lo stesso, perché tutta la via tace.', 'At this hour the volume is at its lowest. You hear it all the same, because the whole street is quiet.', { h: ['night'] })] },
  { id: 'piano', x: -118, z: -31, r: 10, snd: 'piano', g: 0.7, when: { h: ['morning', 'noon', 'golden', 'dusk'] }, lines: [
    L('Lo stesso passaggio, da capo. Sbaglia sempre la dodicesima nota, e sempre un po’ meno.', 'The same passage, from the top. Always wrong on the twelfth note, and always a little less wrong.'),
    L('Lezione di piano con la finestra aperta. L’insegnante conta sottovoce; la strada conta con lei.', 'Piano lesson with the window open. The teacher counts under her breath; the street counts along.', { s: WARM }),
    L('Dita fredde sui tasti. Suona con i mezzi guanti, si sente dalle note corte.', 'Cold fingers on the keys. Playing in fingerless gloves: you can tell by the short notes.', { s: ['winter'] })] },
  { id: 'piazza', x: -24, z: 11, r: 12, snd: 'murmur', g: 0.75, lines: [
    L('«Che ore fa?» «Quello del Comune o il mio?» «Il tuo.» «Allora è presto.»', '“What time is it?” “The town hall’s or mine?” “Yours.” “Then it’s early.”', { h: ['morning', 'noon'] }),
    L('In mezzo alla piazza discutono su come si chiude un anolino. La questione è aperta dal 1974.', 'In the middle of the square they argue about how to seal an anolino. The matter has been open since 1974.', { s: COLD }),
    L('Il sole basso trova sempre una panchina sola. Chi è seduto lì chiude gli occhi e perde il filo del discorso.', 'The low sun always finds just one bench. Whoever sits there shuts their eyes and loses the thread.', { h: ['golden'] }),
    L('È passata mezzanotte e la piazza parla ancora, a voce bassa. Nessuno chiede agli altri di andare a casa.', 'It is past midnight and the square is still talking, quietly. Nobody tells the others to go home.', { h: ['night'], s: ['summer'] }),
    L('Si salutano tre volte prima di andarsene davvero. La terza è quella in cui si dicono le cose.', 'They say goodbye three times before they really leave. The third is when things get said.', { h: ['night'] }),
    L('Arrivano in tre, partono in due, resta seduto uno. È il conto di ogni sera.', 'Three arrive, two leave, one stays sitting. The sum of every evening.', { h: ['dusk'] })] },
  { id: 'tazzine', x: -52, z: -8, r: 7, snd: 'cups', g: 0.6, when: { h: ['morning', 'noon', 'golden'] }, lines: [] },
  { id: 'obelisco', x: -14, z: 25, r: 7, snd: 'steps', g: 0.4, lines: [
    L('Sui gradini dell’obelisco, un gelato in due. Chi tiene il cono decide il ritmo.', 'On the steps of the obelisk, one ice cream for two. Whoever holds the cone sets the pace.', { s: WARM }),
    L('L’orologio del Comune segna un’ora, il campanile un’altra. In mezzo ci sono due minuti che non sono di nessuno.', 'The town hall clock says one time, the bell tower another. Between them, two minutes that belong to no one.')] },
  { id: 'teatro', x: -57, z: 95, r: 11, snd: 'strings', g: 0.7, when: { h: ['golden', 'dusk', 'night'] }, lines: [
    L('Prove a porte chiuse. Il tema passa lo stesso, da sotto, dove il portone non tocca terra.', 'Rehearsal behind closed doors. The theme gets out anyway, underneath, where the door misses the floor.'),
    L('Una violinista esce, guarda il cielo, rientra. Il secondo atto può aspettare un cielo così.', 'A violinist comes out, looks at the sky, goes back in. The second act can wait for a sky like this.', { h: ['golden', 'dusk'] }),
    L('Piove e l’orchestra suona un po’ più piano, come se non volesse svegliare l’acqua.', 'It’s raining and the orchestra plays a little softer, as if not to wake the water.', { w: ['rain'] })] },
  { id: 'accordi', x: -57, z: 95, r: 10, snd: 'tuning', g: 0.55, when: { h: ['morning', 'noon'] }, lines: [
    L('Accordano. È l’unico momento in cui suonano tutti la stessa nota, e nessuno viene ad ascoltare.', 'They are tuning. The only moment they all play the same note, and nobody comes to listen.')] },
  { id: 'cucina', x: 45, z: 109, r: 9, snd: 'kitchen', g: 0.65, when: { h: ['noon', 'golden', 'dusk'] }, lines: [
    L('Brodo dalla mattina. L’intera scala lo sa, e all’una qualcuno troverà una scusa per bussare.', 'Broth since morning. The whole staircase knows, and at one o’clock someone will find an excuse to knock.', { s: COLD }),
    L('Da una cucina: «Il sale l’hai messo?» Pausa. «Adesso sì.»', 'From a kitchen: “Did you put the salt in?” A pause. “I have now.”')] },
  { id: 'stazione', x: 178, z: -101, r: 14, snd: 'steps', g: 0.6, lines: [
    L('Il regionale per Parma è in ritardo di quattro minuti. Una ragazza ringrazia: ne servivano tre.', 'The Parma train is four minutes late. A girl is grateful: she needed three.', { h: ['dawn', 'morning'] }),
    L('Chi scende si ferma un attimo sulla piazza e respira. Poi sceglie: a destra casa, a sinistra il giro lungo.', 'Those who get off stop for a moment in the square and breathe. Then they choose: right for home, left for the long way.', { h: ['golden', 'dusk'] }),
    L('Una valigia rossa, un cane, un abbraccio che fa perdere la coincidenza. Pazienza.', 'A red suitcase, a dog, a hug that misses the connection. Never mind.'),
    L('L’ultimo treno è passato. L’orologio continua, per educazione.', 'The last train has gone. The clock carries on, out of politeness.', { h: ['night'] })] },
  { id: 'fontana', x: -311, z: 7, r: 5, snd: 'tap', g: 0.7, lines: [
    L('La fontanella non si chiude mai del tutto. Un cane ne tiene il conto.', 'The little fountain never quite shuts off. A dog keeps count.')] },
  { id: 'stirone', x: -1280, z: 80, r: 26, snd: 'water', g: 0.8, lines: [
    L('Lo Stirone è basso e parla tra i sassi. Più a monte, nelle rive, ci sono conchiglie: qui c’era il mare.', 'The Stirone runs low and talks among the stones. Further up, there are seashells in its banks: this was once the sea.'),
    L('Un airone fermo da dieci minuti. Prima regola del torrente: chi si muove, perde.', 'A heron, still for ten minutes. First rule of the stream: whoever moves, loses.', { h: ['dawn', 'morning'] }),
    L('Lucciole sull’argine. Nessuno le ha contate, e va bene così.', 'Fireflies along the bank. Nobody has counted them, and that is fine.', { h: EVE, s: ['summer'] }),
    L('Dopo la pioggia l’acqua cambia voce. Più grave, più di fretta.', 'After rain the water changes its voice. Deeper, in more of a hurry.', { w: ['rain'] })] },
  { id: 'campi', x: -1325, z: 228, r: 30, snd: 'leaves', g: 0.7, lines: [
    L('Terra appena girata. Odora di ferro e di pioggia vecchia. Due gazze la ispezionano.', 'Freshly turned earth. It smells of iron and old rain. Two magpies are inspecting it.', { s: COLD }),
    L('Oltre i pioppi non si vede niente. È lì che da bambini si diceva che finisse il mondo.', 'Beyond the poplars you can see nothing. That is where, as children, they said the world ended.', { w: ['fog'] }),
    L('L’irrigatore batte il tempo in mezzo al campo. Un arcobaleno piccolo, ogni undici secondi.', 'The sprinkler keeps time in the middle of the field. A small rainbow, every eleven seconds.', { s: ['summer'] }),
    L('Di qui la città è una riga sottile con un campanile sopra. Ci sta tutta dietro un pollice.', 'From here the town is a thin line with a bell tower on it. It all fits behind a thumb.')] },
  { id: 'emilia', x: -936, z: -353, r: 18, snd: 'leaves', g: 0.4, lines: [
    L('La Via Emilia va dritta da più di duemila anni. Le macchine passano; la direzione resta.', 'The Via Emilia has run straight for more than two thousand years. The cars go by; the direction stays.'),
    L('Un ciclista in senso opposto alza due dita dal manubrio. È un discorso completo.', 'A cyclist going the other way lifts two fingers from the handlebar. It is a complete speech.', { h: DAY })] },
  { id: 'francigena', x: -329, z: -46, r: 7, snd: 'steps', g: 0.4, lines: [
    L('La Francigena passa di qui. Da Canterbury a Roma, e in mezzo una panchina.', 'The Via Francigena comes through here. From Canterbury to Rome, and in between, a bench.')] },
  { id: 'cortile', x: -262, z: 100, r: 9, snd: 'sparrows', g: 0.7, when: { h: ['dawn', 'morning', 'noon', 'golden'] }, lines: [
    L('Dietro il portone, un cortile col fico. Nessuno l’ha piantato, tutti ne mangiano.', 'Behind the big door, a courtyard with a fig tree. Nobody planted it, everybody eats from it.', { s: ['summer', 'autumn'] }),
    L('Una bici appoggiata al muro da settimane. Qualcuno, passando, le ha gonfiato le gomme.', 'A bicycle has leaned on this wall for weeks. Someone passing by has pumped up its tyres.')] },
];
