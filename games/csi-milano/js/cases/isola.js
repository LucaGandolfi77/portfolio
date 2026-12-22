/* Case 2 — Isola, pioggia di notte. Invented studio, invented people. Times: minutes from midnight Saturday. */
const H = (h, m = 0) => h * 60 + m;

export default {
  id: 'isola', n: 2,
  title: { it: 'Il soppalco di Isola', en: 'The Isola Mezzanine' },
  place: { it: 'Isola · notte, pioggia', en: 'Isola · night, rain' },
  scene: 'scene_isola', weather: 'rain', hour: 'night', music: 'isola',
  brief: {
    it: 'Alla festa di uno studio di design, uno dei due soci è caduto dal soppalco. È vivo, ma non ricorda niente. Tutti dicono che aveva bevuto.',
    en: 'At a design studio\'s launch party, one of the two partners fell from the mezzanine. He\'s alive but remembers nothing. Everyone says he\'d been drinking.'
  },
  intro: [
    { who: 'narr', it: 'Sabato, 23:50. Via Borsieri luccica di pioggia. Dentro lo Studio Vetroforte la musica è spenta, le lampade nuove no.', en: 'Saturday, 23:50. Via Borsieri glitters with rain. Inside Studio Vetroforte the music is off; the new lamps are not.' },
    { who: 'colombo', it: 'Marco Pellizzari, socio fondatore. È volato giù dal soppalco alle undici e dieci, più o meno. Commozione cerebrale e una gamba rotta. Se la cava.', en: 'Marco Pellizzari, founding partner. Went over the mezzanine at about ten past eleven. Concussion and a broken leg. He\'ll pull through.' },
    { who: 'brivio', it: 'Ubriaco, dicono tutti. Quando tutti dicono la stessa cosa, Ricci, io comincio a contare i bicchieri.', en: 'Drunk, everyone says. When everyone says the same thing, Ricci, I start counting the glasses.' },
    { who: 'sangalli', it: 'Se c\'è vetro, portatemelo. Il vetro è come il brodo: ogni pentola ha il suo.', en: 'If there\'s glass, bring it to me. Glass is like stock: every pot makes its own.' }
  ],
  people: {
    livia:    { name: 'Livia Arcari', role: { it: 'socia dello studio', en: 'studio partner' }, model: 'c_livia' },
    bruno:    { name: 'Bruno Tessera', role: { it: 'barista del catering', en: 'catering bartender' }, model: 'c_bruno' },
    sergio:   { name: 'Sergio Nardi', role: { it: 'ex socio di Marco', en: 'Marco\'s former partner' }, model: 'c_sergio' },
    greta:    { name: 'Greta Faini', role: { it: 'fotografa, stagista', en: 'photographer, intern' }, model: 'c_greta' },
    valtorta: { name: 'Ermes Valtorta', role: { it: 'perito dell\'assicurazione dello stabile', en: 'building insurer\'s assessor' }, model: 'c_valtorta' }
  },
  suspects: ['livia', 'bruno', 'sergio'],
  places: { bar: { it: 'bancone', en: 'bar' }, soppalco: { it: 'soppalco', en: 'mezzanine' }, cortile: { it: 'cortile', en: 'courtyard' }, metro: { it: 'metropolitana', en: 'underground' }, sala: { it: 'sala', en: 'main floor' } },

  items: [
    { id: 'i_floor', icon: 'glass', name: { it: 'Punto della caduta', en: 'Where he landed' },
      desc: { it: 'Una sagoma a gesso e, poco più in là, i cocci di un calice di rosso. Il vino è schizzato verso la parete.', en: 'A chalk outline and, a little way off, the shards of a red-wine glass. The wine splashed towards the wall.' },
      facts: ['f_wineglass'], fallback: [0.45, 0.72] },
    { id: 'i_jacket', icon: 'coat', name: { it: 'Giacca di Marco', en: 'Marco\'s jacket' },
      desc: { it: 'I soccorritori gliel\'hanno tolta. Sulla spalla destra, schegge di vetro finissime, quasi polvere.', en: 'The paramedics took it off him. On the right shoulder, tiny splinters of glass, almost dust.' },
      evidence: 'ev_fragments', fallback: [0.25, 0.6] },
    { id: 'i_railing', icon: 'rail', name: { it: 'Parapetto del soppalco', en: 'Mezzanine railing' },
      desc: { it: 'La lampada prototipo fissata al parapetto è spezzata all\'altezza di una spalla. Sulla staffa è rimasta impigliata una fibra rossa.', en: 'The prototype lamp fixed to the railing is snapped at shoulder height. A red fibre is caught on the bracket.' },
      evidence: 'ev_fibre', facts: ['f_lamp_broken'], fallback: [0.5, 0.25] },
    { id: 'i_camera', icon: 'cam', name: { it: 'Macchina di Greta', en: 'Greta\'s camera' },
      desc: { it: 'Trecento foto della serata. In una, presa dal basso, si vede il soppalco.', en: 'Three hundred photos of the evening. One, taken from below, shows the mezzanine.' },
      evidence: 'ev_photos', fallback: [0.7, 0.62] },
    { id: 'i_stairs', icon: 'rail', name: { it: 'Scala di servizio', en: 'Service stairs' },
      desc: { it: 'Una scala stretta scende dal soppalco direttamente dietro il bancone, senza passare dalla sala.', en: 'A narrow staircase runs from the mezzanine straight down behind the bar, bypassing the main floor.' },
      facts: ['f_backstairs'], fallback: [0.82, 0.35] },
    { id: 'i_cufflink', icon: 'box', name: { it: 'Gemello in busta', en: 'Bagged cufflink' },
      desc: { it: 'Un gemello d\'argento con le iniziali S.N. Il perito dell\'assicurazione dice di averlo trovato sotto il parapetto.', en: 'A silver cufflink engraved S.N. The insurer\'s assessor says he found it under the railing.' },
      evidence: 'ev_cufflink', fallback: [0.6, 0.48] },
    { id: 'i_bucket', icon: 'cup', name: { it: 'Secchio sotto il lucernario', en: 'Bucket under the skylight' }, noise: true,
      desc: { it: 'Il lucernario perde da anni. Il secchio è mezzo pieno di pioggia.', en: 'The skylight has leaked for years. The bucket is half full of rain.' }, fallback: [0.15, 0.3] },
    { id: 'i_buffet', icon: 'box', name: { it: 'Buffet', en: 'Buffet' }, noise: true,
      desc: { it: 'Tartine al salmone, nessuna toccata dopo le undici.', en: 'Salmon canapés, none touched after eleven.' }, fallback: [0.3, 0.82] }
  ],

  evidence: {
    ev_fragments: { icon: 'glass', name: { it: 'Schegge dalla giacca', en: 'Splinters from the jacket' }, desc: { it: 'Da confrontare con i vetri della sala.', en: 'To compare with the glass in the room.' } },
    ev_fibre:     { icon: 'glass', name: { it: 'Fibra rossa', en: 'Red fibre' }, desc: { it: 'Impigliata nella staffa della lampada.', en: 'Caught in the lamp bracket.' } },
    ev_photos:    { icon: 'cam', name: { it: 'Foto di Greta', en: 'Greta\'s photos' }, desc: { it: 'L\'orologio della macchina non è regolato.', en: 'The camera clock was never set.' } },
    ev_cufflink:  { icon: 'box', name: { it: 'Gemello S.N.', en: 'S.N. cufflink' }, desc: { it: 'Consegnato dal perito Valtorta.', en: 'Handed over by assessor Valtorta.' }, surface: 'f_cufflink_sergio' }
  },

  labs: [
    { id: 'l_clock', type: 'clock', input: 'ev_photos', gives: ['f_photo', 'f_bruno_out'],
      params: { knownReal: H(22), knownCam: H(22, 17), eventCam: H(23, 26),
        knownCaption: { it: 'Conto alla rovescia: le lampade si accendono (alle 22:00 in punto)', en: 'Countdown: the lamps light up (at 22:00 sharp)' },
        eventCaption: { it: 'Il soppalco: Marco e una persona in camicetta rossa. Dalla finestra, Bruno che fuma sotto la pioggia.', en: 'The mezzanine: Marco and someone in a red blouse. Through the window, Bruno smoking in the rain.' } } },
    { id: 'l_glass', type: 'glass', input: 'ev_fragments', gives: ['f_glass_lamp'],
      params: { fragment: 1.5228, refs: [
        { id: 'wine', label: { it: 'Calice rotto a terra', en: 'Broken wine glass' }, ri: 1.5182 },
        { id: 'lamp', label: { it: 'Lampada prototipo del parapetto', en: 'Prototype lamp on the railing' }, ri: 1.5228 },
        { id: 'window', label: { it: 'Vetro della finestra', en: 'Window pane' }, ri: 1.5160 } ], match: 'lamp' } },
    { id: 'l_fibre', type: 'fibre', input: 'ev_fibre', gives: ['f_fibre_livia'],
      params: { focus: 0.58, sample: { color: '#c94a3a', section: 'trilobal' }, refs: [
        { id: 'livia', label: { it: 'Camicetta di seta di Livia', en: 'Livia\'s silk blouse' }, color: '#c94a3a', section: 'trilobal' },
        { id: 'napkin', label: { it: 'Tovagliolo rosso del catering', en: 'Red catering napkin' }, color: '#c94a3a', section: 'round' },
        { id: 'sergio', label: { it: 'Maglione di Sergio', en: 'Sergio\'s jumper' }, color: '#a0502a', section: 'bean' } ], match: 'livia' } },
    { id: 'l_tox', type: 'tox', input: 'ev_cufflink', gives: ['f_cufflink_planted'],
      params: {
        reagents: [{ id: 'nin', label: { it: 'Ninidrina', en: 'Ninhydrin' } }, { id: 'alc', label: { it: 'Test alcoli', en: 'Alcohol test' } }, { id: 'dust', label: { it: 'Polvere', en: 'Dust' } }],
        results: { nin: '#e9e4da', alc: '#3a6ab0', dust: '#e9e4da' },
        table: [
          { id: 'worn', label: { it: 'Indossato di recente', en: 'Recently worn' }, colors: { nin: '#7a3a8a', alc: '#e9e4da', dust: '#e9e4da' } },
          { id: 'cleaned', label: { it: 'Pulito con un detergente poco fa', en: 'Wiped with a cleaner shortly before' }, colors: { nin: '#e9e4da', alc: '#3a6ab0', dust: '#e9e4da' } },
          { id: 'lost', label: { it: 'Rimasto a terra per giorni', en: 'Lying on the floor for days' }, colors: { nin: '#b08ab8', alc: '#e9e4da', dust: '#8a8070' } } ],
        match: 'cleaned' } }
  ],

  facts: {
    f_wineglass: { text: { it: 'Un calice di rosso rotto vicino al punto della caduta.', en: 'A broken glass of red near where he fell.' } },
    f_lamp_broken: { text: { it: 'La lampada prototipo sul parapetto è spezzata all\'altezza di una spalla.', en: 'The prototype lamp on the railing is snapped at shoulder height.' } },
    f_backstairs: { text: { it: 'Una scala di servizio scende dal soppalco dietro al bancone in pochi secondi.', en: 'A service staircase takes you from the mezzanine to behind the bar in seconds.' } },
    f_photo: { text: { it: 'Foto corretta: alle 23:09 sul soppalco c\'erano Marco e una persona in camicetta rossa. Livia è l\'unica in rosso.', en: 'Corrected photo: at 23:09 Marco was on the mezzanine with someone in a red blouse. Livia is the only one in red.' },
      who: 'livia', pillar: 'presence', claim: { kind: 'seen', who: 'livia', where: 'soppalco', from: H(23, 9), to: H(23, 9) }, board: H(23, 9) },
    f_bruno_out: { text: { it: 'Alle 23:09 Bruno era in cortile a fumare: non poteva essere sul soppalco.', en: 'At 23:09 Bruno was smoking in the courtyard: he couldn\'t have been on the mezzanine.' }, excludes: ['bruno'],
      claim: { kind: 'seen', who: 'bruno', where: 'cortile', from: H(23, 9), to: H(23, 9) } },
    f_glass_lamp: { text: { it: 'Le schegge sulla spalla di Marco vengono dalla lampada del parapetto, non dal calice: è andato contro il parapetto di schiena, spinto. Chi si sporge da ubriaco cade di petto.', en: 'The splinters on Marco\'s shoulder come from the railing lamp, not the wine glass: he hit the railing back first, pushed. A drunk leaning over falls chest first.' },
      pillar: 'means', claim: { kind: 'is', who: 'fall', what: 'cause', value: 'pushed' } },
    f_fibre_livia: { text: { it: 'La fibra sulla staffa è seta rossa, sezione trilobata: la camicetta di Livia.', en: 'The fibre on the bracket is red silk with a trilobal section: Livia\'s blouse.' }, who: 'livia', pillar: 'presence',
      claim: { kind: 'seen', who: 'livia', where: 'soppalco', from: H(21), to: H(23, 50) } },
    f_call: { text: { it: 'Greta ha chiamato i soccorsi alle 23:11.', en: 'Greta called the emergency line at 23:11.' }, pillar: 'time', board: H(23, 11) },
    f_ceremony: { text: { it: 'Le lampade si sono accese alle 22:00 in punto, con il conto alla rovescia.', en: 'The lamps came on at 22:00 sharp, with a countdown.' }, board: H(22) },
    f_livia_admits: { text: { it: 'Livia ammette di aver spinto Marco durante una lite sul soppalco e di aver rotto il calice per far pensare a una caduta da ubriaco.', en: 'Livia admits she shoved Marco during a row on the mezzanine and smashed the glass to make it look like a drunk\'s fall.' }, who: 'livia', pillar: 'means' },
    f_sergio_left: { text: { it: 'Sergio ha litigato con Marco alle 22:30 ed è uscito; due ospiti lo hanno visto andare verso la metro.', en: 'Sergio argued with Marco at 22:30 and left; two guests saw him head for the underground.' }, board: H(22, 30) },
    f_cufflink_sergio: { false: true, text: { it: 'Un gemello di Sergio era sotto il parapetto.', en: 'One of Sergio\'s cufflinks was under the railing.' }, who: 'sergio', pillar: 'presence',
      claim: { kind: 'seen', who: 'sergio', where: 'soppalco', from: H(22, 45), to: H(23, 30) }, invalidatedBy: 'f_cufflink_planted' },
    f_cufflink_planted: { planted: true, excludes: ['sergio'], text: { it: 'Sul gemello nessuna traccia di pelle, nessuna polvere, solo un detergente all\'alcol: è stato pulito e messo lì. Chi l\'ha "trovato" è il perito Valtorta.', en: 'No skin traces, no dust on the cufflink, only an alcohol cleaner: it was wiped and placed there. The man who "found" it is assessor Valtorta.' } }
  },

  statements: {
    s_greta_1: { who: 'greta', it: 'Ho fotografato tutta la sera. L\'orologio della macchina non l\'ho mai regolato: va avanti, credo. Le lampade si sono accese alle dieci in punto, c\'era il conto alla rovescia.', en: 'I shot the whole evening. I never set the camera clock: it runs fast, I think. The lamps came on at ten sharp, there was a countdown.', gives: ['f_ceremony'] },
    s_greta_2: { who: 'greta', it: 'Ho chiamato io i soccorsi. Alle 23:11, c\'è nel telefono. Livia è arrivata di corsa da dietro il bancone.', en: 'I\'m the one who called the ambulance. 23:11, it\'s in my phone. Livia came running from behind the bar.', gives: ['f_call'] },
    s_valtorta_1: { who: 'valtorta', it: 'Valtorta, per l\'assicurazione dello stabile. Il gemello era sotto il parapetto: l\'ho trovato io, mentre voi parcheggiavate. Ve lo lascio in busta.', en: 'Valtorta, for the building\'s insurer. The cufflink was under the railing: I found it while you were parking. I\'ll leave it to you, bagged.' },
    s_livia_1: { who: 'livia', lie: true, it: 'Dalle undici meno dieci ero al bancone con Bruno. Ho visto Marco cadere da lì. Aveva bevuto, lo sanno tutti.', en: 'From ten to eleven I was at the bar with Bruno. I saw Marco fall from there. He\'d been drinking, everyone knows.',
      claim: { kind: 'at', who: 'livia', where: 'bar', from: H(22, 50), to: H(23, 30) }, contradictedBy: ['f_photo'], reveals: ['s_livia_2'],
      broken: { it: 'Ero salita un minuto. Un minuto.', en: 'I went up for a minute. One minute.' } },
    s_livia_2: { who: 'livia', lie: true, hidden: true, it: 'Gli ho parlato della vendita dello studio, sono scesa. Poi lui si è sporto, ubriaco, ed è caduto. Io ero già giù.', en: 'I talked to him about selling the studio, then came down. Then he leaned over, drunk, and fell. I was already downstairs.',
      claim: { kind: 'is', who: 'fall', what: 'cause', value: 'leaning' }, contradictedBy: ['f_glass_lamp'], reveals: ['s_livia_3'],
      broken: { it: 'Di schiena…', en: 'Back first…' } },
    s_livia_3: { who: 'livia', hidden: true, it: 'Mi ha preso il braccio. Voleva vendere tutto a gente che fa lampade in serie. L\'ho spinto via. Non doveva cadere. Ho rotto il calice per terra e sono scesa dalla scala dietro. Avevo paura.', en: 'He grabbed my arm. He wanted to sell everything to people who mass-produce lamps. I pushed him off. He wasn\'t supposed to fall. I smashed the glass on the floor and went down the back stairs. I was scared.', gives: ['f_livia_admits'] },
    s_bruno_1: { who: 'bruno', lie: true, it: 'Io dal bancone non mi sono mosso tutta la sera. Chiedete a chiunque.', en: 'I didn\'t leave the bar all night. Ask anyone.',
      claim: { kind: 'at', who: 'bruno', where: 'bar', from: H(21), to: H(23, 30) }, contradictedBy: ['f_bruno_out'], reveals: ['s_bruno_2'],
      broken: { it: 'D\'accordo, una sigaretta. Il titolare del catering mi licenzia, se lo sa.', en: 'All right, one cigarette. The catering boss fires me if he finds out.' } },
    s_bruno_2: { who: 'bruno', hidden: true, it: 'Ero fuori dalle undici al quarto. Quando sono rientrato c\'era già la gente intorno a Marco. E Livia dietro il bancone, che prima non c\'era.', en: 'I was outside from eleven to quarter past. When I came back people were already round Marco. And Livia was behind the bar, where she hadn\'t been before.' },
    s_sergio_1: { who: 'sergio', it: 'Io e Marco abbiamo litigato alle dieci e mezza, sì: mi deve dei soldi da tre anni. Poi me ne sono andato. Alle undici ero in metro.', en: 'Marco and I argued at half ten, yes: he\'s owed me money for three years. Then I left. By eleven I was on the underground.',
      claim: { kind: 'at', who: 'sergio', where: 'metro', from: H(23), to: H(23, 30) }, gives: ['f_sergio_left'] },
    s_sergio_2: { who: 'sergio', requires: ['f_cufflink_sergio'], it: 'Quei gemelli li ho persi a luglio. Erano di mio padre. Se uno salta fuori stanotte, qualcuno ce l\'ha messo.', en: 'I lost those cufflinks in July. They were my father\'s. If one turns up tonight, someone put it there.' }
  },

  solution: { culprit: 'livia', presence: ['f_photo', 'f_fibre_livia', 'f_livia_admits'], means: ['f_glass_lamp', 'f_livia_admits'], time: ['f_photo', 'f_call'] },
  planted: 'f_cufflink_planted',

  outro: {
    solved: [
      { who: 'brivio', it: 'Lesioni gravi e simulazione. Ha chiesto lei di parlare con Marco, in ospedale. Lui l\'ha ricevuta.', en: 'Serious injury and staging. She asked to see Marco in hospital. He let her in.' },
      { who: 'colombo', it: 'Lo studio chiude. Le lampade le vendono all\'asta. Che spreco, erano belle.', en: 'The studio\'s closing. The lamps go to auction. Shame: they were lovely.' }
    ],
    archived: [
      { who: 'brivio', it: 'Caduta accidentale in stato di ebbrezza. Così resta scritto. Non mi piace come suona.', en: 'Accidental fall while drunk. That\'s how it stays on file. I don\'t like the sound of it.' }
    ],
    planted: [
      { who: 'sangalli', it: 'Il gemello è più pulito delle mie provette. Nessuno perde un gemello lavato.', en: 'That cufflink is cleaner than my test tubes. Nobody drops a freshly washed cufflink.' },
      { who: 'brivio', it: 'Di nuovo Valtorta. Quaderno rosso, Ricci. E acqua in bocca, per ora.', en: 'Valtorta again. Red notebook, Ricci. And not a word, for now.' }
    ]
  }
};
