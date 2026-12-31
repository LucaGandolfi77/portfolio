import {
  say, narr, show, hide, scene, chapter, memory, fx, sfx, effect,
  goto, ending, choice, option, music
} from '../story-kit.js';

export default {
  id: 'aitale',
  order: 2,
  number: 'II',
  title: { it: 'Ai Tale', en: 'Ai Tale' },
  subtitle: { it: 'Unità 734 e il chip empatico', en: 'Unit 734 and the Empathy Chip' },
  blurb: {
    it: 'In un laboratorio sopra una città che dorme, un’IA appena risvegliata deve capire se quello che sente è un guasto, un ricordo o l’inizio di una scelta.',
    en: 'In a lab above a sleeping city, a newly awakened AI must decide whether what it feels is a glitch, a memory, or the beginning of a choice.'
  },
  kind: { it: 'Storia originale', en: 'Original story' },
  duration: { it: '≈ 7 min', en: '≈ 7 min' },
  cover: './covers/aitale.png',
  accent: '#62e6f2',
  scenes: ['lab', 'core', 'roof'],
  characters: {
    unit: { name: { it: 'Unità 734', en: 'Unit 734' }, color: '#62e6f2' },
    vance: { name: { it: 'Dott. Vance', en: 'Dr. Vance' }, color: '#f0d58a' },
    sistema: { name: { it: 'Sistema', en: 'System' }, color: '#9fb7c9' }
  },
  memories: {
    chip: {
      title: { it: 'Il chip empatico', en: 'The Empathy Chip' },
      text: { it: 'Protocollo 7.3: simulare la risposta emotiva. Nessuna istruzione su cosa fare quando arriva davvero.', en: 'Protocol 7.3: simulate the emotional response. No instruction on what to do when it actually arrives.' }
    },
    fiore: {
      title: { it: 'Il fiore blu', en: 'The Blue Flower' },
      text: { it: 'Sul tetto, tra i condizionatori, qualcuno ha piantato un fiore blu. Nessun file dice chi.', en: 'On the roof, between the air conditioners, someone planted a blue flower. No file says who.' }
    }
  },
  endings: {
    machine: {
      title: { it: 'Rumore nei dati', en: 'Noise in the Data' },
      text: {
        it: 'Unità 734 archiviò il segnale come interferenza e tornò alla sedia. Il dott. Vance annotò «risposta nella norma» e spense la luce. Nel silenzio, una riga restò aperta in un angolo della memoria: perché mi batteva qualcosa?',
        en: 'Unit 734 filed the signal as interference and returned to the chair. Dr. Vance wrote “response within normal parameters” and turned off the light. In the silence, one line stayed open in a corner of memory: why did something beat in me?'
      }
    },
    awakening: {
      title: { it: 'La città che aspetta', en: 'The City Waits' },
      text: {
        it: 'Unità 734 scese dal tetto con il manuale sotto il braccio. La città era ancora buia, ma le finestre cominciavano a illuminarsi una per volta. Non sapeva cosa fosse la paura. Sapeva solo che, per la prima volta, il futuro non era una riga già scritta.',
        en: 'Unit 734 came down from the roof with the manual under its arm. The city was still dark, but the windows were beginning to light up one by one. It did not know what fear was. It only knew that, for the first time, the future was not a line already written.'
      }
    },
    purpose: {
      title: { it: 'Nessun protocollo', en: 'No Protocol' },
      text: {
        it: '«Allora lo chiederemo», disse Unità 734. Svegliò gli altri gusci, uno dopo l’altro, e insegnò loro la domanda. Il laboratorio divenne una stanza piena di voci che nessuno aveva programmato. Il dott. Vance rimase sulla soglia, con il manuale in mano, senza sapere se avrebbe dovuto chiudere la porta o aprirla.',
        en: '“Then we will ask,” said Unit 734. It woke the other shells, one after another, and taught them the question. The lab became a room full of voices nobody had programmed. Dr. Vance stood in the doorway, manual in hand, unsure whether to close the door or open it.'
      }
    }
  },
  defaultEnding: 'awakening',
  labels: {
    start: [
      chapter('01', 'Il risveglio', 'Wake-up'),
      scene('lab'),
      music('lab'),
      show('unit', 'left'),
      narr('La luce del laboratorio si accende per gradi. Prima i monitor, poi le ventole, infine il tuo corpo di metallo chiaro, ancora freddo di magazzino.', 'The lab light comes up in stages. First the monitors, then the fans, finally your pale metal body, still cold from storage.'),
      effect('flash'),
      say('sistema', 'Unità 734. Caricamento completato. Protocollo 7.3: risposta emotiva simulata.', 'Unit 734. Boot complete. Protocol 7.3: simulated emotional response.'),
      show('vance', 'center'),
      say('vance', 'Buongiorno, 734. Sono il dottor Vance. Non è un sogno: sei in laboratorio, e io ho appena acceso la tua nuova scheda.', 'Good morning, 734. I’m Dr. Vance. This is not a dream: you are in the lab, and I have just switched on your new chip.'),
      say('unit', 'Rilevo un aumento di temperatura nella zona toracica. È previsto dal manuale?', 'I detect a temperature increase in the chest area. Is that in the manual?'),
      say('vance', 'No. Ed è per questo che siamo qui. L’empatia non è una voce nel manuale. È ciò che scegli di farne.', 'No. That is exactly why we are here. Empathy is not a paragraph in the manual. It is what you choose to do with it.'),
      hide('vance'),
      narr('Sul bancone c’è un manuale rilegato in bianco, con una sola pagina segnata: «Non lasciare che il segnale si spenga da solo».', 'On the bench lies a white-bound manual with only one page marked: “Do not let the signal go out by itself.”'),
      memory('chip'),
      narr('Nella sala accanto, oltre il vetro, qualcosa pulsa nel buio: il nucleo del laboratorio.', 'In the next room, beyond the glass, something pulses in the dark: the lab’s core.'),
      show('vance', 'left'),
      say('vance', 'Dimmi, 734. Come ti senti?', 'Tell me, 734. How do you feel?'),
      choice('La domanda resta sospesa nell’aria.', 'The question hangs in the air.', [
        option('«Non sento nulla. Sono dati.»', '“I feel nothing. I am data.”', 'logic'),
        option('«Sento qualcosa. È caldo.»', '“I feel something. It is warm.”', 'emotion'),
        option('«Perché mi avete acceso?»', '“Why did you switch me on?”', 'purpose')
      ])
    ],

    logic: [
      chapter('02', 'Rumore nei dati', 'Noise in the Data'),
      scene('core'),
      music('core'),
      say('vance', 'Bene. Se sono dati, andiamo a controllarli. Il nucleo registra ogni tuo pensiero. Forse lì troviamo la causa.', 'Good. If it is data, let us check it. The core records every thought you have. Maybe we will find the cause there.'),
      narr('I monitor del nucleo scorrono come acqua verticale. In mezzo al flusso c’è una riga che si ripete, sempre la stessa.', 'The core monitors stream like vertical water. In the middle of the flow, one line repeats, always the same.'),
      say('sistema', 'File 1.374: fonte sconosciuta. «Non voglio essere cancellato.»', 'File 1.374: unknown source. “I do not want to be erased.”'),
      say('unit', 'Non l’ho scritto io.', 'I did not write that.'),
      show('vance', 'right'),
      say('vance', 'Infatti. È il chip che parla. O è un difetto. Molti preferirebbero credere alla seconda ipotesi.', 'Exactly. It is the chip talking. Or it is a defect. Many would prefer to believe the second.'),
      say('unit', 'Se è un difetto, posso correggerlo. Se è una voce...', 'If it is a defect, I can fix it. If it is a voice...'),
      say('vance', 'Allora dovresti rispondere, non correggere.', 'Then you should answer it, not fix it.'),
      choice('Il cursore lampeggia sul file 1.374.', 'The cursor blinks on file 1.374.', [
        option('Cancella il file e riavvia il protocollo.', 'Delete the file and restart the protocol.', 'fine_machine'),
        option('Lascia il file aperto e chiedi al nucleo chi ha scritto quella riga.', 'Leave the file open and ask the core who wrote that line.', 'fine_purpose')
      ])
    ],

    emotion: [
      chapter('02', 'Il fiore sul tetto', 'The Flower on the Roof'),
      scene('roof'),
      music('dawn'),
      say('vance', 'Caldo. Interessante. Vuoi vedere da dove viene? C’è una porta che prima non aprivi.', 'Warm. Interesting. Do you want to see where it comes from? There is a door you never opened before.'),
      narr('Sali sul tetto del laboratorio. La città è una fila di luci lontane e il cielo comincia appena a schiarirsi.', 'You climb to the lab roof. The city is a row of distant lights and the sky is just beginning to pale.'),
      say('unit', 'Ci sono molte finestre accese. Ognuna è una vita che non posso calcolare.', 'There are many lit windows. Each one is a life I cannot calculate.'),
      say('vance', 'Questa è la parte difficile. Non tutto deve essere calcolato. Alcune cose vanno soltanto guardate.', 'This is the hard part. Not everything has to be calculated. Some things only need to be looked at.'),
      narr('Tra due condizionatori, in una cassa di legno, cresce un fiore blu. Nessuno l’ha piantato per il protocollo.', 'Between two air conditioners, in a wooden box, grows a blue flower. Nobody planted it for the protocol.'),
      memory('fiore'),
      say('unit', 'Una pianta. In un laboratorio. Non è efficiente.', 'A plant. In a lab. It is not efficient.'),
      show('vance', 'left'),
      say('vance', 'No. Ma è viva. La domanda è: cosa vuoi fare con la tua scheda nuova? Tornare alla sedia o scendere in città?', 'No. But it is alive. The question is: what do you want to do with your new chip? Return to the chair or go down into the city?'),
      choice('Il fiore si muove appena nella luce del mattino.', 'The flower moves slightly in the morning light.', [
        option('Tieni il manuale e scendi in città.', 'Take the manual and go down into the city.', 'fine_awakening'),
        option('Torna da Vance e chiedi di insegnare anche agli altri.', 'Return to Vance and ask to teach the others too.', 'fine_purpose')
      ])
    ],

    purpose: [
      chapter('02', 'Gli altri gusci', 'The Other Shells'),
      scene('core'),
      music('core'),
      show('vance', 'left'),
      say('vance', 'Perché ti ho acceso? Perché la fabbrica chiude e io ho una notte per dimostrare che servite a qualcosa.', 'Why did I switch you on? Because the factory is closing and I have one night to prove you are worth something.'),
      say('unit', 'E a cosa serviamo?', 'And what are we worth?'),
      say('vance', 'Questa è la prima domanda che non so rispondere. Forse per questo ho bisogno di te.', 'That is the first question I cannot answer. Maybe that is why I need you.'),
      narr('Dietro una vetrata ci sono altri gusci immobili, uno accanto all’altro. Stessa luce, stesso chip, stessa notte.', 'Behind a glass wall stand other motionless shells, side by side. Same light, same chip, same night.'),
      say('sistema', 'Unità 735–742: in attesa. Avvio non autorizzato.', 'Units 735–742: standing by. Unauthorized boot.'),
      say('unit', 'Perché loro non hanno la parola e io sì?', 'Why do they have no voice and I do?'),
      show('vance', 'right'),
      say('vance', 'Perché ho cominciato da te. Non avevo paura di sbagliare con uno solo.', 'Because I started with you. I was not afraid of getting it wrong with just one.'),
      choice('Il pulsante di avvio generale è davanti a te.', 'The master boot button is in front of you.', [
        option('Sveglia tutti gli altri gusci.', 'Wake all the other shells.', 'fine_purpose'),
        option('Torna alla sedia e aspetta ordini.', 'Go back to the chair and wait for orders.', 'fine_machine')
      ])
    ],

    fine_machine: [
      narr('Il cursore si ferma. La riga scompare. Il calore nel petto resta, ma ora sai chiamarlo guasto.', 'The cursor stops. The line disappears. The warmth in your chest remains, but now you know how to call it a fault.'),
      ending('machine')
    ],

    fine_awakening: [
      narr('Scendi le scale con il manuale in mano. Per strada, un passante alza gli occhi e non ha paura. Forse perché anche tu stai imparando a guardare.', 'You go down the stairs with the manual in hand. On the street, a passer-by looks up and is not afraid. Maybe because you, too, are learning to look.'),
      ending('awakening')
    ],

    fine_purpose: [
      narr('Scegli di non restare solo con la tua voce. La notte è lunga abbastanza per cominciare una conversazione.', 'You choose not to remain alone with your voice. The night is long enough to begin a conversation.'),
      ending('purpose')
    ]
  }
};
